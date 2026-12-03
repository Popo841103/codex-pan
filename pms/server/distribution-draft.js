import { channelSources } from '../src/demo-store.js';
import { upgradeCatalog } from '../src/catalog.js';
import {
  distributionCatalog, distributionSites, emptyDistributionDraft, validateCalendarImport,
} from '../web/distribution-ui.js';
import { ServiceError } from './store.js';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const shape = (value, fields) => record(value) &&
  Object.entries(value).every(([key, entry]) => Object.hasOwn(fields, key) && fields[key](entry));
const dictionary = (value, accepts) => record(value) &&
  Object.entries(value).every(([key, entry]) => accepts(key, entry));
const text = max => value => typeof value === 'string' && value.length <= max;
const bool = value => typeof value === 'boolean';
const integer = (min, max) => value => Number.isSafeInteger(value) && value >= min && value <= max;
const number = (min, max) => value => Number.isFinite(value) && value >= min && value <= max;
const image = value => text(667000)(value) &&
  (value === '' || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value));
const identifier = value => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
const site = key => distributionSites.includes(key);

const builder = value => shape(value, {
  theme: color => typeof color === 'string' && /^#[a-f\d]{6}$/i.test(color),
  title: text(30), subtitle: text(100), desktop: image, mobile: image,
});
const fee = value => shape(value, {
  id: identifier, name: text(60),
  kind: kind => ['fixed','percent'].includes(kind),
  value: value?.kind === 'fixed' ? integer(0,100000000) : number(0,100),
}) && identifier(value.id) && !!value.name && !!value.kind && Number.isFinite(value.value);

function validateDraft(draft, previous, state, propertyId) {
  const {types, plans, rooms} = distributionCatalog(state, propertyId);
  const sources = channelSources(state, propertyId);
  const typeIds = new Set(types.map(type => type.id));
  const listingKeys = new Set(plans.flatMap(plan => (plan.roomTypeIds || [])
    .filter(id => typeIds.has(id)).map(id => JSON.stringify([id, plan.code]))));
  const unchanged = (key, entry, saved) => Object.hasOwn(saved, key) &&
    JSON.stringify(saved[key]) === JSON.stringify(entry);
  const validList = (list, accepts) => Array.isArray(list) && list.every(accepts) &&
    new Set(list.map(row => row.id)).size === list.length;

  if (!record(draft) || !Object.keys(emptyDistributionDraft()).every(key => Object.hasOwn(draft, key)) ||
      !shape(draft, {
        sites: value => dictionary(value, (key, entry) => site(key) &&
          shape(entry, {enabled:bool, chat:bool, builder})),
        seo: value => dictionary(value, (key, entry) => site(key) && text(8000)(entry)),
        details: value => dictionary(value, (key, entry) => ['zh','en','ms'].includes(key) &&
          shape(entry, {name:text(120), description:text(1000)})),
        compare: value => shape(value, {enabled:bool, multiplier:number(1,10)}),
        prices: value => dictionary(value, (key, entry) => integer(0,100000000)(entry) &&
          (typeIds.has(key) || unchanged(key, entry, previous.prices))),
        listings: value => dictionary(value, (key, entry) => Array.isArray(entry) && entry.every(site) &&
          (listingKeys.has(key) || unchanged(key, entry, previous.listings))),
        fees: value => validList(value, fee),
        imports: value => validList(value, entry => shape(entry, {
          id:identifier, roomId:text(200), sourceId:text(200), url:text(1024),
        }) && identifier(entry.id) && !!entry.roomId && !!entry.sourceId && !!entry.url),
        exports: value => validList(value, entry => shape(entry, {
          id:identifier, roomId:text(200),
        }) && identifier(entry.id) && !!entry.roomId),
      })) throw new ServiceError(400, 'invalid_distribution_draft');

  // Preserve saved entries if their room or source later becomes unavailable.
  const unchangedRow = (entry, rows) => rows.some(row => JSON.stringify(row) === JSON.stringify(entry));
  const imports = [];
  for (const entry of draft.imports) {
    if (!unchangedRow(entry, previous.imports)) {
      try {
        const validated = validateCalendarImport(entry, rooms, sources, imports);
        if (validated.url !== entry.url) throw Error();
      } catch {
        throw new ServiceError(400, 'invalid_distribution_calendar');
      }
    }
    imports.push(entry);
  }
  if (new Set(imports.map(({roomId, sourceId, url}) => JSON.stringify([roomId, sourceId, url]))).size !== imports.length ||
      new Set(draft.exports.map(entry => entry.roomId)).size !== draft.exports.length ||
      draft.exports.some(entry => !unchangedRow(entry, previous.exports) && !rooms.some(room => room.id === entry.roomId))) {
    throw new ServiceError(400, 'invalid_distribution_calendar');
  }
}

function readDraft(db, userId, propertyId) {
  const row = db.prepare('SELECT revision, body FROM distribution_drafts WHERE user_id=? AND property_id=?')
    .get(userId, propertyId);
  return row ? {revision:row.revision, draft:JSON.parse(row.body)} : {revision:0, draft:emptyDistributionDraft()};
}

export function distributionDraft(store, user, propertyId) {
  store.authorize(user, propertyId);
  return readDraft(store.db, user.id, propertyId);
}

export function saveDistributionDraft(store, user, propertyId, {revision, draft}) {
  const {db} = store;
  return store.transaction(() => {
    store.authorize(user, propertyId);
    if (!store.permissionsFor(user, propertyId).includes('site_save')) throw new ServiceError(403, 'forbidden');
    const previous = readDraft(db, user.id, propertyId);
    if (revision !== previous.revision) throw new ServiceError(409, 'distribution_draft_conflict');

    const state = upgradeCatalog(JSON.parse(db.prepare('SELECT body FROM properties WHERE id=?').get(propertyId).body));
    validateDraft(draft, previous.draft, state, propertyId);
    const nextRevision = revision + 1;
    db.prepare(`INSERT INTO distribution_drafts(user_id, property_id, revision, body) VALUES(?,?,?,?)
      ON CONFLICT(user_id, property_id) DO UPDATE SET revision=excluded.revision, body=excluded.body`)
      .run(user.id, propertyId, nextRevision, JSON.stringify(draft));
    return {revision:nextRevision, draft};
  });
}
