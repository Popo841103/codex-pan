import {activeDefaultPlan} from './rates.js';
// Additive upgrade of existing test data. Never reseed or change physical atom IDs.
export class CatalogError extends Error {}
const fail = code => { throw new CatalogError(code); };
const label = (value, max = 100) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail('catalog_input');
  return value.trim();
};
// Match the importer's room lookup, retaining building/bed qualifiers and
// preserving the original display text and identifiers in stored records.
const roomKey = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const integer = (value, max) => {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) fail('catalog_input');
  return value;
};
export const overlapsAtoms = (a, b) => a.atoms.some(atom => b.atoms.includes(atom));
export function upgradeCatalog(state) {
  const next = structuredClone(state);
  next.roomTypes ??= [];
  next.ratePlans ??= []; next.rateCells ??= []; next.rateChanges ??= [];
  next.physicalRooms ??= [];
  next.reservations ??= [];
  for (const resource of next.resources) {
    resource.archived ??= false;
    resource.sortOrder ??= 0;
    resource.roomTypeId ??= `${resource.propertyId}-legacy-${resource.productId}-${resource.gender || 'any'}`;
    if (!next.roomTypes.some(type => type.id === resource.roomTypeId && type.propertyId === resource.propertyId)) {
      next.roomTypes.push({ id: resource.roomTypeId, propertyId: resource.propertyId,
        names: { zh: resource.roomTypeName || '', en: resource.roomTypeName || '', ms: resource.roomTypeName || '' },
        productId: resource.productId, gender: resource.gender || 'any', maxGuests: resource.productId === 'bed' ? 1 : 2,
        sortOrder: 0, legacy: true });
    }
    if (resource.productId !== 'suite' && !next.physicalRooms.some(room => room.id === resource.roomId && room.propertyId === resource.propertyId)) {
      const siblings = next.resources.filter(r => r.roomId === resource.roomId && r.propertyId === resource.propertyId && r.productId !== 'suite');
      next.physicalRooms.push({ id: resource.roomId, propertyId: resource.propertyId,
        label: resource.productId === 'bed' ? resource.roomId : resource.label,
        kind: resource.productId === 'bed' ? 'dorm' : 'room', floor: '',
        atoms: [...new Set(siblings.flatMap(r => r.atoms))] });
    }
  }
  return next;
}
export function typeName(type, language, fallback) {
  return type?.names?.[language] || type?.names?.en || type?.names?.zh || type?.names?.ms || fallback;
}
// An archived or detached plan still owns its code and historical prices.
// Only a room type created without a default may acquire its first one here.
export function canAddDefaultPlan(type) {
  return !type || (!type.archived && !Object.hasOwn(type, 'defaultRatePlanCode'));
}
// A retired child unit cannot be sold again through a composed suite.
export function saleResources(state, propertyId) {
  return state.resources.filter(r => r.propertyId === propertyId && !r.archived &&
    (r.productId !== 'suite' || !state.resources.some(child => child.propertyId === propertyId &&
      child.productId !== 'suite' && child.archived && overlapsAtoms(r, child))));
}
export function isClean(state, resource) {
  return resource.cleaning === 'clean' && !state.resources.some(child => child.propertyId === resource.propertyId &&
    child.productId !== 'suite' && overlapsAtoms(resource, child) && child.cleaning !== 'clean');
}
export function setCleaning(state, resource, cleaning) {
  // Dirty a suite's components as well. Cleaning a single child does not certify the whole suite.
  for (const child of state.resources.filter(r => r.propertyId === resource.propertyId && overlapsAtoms(r, resource))) {
    if (cleaning === 'dirty' || child.id === resource.id || resource.productId === 'suite' && child.productId !== 'suite') child.cleaning = cleaning;
  }
}
export function configureCatalog(state, command) {
  const { type, propertyId } = command;
  const localType = id => state.roomTypes.find(t => t.id === id && t.propertyId === propertyId);
  const localResource = id => state.resources.find(r => r.id === id && r.propertyId === propertyId);
  const localRoom = id => state.physicalRooms.find(r => r.id === id && r.propertyId === propertyId);
  const active = state.orders.filter(o => o.propertyId === propertyId && !['cancelled', 'checked_out'].includes(o.status));
  const unique = (names, {room, unit, restoring=false} = {}) => {
    const keys = new Set(names.map(roomKey));
    if (keys.size !== names.length) fail('catalog_duplicate');
    // A legacy collision must not block a floor, room type or sort edit.
    const old = room || unit;
    if (old && !restoring && keys.has(roomKey(old.label))) return;
    const matches = item => item.propertyId === propertyId && keys.has(roomKey(item.label));
    // Only an individual room and its own sale unit may share a name.
    if (state.physicalRooms.some(r => r !== room && matches(r) &&
        !(unit?.productId === 'room' && unit.roomId === r.id && r.kind === 'room'))) fail('catalog_duplicate');
    if (state.resources.some(r => r !== unit && (!restoring || !r.archived) && matches(r) &&
        !(room?.kind === 'room' && r.roomId === room.id && r.productId === 'room'))) fail('catalog_duplicate');
  };
  if (type === 'room_type_save') {
    const old = command.roomTypeId ? localType(command.roomTypeId) : null;
    if (command.roomTypeId && !old) fail('scope');
    const fallback = ['zh','en','ms'].map(l=>command.names?.[l]).find(v=>typeof v==='string'&&v.trim());
    const names = Object.fromEntries(['zh', 'en', 'ms'].map(language => [language, label((typeof command.names?.[language]==='string'?command.names[language].trim():command.names?.[language]) || fallback)]));
    if (!['room', 'bed', 'suite'].includes(command.productId) || !['any', 'female', 'male'].includes(command.gender)) fail('catalog_input');
    const maxGuests = integer(command.maxGuests, 100);
    if (!maxGuests || command.productId === 'bed' && maxGuests !== 1) fail('catalog_input');
    if (old && (old.productId !== command.productId || old.gender !== command.gender)) fail('catalog_immutable');
    if (state.roomTypes.some(t => t.propertyId === propertyId && t.id !== old?.id && ['zh', 'en', 'ms'].some(l => t.names[l]?.toLocaleLowerCase() === names[l].toLocaleLowerCase()))) fail('catalog_duplicate');
    const values = { names, maxGuests, sortOrder: integer(command.sortOrder ?? 0, 100000) };
    if (old) Object.assign(old, values, { legacy: false });
    else state.roomTypes.push({ id: command.id, propertyId, productId: command.productId, gender: command.gender, ...values });
    let weekdayAmounts;
    if(command.weekdayRates!==undefined){if(!Array.isArray(command.weekdayRates)||command.weekdayRates.length!==7)fail('catalog_input');weekdayAmounts=command.weekdayRates.map(v=>integer(v,100000000));}
    if(canAddDefaultPlan(old)&&command.defaultRate!==undefined){
      const defaultAmount=integer(command.defaultRate,100000000);let n=1;while(state.ratePlans.some(p=>p.propertyId===propertyId&&p.code==='D'+n))n++;
      const code='D'+n;if(code.length>8)fail('catalog_input');
      const target=old??localType(command.id);
      state.ratePlans.push({propertyId,code,name:names.en+' · Default',roomTypeIds:[target.id],kind:'independent',defaultAmount,...(weekdayAmounts?{weekdayAmounts}:{}),cancellationPolicy:{kind:'manual'}});
      target.defaultRatePlanCode=code;
    } else if(old&&(command.defaultRate!==undefined||weekdayAmounts)){
      // Editing a room type's default price changes only its own default plan; saved nightly
      // cells and existing stays keep their prices.
      const plan=activeDefaultPlan(state,propertyId,old);
      if(!plan||plan.kind!=='independent')fail('rate_plan');
      if(command.defaultRate!==undefined)plan.defaultAmount=integer(command.defaultRate,100000000);
      if(weekdayAmounts)plan.weekdayAmounts=weekdayAmounts;
    }
  } else if (type === 'physical_room_save') {
    const old = command.physicalRoomId ? localRoom(command.physicalRoomId) : null;
    if (command.physicalRoomId && !old) fail('scope');
    const name = label(command.label, 60), floor = typeof command.floor === 'string' && command.floor.length <= 40 ? command.floor.trim() : fail('catalog_input');
    if (old) {
      // Topology cannot be edited in place: it could rewrite existing occupancy/history.
      if (command.kind !== old.kind || command.bedLabels !== undefined || command.roomTypeId !== undefined) fail('catalog_immutable');
      unique([name], {room:old});
      old.label = name; old.floor = floor;
      return;
    }
    const roomType = localType(command.roomTypeId);
    if (!roomType || !['room', 'dorm'].includes(command.kind) || roomType.productId !== (command.kind === 'dorm' ? 'bed' : 'room')) fail('scope');
    let beds = null;
    if (command.kind === 'dorm') {
      if (!Array.isArray(command.bedLabels) || !command.bedLabels.length || command.bedLabels.length > 100) fail('catalog_input');
      beds = command.bedLabels.map(v => label(v, 40));
    }
    const unitNames = beds ? beds.map(bed => `${name} · ${bed}`) : [name];
    unique(beds ? [name, ...unitNames] : unitNames);
    const roomId = `${command.id}-space`, atoms = unitNames.map((_, i) => `${command.id}-atom-${i + 1}`);
    state.physicalRooms.push({ id: roomId, propertyId, label: name, floor, kind: command.kind, atoms });
    for (const [i, unit] of unitNames.entries()) {
      state.resources.push({ id: `${command.id}-unit-${i + 1}`, propertyId, roomId, roomTypeId: roomType.id,
        productId: roomType.productId, gender: roomType.gender, label: unit,
        atoms: [atoms[i]], cleaning: 'dirty', archived: false, sortOrder: i });
    }
  } else if (type === 'suite_save') {
    const roomType = localType(command.roomTypeId);
    if (!roomType || roomType.productId !== 'suite') fail('scope');
    if (!Array.isArray(command.roomIds) || !command.roomIds.length || command.roomIds.length > 100 || new Set(command.roomIds).size !== command.roomIds.length) fail('catalog_input');
    const rooms = command.roomIds.map(localRoom);
    if (rooms.some(r => !r)) fail('scope');
    const atoms = [...new Set(rooms.flatMap(r => r.atoms))];
    const children = state.resources.filter(r => r.propertyId === propertyId && r.productId !== 'suite' && r.atoms.some(a => atoms.includes(a)));
    if (children.some(r => r.archived || r.gender !== 'any' && r.gender !== roomType.gender)) fail('catalog_composition');
    const name = label(command.label, 100);
    unique([name]);
    state.resources.push({ id: command.id, propertyId, roomId: null, componentRoomIds: rooms.map(r => r.id),
      roomTypeId: roomType.id, label: name, productId: 'suite', gender: roomType.gender,
      atoms, cleaning: 'dirty', archived: false, sortOrder: integer(command.sortOrder ?? 0, 100000) });
  } else if (type === 'resource_update') {
    const resource = localResource(command.resourceId);
    if (!resource) fail('scope');
    const name = label(command.label, 100);
    unique([name], {unit:resource});
    const roomType = localType(command.roomTypeId);
    if (!roomType || roomType.productId !== resource.productId || roomType.gender !== resource.gender) fail('scope');
    if (roomType.id !== resource.roomTypeId) {
      for (const order of active) {
        const assignedHere = order.resourceId === resource.id;
        // A split stay may still occupy another room under its earlier type.
        for (const segment of order.roomSegments || []) {
          if (segment.resourceId === resource.id) segment.roomTypeId = roomType.id;
          else if (assignedHere && segment.roomTypeId === undefined) segment.roomTypeId = order.roomTypeId ?? null;
        }
        if (assignedHere) order.roomTypeId = roomType.id;
      }
    }
    resource.label = name; resource.sortOrder = integer(command.sortOrder ?? 0, 100000); resource.roomTypeId = roomType.id;
  } else if (type === 'resource_archive') {
    const resource = localResource(command.resourceId);
    if (!resource) fail('scope');
    if (typeof command.archived !== 'boolean') fail('catalog_input');
    if (resource.archived && !command.archived) unique([resource.label], {unit:resource, restoring:true});
    if (command.archived && active.some(o => {
      const assigned = localResource(o.resourceId);
      return assigned && (assigned.id === resource.id || assigned.productId === 'suite' && overlapsAtoms(assigned, resource));
    })) fail('catalog_in_use');
    resource.archived = command.archived;
  } else fail('catalog_input');
}
