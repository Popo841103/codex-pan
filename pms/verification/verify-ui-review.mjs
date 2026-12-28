// Read only the test service health response and public UI assets, with no authentication.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const site='https://pms.jovianhome.com';
const files={
  'backend.js':['auditHistory','/api/audit-history'],
  'app.js':['data-desk-refresh-error','data-stay-allocation','list-bundle','detail-move-from','data-meal-desk','data-meal-redeem','data-meal-reverse','data-meal-group','data-hk-desk','data-hk-open','data-hk-csv','data-hk-assign','data-hk-candidate','renderRoomBoard','deskFinanceNote','data-note-scope','data-history-next','data-history-retry','data-stay-audit','data-property-audit','reportHistory','data-limited-reservation','data-scope-totals','syncReportControls','data-transaction-drill','beforeRoomType','data-calendar-types','data-bulk-next','data-reservation-box','data-stay-drag','data-rate-batch-open','data-remove-rate-range','data-rate-preview','data-rate-target','todayOverview','data-order-filters','list-cash','list-exception','matchingReservations','data-calendar-preferences','data-display-colors','room-drag-preview','data-today-tab','data-today-filters'],
  'dashboard-ui.js':['data-home-turnover','data-home-queue','data-home-metric','data-shortcut-count','data-shortcut-selected','data-source-window','data-today-summary','data-today-tab','data-today-filters'],
  'reservation-ui.js':['bulkTypePreview','data-bulk-matrix','data-bulk-remaining','data-bulk-subtotal','data-bulk-total','data-stay-charge','bulk-stage','data-daily-prices','daily-prices-dialog','data-daily-price=','reservation-item-dialog','data-item-apply','data-extra-line'],
  'workspace-ui.js':['mealDesk','data-room-board','data-board-query','data-board-print','data-board-csv','data-desk-scope','deskScopeShift','sharedOccupancy','data-transaction-view','data-receipt-totals','data-receipt-group','reportScope','data-daily-queue','data-room-type-summary','data-frontdesk-tab','data-booking-preparation','data-night-audit-workbench','data-rate-history-row','data-history-detail','departureDate','stayDisplayName','roomDisplayOrder'],
  'financial-ui.js':['data-desk-scope','commissionClosedThrough','data-source-summary','data-source-total','data-source-restricted','data-stay-receipts','data-movement-grid','data-room-charge-totals','data-report-operator','data-report-operation-time','data-movement-kind','data-report-reset'],
  'order-columns.js':['stayType','cash','collection','roomGroup','roomType','ratePlan','bundle','departureDate'],
  'workspace.css':['[data-stay-allocation]','[data-bulk-matrix]','[data-meal-desk]','[data-hk-desk]','[data-room-board]','#workspace-sidebar:has(#nav button)','[data-source-summary]','[data-movement-grid]','[data-limited-reservation]','.daily-queues','.calendar-bulk','#composer-bulk','.home-layout .period-totals','.rate-batch','.rate-tree','daily-prices-dialog','data-today-summary','tone-dark','data-status-sample'],
  'rate-calendar.js':['data-rate-view','data-rate-default','data-rate-multi'],
  'src/demo-store.js':['assignmentChoices','placeFrom','planCurrentInventory','housekeepingSchedule','housekeepingStays','wholeDeskAction','sharedOccupancy','segmented_stay','command.dragDate'],
  'src/rate-availability.js':['sharedOccupancy','slot.inHouse','sharedAvailability'],
  'src/dashboard.js':['departureDate','queueOrders','overviewQueues'],
  'src/order-filters.js':['orderBundle','orderCashStatus','departureDate','queueOrders','creator','stayType'],
  'src/rates.js':['previewRateBatch','rateItemChanged'],
  'src/inventory-actions.js':['delete order.roomSegments','changeOrderBox'],
  'src/financial-reports.js':['mealDeskReport','housekeepingRows','r.actor===h.operator','roomScopeLimited','transactionSources','stayFilter','sharedOccupancy','groupKey2','hourlyTotal','undo_checkout','rateItemChanged','operationDays']
};
const read=async path=>{
  const res=await fetch(site+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
  assert.equal(res.status,200,path+' HTTP '+res.status);
  return res;
};
const normalize=s=>s.replaceAll('\r\n','\n');
const digest=s=>createHash('sha256').update(normalize(s)).digest('hex');
const health=await (await read('/healthz')).json();
assert.equal(health.ok,true);
assert.equal(health.service,'jovian-pms');
assert.equal(health.data,'test-only');
const assets=await Promise.all(Object.entries(files).map(async ([file,markers])=>{
  const path=file.startsWith('src/')?file:'web/'+file;
  const expected=digest(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
  const served=await (await read('/'+path)).text();
  for(const m of markers)assert.ok(served.includes(m),file+' missing '+m);
  const actual=digest(served);
  assert.equal(actual,expected,file+' content differs from checkout');
  return {file,markers,sha256LF:actual};
}));
console.log(JSON.stringify({site,checkedAt:new Date().toISOString(),health:{ok:health.ok,service:health.service,data:health.data},assets},null,2));
