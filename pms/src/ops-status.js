import { isClean, saleResources } from './catalog.js';
import { blockType, isBoxed } from './inventory-actions.js';

export function propertyOpsStatus(state, { id, name }) {
  const businessDate = state.businessDates?.[id] ?? state.businessDate ?? null;
  const orders = state.orders.filter(order => order.propertyId === id && !isBoxed(order));
  const checkedIn = orders.filter(order => order.status === 'checked_in');
  const assigned = new Set(checkedIn.map(order => order.resourceId));
  const occupiedAtoms = new Set(state.resources
    .filter(resource => resource.propertyId === id && assigned.has(resource.id))
    .flatMap(resource => resource.atoms));

  const blockAtoms = { hold: new Set(), maintenance: new Set(), outOfService: new Set() };
  for (const block of state.blocks) {
    if (block.propertyId !== id || !businessDate || block.start > businessDate || businessDate >= block.end) continue;
    const kind = blockType(block);
    const atoms = blockAtoms[kind === 'out_of_service' ? 'outOfService' : kind];
    for (const atom of block.atoms) atoms.add(atom);
  }

  const resources = saleResources(state, id);
  const units = {
    total: resources.length, occupied: 0, vacant: businessDate ? 0 : null,
    clean: 0, dirty: 0, hold: businessDate ? 0 : null,
    maintenance: businessDate ? 0 : null, outOfService: businessDate ? 0 : null,
  };
  for (const resource of resources) {
    const occupied = resource.atoms.some(atom => occupiedAtoms.has(atom));
    if (occupied) units.occupied++;
    units[isClean(state, resource) ? 'clean' : 'dirty']++;
    if (!businessDate) continue;
    let blocked = false;
    for (const [kind, atoms] of Object.entries(blockAtoms)) {
      if (!resource.atoms.some(atom => atoms.has(atom))) continue;
      units[kind]++;
      blocked = true;
    }
    if (!occupied && !blocked) units.vacant++;
  }

  let lastCompletedBusinessDate = null;
  let completedForBusinessDate = false;
  for (const audit of state.nightAudits ?? []) {
    if (audit.undone || (audit.propertyId != null && audit.propertyId !== id)) continue;
    if (audit.businessDate === businessDate && businessDate) completedForBusinessDate = true;
    if (audit.businessDate && (!lastCompletedBusinessDate || audit.businessDate > lastCompletedBusinessDate)) {
      lastCompletedBusinessDate = audit.businessDate;
    }
  }

  return {
    id, name, businessDate, units,
    expectedArrivals: businessDate ? orders.filter(order => order.status === 'confirmed' && order.start === businessDate).length : null,
    expectedDepartures: businessDate ? checkedIn.filter(order => (order.hourly ? order.start : order.end) === businessDate).length : null,
    nightAudit: { completedForBusinessDate, lastCompletedBusinessDate },
  };
}
