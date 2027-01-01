import {typeName} from '../src/catalog.js';
import {createRateDisplayReader} from '../src/rates.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={
 zh:{type:'房型',mode:'显示',prices:'仅价格',restrictions:'价格和限制',multi:'多选单元格',selection:'仅在当前表格高亮',derived:'派生',base:'默认价',sold:'售罄',min:'最短',max:'最长',empty:'暂无可显示的价格计划',
  stockKey:'— 表示未设价。停售表示该计划暂停销售，售罄表示该房型可订数为 0。',limitsKey:'最短或最长为 0 表示该项不限。CTA 为抵达限制，CTD 为离店限制。× 禁止，✓ 允许。',
  all:'全部房型',plan:'价格计划',find:'计划名称或编码',none:'没有符合条件的价格计划',conflict:'价格重复，待核对',invalid:'房价或限制异常，待核对',meal:'含餐项目停用或缺失'},
 en:{type:'Room type',mode:'Show',prices:'Prices only',restrictions:'Prices and restrictions',multi:'Select multiple cells',selection:'Highlight in this table only',derived:'Derived',base:'Default rate',sold:'Sold out',min:'Min',max:'Max',empty:'No active rate plans to display',
  stockKey:'— means no rate is set. Closed to sale applies to the plan. Sold out means no units of this room type remain.',limitsKey:'0 means no minimum or maximum for that field. CTA applies to arrival and CTD to departure. × Blocked, ✓ Allowed.',
  all:'All room types',plan:'Rate plan',find:'Plan name or code',none:'No matching rate plans',conflict:'Duplicate rates — review needed',invalid:'Invalid rate or restrictions — review needed',meal:'Included meal inactive or missing'},
 ms:{type:'Jenis bilik',mode:'Paparan',prices:'Harga sahaja',restrictions:'Harga dan sekatan',multi:'Pilih beberapa sel',selection:'Serlahkan dalam jadual ini sahaja',derived:'Terbitan',base:'Kadar lalai',sold:'Habis dijual',min:'Min',max:'Maks',empty:'Tiada pelan kadar aktif untuk dipaparkan',
  stockKey:'— bermakna kadar belum ditetapkan. Jualan ditutup untuk pelan tersebut. Habis dijual bermakna tiada lagi unit jenis bilik ini.',limitsKey:'0 bermakna tiada had bagi medan itu. CTA untuk ketibaan dan CTD untuk pelepasan. × Tidak dibenarkan, ✓ Dibenarkan.',
  all:'Semua jenis bilik',plan:'Pelan kadar',find:'Nama atau kod pelan',none:'Tiada pelan kadar yang sepadan',conflict:'Kadar berganda perlu disemak',invalid:'Kadar atau sekatan tidak sah, sila semak',meal:'Hidangan tidak aktif atau tiada'}
};

export function ratePolicyWarning(lang){
 return {zh:'取消政策异常，暂不可预订',ms:'Polisi pembatalan tidak sah. Tempahan tidak tersedia.'}[lang]||
   'Invalid cancellation policy. Booking unavailable.';
}

// Availability for the last night also needs a valid next-day departure.
export function validRateWindow(start,days=14){
 if(typeof start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(start)||start.startsWith('0000')||
    !Number.isInteger(days)||days<1||days>31)return false;
 const stamp=Date.parse(start+'T00:00:00Z');
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===start&&
  stamp+days*86400000<=Date.UTC(9999,11,31);
}

export function rateCalendar(state,{propertyId,start,days=14,currency=n=>String(n),t=k=>k,availability,availabilityLabel,lang='en'}){
 if(!validRateWindow(start,days))throw Error('rate_dates');
 const stamp=Date.parse(start+'T00:00:00Z');
 const dates=Array.from({length:days},(_,i)=>new Date(stamp+i*86400000).toISOString().slice(0,10));
 const l=labels[lang]||labels.en;
 const types=new Map((state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>[r.id,r]));
 const cache=new Map(),availableTypes=new Map();
 const read=createRateDisplayReader(state,propertyId,row=>row.date>=start&&row.date<=dates.at(-1));
 function count(id,date){
  if(!availability)return '';
  const k=JSON.stringify([id,date]);
  if(!cache.has(k))cache.set(k,availability(id,date));
  const n=cache.get(k);
  return '<small data-rate-type-inventory>'+esc(availabilityLabel??t('available'))+' '+esc(n??'—')+'</small>'+(n===0?'<small data-rate-sold-out>'+l.sold+'</small>':'');
 }
 function renderCell(plan,id,name,date){
  const cell=read(plan.code,id,date);
  const choice='<label data-rate-choice hidden><input type="checkbox" data-rate-select aria-label="'+esc([name,plan.code,date].join(' · '))+'"></label>';
  const startCell='<td data-rate-cell="'+date+'">'+choice+count(id,date);
  if(cell.status==='conflict')return startCell+'<strong data-rate-cell-conflict>'+l.conflict+'</strong></td>';
  const meal=cell.reason==='rate_meal_unavailable'?'<small data-rate-meal-warning>'+l.meal+'</small>':'';
  if(cell.reason==='policy_input'){
   const closed=cell.recordedClosed?'<small data-rate-recorded-closed>'+esc(t('closed'))+'</small>':'';
   return startCell+'<strong data-rate-cell-invalid data-rate-policy-warning>'+ratePolicyWarning(lang)+'</strong>'+closed+'</td>';
  }
  if(cell.status==='invalid')return startCell+'<strong data-rate-cell-invalid>'+l.invalid+'</strong>'+meal+'</td>';
  const {amount}=cell;
  const price=amount==null?'—':esc(currency(amount));
  const source=cell.status==='default'?'<small data-rate-default>'+l.base+'</small>':'';
  const sale=cell.sale==='closed'?'<small data-rate-sale>'+esc(t('closed'))+'</small>':'';
  const restrictions=amount==null?'':'<small data-rate-restrictions hidden>'+
   (sale?'':esc(t('open'))+' · ')+l.min+' '+esc(cell.minStay)+' / '+l.max+' '+esc(cell.maxStay)+
   ' · CTA '+(cell.cta?'×':'✓')+' · CTD '+(cell.ctd?'×':'✓')+'</small>';
  return startCell+'<strong>'+price+'</strong>'+source+sale+meal+restrictions+'</td>';
 }
 const rows=[];
 for(const p of state.ratePlans||[]){
  if(p.propertyId!==propertyId||p.archived||!Array.isArray(p.roomTypeIds))continue;
  for(const id of p.roomTypeIds){
   // Legacy calendar inputs without a catalog use the original room-type ID.
   if(state.roomTypes&&!types.has(id))continue;
   const roomType=types.get(id);
   const name=typeName(roomType,lang,[roomType?.productId,roomType?.gender].filter(Boolean).map(t).join(' · ')||id);
   const derived=p.kind==='derived'?'<small data-rate-derived>'+l.derived+' · '+esc(p.parentCode||'—')+'</small>':'';
   availableTypes.set(id,name);
   rows.push('<tr data-rate-plan="'+esc(p.code)+'" data-rate-type="'+esc(id)+'" data-plan-name="'+esc(p.name)+'"><th scope="row">'+esc(name)+
    '<small>'+esc(p.name)+' · '+esc(p.code)+'</small>'+derived+'</th>'+dates.map(d=>renderCell(p,id,name,d)).join('')+'</tr>');
  }
 }
 const empty='<tr data-rate-no-match'+(rows.length?' hidden':'')+'><td colspan="'+(dates.length+1)+'" class="muted">'+(rows.length?l.none:l.empty)+'</td></tr>';
 const filters=rows.length?'<label>'+l.type+' <select data-rate-type-filter><option value="">'+l.all+'</option>'+
  [...availableTypes].map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')+'</select></label>'+
  '<label>'+l.plan+' <input type="search" data-rate-plan-search placeholder="'+l.find+'"></label>'+
  '<small data-rate-match-count role="status">'+rows.length+' / '+rows.length+'</small>':'';
 const tools='<div class="rate-calendar-tools">'+filters+'<label>'+l.mode+' <select data-rate-view><option value="price">'+l.prices+'</option>'+
  '<option value="restrictions">'+l.restrictions+'</option></select></label><label><input type="checkbox" data-rate-multi> '+l.multi+
  '</label><small class="muted">'+l.selection+'</small></div>';
 const key=rows.length?'<div data-rate-legend><small>'+l.stockKey+'</small><small data-rate-limits-key hidden>'+l.limitsKey+'</small></div>':'';
 return '<div class="rate-calendar">'+tools+key+'<div class="table-wrap"><table><thead><tr><th scope="col">'+l.type+' / '+esc(t('ratePlan'))+'</th>'+
  dates.map(d=>'<th scope="col">'+d+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+empty+'</tbody></table></div></div>';
}

// The calendar inside the dialog and the main calendar never share a selection.
export function handleRateCalendarChange(event){
 const input=event.target,root=input.closest?.('.rate-calendar');
 if(!root)return;
 if(input.matches('[data-rate-type-filter],[data-rate-plan-search]')){
  const type=root.querySelector('[data-rate-type-filter]').value;
  const query=root.querySelector('[data-rate-plan-search]').value.trim().toLowerCase();
  const rows=root.querySelectorAll('tr[data-rate-plan]');
  let matches=0;
  for(const row of rows){
   const {rateType,ratePlan,planName}=row.dataset;
   const planMatches=ratePlan.toLowerCase().includes(query)||planName.toLowerCase().includes(query);
   row.hidden=(type!==''&&rateType!==type)||!planMatches;
   if(!row.hidden)matches++;
  }
  root.querySelector('[data-rate-match-count]').textContent=matches+' / '+rows.length;
  root.querySelector('[data-rate-no-match]').hidden=matches!==0;
 }else if(input.matches('[data-rate-view]')){
  for(const row of root.querySelectorAll('[data-rate-restrictions],[data-rate-limits-key]'))row.hidden=input.value!=='restrictions';
 }else if(input.matches('[data-rate-multi]')){
  for(const choice of root.querySelectorAll('[data-rate-choice]')){
   choice.hidden=!input.checked;
   if(!input.checked){
    choice.querySelector('[data-rate-select]').checked=false;
    choice.closest('td').removeAttribute('data-selected');
   }
  }
 }else if(input.matches('[data-rate-select]')){
  input.closest('td').toggleAttribute('data-selected',input.checked);
 }
}
