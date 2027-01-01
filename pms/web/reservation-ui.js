import {preview,directoryEntries,deskSettings,frontDeskRules,arrivalTaxQuote,taxSettings} from '../src/demo-store.js';
import {quoteRateStay,activeDefaultPlan,createRateDisplayReader} from '../src/rates.js';
import {countryOptions,languageOptions} from './guest-locales.js';
import { stayDays, validStayAmount } from '../src/reservations.js';
import { InventoryConflict, overlaps as inventoryOverlaps } from '../src/inventory.js';
import { withOverdueHolds, inventoryBusinessDate } from '../src/rate-availability.js';
import { saleResources, typeName } from '../src/catalog.js';
export const reservationWords={
 zh:{hourly:'钟点房',duplicate_channel:'同一门店和渠道已存在此渠道订单号，请查看已有订单。',newReservation:'新增订单',basicInfo:'基本信息',individual:'散客预订',company:'企业预订',companyName:'企业名称（不自动挂账）',stays:'住宿项目',batchRooms:'批量选房',batchQuantity:'添加数量',batchStage:'加入草稿',batchAssign:'加入草稿并自动分房',addStay:'添加房间／床位',removeStay:'删除此住宿项',adults:'成人',children:'儿童',infants:'婴儿',occupants:'入住人',occupantName:'入住人姓名',manualRates:'手工逐夜报价',ratePlanPending:'价格计划模块待实现；此处保存手工订单价格，不从OTA取价。',dailyRates:'每日房价',arrivalTime:'计划入住时间',departureTime:'计划离店时间',addExtra:'添加住宿附加费／优惠',feeItem:'附加费',discount:'优惠',itemName:'项目名称',quantity:'数量',unitAmount:'单价（MYR）',extraNote:'仅住宿附加费与优惠，不做餐饮挂账或现金支出。当前费用归属入住日。',reminders:'内部提醒记录',reminderNote:'只保存内部提醒，不发送通知；自动提醒队列尚未实现。',addReminder:'添加提醒',reminderText:'提醒内容',reminderTime:'提醒日期时间（马来西亚）',autoAssign:'提交时自动分房',submitReservation:'提交预订',directCheckin:'直接入住',reservation_input:'请检查订单字段、日期时间、公司名称及提醒。',occupancy:'入住人数超过房型上限，或入住人的性别与分区不符。婴儿暂计入人数上限。',occupant_names:'直接入住前请填写每位入住人的姓名。',rates:'逐夜房价必须覆盖每一晚且不能重复。',reservationTotal:'订单金额',reservationSaved:'主订单已保存；各住宿项可分别入住、收付和退房。',reservationDetails:'主订单概览',backReservation:'返回主订单',groupExplanation:'相同编号的床位要求同一物理宿舍；不会因此合并账务。',attachmentsPending:'附件上传尚未实现，不会将草稿图片公开上传。',discardDraft:'放弃尚未保存的订单草稿？',draftOpen:'请先保存或关闭订单草稿再切换酒店。',selectUnit:'房号／床号（可不指定）',reservationNo:'主订单号',manualSourceNote:'渠道仅为手工来源分类；OTA、支付和门锁均未连接。',create_reservation:'新建多房订单',guestCount:'入住人数',roomCharge:'房费',extraCharge:'附加费／优惠',partialState:'各房独立状态',plannedTimeNote:'过夜住宿按晚计费；钟点房请选上方「钟点房」。操作日期为独立测试工具。'},
 en:{hourly:'Hourly',duplicate_channel:'This channel reference already exists in this property. Open the existing reservation.',newReservation:'New reservation',basicInfo:'Basic information',individual:'Individual',company:'Company',companyName:'Company name (no automatic credit)',stays:'Accommodation',batchRooms:'Add units in bulk',batchQuantity:'Units to add',batchStage:'Add to draft',batchAssign:'Add and auto-assign on submission',addStay:'Add room / bed',removeStay:'Remove stay',adults:'Adults',children:'Children',infants:'Infants',occupants:'Occupants',occupantName:'Occupant name',manualRates:'Manual nightly quote',ratePlanPending:'Rate plans are pending. These are manual order prices, not OTA rates.',dailyRates:'Nightly rates',arrivalTime:'Planned arrival time',departureTime:'Planned departure time',addExtra:'Add accommodation fee / discount',feeItem:'Extra charge',discount:'Discount',itemName:'Item name',quantity:'Quantity',unitAmount:'Unit price (MYR)',extraNote:'Accommodation fees and discounts only; no restaurant charges or cash expenses. Assigned to arrival date.',reminders:'Internal reminders',reminderNote:'Internal notes only. No notification is sent; scheduling is pending.',addReminder:'Add reminder',reminderText:'Reminder text',reminderTime:'Reminder date / time (Malaysia)',autoAssign:'Assign rooms on submission',submitReservation:'Reserve',directCheckin:'Check in now',reservation_input:'Check reservation fields, date/time, company and reminders.',occupancy:'Guest count exceeds capacity or occupant gender conflicts with the zone. Infants count toward capacity.',occupant_names:'Enter every occupant name before check-in.',rates:'Nightly prices must cover every night once.',reservationTotal:'Reservation total',reservationSaved:'Parent saved. Each stay can be checked in, paid and checked out independently.',reservationDetails:'Reservation overview',backReservation:'Back to reservation',groupExplanation:'Matching bed group IDs require the same dorm. They do not combine payment records.',attachmentsPending:'Attachment upload is not implemented. Draft images are not uploaded publicly.',discardDraft:'Discard the unsaved reservation?',draftOpen:'Save or close the reservation draft before switching property.',selectUnit:'Room / bed (optional)',reservationNo:'Reservation ID',manualSourceNote:'Manual source classification only. No OTA, payment or lock connection.',create_reservation:'Create multi-unit reservation',guestCount:'Occupants',roomCharge:'Room charges',extraCharge:'Extras / discounts',partialState:'Independent stay states',plannedTimeNote:'Inventory is nightly. Times are planned information, not hourly booking. Check-in uses the simulated business date .'},
 ms:{hourly:'Mengikut jam',duplicate_channel:'Rujukan saluran ini sudah wujud di hartanah ini. Buka tempahan sedia ada.',newReservation:'Tempahan baharu',basicInfo:'Maklumat asas',individual:'Individu',company:'Syarikat',companyName:'Nama syarikat (tiada kredit automatik)',stays:'Penginapan',batchRooms:'Tambah unit pukal',batchQuantity:'Unit ditambah',batchStage:'Tambah ke draf',batchAssign:'Tambah dan tetapkan semasa hantar',addStay:'Tambah bilik / katil',removeStay:'Buang penginapan',adults:'Dewasa',children:'Kanak-kanak',infants:'Bayi',occupants:'Penghuni',occupantName:'Nama penghuni',manualRates:'Harga semalam manual',ratePlanPending:'Pelan kadar belum dilaksanakan. Harga pesanan manual, bukan kadar OTA.',dailyRates:'Kadar setiap malam',arrivalTime:'Masa ketibaan dirancang',departureTime:'Masa berlepas dirancang',addExtra:'Tambah caj penginapan / diskaun',feeItem:'Caj tambahan',discount:'Diskaun',itemName:'Nama item',quantity:'Kuantiti',unitAmount:'Harga unit (MYR)',extraNote:'Caj penginapan dan diskaun sahaja; tiada caj restoran atau perbelanjaan tunai. Mengikut tarikh ketibaan.',reminders:'Peringatan dalaman',reminderNote:'Nota dalaman sahaja. Tiada pemberitahuan dihantar; penjadualan belum dilaksanakan.',addReminder:'Tambah peringatan',reminderText:'Teks peringatan',reminderTime:'Tarikh / masa peringatan (Malaysia)',autoAssign:'Tetapkan bilik semasa hantar',submitReservation:'Tempah',directCheckin:'Daftar masuk sekarang',reservation_input:'Semak medan, tarikh/masa, syarikat dan peringatan.',occupancy:'Bilangan penghuni melebihi had atau jantina tidak sepadan dengan zon. Bayi dikira dalam kapasiti.',occupant_names:'Isi nama setiap penghuni sebelum daftar masuk.',rates:'Harga mesti meliputi setiap malam sekali.',reservationTotal:'Jumlah tempahan',reservationSaved:'Tempahan induk disimpan. Setiap penginapan boleh diurus secara berasingan.',reservationDetails:'Gambaran tempahan',backReservation:'Kembali ke tempahan',groupExplanation:'ID kumpulan katil yang sama memerlukan asrama sama. Rekod bayaran tidak digabung.',attachmentsPending:'Muat naik lampiran belum dilaksanakan. Imej draf tidak dimuat naik secara awam.',discardDraft:'Buang draf tempahan belum disimpan?',draftOpen:'Simpan atau tutup draf sebelum menukar hartanah.',selectUnit:'Bilik / katil (pilihan)',reservationNo:'ID tempahan',manualSourceNote:'Klasifikasi sumber manual sahaja. Tiada OTA, bayaran atau kunci disambung.',create_reservation:'Cipta tempahan berbilang unit',guestCount:'Penghuni',roomCharge:'Caj bilik',extraCharge:'Caj / diskaun',partialState:'Status penginapan berasingan',plannedTimeNote:'Inventori mengikut malam. Masa hanya maklumat perancangan, bukan tempahan mengikut jam. Daftar masuk menggunakan tarikh operasi simulasi.'}
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const minor=value=>{if(!/^\d+(\.\d{1,2})?$/.test(String(value)))throw new Error('amountError');const [a,b='']=String(value).split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n>100000000)throw new Error('amountError');return n;};
Object.assign(reservationWords.zh,{rate_meal_unavailable:'含餐项目已停用或不存在。请联系管理员核实餐食设置后再试。',planReview:'含餐或取消政策已变动，本次未保存。请核对新条款后再提交。',planUnavailable:'已不可用，请重选',planMeals:'每晚含餐',planGuest:'每位客人',planUnit:'每个住宿项',planNoMeals:'不含餐'});
Object.assign(reservationWords.en,{rate_meal_unavailable:'An included meal is inactive or missing. Ask an administrator to check the meal settings before retrying.',planReview:'Meals or cancellation terms changed. Nothing saved. Review the new terms before submitting again.',planUnavailable:'Unavailable, select another option',planMeals:'Meals per night',planGuest:'per guest',planUnit:'per unit',planNoMeals:'No meals included'});
Object.assign(reservationWords.ms,{rate_meal_unavailable:'Hidangan dalam pelan tidak aktif atau tiada. Sila minta pentadbir menyemak tetapan makanan sebelum mencuba lagi.',planReview:'Hidangan atau dasar pembatalan berubah. Tempahan belum disimpan. Semak syarat baharu sebelum menghantar semula.',planUnavailable:'Tidak tersedia, pilih semula',planMeals:'Hidangan setiap malam',planGuest:'setiap tetamu',planUnit:'setiap unit',planNoMeals:'Tanpa hidangan'});

export function ratePolicyText(policy,rateLabel){
  const p=policy||{kind:'manual'};
  if(p.kind==='manual')return rateLabel('取消费用由前台人工核定。','The front desk sets the cancellation fee.','Kaunter menetapkan caj pembatalan.');
  if(p.kind==='free')return rateLabel('随时免费取消。','Free cancellation at any time.','Pembatalan percuma pada bila-bila masa.');
  if(p.kind==='nonrefundable')return rateLabel('不可退款。','Non-refundable.','Bayaran tidak dikembalikan.');
  const first=p.kind==='flexible'&&p.basis==='firstNight',pct=p.percent/100+'%';
  const fee=rateLabel((first?'首晚房费':'总房费')+'的 '+pct,pct+' of '+(first?'first night charges':'total room charges'),pct+' daripada '+(first?'caj malam pertama':'jumlah caj bilik'));
  if(p.kind==='partial')return rateLabel('取消收取'+fee+'。','Cancellation fee of '+fee+'.','Caj pembatalan sebanyak '+fee+'.');
  const deadline=p.time+' MYT';
  const day=p.days===0?rateLabel('入住当天','on arrival day','pada hari ketibaan'):rateLabel('入住前 '+p.days+' 天',p.days+(p.days===1?' day':' days')+' before arrival',p.days+' hari sebelum ketibaan');
  return rateLabel(day+' '+deadline+' 前免费取消，到时起收取'+fee+'。','Free cancellation until '+deadline+' '+day+', then '+fee+'.','Pembatalan percuma sehingga '+deadline+' '+day+', kemudian '+fee+'.');
}

export function rateTerms(state,propertyId,quote,lang){
  const words=reservationWords[lang]||reservationWords.en;
  const items=quote.planInclusions?.length?directoryEntries(state,propertyId,'meal'):[];
  let unavailable=false;
  const meals=(quote.planInclusions||[]).map(i=>{
    const item=items.find(m=>m.entryId===i.mealId);
    if(!item||item.active===false)unavailable=true;
    return (quote.planMealNames?.[i.mealId]||item?.name||'—')+' × '+i.quantity+' '+(i.per==='guest'?words.planGuest:words.planUnit);
  });
  const policy=ratePolicyText(quote.cancellationPolicy,(zh,en,ms)=>({zh,en,ms}[lang]||en));
  const text=(meals.length?words.planMeals+' · '+meals.join(' / '):words.planNoMeals)+' · '+policy;
  return {unavailable,text};
}

// Same net amount checked by prepareStay, in sen. Neither sibling stays
// nor tax posted separately during direct check-in belong to this limit.
reservationWords.zh.stayAmountLimit='每个住宿项的房费加附加费、减优惠后须在 MYR 0 至 1,000,000 之间。请核对金额。';
reservationWords.en.stayAmountLimit='Check the amounts. Each stay must total MYR 0 to 1,000,000 after extra charges and discounts.';
reservationWords.ms.stayAmountLimit='Semak jumlah setiap penginapan. Selepas caj tambahan dan diskaun, jumlahnya perlu antara MYR 0 hingga 1,000,000.';
const outsideStayLimit=net=>!validStayAmount(net);
function stayAmounts(stay){
  const charge=stay.nightlyRates.reduce((n,r)=>n+r.amount,0);
  const extras=stay.extraCharges.reduce((n,r)=>n+(r.kind==='charge'?1:-1)*r.quantity*r.unitAmount,0);
  return {charge,extras,invalid:outsideStayLimit(charge+extras)};
}
export function composerCommand(draft,mode) {
  return {type:'create_reservation',bookingKind:draft.bookingKind,companyName:draft.companyName,guest:draft.guest,email:draft.email,phone:draft.phone,country:draft.country,guestLanguage:draft.guestLanguage,source:draft.source,channelOrderId:draft.channelOrderId,collection:draft.collection||'hotel',notes:draft.notes,color:draft.color,mode,autoAssign:draft.autoAssign,
    reminders:draft.reminders.map(r=>({...r})),stays:draft.stays.map(r=>({... (r.ratePlanCode?{ratePlanCode:r.ratePlanCode}:{}),productId:r.productId,roomTypeId:r.roomTypeId,gender:r.gender,resourceId:r.resourceId,start:r.start,end:r.end,arrivalTime:r.arrivalTime,departureTime:r.departureTime,adults:r.adults,children:r.children,infants:r.infants,occupants:r.occupants,group:r.group,nightly:minor(r.nightly),nightlyRates:stayDays(r.start,r.end).map(date=>({date,amount:minor(r.rates[date]??r.nightly)})),extraCharges:r.extraCharges.map(c=>({...c,unitAmount:minor(c.unitAmount)}))}))};
}
export function createStayDraft({day,end,type,resource}={}) {
  end??=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  stayDays(day,end);
  return {roomTypeId:type?.id||'',productId:type?.productId||'room',gender:type?.gender||'any',resourceId:resource?.id||'',start:day,end:end,arrivalTime:'15:00',departureTime:'12:00',adults:1,children:0,infants:0,occupants:[{name:'',gender:type?.gender||'any'}],nightly:type?.defaultRatePlanCode?String((type.defaultAmount||0)/100):'0',ratePlanCode:type?.defaultRatePlanCode||'',rates:{},extraCharges:[],group:''};
}
Object.assign(reservationWords.zh,{
  itemAdd:'添加项目',itemRemove:'移除项目',itemClear:'清空',itemNoColor:'无特殊色',
  itemInvalid:'请输入项目名称、1 至 100 的整数数量和有效单价。单价为 0 至 1,000,000，最多两位小数。',
  reminderInvalid:'请填写有效的提醒日期时间以及 1 至 200 字的提醒内容。',
  policy_input:'所选价格计划的取消政策无效。请核对政策或选择其他价格计划。',
  rate_input:'价格计划中的价格或限制无效。请核对日期和价格计划。',rate_parent:'基础价格计划已失效或不适用于此房型。请选择其他价格计划。',
  rate_cell_conflict:'同日有多条房价记录，请先核对房型、计划和日期。',dailyConflict:'价格待核',
  dailyAdvanced:'高级模式',dailyWeekday:'星期',dailyDate:'日期',dailyLatest:'最新房价',dailyOrder:'订单房价',
  dailyTotal:'总房费',dailyClosed:'停售',dailyDone:'完成',
  dailyDefault:'最新房价参考 JOVIAN 房型默认计划，不改变手工报价',
  dailySelected:'最新房价参考 JOVIAN 所选计划。计划价只读，提交时按计划计价',
  dailyNoPlan:'JOVIAN 暂无适用的参考价格计划。',
  dailyBaseInvalid:'请先填写有效的统一每晚价，再进入高级模式。金额为 0 至 1,000,000，最多两位小数。',
  dailyInvalid:'请填写每晚房价。金额为 0 至 1,000,000，最多两位小数。'
});
Object.assign(reservationWords.en,{
  itemAdd:'Add item',itemRemove:'Remove item',itemClear:'Clear',itemNoColor:'No colour',
  itemInvalid:'Enter a name, a whole quantity of 1 to 100 and a unit price of 0 to 1,000,000 with up to two decimal places.',
  reminderInvalid:'Enter a valid reminder date and time and a message of 1 to 200 characters.',
  policy_input:'The selected rate plan has an invalid cancellation policy. Check the policy or select another plan.',
  rate_input:'Invalid rate or restriction. Check the dates and rate plan.',rate_parent:'The base rate plan is unavailable for this room type. Choose another plan.',
  rate_cell_conflict:'More than one rate for the same day. Check the room type, plan and date.',dailyConflict:'Check rate',
  dailyAdvanced:'Advanced mode',dailyWeekday:'Day',dailyDate:'Date',dailyLatest:'Latest rate',dailyOrder:'Order rate',
  dailyTotal:'Total room charge',dailyClosed:'Closed',dailyDone:'Done',
  dailyDefault:'The default JOVIAN room type plan is shown for reference. Manual rates stay unchanged',
  dailySelected:'Reference rates follow the selected JOVIAN plan. Rates are read-only and quoted on submission',
  dailyNoPlan:'No matching JOVIAN plan is available for comparison.',
  dailyBaseInvalid:'Before opening advanced mode, enter a base nightly rate from 0 to 1,000,000 with up to two decimal places.',
  dailyInvalid:'Enter a rate from 0 to 1,000,000 for each night, with up to two decimal places.'
});
Object.assign(reservationWords.ms,{
  itemAdd:'Tambah item',itemRemove:'Buang item',itemClear:'Kosongkan',itemNoColor:'Tiada warna',
  itemInvalid:'Masukkan nama item, kuantiti bulat 1 hingga 100 dan harga unit 0 hingga 1,000,000 dengan maksimum dua tempat perpuluhan.',
  reminderInvalid:'Masukkan tarikh dan masa yang sah serta teks peringatan sepanjang 1 hingga 200 aksara.',
  policy_input:'Polisi pembatalan pelan kadar ini tidak sah. Semak polisi atau pilih pelan lain.',
  rate_input:'Kadar atau sekatan tidak sah. Semak tarikh dan pelan kadar.',rate_parent:'Pelan kadar asas tidak tersedia untuk jenis bilik ini. Pilih pelan lain.',
  rate_cell_conflict:'Lebih daripada satu kadar pada tarikh yang sama. Semak jenis bilik, pelan dan tarikh.',dailyConflict:'Semak kadar',
  dailyAdvanced:'Mod lanjutan',dailyWeekday:'Hari',dailyDate:'Tarikh',dailyLatest:'Kadar terkini',dailyOrder:'Kadar tempahan',
  dailyTotal:'Jumlah caj bilik',dailyClosed:'Jualan ditutup',dailyDone:'Selesai',
  dailyDefault:'Pelan lalai jenis bilik JOVIAN dipaparkan sebagai rujukan. Kadar manual kekal',
  dailySelected:'Kadar rujukan mengikut pelan JOVIAN yang dipilih. Kadar hanya boleh dibaca dan dikira semasa penghantaran',
  dailyNoPlan:'Tiada pelan JOVIAN yang sesuai untuk perbandingan.',
  dailyBaseInvalid:'Sebelum membuka mod lanjutan, masukkan kadar asas semalam dari 0 hingga 1,000,000 dengan maksimum dua tempat perpuluhan.',
  dailyInvalid:'Masukkan kadar 0 hingga 1,000,000 bagi setiap malam dengan maksimum dua tempat perpuluhan.'
});

// Same reference as the JOVIAN rate calendar. This is a comparison, never
// a fallback price for the order. Only an explicit valid mapping is used.
export function dailyPriceReference(state,propertyId,row) {
  const type=state.roomTypes.find(r=>r.propertyId===propertyId&&r.id===row.roomTypeId);
  const plan=row.ratePlanCode?type&&(state.ratePlans||[]).find(p=>p.propertyId===propertyId&&
    p.code===row.ratePlanCode&&!p.archived&&Array.isArray(p.roomTypeIds)&&p.roomTypeIds.includes(type.id)):activeDefaultPlan(state,propertyId,type);
  const read=plan&&createRateDisplayReader(state,propertyId,c=>c.roomTypeId===type.id&&c.planCode===plan.code);
  const prices=stayDays(row.start,row.end).map(date=>{
    const cell=read?.(plan.code,type.id,date);
    if(cell?.status==='conflict'||cell?.status==='invalid')return {date,closed:false,[cell.status]:true,amount:null};
    return {date,closed:cell?.sale==='closed',amount:cell?.amount??null};
  });
  return {planName:plan?.name||plan?.code||'',prices};
}
Object.assign(reservationWords.zh,{
  bulkMultiple:'多房型',bulkSingle:'单房型',bulkRemaining:'试排后余量',bulkSubtotal:'小计',
  bulkRequote:'逐夜房价已变动，尚未加入草稿。请核对新价格后再次添加。',
  bulkPriceRequired:'请选择价格计划或填写每晚房价。免费住宿请明确输入 0。',
  bulkRestored:'批量选房与上次预览不一致，尚未加入草稿。请核对日期、房型、数量与价格后再次添加。',
  bulkLimit:'加上已有住宿项，每单最多 30 项。',bulkStock:'无法为整批安排连续空房，请核对到离日期、时间、房型和数量。',
  bulkHint:'余量按现有草稿和本次选择试排，显示全程空闲的房间或床位。共享房间的选项不能相加。加入草稿不会占用库存。'
});
Object.assign(reservationWords.en,{
  bulkMultiple:'Multiple room types',bulkSingle:'Single room type',bulkRemaining:'After selection',bulkSubtotal:'Subtotal',
  bulkRequote:'Nightly rates changed. No rooms were added. Review the new rates and add again.',
  bulkPriceRequired:'Choose a rate plan or enter the nightly rate. Enter 0 for a free stay.',
  bulkRestored:'The selection differs from the last preview. No rooms were added. Check dates, room types, quantities and prices before adding again.',
  bulkLimit:'A reservation can have up to 30 stays including the existing draft.',bulkStock:'Cannot allocate all stays continuously. Check dates, times, room types and quantities.',
  bulkHint:'Counts show rooms or beds free for the entire stay after a trial allocation of this draft and selection. Shared options overlap. Drafts do not hold inventory.'
});
Object.assign(reservationWords.ms,{
  bulkMultiple:'Pelbagai jenis bilik',bulkSingle:'Satu jenis bilik',bulkRemaining:'Baki selepas pilihan',bulkSubtotal:'Subjumlah',
  bulkRequote:'Kadar semalam berubah. Tiada bilik ditambah. Semak kadar baharu dan tambah semula.',
  bulkPriceRequired:'Pilih pelan kadar atau masukkan kadar semalam. Masukkan 0 untuk penginapan percuma.',
  bulkRestored:'Pilihan berbeza daripada pratonton terakhir. Tiada bilik ditambah. Semak tarikh, jenis bilik, kuantiti dan harga sebelum menambah semula.',
  bulkLimit:'Had 30 penginapan bagi setiap tempahan termasuk draf sedia ada.',bulkStock:'Semua penginapan tidak dapat ditempatkan secara berterusan. Semak tarikh, masa, jenis bilik dan kuantiti.',
  bulkHint:'Baki menunjukkan bilik atau katil yang kosong sepanjang penginapan selepas simulasi draf dan pilihan ini. Pilihan berkongsi ruang boleh bertindih. Draf tidak menempah inventori.'
});

// A provisional plan includes unassigned draft rows. It cannot hold capacity,
// assign actual rooms or give independent quotas for overlapping suites.
export function bulkTypePreview(state,propertyId,stays,start,end,{arrivalTime,departureTime,workDay}={}){
  stayDays(start,end);
  const here=row=>row.propertyId===propertyId;
  const roomTypes=state.roomTypes.filter(here),resources=state.resources.filter(here),blocks=state.blocks.filter(here);
  const types=new Map(roomTypes.map(t=>[t.id,t]));
  const orders=state.orders.filter(here).map(({id,propertyId,productId,roomTypeId,gender,start,end,resourceId,
    arrivalTime,departureTime,status,inventoryStatus,roomSegments,group,hourly})=>({id,propertyId,productId,roomTypeId,
    gender,start,end,resourceId,arrivalTime,departureTime,status,inventoryStatus,roomSegments,group,hourly}));
  const owners=new Map(orders.map(o=>[o.id,o]));
  let seq=0;
  for(const stay of stays){
    stayDays(stay.start,stay.end);
    const {productId,roomTypeId,gender,start,end,resourceId,group,arrivalTime,departureTime}=stay;
    const type=types.get(roomTypeId);
    if(!type||type.productId!==productId||type.gender&&type.gender!=='any'&&type.gender!==gender)throw Error('scope');
    let id;
    do{id='bulk-preview-'+(++seq);}while(owners.has(id));
    const order={id,propertyId,productId,roomTypeId,gender,start,end,resourceId,group,arrivalTime,departureTime,status:'confirmed'};
    orders.push(order);
    owners.set(id,order);
  }
  const scoped={resources,roomTypes,blocks,orders,physicalRooms:(state.physicalRooms||[]).filter(here),
    sharedRoomPlans:state.sharedRoomPlans?.filter(here),
    sharedOccupancy:(state.sharedOccupancy||[]).filter(here)};
  const proposed=orders.slice(orders.length-stays.length);
  const day=inventoryBusinessDate(state,propertyId,workDay);
  const measure=roomTypeId=>{
    const trial=withOverdueHolds(scoped,propertyId,proposed,day,{start,end,roomTypeId});
    const plan=preview(trial,propertyId);
    return freeAfterPlan(plan,trial.blocks);
  };
  function freeAfterPlan(plan,blocks){
    const busy=new Set(),interval={start,end,arrivalTime,departureTime};
    for(const slot of [...plan,...blocks]){
      // The planner returns allocation dates. Only the outer edges of a
      // segmented stay carry a clock. Anonymous holds keep their own times.
      const owner=owners.get(slot.demandId);
      const occupied=owner&&!slot.hourly?{...slot,
        arrivalTime:slot.start===owner.start?owner.arrivalTime:undefined,
        departureTime:slot.end===owner.end?owner.departureTime:undefined}:slot;
      if(inventoryOverlaps(occupied,interval))for(const atom of slot.atoms)busy.add(atom);
    }
    const counts=new Map();
    for(const r of saleResources(scoped,propertyId)){
      const type=types.get(r.roomTypeId);
      if(!type||r.productId!==type.productId||r.gender&&r.gender!=='any'&&r.gender!==type.gender)continue;
      if(!counts.has(type.id))counts.set(type.id,0);
      if(!r.atoms.some(a=>busy.has(a)))counts.set(type.id,counts.get(type.id)+1);
    }
    return counts;
  }
  try{return measure();}catch(e){
    if(!(e instanceof InventoryConflict))throw e;
    // If existing floating demand cannot be re-housed next to a late
    // departure, still offer independent types. First verify the draft itself.
    const base=withOverdueHolds(scoped,propertyId,proposed,day);
    preview(base,propertyId);
    const counts=new Map();
    for(const t of roomTypes){
      if(t.archived)continue;
      try{counts.set(t.id,measure(t.id).get(t.id)??0);}
      catch(err){if(!(err instanceof InventoryConflict))throw err;counts.set(t.id,0);}
    }
    return counts;
  }
}

export function createComposer({getState,getProperty,getLanguage,businessDate,t,can,commit,currency,onSaved,sources}) {
  const dialog=document.createElement('dialog');dialog.id='reservation-dialog';document.body.append(dialog);
  let draft=null,dirty=false,saving=false,dailyEditor=null,itemEditor=null;
  // Remember what the desk actually saw. A notification refresh may replace
  // the store while this dialog remains open. Contact edits must not silently
  // reprice the subtotal under unchanged nightly inputs.
  const shownPlans=new Map();
  // An autofill or tab restore can replace values without input/change events.
  // A later edit acknowledges only that control, never the entire form.
  const seenValues=new WeakMap();
  const controlValue=el=>el.type==='checkbox'?el.checked:el.value;
  const acknowledge=el=>seenValues.set(el,controlValue(el));
  // Chromium can dispatch a delayed change on blur after restoring a different
  // value. Only the input event described the edit the clerk actually saw.
  // Leave an unmatched change for the normal review step. Standalone change
  // events (e.g. native date pickers) remain valid.
  const pendingEdits=new WeakMap();
  function changedOnBlur(event){
    const field=event.target;
    if(event.type==='input')pendingEdits.set(field,controlValue(field));
    if(event.type!=='change')return false;
    const mismatch=pendingEdits.has(field)&&pendingEdits.get(field)!==controlValue(field);
    pendingEdits.delete(field);
    return mismatch;
  }
  const restoredMessage={
      zh:'表单已恢复，本次未保存。请核对日期、房间和金额后再提交。',
      en:'Form values were restored. Nothing saved. Review dates, rooms and amounts before submitting again.',
      ms:'Nilai borang dipulihkan. Tiada tempahan disimpan. Semak tarikh, bilik dan jumlah sebelum menghantar semula.'
  };
  function reviewRestored(fields){
    const changed=fields.filter(el=>seenValues.get(el)!==controlValue(el));
    if(!changed.length)return false;
    // Never silently replace a choice that also determines other controls,
    // such as a room type, a price plan, occupants or explicit daily prices.
    const reset=changed.some(el=>{
      const key=el.dataset.field;
      if(el.readOnly||['roomTypeId','ratePlanCode','adults','children','infants'].includes(key))return true;
      if(key==='nightly'){
        const row=draft.stays[Number(el.closest('[data-row]').dataset.row)];
        return Object.keys(row.rates).length>0;
      }
      return false;
    });
    if(!reset){
      // Capture all values before the base price can refresh its nightly inputs.
      const edits=changed.map(el=>[el,controlValue(el)]);
      for(const [el,value] of edits){
        if(el.type==='checkbox')el.checked=value;
        else el.value=value;
        capture({target:el},false,true);
      }
    }
    render();
    const messages=reset?{
      zh:'表单与草稿不一致，本次未保存。已恢复原草稿，请重新选择房间、人数和价格后再提交。',
      en:'Form values changed. Nothing saved. The prior draft was restored. Reselect the room, occupancy and rate before submitting.',
      ms:'Nilai borang berubah. Tiada tempahan disimpan. Draf asal dipulihkan. Pilih semula bilik, bilangan tetamu dan kadar sebelum menghantar.'
    }:restoredMessage;
    dialog.querySelector('#reservation-error').textContent=messages[getLanguage()]||messages.en;
    return true;
  }
  let shownTaxState;
  const arrivalWords=()=>({
    zh:{tax:'旅游税',total:'直接入住合计',country:'直接入住前请填写国籍，以核对旅游税。仍可提交预订。',platform:'平台已代收',exempt:'免收',
      review:'旅游税设置已变动，本次未保存。请核对入住金额后再提交。'},
    en:{tax:'Tourism tax',total:'Direct check-in total',country:'Enter nationality to check tourism tax before direct check-in. You can still reserve.',platform:'Collected by platform',exempt:'Exempt',
      review:'Tourism tax settings changed. Nothing saved. Review the check-in total before submitting again.'},
    ms:{tax:'Cukai pelancongan',total:'Jumlah daftar masuk terus',country:'Isi kewarganegaraan untuk semak cukai pelancongan sebelum daftar masuk. Tempahan masih boleh dibuat.',platform:'Dikutip platform',exempt:'Dikecualikan',
      review:'Tetapan cukai pelancongan berubah. Tiada tempahan disimpan. Semak jumlah daftar masuk sebelum menghantar semula.'}
  })[getLanguage()];
  function arrivalPreview(state,c){
    const quotes=c.stays.map(({start,end})=>arrivalTaxQuote(state,{
      propertyId:getProperty(),country:c.country,source:c.source,start,end
    }));
    return {status:quotes[0]?.status,amount:quotes.reduce((n,q)=>n+q.amount,0)};
  }
  const reviewRate=()=>({
    zh:'房价已变动，本次未保存。请核对最新报价后再提交。',
    en:'Rates changed. Nothing saved. Review the updated prices before submitting again.',
    ms:'Kadar berubah. Tiada tempahan disimpan. Semak harga terkini sebelum menghantar semula.'
  })[getLanguage()]||t('stale_revision');
  const sourceOptions=()=>typeof sources==='function'?sources():sources;
  const types=()=>{
    const state=getState(),pid=getProperty();
    const ids=new Set(saleResources(state,pid).map(r=>r.roomTypeId));
    return state.roomTypes.filter(t=>t.propertyId===pid&&ids.has(t.id));
  };
  const newStay=(day,resource,end)=>{
    const type=types().find(t=>t.id===resource?.roomTypeId)||types()[0];
    const plan=activeDefaultPlan(getState(),getProperty(),type);
    const times=deskSettings(getState(),getProperty()).frontdesk?.values||{};
    // Keep the operator's manual input separate from the plan quote. A new
    // manual price starts empty even when a plan supplies a displayed amount.
    const draftStay={...createStayDraft({day,end,resource,type}),ratePlanCode:plan?.code||'',nightly:''};
    if(times.checkinTime)draftStay.arrivalTime=times.checkinTime;
    if(times.checkoutTime)draftStay.departureTime=times.checkoutTime;
    return draftStay;
  };
  const input=(field,label,value='',extra='')=>`<label>${t(label)}<input data-field="${field}" value="${esc(value)}" ${extra}></label>`;
  const option=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
  const planOptions=(typeId,selected)=>{
    const available=(getState().ratePlans||[]).filter(p=>p.propertyId===getProperty()&&!p.archived&&Array.isArray(p.roomTypeIds)&&p.roomTypeIds.includes(typeId));
    // Preserve the actual choice. Showing "manual" for a no-longer-valid plan
    // leaves a read-only row with no way to explicitly choose the manual rate.
    const missing=selected&&!available.some(p=>p.code===selected);
    return option('',t('manualRates'),selected)+(missing?
      `<option value="${esc(selected)}" disabled selected>${esc(selected)} · ${esc(t('planUnavailable'))}</option>`:'')+
      available.map(p=>option(p.code,p.name+' · '+p.code,selected)).join('');
  };
  // Retain any manual edits in the draft while a plan is selected. The server still
  // quotes the plan on submit, using the same function as this preview.
  function quotedRow(row) {
    if(!row.ratePlanCode)return row;
    const quote=quoteRateStay(getState(),getProperty(),row);
    const terms=rateTerms(getState(),getProperty(),quote,getLanguage());
    return {...row,terms:terms.text,termsKey:JSON.stringify([quote.planInclusions,quote.cancellationPolicy,terms.text]),
      nightly:(quote.nightly/100).toFixed(2),
      rates:Object.fromEntries(quote.nightlyRates.map(r=>[r.date,(r.amount/100).toFixed(2)]))};
  }
  // Price a copy for both preview and submission. A blank manual field should
  // survive switching plans, without invalidating the selected plan's prices.
  function displayedStay(row){
    if(!row.ratePlanCode)return row;
    const shown=shownPlans.get(row);
    if(!shown)throw Error('rate_missing');
    return {...row,nightly:shown.nightly,rates:shown.rates};
  }
  function pricedCommand(mode,verify=false){
    if(verify){
      // An unavailable plan invalidates its own preview only. Never adopt an
      // unrelated stay's new quote while asking the clerk to replace this one.
      let pricesChanged=false,termsChanged=false;
      for(const row of draft.stays){
        if(!row.ratePlanCode)continue;
        const shown=shownPlans.get(row);
        let latest;
        try{latest=quotedRow(row);}catch(error){shownPlans.delete(row);throw error;}
        if(!shown||shown.ratePlanCode!==latest.ratePlanCode||
          JSON.stringify(shown.rates)!==JSON.stringify(latest.rates))pricesChanged=true;
        if(shown&&shown.termsKey!==latest.termsKey)termsChanged=true;
      }
      if(pricesChanged)throw Error(termsChanged?'priceAndTerms':'quote_changed');
      if(termsChanged)throw Error('planReview');
    }
    const stays=draft.stays.map(displayedStay);
    const command=composerCommand({...draft,stays},mode);
    if(verify&&command.stays.some(r=>stayAmounts(r).invalid))throw Error('stayAmountLimit');
    if(verify&&mode==='checkin'){
      const shown=arrivalPreview(shownTaxState,command),latest=arrivalPreview(getState(),command);
      if(shown.status!==latest.status||shown.amount!==latest.amount)throw Error('arrival_changed');
      if(latest.status==='unknown')throw Error('tourism_country');
    }
    return command;
  }
  function warnStayLimit(target,positions){
    const note=document.createElement('span');
    note.className='error';
    note.setAttribute('role','alert');
    if(positions)note.dataset.stayLimit=positions.join(',');
    else note.dataset.bulkStayLimit='';
    note.textContent=' · '+(positions?t('stayInfo')+' '+positions.join(', ')+' · ':'')+t('stayAmountLimit');
    target.append(note);
  }
  function blockSubmission(button,blocked){
    if(button.dataset.preBulkDisabled!==undefined)button.dataset.preBulkDisabled=String(blocked);
    else button.disabled=blocked;
  }
  const updateTotals=()=>{
    const total=dialog.querySelector('#reservation-total');
    const subtotals=dialog.querySelectorAll('[data-stay-charge]');
    subtotals.forEach(node=>node.textContent='—');
    try{
      const c=pricedCommand('reserve');
      const invalid=[];
      let room=0,extras=0;
      for(const [i,r] of c.stays.entries()){
        const {charge,extras:extra,invalid:outOfRange}=stayAmounts(r);
        if(outOfRange)invalid.push(i+1);
        subtotals[i].textContent=currency(charge);
        room+=charge;
        extras+=extra;
      }
      total.textContent=`${t('reservationTotal')}: ${currency(room+extras)} · ${t('roomCharge')}: ${currency(room)} · ${t('extraCharge')}: ${currency(extras)}`;
      const blocked=invalid.length>0||!can('create_reservation');
      blockSubmission(dialog.querySelector('button[value="reserve"]'),blocked);
      const direct=dialog.querySelector('button[value="checkin"]');
      if(!direct.hidden&&can('checkin')){
        const {status,amount}=arrivalPreview(shownTaxState,c);
        blockSubmission(direct,blocked||status==='unknown');
        if(status){
          const note=document.createElement('span'),words=arrivalWords();
          note.dataset.directQuote=status;
          note.setAttribute('aria-live','polite');
          note.textContent=status==='unknown'?words.country:
            words.tax+' · '+(words[status]||currency(amount))+' · '+words.total+' '+currency(room+extras+amount);
          total.append(note);
        }
      }
      if(invalid.length)warnStayLimit(total,invalid);
    }catch{
      total.textContent=t('reservationTotal')+': —';
      if(draft.stays.some(row=>!row.ratePlanCode&&row.nightly==='')){
        total.append(' · '+t('bulkPriceRequired'));
      }
      // A missing quote prevents a total. Keep other rows at their displayed
      // amounts without accepting a price change that has not been reviewed.
      if(draft.stays.length>1)subtotals.forEach((node,i)=>{
        try{
          const row=displayedStay(draft.stays[i]);
          const {stays}=composerCommand({...draft,stays:[row]},'reserve');
          node.textContent=currency(stayAmounts(stays[0]).charge);
        }catch{node.textContent='—';}
      });
    }
  };
  function closeItem(){
    if(!itemEditor)return;
    itemEditor.close();
    itemEditor.remove();
    itemEditor=null;
  }
  function openItem(action,i,trigger){
    if(saving||itemEditor||dailyEditor)return;
    const scope=getProperty(),owner=draft,stay=draft.stays[i];
    const panel=document.createElement('dialog');
    panel.id='reservation-item-dialog';
    panel.setAttribute('aria-labelledby','reservation-item-heading');
    const kinds=['charge','discount'],colors=['','peach','blue','green','violet'];
    const header={extra:'addExtra',reminder:'addReminder',color:'specialColor'}[action];
    const limit=action==='extra'?20-stay.extraCharges.length:1;
    if(limit<=0||action==='reminder'&&draft.reminders.length>=10)return;
    const line=()=>`<div data-extra-line class="composer-grid">
      <label>${t('extraCharge')}<select name="kind">${kinds.map(k=>option(k,t(k==='charge'?'feeItem':k),'charge')).join('')}</select></label>
      <label>${t('itemName')}<input name="name" required maxlength="100"></label>
      <label>${t('quantity')}<input name="quantity" type="number" required value="1" min="1" max="100" step="1"></label>
      <label>${t('unitAmount')}<input name="unitAmount" type="number" inputmode="decimal" required min="0" max="1000000" step="0.01"></label>
      <button type="button" data-item-remove>${t('itemRemove')}</button>
    </div>`;
    let content;
    if(action==='extra'){
      content=`<p class="muted">${t('extraNote')} <time data-item-date>${esc(stay.start)}</time></p>
        <div data-item-lines>${line()}</div>
        <div class="actions"><button type="button" data-item-add>＋ ${t('itemAdd')}</button>
        <strong>${t('extraCharge')} <output data-item-summary></output></strong></div>`;
    }else if(action==='reminder'){
      // Reminder defaults follow the clock in Malaysia, not the draft's business day.
      const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',
        day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
      const now=Object.fromEntries(parts.map(p=>[p.type,p.value]));
      content=`<p class="muted">${t('reminderNote')}</p>
        <label>${t('reminderTime')}<input type="datetime-local" name="when" required value="${now.year}-${now.month}-${now.day}T${now.hour}:${now.minute}"></label>
        <label>${t('reminderText')}<input name="text" maxlength="200" required></label>`;
    }else{
      content=`<label>${t('specialColor')}<select name="color">${colors.map(k=>option(k,k?t(k):t('itemNoColor'),draft.color)).join('')}</select></label>
        <button type="button" data-item-clear>${t('itemClear')}</button>`;
    }
    panel.innerHTML=`<form novalidate><h2 id="reservation-item-heading">${t(header)}</h2>${content}
      <p role="alert"></p><div class="actions">
      <button type="button" data-item-cancel>${t('cancelBatch')}</button>
      <button type="submit" class="primary" data-item-apply>${t('dailyDone')}</button></div></form>`;
    const get=selector=>panel.querySelector(selector);
    const form=get('form'),msg=get('[role=alert]');
    const lines=()=>Array.from(panel.querySelectorAll('[data-extra-line]'));
    function dismiss(){
      closeItem();
      trigger.focus({preventScroll:true});
    }
    function readLines(){
      const rows=lines();
      if(!rows.length||rows.length>limit)throw Error('itemInvalid');
      return rows.map(row=>{
        const value=name=>row.querySelector('[name="'+name+'"]').value;
        const kind=value('kind'),name=value('name').trim(),quantity=Number(value('quantity')),unitAmount=value('unitAmount');
        if(!kinds.includes(kind)||!name||name.length>100||!Number.isSafeInteger(quantity)||quantity<1||quantity>100)throw Error('itemInvalid');
        minor(unitAmount);
        return {kind,name,quantity,unitAmount};
      });
    }
    function refresh(){
      msg.textContent='';
      if(action!=='extra')return;
      const count=lines().length;
      get('[data-item-add]').disabled=count>=limit;
      for(const b of panel.querySelectorAll('[data-item-remove]'))b.disabled=count<=1;
      let summary='—';
      try{summary=currency(readLines().reduce((sum,c)=>sum+(c.kind==='charge'?1:-1)*minor(c.unitAmount)*c.quantity,0));}
      catch{/* Incomplete lines have no subtotal. */}
      get('[data-item-summary]').textContent=summary;
    }
    panel.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
    get('[data-item-cancel]').onclick=dismiss;
    panel.oninput=refresh;
    if(action==='extra'){
      get('[data-item-add]').onclick=()=>{
        if(lines().length>=limit)return;
        get('[data-item-lines]').insertAdjacentHTML('beforeend',line());
        refresh();
        lines().at(-1).querySelector('[name=name]').focus();
      };
      get('[data-item-lines]').onclick=e=>{
        const remove=e.target.closest('[data-item-remove]');
        if(remove&&lines().length>1){remove.closest('[data-extra-line]').remove();refresh();}
      };
    }else if(action==='color'){
      get('[data-item-clear]').onclick=()=>{get('[name=color]').value='';};
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(saving||itemEditor!==panel||getProperty()!==scope||owner!==draft||!trigger.isConnected)return;
      if(action==='extra'){
        if(draft.stays[i]!==stay)return;
        try{stay.extraCharges.push(...readLines());}
        catch{msg.textContent=t('itemInvalid');return;}
      }else if(action==='reminder'){
        const when=get('[name=when]').value,text=get('[name=text]').value.trim();
        if(!text||text.length>200||when.length!==16||!form.checkValidity()){
          msg.textContent=t('reminderInvalid');return;
        }
        draft.reminders.push({when,text});
      }else{
        const color=get('[name=color]').value;
        if(!colors.includes(color))return;
        draft.color=color;
      }
      dirty=true;
      dismiss();
      render();
    };
    refresh();
    itemEditor=panel;
    document.body.append(panel);
    panel.showModal();
  }
  function closeDailyPrices(){
    if(!dailyEditor)return;
    const panel=dailyEditor;
    dailyEditor=null;
    panel.close();
    panel.remove();
  }
  function openDailyPrices(i,trigger){
    if(dailyEditor||saving)return;
    const row=draft.stays[i],scope=getProperty(),managed=Boolean(row.ratePlanCode);
    if(!managed){
      try{minor(row.nightly);}
      catch{
        const base=trigger.closest('[data-row]').querySelector('[data-field="nightly"]');
        dialog.querySelector('#reservation-error').textContent=t('dailyBaseInvalid');
        base.setAttribute('aria-invalid','true');
        base.focus();
        return;
      }
    }
    const {prices,planName}=dailyPriceReference(getState(),scope,row);
    const weekday=new Intl.DateTimeFormat(getLanguage(),{weekday:'short',timeZone:'UTC'});
    let display,error='';
    try{display=shownPlans.get(row)??quotedRow(row);}catch(e){error=t(e.message);}
    const source=managed?'dailySelected':'dailyDefault';
    // A separate dialog keeps input/change, Enter and Escape out of the
    // reservation form. Until Done, input values live only in this panel.
    const panel=document.createElement('dialog');
    panel.id='daily-prices-dialog';
    panel.setAttribute('aria-labelledby','daily-prices-heading');
    panel.innerHTML=`<div class="daily-prices-head">
      <h2 id="daily-prices-heading">${t('dailyRates')}</h2>
      <button type="button" data-daily-close aria-label="${t('close')}">×</button>
    </div>
    <p class="daily-prices-source">${planName?esc(t(source))+' · '+esc(planName):t('dailyNoPlan')}</p>
    <div class="daily-prices-scroll"><table>
      <thead><tr>${['dailyWeekday','dailyDate','dailyLatest','dailyOrder'].map(key=>`<th scope="col">${t(key)}</th>`).join('')}</tr></thead>
      <tbody>${prices.map(({date,amount,closed,conflict,invalid})=>{
        const latest=conflict||invalid?t('dailyConflict'):closed?t('dailyClosed'):Number.isSafeInteger(amount)?currency(amount):'—';
        const value=display?(display.rates[date]??display.nightly):'';
        return `<tr><td>${weekday.format(new Date(date+'T00:00:00Z'))}</td><td>${date}</td>
          <td data-daily-reference data-title="${esc(t('dailyLatest'))}">${esc(latest)}</td><td data-title="${esc(t('dailyOrder'))}">
          <input type="number" min="0" max="1000000" step="0.01" inputmode="decimal"
            data-daily-price="${date}" aria-label="${date} ${t('dailyOrder')}" value="${esc(value)}"
            ${managed?'readonly':'required'}></td></tr>`;
      }).join('')}</tbody>
    </table></div>
    <p data-daily-error role="alert"></p>
    <div class="daily-prices-footer">
      <strong>${t('dailyTotal')} <output data-daily-total></output></strong>
      <div class="actions">
        <button type="button" data-daily-cancel>${t('cancelBatch')}</button>
        <button type="button" class="primary" data-daily-apply>${t('dailyDone')}</button>
      </div>
    </div>`;
    const fields=[...panel.querySelectorAll('[data-daily-price]')];
    const done=panel.querySelector('[data-daily-apply]');
    function validate(){
      let total=0,message=error;
      if(!error)for(const field of fields){
        try{total+=minor(field.value);field.removeAttribute('aria-invalid');}
        catch{message=t('dailyInvalid');field.setAttribute('aria-invalid','true');}
      }
      panel.querySelector('[data-daily-total]').textContent=message?'—':currency(total);
      panel.querySelector('[data-daily-error]').textContent=message;
      done.disabled=Boolean(message);
      return !message;
    }
    function dismiss(){
      closeDailyPrices();
      trigger.focus({preventScroll:true});
    }
    panel.oninput=validate;
    panel.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
    panel.querySelector('[data-daily-close]').onclick=dismiss;
    panel.querySelector('[data-daily-cancel]').onclick=dismiss;
    done.onclick=()=>{
      if(!validate())return;
      if(!managed&&getProperty()===scope&&draft.stays[i]===row&&trigger.isConnected){
        const changed=fields.filter(field=>field.value!==String(row.rates[field.dataset.dailyPrice]??row.nightly));
        if(changed.length){
          const stay=trigger.closest('[data-row]');
          for(const field of changed){
            const date=field.dataset.dailyPrice;
            row.rates[date]=field.value;
            const input=stay.querySelector('[data-rate="'+date+'"]');
            input.value=field.value;
            acknowledge(input);
          }
          dirty=true;
          updateTotals();
        }
      }
      dismiss();
    };
    validate();
    dailyEditor=panel;
    document.body.append(panel);
    panel.showModal();
  }
  const bulkPlanCode=type=>activeDefaultPlan(getState(),getProperty(),type)?.code||'';
  const bulkPriceRange=([low,high])=>low===high?currency(low):currency(low)+' – '+currency(high);
  function bulkMatrix(allTypes){
    return `<div data-bulk-matrix hidden>
      <p class="muted">${t('bulkHint')}</p>
      ${allTypes.map(type=>{
        const num=(key,label,v,limits)=>`<label>${t(label)}<input data-bulk-field="${key}" type="number" value="${v}" ${limits}></label>`;
        return `<fieldset data-bulk-type="${esc(type.id)}" disabled>
          <legend>${esc(typeName(type,getLanguage(),t(type.productId)+' · '+t(type.gender)))}</legend>
          <div class="bulk-line">
            ${num('quantity','batchQuantity',0,'min="0" max="'+(30-draft.stays.length)+'"')}
            <span>${t('bulkRemaining')}<b data-bulk-remaining>—</b></span>
            <label>${t('ratePlan')}<select data-bulk-field="ratePlanCode">${planOptions(type.id,bulkPlanCode(type))}</select></label>
            ${num('adults','adults',1,'min="1" max="20"')}
            ${num('children','children',0,'min="0" max="20"')}
            <label>${t('nightly')}<input type="number" data-bulk-field="nightly" min="0" max="1000000" step="0.01" value=""><b data-bulk-plan hidden></b></label>
            <span>${t('bulkSubtotal')}<b data-bulk-subtotal>—</b></span>
          </div>
        </fieldset>`;
      }).join('')}
    </div>`;
  }
  function switchBatch(multiple){
    const panel=dialog.querySelector('#composer-bulk');
    const matrix=panel.querySelector('[data-bulk-matrix]'),single=panel.querySelector('[data-bulk-single]');
    matrix.hidden=!multiple;
    single.hidden=single.disabled=multiple;
    for(const line of matrix.querySelectorAll('[data-bulk-type]'))line.disabled=!multiple;
    for(const button of panel.querySelectorAll('[data-stay-bulk-mode]')){
      button.setAttribute('aria-pressed',String((button.dataset.stayBulkMode==='multiple')===multiple));
    }
    dialog.querySelector('#reservation-error').textContent='';
    refreshBulk();
  }
  let bulkCache;
  function trialCounts(panel,selected,start,end,force){
    const state=getState(),pid=getProperty(),rows=[...draft.stays,...selected];
    const times={arrivalTime:bulkField('arrivalTime').value,departureTime:bulkField('departureTime').value,
      workDay:inventoryBusinessDate(state,pid,businessDate())};
    const key=JSON.stringify([pid,start,end,times,rows.map(r=>[r.start,r.end,r.arrivalTime,r.departureTime,r.roomTypeId,r.productId,r.gender,r.resourceId,r.group])]);
    // Prices and guest counts do not change the planner's room/bed demands.
    if(!force&&bulkCache?.panel===panel&&bulkCache.state===state&&bulkCache.key===key)return bulkCache.free;
    bulkCache=undefined;
    const free=bulkTypePreview(state,pid,rows,start,end,times);
    bulkCache={panel,state,key,free};
    return free;
  }
  function refreshMatrix(panel,force,quotes){
    const selected=[],start=bulkField('start').value,end=bulkField('end').value;
    let issue='',total=0;
    const lines=Array.from(panel.querySelectorAll('[data-bulk-type]'));
    const byId=new Map(types().map(type=>[type.id,type]));
    for(const line of lines){
      const field=k=>line.querySelector('[data-bulk-field="'+k+'"]');
      const qty=field('quantity'),zero=!Number(qty.value);
      for(const key of ['ratePlanCode','adults','children','nightly'])field(key).disabled=zero;
      const planPrice=line.querySelector('[data-bulk-plan]');
      planPrice.hidden=zero||!field('ratePlanCode').value;
      planPrice.textContent='—';
      field('nightly').hidden=!planPrice.hidden;
      field('nightly').disabled=zero||!planPrice.hidden;
      line.querySelector('[data-bulk-remaining]').textContent='—';
      const subtotal=line.querySelector('[data-bulk-subtotal]');
      subtotal.textContent='—';
      if(qty.validity.badInput){issue='reservation_input';continue;}
      if(zero)continue;
      try{
        if(draft.stays.length+selected.length+Number(qty.value)>30)throw Error('bulkLimit');
        const {quantity,row,charge,prices}=bulkData(quotes,field,byId.get(line.dataset.bulkType)||null);
        if(row.ratePlanCode)planPrice.textContent=bulkPriceRange(prices);
        for(let n=0;n<quantity;n++)selected.push(structuredClone(row));
        subtotal.textContent=currency(charge*quantity);
        if(outsideStayLimit(charge))warnStayLimit(subtotal);
        total+=charge*quantity;
      }catch(error){issue||=error.message;}
    }
    if(!issue){
      try{
        const free=trialCounts(panel,selected,start,end,force);
        for(const line of lines)line.querySelector('[data-bulk-remaining]').textContent=free.get(line.dataset.bulkType)??'—';
      }catch(error){issue=error.message==='date_range'?'date_range':'bulkStock';}
    }
    const totalNode=panel.querySelector('[data-bulk-total]');
    totalNode.toggleAttribute('data-bulk-missing-price',issue==='bulkPriceRequired');
    totalNode.classList.toggle('error',!!issue);
    totalNode.textContent=issue?t(issue):`${t('batchQuantity')} ${selected.length} · ${t('roomCharge')} ${currency(total)}`;
    for(const b of panel.querySelectorAll('[data-command=bulk-stage],[data-command=bulk-assign]'))b.disabled=!!issue||!selected.length;
    return issue?[]:selected;
  }
  function bulkPanel(allTypes) {
    const last=draft.stays.at(-1);
    const number=(key,label,initial,limits)=>`<label>${t(label)}<input type="number" data-bulk="${key}" value="${initial}" ${limits}></label>`;
    return `<fieldset id="composer-bulk" disabled hidden>
      <legend>${t('batchRooms')}</legend>
      <div class="bulk-modes">
        <button type="button" data-stay-bulk-mode="single" aria-pressed="true" data-command="bulk-single">${t('bulkSingle')}</button>
        <button type="button" data-stay-bulk-mode="multiple" aria-pressed="false" data-command="bulk-multiple">${t('bulkMultiple')}</button>
      </div>
      <div class="composer-grid">
        <label>${t('arrival')}<input type="date" data-bulk="start" value="${esc(last.start)}"></label>
        <label>${t('arrivalTime')}<input type="time" data-bulk="arrivalTime" value="${esc(last.arrivalTime)}"></label>
        <label>${t('departure')}<input type="date" data-bulk="end" value="${esc(last.end)}"></label>
        <label>${t('departureTime')}<input type="time" data-bulk="departureTime" value="${esc(last.departureTime)}"></label>
      </div>
      <fieldset class="composer-grid" data-bulk-single>
        <label>${t('roomTypes')}<select data-bulk="type">${allTypes.map(type=>option(type.id,typeName(type,getLanguage(),t(type.productId)+' · '+t(type.gender)),last.roomTypeId)).join('')}</select></label>
        ${number('quantity','batchQuantity',0,'min="0" max="'+(30-draft.stays.length)+'"')}
        <label>${t('ratePlan')}<select data-bulk="ratePlanCode">${planOptions(last.roomTypeId,bulkPlanCode(allTypes.find(type=>type.id===last.roomTypeId)))}</select></label>
        ${number('adults','adults',1,'min="1" max="20"')}
        ${number('children','children',0,'min="0" max="20"')}
        <label>${t('nightly')}<input type="number" data-bulk="nightly" value="" min="0" max="1000000" step="0.01"><b data-bulk-plan hidden></b></label>
      </fieldset>
      ${bulkMatrix(allTypes)}
      <div data-bulk-changes hidden></div>
      <p data-bulk-total aria-live="polite"></p>
      <div class="actions">
        <button type="button" data-command="bulk-cancel">${t('cancelBatch')}</button>
        <button type="button" data-command="bulk-stage">${t('batchStage')}</button>
        <button type="button" data-command="bulk-assign">${t('batchAssign')}</button>
      </div>
    </fieldset>`;
  }
  const bulkField=key=>dialog.querySelector('[data-bulk="'+key+'"]');
  // The same inputs survive a redraw while the desk is selecting rooms.
  // Keep each plan's nightly preview independent of edits to sibling rows.
  const bulkQuotes=new WeakMap(),manualBulkPrices=new WeakMap();
  function bulkData(quotes,field=bulkField,type=types().find(t=>t.id===bulkField('type').value)){
    const value=key=>(['start','end','arrivalTime','departureTime'].includes(key)?bulkField:field)(key).value;
    const quantity=Number(value('quantity'));
    const adults=Number(value('adults')),children=Number(value('children'));
    if(draft.stays.length+quantity>30)throw Error('bulkLimit');
    if(!type||!Number.isInteger(quantity)||quantity<1||
        !value('arrivalTime')||!value('departureTime'))throw Error('reservation_input');
    if(!Number.isInteger(adults)||adults<1||!Number.isInteger(children)||!value('children')||
        children<0||adults>20||children>20||adults+children>type.maxGuests||type.productId==='bed'&&adults+children!==1)throw Error('occupancy');
    const days=stayDays(value('start'),value('end'));
    if(!value('ratePlanCode')&&value('nightly')==='')throw Error('bulkPriceRequired');
    const row=createStayDraft({day:value('start'),end:value('end'),type});
    Object.assign(row,{arrivalTime:value('arrivalTime'),departureTime:value('departureTime'),
      nightly:value('ratePlanCode')?manualBulkPrices.get(field('nightly'))??'':value('nightly'),
      ratePlanCode:value('ratePlanCode'),adults,children,
      occupants:Array.from({length:adults+children},()=>({name:'',gender:type.gender}))});
    const quoted=quotedRow(row);
    const amounts=days.map(d=>minor(quoted.rates[d]??quoted.nightly));
    const select=field('ratePlanCode');
    if(row.ratePlanCode)quotes.push({select,days,amounts,type,
      key:JSON.stringify([type.id,row.ratePlanCode,row.start,row.end])});
    else bulkQuotes.delete(select);
    const charge=amounts.reduce((sum,n)=>sum+n,0);
    return {quantity,row,nights:days.length,charge,prices:[Math.min(...amounts),Math.max(...amounts)]};
  }
  function refreshBulk(force=false){
    const quotes=[],rows=readBatch(force,quotes);
    const estimate=dialog.querySelector('[data-bulk-estimate]');
    const total=dialog.querySelector('[data-bulk-total]');
    const invalid=total.classList.contains('error');
    // Recomputing a preview (e.g. after editing another stay) is not consent
    // to a restored input. Compare each active control independently, even
    // when dates, plan or quantity changed without changing the total.
    let restored=false;
    for(const field of dialog.querySelectorAll('#composer-bulk [data-bulk],#composer-bulk [data-bulk-field]')){
      if(!seenValues.has(field))acknowledge(field);
      if(seenValues.get(field)===controlValue(field)||field.disabled||field.closest('[hidden]'))continue;
      restored=true;
      if(force&&!invalid&&rows.length){
        acknowledge(field);
        if((field.dataset.bulk||field.dataset.bulkField)==='nightly')manualBulkPrices.set(field,field.value);
      }
    }
    const differences=[];
    for(const quote of quotes){
      const {select,key,days,amounts,type}=quote;
      const prior=bulkQuotes.get(select);
      // Only an explicit staging attempt can accept a refreshed baseline.
      // If it changed, keep the selection open for a second click.
      if(prior?.key!==key||force&&!invalid)bulkQuotes.set(select,quote);
      if(prior?.key!==key||invalid)continue;
      for(const [i,amount] of amounts.entries())if(amount!==prior.amounts[i]){
        const label=typeName(type,getLanguage(),t(type.productId)+' · '+t(type.gender));
        differences.push(label+' · '+select.value+' · '+days[i]+' · '+currency(prior.amounts[i])+' → '+currency(amount));
      }
    }
    const changes=dialog.querySelector('[data-bulk-changes]');
    changes.hidden=!differences.length;
    changes.textContent=differences.join(' / ');
    dialog.querySelector('#reservation-error').textContent=invalid?(total.hasAttribute('data-bulk-missing-price')?'':total.textContent):
      differences.length?t('bulkRequote'):restored?t('bulkRestored'):'';
    estimate.textContent=invalid?'':t('batchRooms')+' · '+(total.textContent||'—');
    return restored||differences.length?[]:rows;
  }
  function readBatch(force,quotes){
    const panel=dialog.querySelector('#composer-bulk');
    if(!panel.querySelector('[data-bulk-matrix]').hidden)return refreshMatrix(panel,force,quotes);
    const typeId=bulkField('type').value,plan=bulkField('ratePlanCode');
    // A silently restored room type still needs its own plan list. Preserve
    // any incompatible selection as unavailable until the clerk replaces it.
    if(plan.dataset.bulkPlanFor!==typeId){
      plan.innerHTML=planOptions(typeId,plan.value);
      plan.dataset.bulkPlanFor=typeId;
    }
    const total=panel.querySelector('[data-bulk-total]');
    const zero=Number(bulkField('quantity').value)===0;
    for(const key of ['adults','children','ratePlanCode','nightly'])bulkField(key).disabled=zero;
    const planPrice=panel.querySelector('[data-bulk-single] [data-bulk-plan]');
    planPrice.hidden=zero||!plan.value;
    planPrice.textContent='—';
    bulkField('nightly').hidden=!planPrice.hidden;
    bulkField('nightly').disabled=zero||!planPrice.hidden;
    let text='',issue='',selected=[],limit=false;
    if(!zero){
      try{
        const {quantity,nights,charge,row,prices}=bulkData(quotes);
        if(row.ratePlanCode)planPrice.textContent=bulkPriceRange(prices);
        limit=outsideStayLimit(charge);
        selected=Array.from({length:quantity},()=>structuredClone(row));
        text=`${nights} ${t('nights')} · ${t('roomCharge')} ${currency(charge)} × ${quantity} = ${currency(charge*quantity)}`;
        try{trialCounts(panel,selected,row.start,row.end,force);}
        catch(error){issue=error.message==='date_range'?'date_range':'bulkStock';}
      }catch(error){issue=error.message;}
    }
    total.toggleAttribute('data-bulk-missing-price',issue==='bulkPriceRequired');
    total.textContent=issue?t(issue):text;
    // Keep staging available so the clerk can apply a discount in the draft.
    if(!issue&&limit)warnStayLimit(total);
    total.classList.toggle('error',!!issue);
    panel.querySelectorAll('[data-command=bulk-stage],[data-command=bulk-assign]').forEach(b=>b.disabled=!!issue||!selected.length);
    return issue?[]:selected;
  }
  function toggleBulk(open){
    const panel=dialog.querySelector('#composer-bulk');
    panel.hidden=panel.disabled=!open;
    dialog.querySelector('#reservation-total').hidden=open;
    dialog.querySelector('[data-bulk-estimate]').hidden=!open;
    if(!open)bulkCache=undefined;
    dialog.querySelector('[data-command="toggle-bulk"]').setAttribute('aria-expanded',String(open));
    if(open)refreshBulk();
    dialog.querySelectorAll('.composer-footer button[type=submit],[data-command=booking-kind],[data-field=bookingKind],[data-command=add],[data-command=remove]').forEach(button=>{
      if(open){
        button.dataset.preBulkDisabled=String(button.disabled);
        button.disabled=true;
      }else{
        button.disabled=button.dataset.preBulkDisabled==='true';
        delete button.dataset.preBulkDisabled;
      }
    });
  }
  function render(review='') {
    // Keep pending batch selections through edits to a previously added stay.
    const pending=dialog.open&&dialog.querySelector('#composer-bulk:not([hidden])');
    const scrollTop=dialog.querySelector('.composer-scroll')?.scrollTop||0;const opened=new Set([...dialog.querySelectorAll('details')].map((node,i)=>node.open?i:-1));
    const language=getLanguage(),allTypes=types(),state=getState();
    // A redraw (e.g. a change to guest counts) is not a new quote. Keep the
    // amounts and conditions that are awaiting review for unchanged stays.
    const previous=new Map(shownPlans);
    shownPlans.clear();
    const pidForTax=getProperty();
    if(!dialog.open||!shownTaxState||review==='arrival_changed')shownTaxState={properties:[{id:pidForTax,displayPreferences:{
      taxes:{tourism:structuredClone(taxSettings(getState(),pidForTax).tourism)}
    }}]};
    if(draft.bookingKind==='hourly'){
      const plans=directoryEntries(state,getProperty(),'hourly').filter(p=>p.active!==false);
      dialog.innerHTML=`<form id="hourly-reservation-form"><div class="composer-head"><h2>${t('newReservation')} · ${t('hourly')}</h2><button type="button" data-command="close">×</button></div><div class="composer-scroll"><button type="button" data-command="booking-kind" data-kind="individual">${t('individual')}</button><p>${t('hourlyInfo')}</p>${plans.length?'':`<p role="status">${t('hourlySetup')}</p>`}<label>${t('hourlyRate')}<select name="hourlyId" required>${plans.map(p=>option(p.entryId,p.name+' · MYR '+(p.baseAmount/100).toFixed(2)+' / '+p.minHours+' h','')).join('')}</select></label><label>${t('selectUnit')}<select name="resourceId" required></select></label><label>${t('guest')}<input name="guest" value="${esc(draft.guest)}" required maxlength="100"></label><label>${t('phone')}<input name="phone" value="${esc(draft.phone)}" maxlength="40"></label><label>${t('usageDay')}<input name="usageDate" type="date" value="${draft.stays[0].start}" required></label><label>${t('hourlyStart')}<input name="startTime" type="time" step="3600" value="14:00" required></label><label>${t('hourCount')}<input name="hours" type="number" min="1" max="24" value="2" required></label><p data-hourly-quote></p><output id="reservation-error" role="alert"></output><button ${plans.length?'':'disabled'}>${t('submitReservation')}</button></div></form>`;
      const form=dialog.querySelector('form'),fields=form.elements,pid=getProperty();
      const optionLabel=p=>p.name+' · MYR '+(p.baseAmount/100).toFixed(2)+' / '+p.minHours+' h';
      const key=p=>p&&JSON.stringify([p.entryId,p.roomTypeId,p.baseAmount,p.minHours,p.maxHours,p.unitAmount,p.unitHours]);
      let shown=plans;
      const update=(reset=false)=>{
        const p=shown.find(p=>p.entryId===fields.hourlyId.value);
        const unit=fields.resourceId,selected=unit.value;
        unit.innerHTML=p?saleResources(getState(),pid).filter(r=>r.roomTypeId===p.roomTypeId).map(r=>option(r.id,r.label,selected)).join(''):'';
        if(!reset&&selected&&unit.value!==selected)unit.value='';
        const quote=form.querySelector('[data-hourly-quote]');
        if(!p){quote.textContent='—';return;}
        if(reset)fields.hours.value=p.minHours;
        fields.hours.min=p.minHours;fields.hours.max=p.maxHours;
        const h=Number(fields.hours.value),price=p.baseAmount+Math.ceil((h-p.minHours)/p.unitHours)*p.unitAmount;
        quote.textContent=fields.hours.validity.valid?'MYR '+(price/100).toFixed(2)+' · '+h+' h':'—';
      };
      const inputs=[...form.querySelectorAll('input,select')];
      function reviewHourly(){
        const id=fields.hourlyId.value;
        const latest=directoryEntries(getState(),pid,'hourly').filter(p=>p.active!==false);
        const plan=latest.find(p=>p.entryId===id);
        const restored=inputs.some(el=>seenValues.get(el)!==controlValue(el));
        if(!restored&&plan&&key(shown.find(p=>p.entryId===id))===key(plan))return true;
        shown=latest;
        fields.hourlyId.innerHTML=shown.map(p=>option(p.entryId,optionLabel(p),id)).join('');
        fields.hourlyId.value=id;
        update();
        inputs.forEach(acknowledge);
        form.querySelector('output').textContent=!plan?t('rate_plan'):
          restored?(restoredMessage[getLanguage()]||restoredMessage.en):reviewRate();
        return false;
      }
      form.oninput=form.onchange=e=>{
        if(changedOnBlur(e))return;
        acknowledge(e.target);
        if(e.target===fields.hours)update();
        if(e.target===fields.hourlyId&&e.type==='change'){
          update(true);
          acknowledge(fields.resourceId);
          acknowledge(fields.hours);
        }
      };
      update(true);
      inputs.forEach(acknowledge);
      form.onsubmit=async event=>{
        event.preventDefault();
        if(saving||!form.isConnected||!dialog.open||pid!==getProperty()||!reviewHourly())return;
        saving=true;
        const data=Object.fromEntries(new FormData(form));
        const controls=[...form.elements].filter(x=>!x.disabled);
        controls.forEach(x=>x.disabled=true);
        try{
          await commit({type:'create_hourly',...data,hours:Number(data.hours)});
          dirty=false;dialog.close();onSaved();
        }catch(error){
          if(dialog.open&&form.isConnected&&(error.message!=='stale_revision'||reviewHourly()))
            form.querySelector('output').textContent=t(error.message)||error.message;
        }finally{saving=false;controls.forEach(x=>x.disabled=false);}
      };
      return;
    }
    dialog.innerHTML=`<form id="reservation-form"><div class="composer-head"><h2>${t('newReservation')}</h2><button type="button" data-command="close" aria-label="${t('close')}">×</button></div><div class="composer-scroll"><h3>${t('basicInfo')}</h3><div class="booking-kind" role="group" aria-label="${t('kind')}">${['individual','company','hourly'].map(k=>`<button type="button" data-command="booking-kind" data-kind="${k}" aria-pressed="${draft.bookingKind===k}">${t(k)}</button>`).join('')}<select data-field="bookingKind" hidden aria-label="${t('kind')}">${['individual','company'].map(k=>option(k,t(k),draft.bookingKind)).join('')}</select></div><div class="composer-grid">${input('guestFirst','firstName',draft.guestFirst??draft.guest,'required maxlength="60"')}${input('guestLast','lastName',draft.guestLast??'','maxlength="39"')}${input('email','email',draft.email,'type="email" maxlength="254"')}${input('phone','phone',draft.phone,'maxlength="40"')}${input('country','country',draft.country,'maxlength="80" list="guest-country-directory"')}<datalist id="guest-country-directory">${countryOptions(language).map(item=>`<option value="${esc(item.value)}" label="${esc(item.label+' · '+item.english)}"></option>`).join('')}</datalist><label>${t('guestLanguage')}<input data-field="guestLanguage" value="${esc(draft.guestLanguage)}" maxlength="40" list="guest-language-directory"><datalist id="guest-language-directory">${languageOptions(language).map(item=>`<option value="${esc(item.value)}" label="${esc(item.label+' · '+item.english)}"></option>`).join('')}</datalist></label><label>${t('source')}<select data-field="source" required>${sourceOptions().map(s=>option(s,t(s),draft.source)).join('')}</select></label>${frontDeskRules(getState(),getProperty()).channelOrderNo?input('channelOrderId','channelOrderId',draft.channelOrderId,'maxlength="100"'):''}<label>${t('collection')}<select data-field="collection">${['hotel','channel'].map(k=>`<option value="${k}" ${(draft.collection||'hotel')===k?'selected':''}>${t('collect_'+k)}</option>`).join('')}</select></label>${draft.bookingKind==='company'?input('companyName','companyName',draft.companyName,'required maxlength="100" list="composer-companies"')+`<datalist id="composer-companies">${directoryEntries(state,getProperty(),'corporate').filter(c=>c.active!==false).map(c=>`<option value="${esc(c.name)}"></option>`).join('')}</datalist>`:''}</div><p class="muted">${t('manualSourceNote')}</p><section><div class="panel-head"><h3>${t('stays')} · ${draft.stays.length}</h3><div class="actions"><button type="button" data-command="add" ${draft.stays.length>=30?'disabled':''}>＋ ${t('addStay')}</button><button type="button" data-command="toggle-bulk" aria-controls="composer-bulk" aria-expanded="false" ${draft.stays.length>=30?'disabled':''}>${t('batchRooms')}</button></div></div>${bulkPanel(allTypes)}<p class="muted">${t('plannedTimeNote')}</p>${draft.stays.map((row,i)=>{
      const resources=saleResources(state,getProperty()).filter(r=>r.roomTypeId===row.roomTypeId);
      let days=[];try{days=stayDays(row.start,row.end);}catch{}
      let display=row,issue='';
      try{
        const prior=previous.get(row);
        const retain=prior&&prior.roomTypeId===row.roomTypeId&&prior.ratePlanCode===row.ratePlanCode&&
          prior.start===row.start&&prior.end===row.end&&!['quote_changed','planReview','priceAndTerms'].includes(review);
        display=retain?prior:quotedRow(row);
        if(row.ratePlanCode)shownPlans.set(row,display);
      }catch(error){display={nightly:'',rates:{}};issue=t(error.message);}
      const priceAttrs='type="number" min="0" max="1000000" step="0.01" '+(row.ratePlanCode?'readonly':'required');
      const weekday=new Intl.DateTimeFormat(language,{weekday:'short',timeZone:'UTC'});
      return `<article class="composer-stay" data-row="${i}"><div class="panel-head"><strong>${t('stayInfo')} ${i+1}</strong><button type="button" data-command="remove" ${draft.stays.length===1?'disabled':''}>${t('removeStay')}</button></div><div class="composer-grid"><label>${t('roomTypes')}<select data-field="roomTypeId" required>${allTypes.map(type=>option(type.id,typeName(type,language,t(type.productId)+' · '+t(type.gender)),row.roomTypeId)).join('')}</select></label><label>${t('selectUnit')}<select data-field="resourceId">${option('',t('unassigned'),row.resourceId)}${resources.map(r=>option(r.id,r.label+' · '+t(r.cleaning),row.resourceId)).join('')}</select></label>${input('start','arrival',row.start,'type="date" required')}${input('end','departure',row.end,'type="date" required')}${input('arrivalTime','arrivalTime',row.arrivalTime,'type="time" required')}${input('departureTime','departureTime',row.departureTime,'type="time" required')}${['adults','children','infants'].map(k=>input(k,k,row[k],`type="number" min="${k==='adults'?1:0}" max="20" required`)).join('')}${input('nightly','nightly',display.nightly,priceAttrs)}${input('group','group',row.group,'maxlength="60"')}</div><label>${t('ratePlan')}<select data-field="ratePlanCode">${planOptions(row.roomTypeId,row.ratePlanCode)}</select></label>
      <p class="muted">${t('ratePlanQuote')}</p>
      ${display.terms?`<p data-plan-terms>${esc(display.terms)}</p>`:''}
      ${issue?`<p role="alert">${esc(issue)}</p>`:''}
      <details><summary>${t('dailyRates')} · ${days.length} ${t('nights')} · ${t('roomCharge')} <output data-stay-charge></output></summary>
      ${days.length>1?`<button type="button" data-command="daily-prices" data-daily-prices aria-haspopup="dialog">${t('dailyAdvanced')}</button>`:''}
      <div class="nightly-inputs">${days.map(date=>`<label>${weekday.format(new Date(date+'T00:00:00Z'))} ${date}<input data-rate="${date}" ${priceAttrs} value="${esc(display.rates[date]??display.nightly)}"></label>`).join('')}</div></details><h4>${t('occupants')}</h4><div class="composer-grid">${row.occupants.map((person,n)=>`<div class="occupant-input" data-person="${n}"><label>${t('occupantName')} ${n+1}<input data-person-field="name" value="${esc(person.name)}" maxlength="100"></label><label>${t('gender')}<select data-person-field="gender">${['any','female','male'].map(k=>option(k,t(k),person.gender)).join('')}</select></label></div>`).join('')}</div><details><summary>${t('extraCharge')}</summary><p class="muted">${t('extraNote')}</p>${row.extraCharges.map((charge,n)=>`<div class="composer-extra" data-extra="${n}"><select data-extra-field="kind">${['charge','discount'].map(k=>option(k,t(k==='charge'?'feeItem':k),charge.kind)).join('')}</select><input data-extra-field="name" aria-label="${t('itemName')}" value="${esc(charge.name)}" maxlength="100" required><input type="number" data-extra-field="quantity" aria-label="${t('quantity')}" value="${charge.quantity}" min="1" max="100" required><input type="number" data-extra-field="unitAmount" aria-label="${t('unitAmount')}" value="${esc(charge.unitAmount)}" min="0" max="1000000" step="0.01" required><button type="button" data-command="remove-extra" aria-label="${t('close')}">×</button></div>`).join('')}<button type="button" data-command="extra" ${row.extraCharges.length>=20?'disabled':''}>＋ ${t('addExtra')}</button></details></article>`;
    }).join('')}</section><h3>${t('reminders')}</h3><p class="muted">${t('reminderNote')}</p>${draft.reminders.map((r,i)=>`<div class="composer-extra" data-reminder="${i}"><input data-reminder-field="when" type="datetime-local" value="${esc(r.when)}" aria-label="${t('reminderTime')}" required><input data-reminder-field="text" value="${esc(r.text)}" aria-label="${t('reminderText')}" maxlength="200" required><button type="button" data-command="remove-reminder" aria-label="${t('close')}">×</button></div>`).join('')}<button type="button" data-command="reminder" ${draft.reminders.length>=10?'disabled':''}>＋ ${t('addReminder')}</button><label>${t('notes')}<textarea data-field="notes" maxlength="2048">${esc(draft.notes)}</textarea></label><p><button type="button" data-command="color">${t('specialColor')} · ${esc(draft.color?t(draft.color):t('itemNoColor'))}</button></p><p class="muted">${t('attachmentsPending')}</p><label class="check-label"><input type="checkbox" data-field="autoAssign" ${draft.autoAssign?'checked':''}>${t('autoAssign')}</label></div><div class="composer-footer"><div id="reservation-error" role="alert"></div><strong id="reservation-total"></strong><strong data-bulk-estimate hidden></strong><div class="actions"><button type="submit" name="mode" value="checkin" ${draft.stays.every(r=>r.start<=businessDate()&&r.end>businessDate())?(can('checkin')?'':'disabled'):'disabled hidden'}>${t('directCheckin')}</button><button type="submit" name="mode" value="reserve" class="primary" ${can('create_reservation')?'':'disabled'}>${t('submitReservation')}</button></div></div></form>`;
    if(pending){
      dialog.querySelector('#composer-bulk').replaceWith(pending);
      toggleBulk(true);
    }
    dialog.querySelector('.composer-scroll').scrollTop=scrollTop;[...dialog.querySelectorAll('details')].forEach((node,i)=>{if(opened.has(i))node.open=true;});
    updateTotals();
    const form=dialog.querySelector('form'),pid=getProperty();
    const fields=[...form.querySelectorAll('[data-field]:not([hidden]),[data-rate],[data-person-field],[data-extra-field],[data-reminder-field]')];
    fields.forEach(acknowledge);
    form.onsubmit=async event=>{
      event.preventDefault();
      if(saving||!form.isConnected||!dialog.open||pid!==getProperty()||dailyEditor||itemEditor||!dialog.querySelector('#composer-bulk').hidden)return;
      if(reviewRestored(fields))return;
      const mode=event.submitter?.value||'reserve';
      saving=true;
      const controls=[...dialog.querySelectorAll('input,select,textarea,button')].map(node=>[node,node.disabled]);
      controls.forEach(([node])=>node.disabled=true);
      try{
        const result=await commit(pricedCommand(mode,true));
        dirty=false;dialog.close();onSaved(result?.id);
      }catch(error){
        if(!dialog.open||!form.isConnected||pid!==getProperty())return;
        let reason=error.message;
        if(reason==='stale_revision'){
          try{pricedCommand(mode,true);}catch(latest){reason=latest.message;}
        }
        if(['quote_changed','arrival_changed','planReview','priceAndTerms','policy_input'].includes(reason)||reason.startsWith('rate_')){
          render(reason);
          if(reason==='quote_changed'||reason==='priceAndTerms')for(const group of dialog.querySelectorAll('[data-row] details:has([data-rate][readonly])'))group.open=true;
        }
        dialog.querySelector('#reservation-error').textContent=reason==='arrival_changed'?arrivalWords().review:reason==='quote_changed'?reviewRate():reason==='priceAndTerms'?reviewRate()+' '+t('planReview'):t(reason)||reason;
      }finally{
        saving=false;
        if(dialog.open&&form.isConnected)controls.forEach(([node,disabled])=>node.disabled=disabled);
      }
    };
  }
  const discard=()=>{if(saving)return false;if(dirty&&!window.confirm(t('discardDraft')))return false;dialog.close();dirty=false;return true;};
  dialog.addEventListener('cancel',event=>{event.preventDefault();discard();});
  // Require explicit use of an action button. Enter inside an input would
  // otherwise activate the first submit button, which can be direct check-in.
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.isComposing&&event.target.matches('input'))event.preventDefault();
  });
  // A count may pass through a smaller value while the user types. Keep
  // the original occupants only for that input's uncommitted edit.
  const editingCounts=new WeakMap();
  function capture(event,rerender,restoring=false) {
    const field=event.target,rowElement=field.closest('[data-row]'),row=rowElement?draft.stays[Number(rowElement.dataset.row)]:null;
    if(draft.bookingKind==='hourly'||changedOnBlur(event))return;
    if(field.dataset.bulk||field.dataset.bulkField){
      const key=field.dataset.bulk||field.dataset.bulkField;
      acknowledge(field);
      if(key==='nightly')manualBulkPrices.set(field,field.value);
      if(key==='ratePlanCode'){
        // A default zero was never entered by the clerk. An explicit zero,
        // like every other manual draft price, survives a plan round trip.
        const price=field.closest('fieldset').querySelector('[data-bulk=nightly],[data-bulk-field=nightly]');
        price.value=manualBulkPrices.get(price)??'';
        acknowledge(price);
      }
      if(field.dataset.bulk==='type'){
        const plan=bulkField('ratePlanCode');
        if(plan.dataset.bulkPlanFor!==field.value){
          // A room price must not carry over to a bed, even when both allow manual rates.
          const price=bulkField('nightly');
          manualBulkPrices.delete(price);
          price.value='';
          const type=types().find(t=>t.id===field.value);
          plan.innerHTML=planOptions(field.value,bulkPlanCode(type));
          plan.dataset.bulkPlanFor=field.value;
          acknowledge(plan);acknowledge(price);
        }
      }
      dialog.querySelector('#reservation-error').textContent='';
      refreshBulk();
      return;
    }
    dirty=true;
    acknowledge(field);
    if(field.dataset.personField){row.occupants[Number(field.closest('[data-person]').dataset.person)][field.dataset.personField]=field.value;}
    else if(field.dataset.extraField){row.extraCharges[Number(field.closest('[data-extra]').dataset.extra)][field.dataset.extraField]=field.dataset.extraField==='quantity'?Number(field.value):field.value;}
    else if(field.dataset.reminderField){draft.reminders[Number(field.closest('[data-reminder]').dataset.reminder)][field.dataset.reminderField]=field.value;}
    else if(field.dataset.rate){row.rates[field.dataset.rate]=field.value;}
    else if(field.dataset.field){const key=field.dataset.field;(row||draft)[key]=field.type==='checkbox'?field.checked:['adults','children','infants'].includes(key)?Number(field.value):field.value;if(!row&&(key==='guestFirst'||key==='guestLast'))draft.guest=[draft.guestFirst??'',draft.guestLast??''].map(v=>v.trim()).filter(Boolean).join(' ');
      if(row&&key==='nightly'){
        if(field.hasAttribute('aria-invalid')){
          field.removeAttribute('aria-invalid');
          const error=dialog.querySelector('#reservation-error');
          if(error.textContent===t('dailyBaseInvalid'))error.textContent='';
        }
        row.rates={};
        // Replacing the entire form on blur swallows the next click in Chromium.
        for(const input of rowElement.querySelectorAll('[data-rate]'))if(!input.readOnly){
          input.value=field.value;
          acknowledge(input);
        }
      }
      if(row&&key==='roomTypeId'){
        const type=types().find(t=>t.id===row.roomTypeId);
        const plan=activeDefaultPlan(getState(),getProperty(),type);
        row.ratePlanCode=plan?.code||'';
        row.nightly='';
        row.rates={};row.productId=type.productId;row.gender=type.gender;row.resourceId='';
        row.occupants.forEach(p=>p.gender=type.gender);
      }
      if(row&&['adults','children','infants'].includes(key)){
        const n=row.adults+row.children+row.infants;
        const original=editingCounts.get(field)||row.occupants;
        if(rerender||n>=original.length)editingCounts.delete(field);
        else editingCounts.set(field,original);
        if(Number.isInteger(n)&&n>=1&&n<=20){
          row.occupants=Array.from({length:n},(_,i)=>original[i]||{name:'',gender:row.gender});
        }
      }
      if(rerender&&['bookingKind','roomTypeId','ratePlanCode','start','end','adults','children','infants'].includes(key)){render();return;}
      if(row&&['resourceId','arrivalTime','departureTime','group'].includes(key)&&!dialog.querySelector('#composer-bulk').hidden)refreshBulk();
    }
    if(!restoring)updateTotals();
  }
  dialog.addEventListener('input',event=>capture(event,false));dialog.addEventListener('change',event=>capture(event,true));
  dialog.addEventListener('click',event=>{const target=event.target.closest('[data-command]');if(!target||target.disabled)return;const action=target.dataset.command;if(itemEditor||dailyEditor)return;if(action==='close'){discard();return;}const element=target.closest('[data-row]'),i=element?Number(element.dataset.row):null;
    if(['extra','reminder','color'].includes(action)){openItem(action,i,target);return;}
    if(action==='daily-prices'){openDailyPrices(i,target);return;}
    if(action==='bulk-single'||action==='bulk-multiple'){switchBatch(action==='bulk-multiple');return;}
    if(action==='bulk-cancel'||action==='toggle-bulk'&&!dialog.querySelector('#composer-bulk').hidden){
      toggleBulk(false);
      bulkCache=undefined;
      dialog.querySelector('#composer-bulk').outerHTML=bulkPanel(types());
      dialog.querySelector('#reservation-error').textContent='';
      return;
    }
    if(action==='toggle-bulk'){
      // A desk refresh can add a default plan after the form was drawn.
      // Start a fresh picker from the current catalogue and last stay. An
      // already open picker is retained by render(), including manual edits.
      dialog.querySelector('#composer-bulk').outerHTML=bulkPanel(types());
      toggleBulk(true);
      return;
    }
    dirty=true;
    if(action==='booking-kind'){draft.bookingKind=target.dataset.kind;render();return;}
    if(action==='bulk-stage'||action==='bulk-assign'){
      try{
        const selected=refreshBulk(true);
        if(!selected.length)return;
        draft.stays.push(...selected);
        if(action==='bulk-assign')draft.autoAssign=true;
        toggleBulk(false);
        render();
      }catch(error){dialog.querySelector('#reservation-error').textContent=t(error.message);}
      return;
    }
    if(action==='add'){
      const {start,end,arrivalTime,departureTime}=draft.stays.at(-1);
      try{draft.stays.push({...newStay(start,undefined,end),arrivalTime,departureTime});}
      catch(error){
        if(error.message!=='date_range')throw error;
        dialog.querySelector('#reservation-error').textContent=t(error.message);
        return;
      }
    }
    if(action==='remove')draft.stays.splice(i,1);

    if(action==='remove-extra')draft.stays[i].extraCharges.splice(Number(target.closest('[data-extra]').dataset.extra),1);

    if(action==='remove-reminder')draft.reminders.splice(Number(target.closest('[data-reminder]').dataset.reminder),1);
    render();
  });
  return {open({day=businessDate(),end,resourceId,mode='reserve'}={}){bulkCache=undefined;const resource=getState().resources.find(r=>r.id===resourceId&&r.propertyId===getProperty());draft={bookingKind:'individual',companyName:'',guest:'',guestFirst:'',guestLast:'',collection:'hotel',email:'',phone:'',country:'',guestLanguage:'',source:sourceOptions()[0]||'',channelOrderId:'',notes:'',color:'',autoAssign:false,reminders:[],stays:[newStay(day,resource)]};if(end)draft.stays[0].end=end;dirty=false;render();dialog.showModal();if(mode==='checkin')dialog.querySelector('[type=submit][value=checkin]').focus();},isOpen:()=>dialog.open,close(){closeDailyPrices();closeItem();dirty=false;dialog.close();}};
}

Object.assign(reservationWords.zh,{hourlyInfo:'价格按已设置的钟点规则计算。时间为马来西亚当地时间，不跨午夜。',hourlySetup:'请先在房型与资源设置的内部目录中配置钟点价格。',hourlyRate:'钟点价格',usageDay:'使用日',hourlyStart:'起始时刻',hourCount:'小时数'});
Object.assign(reservationWords.en,{hourlyInfo:'Hourly rates follow the saved pricing rules. Use Malaysia local time within one day.',hourlySetup:'Set up hourly rates in the room and resource directory first.',hourlyRate:'Hourly rate',usageDay:'Date of use',hourlyStart:'Start time',hourCount:'Hours'});
Object.assign(reservationWords.ms,{hourlyInfo:'Kadar mengikut jam berdasarkan tetapan harga. Gunakan waktu tempatan Malaysia dalam hari yang sama.',hourlySetup:'Tetapkan kadar mengikut jam dalam direktori bilik dan sumber dahulu.',hourlyRate:'Kadar mengikut jam',usageDay:'Tarikh penggunaan',hourlyStart:'Masa mula',hourCount:'Bilangan jam'});
Object.assign(reservationWords.zh,{cancelBatch:'取消',ratePlan:'价格计划',ratePlanQuote:'选择计划后按服务器逐夜价保存，手工价格不覆盖计划价。'});Object.assign(reservationWords.en,{cancelBatch:'Cancel',ratePlan:'Rate plan',ratePlanQuote:'Selected plans use server nightly prices; manual prices do not override the plan.'});Object.assign(reservationWords.ms,{cancelBatch:'Batal',ratePlan:'Pelan kadar',ratePlanQuote:'Pelan dipilih menggunakan harga semalam pelayan, bukan harga manual.'});

Object.assign(reservationWords.zh,{rate_length:'住宿晚数不符合所选价格计划的最短或最长限制。',rate_closed:'所选日期有停售，请调整日期或价格计划。',rate_missing:'所选价格计划缺少部分日期的房价。',rate_arrival:'价格计划禁止在此日期抵达。',rate_departure:'价格计划禁止在此日期离店。',rate_plan:'所选价格计划不适用于本门店或房型。'});Object.assign(reservationWords.en,{rate_length:'Stay length does not meet the selected plan limits.',rate_closed:'The plan is closed on a selected night.',rate_missing:'Some nightly rates are missing.',rate_arrival:'Arrival is prohibited on this date.',rate_departure:'Departure is prohibited on this date.',rate_plan:'The plan is not valid for this property or room type.'});Object.assign(reservationWords.ms,{rate_length:'Tempoh penginapan tidak memenuhi had pelan.',rate_closed:'Pelan ditutup pada malam dipilih.',rate_missing:'Sebahagian kadar semalam tiada.',rate_arrival:'Ketibaan dilarang pada tarikh ini.',rate_departure:'Berlepas dilarang pada tarikh ini.',rate_plan:'Pelan tidak sah untuk hartanah atau jenis bilik ini.'});
