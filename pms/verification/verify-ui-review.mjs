// Read only the test service health response and public UI assets, with no authentication.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const local=process.argv[2]==='--local-only';
if(process.argv.length!==(local?3:2))throw Error('Expected no options or --local-only');
const publicSite='https://pms.jovianhome.com';
const files={
  'distribution-ui.js':['lockForm','aria-busy',"btn('retry','retry')",'data-distribution-site','data-distribution-builder','data-distribution-dialog','readDistributionDraft','saveDistributionDraft'],
  'backend.js':['X-Jovian-Actor','auditHistory','/api/audit-history'],
  'src/import-center.js':['matchesProperty','critical_heading','importBoundary','time_conflict','onBookingRow','bookingReferenceHeading','reference_heading','channel_source','nombor tempahan saluran','kaedah bayaran','requireBookingPrice','stayBoundary','amount_conflict','week_missing','roomLookup','nama jenis bilik','nombor bilik','nameMs'],
  'app.js':['data-rate-plan-warning','data-calendar-conflict','data-calendar-overdue','calendarInventory','distributionWrites','propertyRateCalendar','renderNavigationToggle','data-import-business-day','renderRateReferences','data-import-recap','data-import-default-method','data-import-property-matches','data-import-unreported','data-import-page-count','recorded:Hotels.com','data-push-closure-note','data-rate-hidden','data-rate-preview-hidden','data-rate-limit-count','data-rate-rule','confirmedCode','data-so-reconciliation','data-so-compare','paidUnknown','amountMismatch','setDeskProperty','data-import-reference','reference_heading','data-block-periods','data-bulk-group-count','data-block-preview','data-all-block-days','createDailyAvailabilityReader','data-rate-cell-invalid','createRateDisplayReader','editorMode','data-import-method','data-import-source','checkImportParts','/api/import/booking-references','invalid_email','data-rate-current','data-rate-sign','quickSign','validRateWindow','rateHistoryBefore','data-ota-comparison','data-review-row','data-review-search','/api/nobeds/order-reviews','channel_reference_conflict','data-map-pending','data-push-report','data-push-dirty','data-push-issues','data-push-stale','data-push-sample','expectedAccount','expectedEpoch','data-import-price','data-import-unpriced','data-import-room-target','data-import-total','data-ota-results','data-ota-stale','data-map-retained','data-map-invalid','expectedMap:st.map','data-ota-review','data-ota-legacy','data-import-property','importTemplateFor','data-booked-terms','data-meal-review','data-meal-outside','requestBreakdown','data-assign-first','data-arrival-tax','function detailRoom','const rateQuery=','bindPlanWrite','bindStayAmendment','data-amend-totals','data-amend-due','deskAccessVersion','expectedRoleVersion','expectedMemberVersion','removePropertyIds','deskBillChanged','deskPendingByActor','endDeskSession','data-bill-parent','data-bill-stay','createOnly:true','data-desk-receipt','X-Jovian-Receipt','previewPayload','deskDate','data-so-review','data-so-issue','ratePolicySummary','bindRatePolicy','activeDefaultPlan','const rateKeys','rateHistoryField','const cellPrice','data-cancel-fee-room','orderId:ids[0]','orderIds:ids','bindCashier','data-pay-total','data-cancel-all','hourlyStayNote','data-desk-refresh-error','data-stay-allocation','list-bundle','detail-move-from','data-meal-desk','data-meal-redeem','data-meal-reverse','data-meal-group','data-hk-desk','data-hk-open','data-hk-csv','data-hk-assign','data-hk-candidate','data-hk-review-jump','data-hk-review-notice','hkTaskStatus','renderRoomBoard','deskFinanceNote','data-note-scope','data-history-next','data-history-retry','data-stay-audit','data-property-audit','reportHistory','data-limited-reservation','data-scope-totals','syncReportControls','data-transaction-drill','beforeRoomType','data-calendar-types','data-bulk-next','data-reservation-box','data-stay-drag','data-rate-batch-open','data-remove-rate-range','data-rate-preview','data-rate-target','todayOverview','data-order-filters','list-cash','list-exception','matchingReservations','data-calendar-preferences','data-display-colors','room-drag-preview','data-today-tab','data-today-filters'],
  'dashboard-ui.js':['data-home-turnover','data-home-queue','data-home-metric','data-shortcut-count','data-shortcut-selected','data-source-window','data-today-summary','data-today-tab','data-today-filters'],
  'catalog-ui.js':['activeDefaultPlan','weekday_incomplete','weekdayLabels','plan.partialScope'],
  'reservation-ui.js':['stayAmountLimit','bulkRestored','bulkRequote','data-bulk-changes','rate_parent','rate_input','reviewRestored','rate_cell_conflict','dailyConflict','data-plan-terms','priceAndTerms','planMealNames','arrivalPreview','arrival_changed','directQuote','inventoryOverlaps','reviewHourly','shownPlans','quote_changed','activeDefaultPlan','bulkTypePreview','data-bulk-matrix','data-bulk-remaining','data-bulk-subtotal','data-bulk-total','data-stay-charge','bulk-stage','data-daily-prices','daily-prices-dialog','data-daily-price=','reservation-item-dialog','data-item-apply','data-extra-line'],
  'workspace-ui.js':['inventoryAt','data-report-to-label','data-price-report','data-price-field','rateHistoryDisplayTerms','overpaid','requestBreakdown','requestSelection','requestPromotion','data-member-scope','member_stale','Save property access','Save extra permissions','siteSave','member_exists','testOrderCleanup','rateOperationTime','rateSnapshot','data-rate-plan-control','rateItemLabels','singleStayBatch','combinedReceiptBatch','mealDesk','data-room-board','data-board-query','data-board-print','data-board-csv','data-desk-scope','deskScopeShift','sharedOccupancy','data-transaction-view','data-receipt-totals','data-receipt-group','reportScope','data-daily-queue','data-room-type-summary','data-frontdesk-tab','data-booking-preparation','data-night-audit-workbench','data-rate-history-row','data-history-detail','departureDate','stayDisplayName','roomDisplayOrder'],
  'financial-ui.js':['data-desk-scope','commissionClosedThrough','data-source-summary','data-source-total','data-source-restricted','data-stay-receipts','data-movement-grid','data-room-charge-totals','data-report-operator','data-report-operation-time','data-movement-kind','data-report-reset'],
  'order-columns.js':['orderChannelName','orderRoomId','guestPeriodText','renderStaySummary','data-stay-period','data-stay-plan','data-stay-type','data-stay-guests','stayType','cash','collection','roomGroup','roomType','ratePlan','bundle','departureDate'],
  'workspace.css':['body[data-view="rateHistory"] #new','[data-price-field=after]','[data-import-business-day="unset"]','.import-recap dl','.import-pages','[data-rate-preview-label]','#bulk-form [data-block-range]','.rate-entry','[data-rate-plan-search]','[data-ota-comparison]','[data-review-row]','[data-push-sample]','[data-push-report]','.import-center .form-row','.import-center .import-scroll','[data-direct-quote]','[data-amend-totals]','.member-scope-panel','--desk-dates','#payment-form .pay-line','#payment-form [data-pay-total]','#checkout-review','[data-stay-summary]','[data-stay-allocation]','[data-bulk-matrix]','[data-meal-desk]','[data-hk-desk]','[data-hk-review-notice]','[data-hk-review-jump]','[data-room-board]','#workspace-sidebar:has(#nav button)','[data-source-summary]','[data-movement-grid]','[data-limited-reservation]','.daily-queues','.calendar-bulk','#composer-bulk','.home-layout .period-totals','.rate-batch','.rate-tree','daily-prices-dialog','data-today-summary','tone-dark','data-status-sample'],
  'rate-calendar.js':['data-rate-type-inventory','data-rate-policy-warning','data-rate-recorded-closed','data-rate-meal-warning','data-rate-cell-invalid','data-rate-type-filter','data-rate-plan-search','data-rate-cell-conflict','data-rate-view','data-rate-default','data-rate-multi'],
  'src/inventory.js':['overlapsHandoff','departureTime','arrivalTime'],
  'src/demo-store.js':['sub.date!==businessDay','created.importedChannel','export function inHouseConflicts','export function blockPeriods','incomingReferences','export function arrivalTaxQuote','export function unitOn','occupiedResourceId','previewStayAmendment','posted:true','testOrderCleanup','external_bill_state','mergeMirrorSegments','arrivalTime:!o.hourly','duplicate_stay','unitOn(stay,naturalDay)','occupiedAt(resource,naturalDay)','occupiedAt(current,inventoryDay)','inHouseConflicts(next,propertyId,today)','guardedChange(next,propertyId,prior,order,inventoryDay)','cancelSelection','cancelBatchId','delete order.finalCharge','postCashier','cashierBatchId','const departureUnit=localUnit','const departure = departureDate(order)','departureDate(stay)<naturalDay','assignmentChoices','placeFrom','planCurrentInventory','housekeepingSchedule','housekeepingStays','matchesCleaningSlot','scheduleReview','wholeDeskAction','sharedOccupancy','segmented_stay','command.dragDate'],
  'src/rate-availability.js':['pendingGroups','partialCalendarPlan','allocationConflict','createDailyAvailabilityReader','createChannelAvailabilityReader','channelInventoryConflicts','shared_demand','holdOverdue','stayEnd===undefined','sharedOccupancy','slot.inHouse','sharedAvailability','inventoryAt','sharedRoomPlans','calendarInventory','withOverdueHolds'],
  'src/dashboard.js':['departureDate','queueOrders','overviewQueues'],
  'src/order-filters.js':['matchesOrderSource','orderRoomId','orderBundle','orderCashStatus','departureDate','queueOrders','creator','stayType'],
  'src/catalog.js':['unitNames','roomKey','activeDefaultPlan','canAddDefaultPlan','target.defaultRatePlanCode=code'],
  'src/reservations.js':['recordedChannelLabel','new Set(unassigned)','referenceSource','orderHasReference','checkedChannelReference','validContactEmail','reservationTimes','createReservation'],
  'src/rates.js':['codeConflict','linkedConflict','normalizePolicy(child.cancellationPolicy)','recordedClosed','previewClosures','createMealAvailability','rateHistoryDisplayTerms','createRateScope','createRateDisplayReader','termsForNight','createChannelDayReader','channelDayTerms','activeDefaultPlan','derivedChange','refreshDerived','previewRateBatch','rateItemChanged'],
  'src/inventory-actions.js':['after.blocks.slice(before.blocks.length)','delete order.roomSegments','changeOrderBox'],
  'src/financial-reports.js':["if(kind==='rateHistory')return null","reportRangeLimit(q.kind)","if(span>limit)throw Error('report_range')","'rateMode','parentCode'",'createDailyAvailabilityReader','dailyInventory','futureInventory','operationFrom,operationTo,actor,planCode,roomTypeId,adjustmentItem,search','row.cashierBatchId','shortReceiptId','inGuestPeriod','movementDeparture','overnightNights','mealDeskReport','housekeepingRows','r.actor===h.operator','roomScopeLimited','transactionSources','stayFilter','sharedOccupancy','groupKey2','hourlyTotal','undo_checkout','rateItemChanged','operationDays']
};
async function verify(site){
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
  console.log(JSON.stringify({scope:local?'loopback-synthetic':'public-test',site,checkedAt:new Date().toISOString(),health:{ok:health.ok,service:health.service,data:health.data},assets},null,2));
}
if(local){
  const {Store}=await import('../server/store.js');
  const {makeServer}=await import('../server/http.js');
  const store=new Store(':memory:');
  const server=makeServer(store);
  try{
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+server.address().port;
    for(const path of ['/server/store.js','/server/nobeds-orders-sync.js','/server/smartorder-sync.js','/server/http.js']){
      const response=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(4000)});
      assert([403,404].includes(response.status),'private module must not be served');
      await response.body?.cancel();
    }
    await verify(base);
  }finally{
    server.closeAllConnections();
    if(server.listening)await new Promise(resolve=>server.close(resolve));
    store.close();
  }
}else await verify(publicSite);
