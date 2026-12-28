import {preview,directoryEntries,deskSettings,frontDeskRules} from '../src/demo-store.js';
import {quoteRateStay,planDefaultAmount} from '../src/rates.js';
import {countryOptions,languageOptions} from './guest-locales.js';
import { stayDays } from '../src/reservations.js';
import { saleResources, typeName } from '../src/catalog.js';
export const reservationWords={
 zh:{hourly:'钟点房',duplicate_channel:'同一门店和渠道已存在此渠道订单号，请查看已有订单。',newReservation:'新增订单',basicInfo:'基本信息',individual:'散客预订',company:'企业预订',companyName:'企业名称（不自动挂账）',stays:'住宿项目',batchRooms:'批量选房',batchQuantity:'添加数量',batchStage:'加入草稿',batchAssign:'加入草稿并自动分房',addStay:'添加房间／床位',removeStay:'删除此住宿项',adults:'成人',children:'儿童',infants:'婴儿',occupants:'入住人',occupantName:'入住人姓名',manualRates:'手工逐夜报价',ratePlanPending:'价格计划模块待实现；此处保存手工订单价格，不从OTA取价。',dailyRates:'每日房价',arrivalTime:'计划入住时间',departureTime:'计划离店时间',addExtra:'添加住宿附加费／优惠',feeItem:'附加费',discount:'优惠',itemName:'项目名称',quantity:'数量',unitAmount:'单价（MYR）',extraNote:'仅住宿附加费与优惠，不做餐饮挂账或现金支出。当前费用归属入住日。',reminders:'内部提醒记录',reminderNote:'只保存内部提醒，不发送通知；自动提醒队列尚未实现。',addReminder:'添加提醒',reminderText:'提醒内容',reminderTime:'提醒日期时间（马来西亚）',autoAssign:'提交时自动分房',submitReservation:'提交预订',directCheckin:'直接入住',reservation_input:'请检查订单字段、日期时间、公司名称及提醒。',occupancy:'入住人数超过房型上限，或入住人的性别与分区不符。婴儿暂计入人数上限。',occupant_names:'直接入住前请填写每位入住人的姓名。',rates:'逐夜房价必须覆盖每一晚且不能重复。',reservationTotal:'订单金额',reservationSaved:'主订单已保存；各住宿项可分别入住、收付和退房。',reservationDetails:'主订单概览',backReservation:'返回主订单',groupExplanation:'相同编号的床位要求同一物理宿舍；不会因此合并账务。',attachmentsPending:'附件上传尚未实现，不会将草稿图片公开上传。',discardDraft:'放弃尚未保存的订单草稿？',draftOpen:'请先保存或关闭订单草稿再切换酒店。',selectUnit:'房号／床号（可不指定）',reservationNo:'主订单号',manualSourceNote:'渠道仅为手工来源分类；OTA、支付和门锁均未连接。',create_reservation:'新建多房订单',guestCount:'入住人数',roomCharge:'房费',extraCharge:'附加费／优惠',partialState:'各房独立状态',plannedTimeNote:'过夜住宿按晚计费；钟点房请选上方「钟点房」。操作日期为独立测试工具。'},
 en:{hourly:'Hourly',duplicate_channel:'This channel reference already exists in this property. Open the existing reservation.',newReservation:'New reservation',basicInfo:'Basic information',individual:'Individual',company:'Company',companyName:'Company name (no automatic credit)',stays:'Accommodation',batchRooms:'Add units in bulk',batchQuantity:'Units to add',batchStage:'Add to draft',batchAssign:'Add and auto-assign on submission',addStay:'Add room / bed',removeStay:'Remove stay',adults:'Adults',children:'Children',infants:'Infants',occupants:'Occupants',occupantName:'Occupant name',manualRates:'Manual nightly quote',ratePlanPending:'Rate plans are pending. These are manual order prices, not OTA rates.',dailyRates:'Nightly rates',arrivalTime:'Planned arrival time',departureTime:'Planned departure time',addExtra:'Add accommodation fee / discount',feeItem:'Extra charge',discount:'Discount',itemName:'Item name',quantity:'Quantity',unitAmount:'Unit price (MYR)',extraNote:'Accommodation fees and discounts only; no restaurant charges or cash expenses. Assigned to arrival date.',reminders:'Internal reminders',reminderNote:'Internal notes only. No notification is sent; scheduling is pending.',addReminder:'Add reminder',reminderText:'Reminder text',reminderTime:'Reminder date / time (Malaysia)',autoAssign:'Assign rooms on submission',submitReservation:'Reserve',directCheckin:'Check in now',reservation_input:'Check reservation fields, date/time, company and reminders.',occupancy:'Guest count exceeds capacity or occupant gender conflicts with the zone. Infants count toward capacity.',occupant_names:'Enter every occupant name before check-in.',rates:'Nightly prices must cover every night once.',reservationTotal:'Reservation total',reservationSaved:'Parent saved. Each stay can be checked in, paid and checked out independently.',reservationDetails:'Reservation overview',backReservation:'Back to reservation',groupExplanation:'Matching bed group IDs require the same dorm. They do not combine payment records.',attachmentsPending:'Attachment upload is not implemented. Draft images are not uploaded publicly.',discardDraft:'Discard the unsaved reservation?',draftOpen:'Save or close the reservation draft before switching property.',selectUnit:'Room / bed (optional)',reservationNo:'Reservation ID',manualSourceNote:'Manual source classification only. No OTA, payment or lock connection.',create_reservation:'Create multi-unit reservation',guestCount:'Occupants',roomCharge:'Room charges',extraCharge:'Extras / discounts',partialState:'Independent stay states',plannedTimeNote:'Inventory is nightly. Times are planned information, not hourly booking. Check-in uses the simulated business date .'},
 ms:{hourly:'Mengikut jam',duplicate_channel:'Rujukan saluran ini sudah wujud di hartanah ini. Buka tempahan sedia ada.',newReservation:'Tempahan baharu',basicInfo:'Maklumat asas',individual:'Individu',company:'Syarikat',companyName:'Nama syarikat (tiada kredit automatik)',stays:'Penginapan',batchRooms:'Tambah unit pukal',batchQuantity:'Unit ditambah',batchStage:'Tambah ke draf',batchAssign:'Tambah dan tetapkan semasa hantar',addStay:'Tambah bilik / katil',removeStay:'Buang penginapan',adults:'Dewasa',children:'Kanak-kanak',infants:'Bayi',occupants:'Penghuni',occupantName:'Nama penghuni',manualRates:'Harga semalam manual',ratePlanPending:'Pelan kadar belum dilaksanakan. Harga pesanan manual, bukan kadar OTA.',dailyRates:'Kadar setiap malam',arrivalTime:'Masa ketibaan dirancang',departureTime:'Masa berlepas dirancang',addExtra:'Tambah caj penginapan / diskaun',feeItem:'Caj tambahan',discount:'Diskaun',itemName:'Nama item',quantity:'Kuantiti',unitAmount:'Harga unit (MYR)',extraNote:'Caj penginapan dan diskaun sahaja; tiada caj restoran atau perbelanjaan tunai. Mengikut tarikh ketibaan.',reminders:'Peringatan dalaman',reminderNote:'Nota dalaman sahaja. Tiada pemberitahuan dihantar; penjadualan belum dilaksanakan.',addReminder:'Tambah peringatan',reminderText:'Teks peringatan',reminderTime:'Tarikh / masa peringatan (Malaysia)',autoAssign:'Tetapkan bilik semasa hantar',submitReservation:'Tempah',directCheckin:'Daftar masuk sekarang',reservation_input:'Semak medan, tarikh/masa, syarikat dan peringatan.',occupancy:'Bilangan penghuni melebihi had atau jantina tidak sepadan dengan zon. Bayi dikira dalam kapasiti.',occupant_names:'Isi nama setiap penghuni sebelum daftar masuk.',rates:'Harga mesti meliputi setiap malam sekali.',reservationTotal:'Jumlah tempahan',reservationSaved:'Tempahan induk disimpan. Setiap penginapan boleh diurus secara berasingan.',reservationDetails:'Gambaran tempahan',backReservation:'Kembali ke tempahan',groupExplanation:'ID kumpulan katil yang sama memerlukan asrama sama. Rekod bayaran tidak digabung.',attachmentsPending:'Muat naik lampiran belum dilaksanakan. Imej draf tidak dimuat naik secara awam.',discardDraft:'Buang draf tempahan belum disimpan?',draftOpen:'Simpan atau tutup draf sebelum menukar hartanah.',selectUnit:'Bilik / katil (pilihan)',reservationNo:'ID tempahan',manualSourceNote:'Klasifikasi sumber manual sahaja. Tiada OTA, bayaran atau kunci disambung.',create_reservation:'Cipta tempahan berbilang unit',guestCount:'Penghuni',roomCharge:'Caj bilik',extraCharge:'Caj / diskaun',partialState:'Status penginapan berasingan',plannedTimeNote:'Inventori mengikut malam. Masa hanya maklumat perancangan, bukan tempahan mengikut jam. Daftar masuk menggunakan tarikh operasi simulasi.'}
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const minor=value=>{if(!/^\d+(\.\d{1,2})?$/.test(String(value)))throw new Error('amountError');const [a,b='']=String(value).split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n>100000000)throw new Error('amountError');return n;};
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
  const code=row.ratePlanCode||type?.defaultRatePlanCode;
  const plan=type&&code&&(state.ratePlans||[]).find(p=>p.propertyId===propertyId&&
    p.code===code&&!p.archived&&p.roomTypeIds.includes(type.id));
  const byDate=new Map();
  if(plan)for(const c of state.rateCells||[]){
    if(c.propertyId===propertyId&&c.roomTypeId===type.id&&c.planCode===plan.code)byDate.set(c.date,c);
  }
  const prices=stayDays(row.start,row.end).map(date=>{
    const cell=byDate.get(date);
    return {date,closed:cell?.sale==='closed',amount:cell?.amount??planDefaultAmount(plan,date)};
  });
  return {planName:plan?.name||plan?.code||'',prices};
}
Object.assign(reservationWords.zh,{
  bulkMultiple:'多房型',bulkSingle:'单房型',bulkRemaining:'试排后余量',bulkSubtotal:'小计',
  bulkLimit:'加上已有住宿项，每单最多 30 项。',bulkStock:'无法为整批安排连续空房，请核对日期、房型和数量。',
  bulkHint:'余量按现有草稿和本次选择试排，显示全程空闲的房间或床位。共享房间的选项不能相加。加入草稿不会占用库存。'
});
Object.assign(reservationWords.en,{
  bulkMultiple:'Multiple room types',bulkSingle:'Single room type',bulkRemaining:'After selection',bulkSubtotal:'Subtotal',
  bulkLimit:'A reservation can have up to 30 stays including the existing draft.',bulkStock:'Cannot allocate all stays continuously. Check dates, room types and quantities.',
  bulkHint:'Counts show rooms or beds free for the entire stay after a trial allocation of this draft and selection. Shared options overlap. Drafts do not hold inventory.'
});
Object.assign(reservationWords.ms,{
  bulkMultiple:'Pelbagai jenis bilik',bulkSingle:'Satu jenis bilik',bulkRemaining:'Baki selepas pilihan',bulkSubtotal:'Subjumlah',
  bulkLimit:'Had 30 penginapan bagi setiap tempahan termasuk draf sedia ada.',bulkStock:'Semua penginapan tidak dapat ditempatkan secara berterusan. Semak tarikh, jenis bilik dan kuantiti.',
  bulkHint:'Baki menunjukkan bilik atau katil yang kosong sepanjang penginapan selepas simulasi draf dan pilihan ini. Pilihan berkongsi ruang boleh bertindih. Draf tidak menempah inventori.'
});

// A provisional plan includes unassigned draft rows. It cannot hold capacity,
// assign actual rooms or give independent quotas for overlapping suites.
export function bulkTypePreview(state,propertyId,stays,start,end){
  stayDays(start,end);
  const here=row=>row.propertyId===propertyId;
  const roomTypes=state.roomTypes.filter(here),resources=state.resources.filter(here),blocks=state.blocks.filter(here);
  const types=new Map(roomTypes.map(t=>[t.id,t]));
  const orders=state.orders.filter(here).map(({id,propertyId,productId,roomTypeId,gender,start,end,resourceId,
    status,inventoryStatus,roomSegments,group,hourly})=>({id,propertyId,productId,roomTypeId,gender,start,end,
    resourceId,status,inventoryStatus,roomSegments,group,hourly}));
  const ids=new Set(orders.map(o=>o.id));
  let seq=0;
  for(const stay of stays){
    stayDays(stay.start,stay.end);
    const {productId,roomTypeId,gender,start,end,resourceId,group}=stay;
    const type=types.get(roomTypeId);
    if(!type||type.productId!==productId||type.gender&&type.gender!=='any'&&type.gender!==gender)throw Error('scope');
    let id;
    do{id='bulk-preview-'+(++seq);}while(ids.has(id));
    orders.push({id,propertyId,productId,roomTypeId,gender,start,end,resourceId,group,status:'confirmed'});
  }
  const scoped={resources,roomTypes,blocks,orders,physicalRooms:(state.physicalRooms||[]).filter(here),
    sharedOccupancy:(state.sharedOccupancy||[]).filter(here)};
  const plan=preview(scoped,propertyId);
  const busy=new Set([...plan,...blocks].filter(p=>p.start<end&&start<p.end).flatMap(p=>p.atoms));
  const counts=new Map();
  for(const r of saleResources(scoped,propertyId)){
    const type=types.get(r.roomTypeId);
    if(!type||r.productId!==type.productId||r.gender&&r.gender!=='any'&&r.gender!==type.gender)continue;
    if(!counts.has(type.id))counts.set(type.id,0);
    if(!r.atoms.some(a=>busy.has(a)))counts.set(type.id,counts.get(type.id)+1);
  }
  return counts;
}

export function createComposer({getState,getProperty,getLanguage,businessDate,t,can,commit,currency,onSaved,sources}) {
  const dialog=document.createElement('dialog');dialog.id='reservation-dialog';document.body.append(dialog);
  let draft=null,dirty=false,saving=false,dailyEditor=null,itemEditor=null;
  const sourceOptions=()=>typeof sources==='function'?sources():sources;
  const types=()=>{
    const state=getState(),pid=getProperty();
    const ids=new Set(saleResources(state,pid).map(r=>r.roomTypeId));
    return state.roomTypes.filter(t=>t.propertyId===pid&&ids.has(t.id));
  };
  const newStay=(day,resource,end)=>{const type=types().find(t=>t.id===resource?.roomTypeId)||types()[0],plan=getState().ratePlans?.find(p=>p.propertyId===getProperty()&&p.code===type?.defaultRatePlanCode&&!p.archived);const times=deskSettings(getState(),getProperty()).frontdesk?.values||{};const draftStay=createStayDraft({day,end,resource,type:plan?{...type,defaultAmount:planDefaultAmount(plan,day)}:type?{...type,defaultRatePlanCode:''}:type});if(times.checkinTime)draftStay.arrivalTime=times.checkinTime;if(times.checkoutTime)draftStay.departureTime=times.checkoutTime;return draftStay;};
  const input=(field,label,value='',extra='')=>`<label>${t(label)}<input data-field="${field}" value="${esc(value)}" ${extra}></label>`;
  const option=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
  const planOptions=(typeId,selected)=>option('',t('manualRates'),selected)+(getState().ratePlans||[])
    .filter(p=>p.propertyId===getProperty()&&!p.archived&&p.roomTypeIds.includes(typeId))
    .map(p=>option(p.code,p.name,selected)).join('');
  // Retain any manual edits in the draft while a plan is selected. The server still
  // quotes the plan on submit, using the same function as this preview.
  function quotedRow(row) {
    if(!row.ratePlanCode)return row;
    const quote=quoteRateStay(getState(),getProperty(),row);
    return {...row,nightly:(quote.nightly/100).toFixed(2),
      rates:Object.fromEntries(quote.nightlyRates.map(r=>[r.date,(r.amount/100).toFixed(2)]))};
  }
  // Price a copy for both preview and submission. A blank manual field should
  // survive switching plans, without invalidating the selected plan's prices.
  const pricedCommand=mode=>composerCommand({...draft,stays:draft.stays.map(quotedRow)},mode);
  const updateTotals=()=>{
    const total=dialog.querySelector('#reservation-total');
    const subtotals=dialog.querySelectorAll('[data-stay-charge]');
    subtotals.forEach(node=>node.textContent='—');
    try{
      const c=pricedCommand('reserve');
      let room=0,extras=0;
      for(const [i,r] of c.stays.entries()){
        const charge=r.nightlyRates.reduce((n,r)=>n+r.amount,0);
        subtotals[i].textContent=currency(charge);
        room+=charge;
        extras+=r.extraCharges.reduce((n,r)=>n+(r.kind==='charge'?1:-1)*r.quantity*r.unitAmount,0);
      }
      total.textContent=`${t('reservationTotal')}: ${currency(room+extras)} · ${t('roomCharge')}: ${currency(room)} · ${t('extraCharge')}: ${currency(extras)}`;
    }catch{total.textContent=t('reservationTotal')+': —';}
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
    try{display=quotedRow(row);}catch(e){error=t(e.message);}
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
      <tbody>${prices.map(({date,amount,closed})=>{
        const latest=closed?t('dailyClosed'):Number.isSafeInteger(amount)?currency(amount):'—';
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
            stay.querySelector('[data-rate="'+date+'"]').value=field.value;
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
            <label>${t('ratePlan')}<select data-bulk-field="ratePlanCode">${planOptions(type.id,'')}</select></label>
            ${num('adults','adults',1,'min="1" max="20"')}
            ${num('children','children',0,'min="0" max="20"')}
            <label>${t('nightly')}<input type="number" data-bulk-field="nightly" min="0" max="1000000" step="0.01" value="0"><b data-bulk-plan hidden></b></label>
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
    const key=JSON.stringify([pid,start,end,rows.map(r=>[r.start,r.end,r.roomTypeId,r.productId,r.gender,r.resourceId,r.group])]);
    // Prices and guest counts do not change the planner's room/bed demands.
    if(!force&&bulkCache?.panel===panel&&bulkCache.state===state&&bulkCache.key===key)return bulkCache.free;
    const free=bulkTypePreview(state,pid,rows,start,end);
    bulkCache={panel,state,key,free};
    return free;
  }
  function refreshMatrix(panel,force){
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
        const {quantity,row,charge,prices}=bulkData(field,byId.get(line.dataset.bulkType)||null);
        if(row.ratePlanCode)planPrice.textContent=prices[0]===prices[1]?currency(prices[0]):prices.map(n=>currency(n)).join(' – ');
        for(let n=0;n<quantity;n++)selected.push(structuredClone(row));
        subtotal.textContent=currency(charge*quantity);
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
        <label>${t('ratePlan')}<select data-bulk="ratePlanCode">${planOptions(last.roomTypeId,'')}</select></label>
        ${number('adults','adults',1,'min="1" max="20"')}
        ${number('children','children',0,'min="0" max="20"')}
        ${number('nightly','nightly',0,'min="0" max="1000000" step="0.01"')}
      </fieldset>
      ${bulkMatrix(allTypes)}
      <p data-bulk-total aria-live="polite"></p>
      <div class="actions">
        <button type="button" data-command="bulk-cancel">${t('cancelBatch')}</button>
        <button type="button" data-command="bulk-stage">${t('batchStage')}</button>
        <button type="button" data-command="bulk-assign">${t('batchAssign')}</button>
      </div>
    </fieldset>`;
  }
  const bulkField=key=>dialog.querySelector('[data-bulk="'+key+'"]');
  function bulkData(field=bulkField,type=types().find(t=>t.id===bulkField('type').value)){
    const value=key=>(['start','end','arrivalTime','departureTime'].includes(key)?bulkField:field)(key).value;
    const quantity=Number(value('quantity'));
    const adults=Number(value('adults')),children=Number(value('children'));
    if(!type||!Number.isInteger(quantity)||quantity<1||draft.stays.length+quantity>30||
        !value('arrivalTime')||!value('departureTime'))throw Error('reservation_input');
    if(!Number.isInteger(adults)||adults<1||!Number.isInteger(children)||!value('children')||
        children<0||adults>20||children>20||adults+children>type.maxGuests||type.productId==='bed'&&adults+children!==1)throw Error('occupancy');
    const days=stayDays(value('start'),value('end'));
    const row=createStayDraft({day:value('start'),end:value('end'),type});
    Object.assign(row,{arrivalTime:value('arrivalTime'),departureTime:value('departureTime'),
      nightly:value('nightly'),ratePlanCode:value('ratePlanCode'),adults,children,
      occupants:Array.from({length:adults+children},()=>({name:'',gender:type.gender}))});
    const quoted=quotedRow(row);
    const amounts=days.map(d=>minor(quoted.rates[d]??quoted.nightly));
    const charge=amounts.reduce((sum,n)=>sum+n,0);
    return {quantity,row,nights:days.length,charge,prices:[Math.min(...amounts),Math.max(...amounts)]};
  }
  function refreshBulk(force=false){
    const rows=readBatch(force);
    const estimate=dialog.querySelector('[data-bulk-estimate]');
    const total=dialog.querySelector('[data-bulk-total]');
    estimate.textContent=t('batchRooms')+' · '+(total.textContent||'—');
    estimate.classList.toggle('error',total.classList.contains('error'));
    return rows;
  }
  function readBatch(force){
    const panel=dialog.querySelector('#composer-bulk');
    if(!panel.querySelector('[data-bulk-matrix]').hidden)return refreshMatrix(panel,force);
    panel.querySelector('[data-bulk-total]').classList.remove('error');
    const zero=Number(bulkField('quantity').value)===0;
    for(const key of ['adults','children','ratePlanCode','nightly'])bulkField(key).disabled=zero;
    bulkField('nightly').disabled=zero||Boolean(bulkField('ratePlanCode').value);
    panel.querySelectorAll('[data-command=bulk-stage],[data-command=bulk-assign]').forEach(b=>b.disabled=zero);
    let text='';
    if(!zero){
      try{
        const {quantity,nights,charge}=bulkData();
        text=`${nights} ${t('nights')} · ${t('roomCharge')} ${currency(charge)} × ${quantity} = ${currency(charge*quantity)}`;
      }catch(error){text=t(error.message);}
    }
    panel.querySelector('[data-bulk-total]').textContent=text;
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
  function render() {
    // Keep pending batch selections through edits to a previously added stay.
    const pending=dialog.open&&dialog.querySelector('#composer-bulk:not([hidden])');
    const scrollTop=dialog.querySelector('.composer-scroll')?.scrollTop||0;const opened=new Set([...dialog.querySelectorAll('details')].map((node,i)=>node.open?i:-1));
    const language=getLanguage(),allTypes=types(),state=getState();
    if(draft.bookingKind==='hourly'){
      const plans=directoryEntries(state,getProperty(),'hourly').filter(p=>p.active!==false),units=saleResources(state,getProperty());
      dialog.innerHTML=`<form id="hourly-reservation-form"><div class="composer-head"><h2>${t('newReservation')} · ${t('hourly')}</h2><button type="button" data-command="close">×</button></div><div class="composer-scroll"><button type="button" data-command="booking-kind" data-kind="individual">${t('individual')}</button><p>${t('hourlyInfo')}</p>${plans.length?'':`<p role="status">${t('hourlySetup')}</p>`}<label>${t('hourlyRate')}<select name="hourlyId" required>${plans.map(p=>option(p.entryId,p.name+' · MYR '+(p.baseAmount/100).toFixed(2)+' / '+p.minHours+' h','')).join('')}</select></label><label>${t('selectUnit')}<select name="resourceId" required></select></label><label>${t('guest')}<input name="guest" value="${esc(draft.guest)}" required maxlength="100"></label><label>${t('phone')}<input name="phone" value="${esc(draft.phone)}" maxlength="40"></label><label>${t('usageDay')}<input name="usageDate" type="date" value="${draft.stays[0].start}" required></label><label>${t('hourlyStart')}<input name="startTime" type="time" step="3600" value="14:00" required></label><label>${t('hourCount')}<input name="hours" type="number" min="1" max="24" value="2" required></label><p data-hourly-quote></p><output id="reservation-error" role="alert"></output><button ${plans.length?'':'disabled'}>${t('submitReservation')}</button></div></form>`;
      const form=dialog.querySelector('form');
      const update=(reset=false)=>{const p=plans.find(p=>p.entryId===form.elements.hourlyId.value);if(!p)return;const selected=form.elements.resourceId.value;form.elements.resourceId.innerHTML=units.filter(r=>r.roomTypeId===p.roomTypeId).map(r=>option(r.id,r.label,selected)).join('');if(reset)form.elements.hours.value=p.minHours;form.elements.hours.min=p.minHours;form.elements.hours.max=p.maxHours;const h=Number(form.elements.hours.value),price=p.baseAmount+Math.ceil((h-p.minHours)/p.unitHours)*p.unitAmount;form.querySelector('[data-hourly-quote]').textContent='MYR '+(price/100).toFixed(2)+' · '+h+' h';};
      form.onchange=e=>update(e.target.name==='hourlyId');update(true);
      form.onsubmit=async event=>{event.preventDefault();if(saving)return;saving=true;const button=form.querySelector('button:not([type=button])');button.disabled=true;try{const data=Object.fromEntries(new FormData(form));await commit({type:'create_hourly',...data,hours:Number(data.hours)});dirty=false;dialog.close();onSaved();}catch(error){form.querySelector('output').textContent=t(error.message)||error.message;}finally{saving=false;button.disabled=false;}};return;
    }
    dialog.innerHTML=`<form id="reservation-form"><div class="composer-head"><h2>${t('newReservation')}</h2><button type="button" data-command="close" aria-label="${t('close')}">×</button></div><div class="composer-scroll"><h3>${t('basicInfo')}</h3><div class="booking-kind" role="group" aria-label="${t('kind')}">${['individual','company','hourly'].map(k=>`<button type="button" data-command="booking-kind" data-kind="${k}" aria-pressed="${draft.bookingKind===k}">${t(k)}</button>`).join('')}<select data-field="bookingKind" hidden aria-label="${t('kind')}">${['individual','company'].map(k=>option(k,t(k),draft.bookingKind)).join('')}</select></div><div class="composer-grid">${input('guestFirst','firstName',draft.guestFirst??draft.guest,'required maxlength="60"')}${input('guestLast','lastName',draft.guestLast??'','maxlength="39"')}${input('email','email',draft.email,'type="email" maxlength="254"')}${input('phone','phone',draft.phone,'maxlength="40"')}${input('country','country',draft.country,'maxlength="80" list="guest-country-directory"')}<datalist id="guest-country-directory">${countryOptions(language).map(item=>`<option value="${esc(item.value)}" label="${esc(item.label+' · '+item.english)}"></option>`).join('')}</datalist><label>${t('guestLanguage')}<input data-field="guestLanguage" value="${esc(draft.guestLanguage)}" maxlength="40" list="guest-language-directory"><datalist id="guest-language-directory">${languageOptions(language).map(item=>`<option value="${esc(item.value)}" label="${esc(item.label+' · '+item.english)}"></option>`).join('')}</datalist></label><label>${t('source')}<select data-field="source" required>${sourceOptions().map(s=>option(s,t(s),draft.source)).join('')}</select></label>${frontDeskRules(getState(),getProperty()).channelOrderNo?input('channelOrderId','channelOrderId',draft.channelOrderId,'maxlength="100"'):''}<label>${t('collection')}<select data-field="collection">${['hotel','channel'].map(k=>`<option value="${k}" ${(draft.collection||'hotel')===k?'selected':''}>${t('collect_'+k)}</option>`).join('')}</select></label>${draft.bookingKind==='company'?input('companyName','companyName',draft.companyName,'required maxlength="100" list="composer-companies"')+`<datalist id="composer-companies">${directoryEntries(state,getProperty(),'corporate').filter(c=>c.active!==false).map(c=>`<option value="${esc(c.name)}"></option>`).join('')}</datalist>`:''}</div><p class="muted">${t('manualSourceNote')}</p><section><div class="panel-head"><h3>${t('stays')} · ${draft.stays.length}</h3><div class="actions"><button type="button" data-command="add" ${draft.stays.length>=30?'disabled':''}>＋ ${t('addStay')}</button><button type="button" data-command="toggle-bulk" aria-controls="composer-bulk" aria-expanded="false" ${draft.stays.length>=30?'disabled':''}>${t('batchRooms')}</button></div></div>${bulkPanel(allTypes)}<p class="muted">${t('plannedTimeNote')}</p>${draft.stays.map((row,i)=>{
      const resources=saleResources(state,getProperty()).filter(r=>r.roomTypeId===row.roomTypeId);
      let days=[];try{days=stayDays(row.start,row.end);}catch{}
      let display=row,issue='';
      try{display=quotedRow(row);}catch(error){display={nightly:'',rates:{}};issue=t(error.message);}
      const priceAttrs='type="number" min="0" max="1000000" step="0.01" '+(row.ratePlanCode?'readonly':'required');
      const weekday=new Intl.DateTimeFormat(language,{weekday:'short',timeZone:'UTC'});
      return `<article class="composer-stay" data-row="${i}"><div class="panel-head"><strong>${t('stayInfo')} ${i+1}</strong><button type="button" data-command="remove" ${draft.stays.length===1?'disabled':''}>${t('removeStay')}</button></div><div class="composer-grid"><label>${t('roomTypes')}<select data-field="roomTypeId" required>${allTypes.map(type=>option(type.id,typeName(type,language,t(type.productId)+' · '+t(type.gender)),row.roomTypeId)).join('')}</select></label><label>${t('selectUnit')}<select data-field="resourceId">${option('',t('unassigned'),row.resourceId)}${resources.map(r=>option(r.id,r.label+' · '+t(r.cleaning),row.resourceId)).join('')}</select></label>${input('start','arrival',row.start,'type="date" required')}${input('end','departure',row.end,'type="date" required')}${input('arrivalTime','arrivalTime',row.arrivalTime,'type="time" required')}${input('departureTime','departureTime',row.departureTime,'type="time" required')}${['adults','children','infants'].map(k=>input(k,k,row[k],`type="number" min="${k==='adults'?1:0}" max="20" required`)).join('')}${input('nightly','nightly',display.nightly,priceAttrs)}${input('group','group',row.group,'maxlength="60"')}</div><label>${t('ratePlan')}<select data-field="ratePlanCode">${planOptions(row.roomTypeId,row.ratePlanCode)}</select></label>
      <p class="muted">${t('ratePlanQuote')}</p>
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
    dialog.querySelector('form').onsubmit=async event=>{event.preventDefault();if(saving||dailyEditor||itemEditor||!dialog.querySelector('#composer-bulk').hidden)return;saving=true;const controls=[...dialog.querySelectorAll('input,select,textarea,button')].map(node=>[node,node.disabled]);controls.forEach(([node])=>node.disabled=true);try{const result=await commit(pricedCommand(event.submitter?.value||'reserve'));dirty=false;dialog.close();onSaved(result?.id);}catch(error){dialog.querySelector('#reservation-error').textContent=t(error.message)||error.message;}finally{saving=false;if(dialog.open){controls.forEach(([node,disabled])=>node.disabled=disabled);}}};
  }
  const discard=()=>{if(saving)return false;if(dirty&&!window.confirm(t('discardDraft')))return false;dialog.close();dirty=false;return true;};
  dialog.addEventListener('cancel',event=>{event.preventDefault();discard();});
  // Require explicit use of an action button. Enter inside an input would
  // otherwise activate the first submit button, which can be direct check-in.
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.isComposing&&event.target.matches('input'))event.preventDefault();
  });
  function capture(event,rerender) {
    const field=event.target,rowElement=field.closest('[data-row]'),row=rowElement?draft.stays[Number(rowElement.dataset.row)]:null;
    if(draft.bookingKind==='hourly')return;
    if(field.dataset.bulk||field.dataset.bulkField){
      if(field.dataset.bulk==='type')bulkField('ratePlanCode').innerHTML=planOptions(field.value,'');
      dialog.querySelector('#reservation-error').textContent='';
      refreshBulk();
      return;
    }
    dirty=true;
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
        for(const input of rowElement.querySelectorAll('[data-rate]'))if(!input.readOnly)input.value=field.value;
      }
      if(row&&key==='roomTypeId'){const type=types().find(t=>t.id===row.roomTypeId);const plan=getState().ratePlans?.find(p=>p.propertyId===getProperty()&&p.code===type.defaultRatePlanCode&&!p.archived);row.ratePlanCode=plan?.code||'';row.nightly=String((planDefaultAmount(plan,row.start)||0)/100);row.rates={};row.productId=type.productId;row.gender=type.gender;row.resourceId='';row.occupants.forEach(p=>p.gender=type.gender);}
      if(row&&['adults','children','infants'].includes(key)){const n=row.adults+row.children+row.infants;if(n>=1&&n<=20)row.occupants=Array.from({length:n},(_,i)=>row.occupants[i]||{name:'',gender:row.gender});}
      if(rerender&&['bookingKind','roomTypeId','ratePlanCode','start','end','adults','children','infants'].includes(key)){render();return;}
    }
    updateTotals();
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
    if(action==='toggle-bulk'){toggleBulk(true);return;}
    dirty=true;
    if(action==='booking-kind'){draft.bookingKind=target.dataset.kind;render();return;}
    if(action==='bulk-stage'||action==='bulk-assign'){
      try{
        if(!dialog.querySelector('[data-bulk-matrix]').hidden){
          const selected=refreshBulk(true);
          if(!selected.length)return;
          draft.stays.push(...selected);
        }else{
          const {row,quantity}=bulkData();
          for(let n=0;n<quantity;n++)draft.stays.push(structuredClone(row));
        }
        if(action==='bulk-assign')draft.autoAssign=true;
        toggleBulk(false);
        render();
      }catch(error){dialog.querySelector('#reservation-error').textContent=t(error.message);}
      return;
    }
    if(action==='add')draft.stays.push(newStay(draft.stays.at(-1)?.start||businessDate(),undefined,draft.stays.at(-1)?.end));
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
