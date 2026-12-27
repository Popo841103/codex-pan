import {typeName} from '../src/catalog.js';
import {planDefaultAmount} from '../src/rates.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={
 zh:{type:'房型',mode:'显示',prices:'仅价格',restrictions:'价格和限制',multi:'多选单元格',selection:'仅在当前表格高亮',derived:'派生',base:'默认价',sold:'售罄',min:'最短',max:'最长',empty:'暂无可显示的价格计划'},
 en:{type:'Room type',mode:'Show',prices:'Prices only',restrictions:'Prices and restrictions',multi:'Select multiple cells',selection:'Highlight in this table only',derived:'Derived',base:'Default rate',sold:'Sold out',min:'Min',max:'Max',empty:'No active rate plans to display'},
 ms:{type:'Jenis bilik',mode:'Paparan',prices:'Harga sahaja',restrictions:'Harga dan sekatan',multi:'Pilih beberapa sel',selection:'Serlahkan dalam jadual ini sahaja',derived:'Terbitan',base:'Kadar lalai',sold:'Habis dijual',min:'Min',max:'Maks',empty:'Tiada pelan kadar aktif untuk dipaparkan'}
};

export function rateCalendar(state,{propertyId,start,days=14,currency=n=>String(n),t=k=>k,availability,lang='en'}){
 const stamp=Date.parse(start+'T00:00:00Z');if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==start||!Number.isInteger(days)||days<1||days>31)throw Error('rate_dates');
 const dates=Array.from({length:days},(_,i)=>new Date(stamp+i*86400000).toISOString().slice(0,10));
 const l=labels[lang]||labels.en;
 const types=new Map((state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>[r.id,r]));
 const cache=new Map(),cells=new Map();
 const key=(code,id,date)=>JSON.stringify([code,id,date]);
 for(const row of state.rateCells||[]){
  if(row.propertyId===propertyId&&row.date>=start&&row.date<=dates.at(-1))cells.set(key(row.planCode,row.roomTypeId,row.date),row);
 }
 function count(id,date){
  if(!availability)return '';
  const k=key(null,id,date);
  if(!cache.has(k))cache.set(k,availability(id,date));
  const n=cache.get(k);
  return '<small>'+esc(t('available'))+' '+esc(n??'—')+'</small>'+(n===0?'<small data-rate-sold-out>'+l.sold+'</small>':'');
 }
 function renderCell(plan,id,name,date){
  const cell=cells.get(key(plan.code,id,date));
  // Mirror quoteRateStay. A parent default does not imply a published child rate.
  const amount=cell?cell.amount:planDefaultAmount(plan,date);
  const price=amount==null?'—':esc(currency(amount));
  const source=!cell&&amount!=null?'<small data-rate-default>'+l.base+'</small>':'';
  const sale=cell?.sale==='closed'?'<small data-rate-sale>'+esc(t('closed'))+'</small>':'';
  const restrictions=amount==null?'':'<small data-rate-restrictions hidden>'+
   (sale?'':esc(t('open'))+' · ')+l.min+' '+esc(cell?.minStay||0)+' / '+l.max+' '+esc(cell?.maxStay||0)+
   ' · CTA '+(cell?.cta?'×':'✓')+' · CTD '+(cell?.ctd?'×':'✓')+'</small>';
  const choice='<label data-rate-choice hidden><input type="checkbox" data-rate-select aria-label="'+esc([name,plan.code,date].join(' · '))+'"></label>';
  return '<td data-rate-cell="'+date+'">'+choice+count(id,date)+'<strong>'+price+'</strong>'+source+sale+restrictions+'</td>';
 }
 const rows=[];
 for(const p of state.ratePlans||[]){
  if(p.propertyId!==propertyId||p.archived)continue;
  for(const id of p.roomTypeIds){
   // Legacy calendar inputs without a catalog use the original room-type ID.
   if(state.roomTypes&&!types.has(id))continue;
   const roomType=types.get(id);
   const name=typeName(roomType,lang,[roomType?.productId,roomType?.gender].filter(Boolean).map(t).join(' · ')||id);
   const derived=p.kind==='derived'?'<small data-rate-derived>'+l.derived+' · '+esc(p.parentCode||'—')+'</small>':'';
   rows.push('<tr data-rate-plan="'+esc(p.code)+'" data-rate-type="'+esc(id)+'"><th scope="row">'+esc(name)+
    '<small>'+esc(p.name)+' · '+esc(p.code)+'</small>'+derived+'</th>'+dates.map(d=>renderCell(p,id,name,d)).join('')+'</tr>');
  }
 }
 const empty=rows.length?'':'<tr><td colspan="'+(dates.length+1)+'" class="muted">'+l.empty+'</td></tr>';
 const tools='<div class="rate-calendar-tools"><label>'+l.mode+' <select data-rate-view><option value="price">'+l.prices+'</option>'+
  '<option value="restrictions">'+l.restrictions+'</option></select></label><label><input type="checkbox" data-rate-multi> '+l.multi+
  '</label><small class="muted">'+l.selection+'</small></div>';
 return '<div class="rate-calendar">'+tools+'<div class="table-wrap"><table><thead><tr><th scope="col">'+l.type+' / '+esc(t('ratePlan'))+'</th>'+
  dates.map(d=>'<th scope="col">'+d+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+empty+'</tbody></table></div></div>';
}

// The calendar inside the dialog and the main calendar never share a selection.
export function handleRateCalendarChange(event){
 const input=event.target,root=input.closest?.('.rate-calendar');
 if(!root)return;
 if(input.matches('[data-rate-view]')){
  for(const row of root.querySelectorAll('[data-rate-restrictions]'))row.hidden=input.value!=='restrictions';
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
