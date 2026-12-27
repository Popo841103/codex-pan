import {icon} from './workspace-ui.js';
import { dashboard, overviewQueues, percentageChange, addDays } from '../src/dashboard.js';
import { folio } from '../src/demo-store.js';
import {orderChargeLines,classifyOverviewLine} from '../src/financial-reports.js';
export const dashboardWords={
 zh:{home:'首页',commonFunctions:'常用功能',configure:'配置',propertySummary:'房情表',businessSummary:'房费概况',cashflowSummary:'流水汇总',memo:'门店共享备忘录',saveMemo:'保存备忘录',memoNote:'本店授权同事可见。停止输入 2 秒后自动保存，也可手动保存。',nightAudit:'夜审',arrivals:'今日预抵',arrived:'已抵／在住',departures:'今日预离',departed:'今日已离',created:'今日新建',unassigned:'未排房',pending:'待退款处理',exceptions:'逾期异常',dataSummary:'数据概况',todayRoomFee:'今日订单房费',monthRoomFee:'月累计订单房费',yearRoomFee:'年累计订单房费',roomMetrics:'房间指标',bedMetrics:'床位指标',lastMonth:'上月当日',lastYear:'去年当日',updated:'读取时间',sourceSeven:'近7天订单来源（不含今天）',roomFeeTrend:'近7天房费趋势',statisticsNote:'订单口径：有效住宿逐夜房费按住宿日归集，取消单排除；不含附加费、税费、佣金或完整总账确认。收退款另按马来西亚自然日统计。房／床分开，整套共享空间不重复计数；混合房床整套未分摊的收益显示“—”。历史分母暂按当前资源配置计算。',sourceNote:'按过去7天住宿区间相交的有效主订单计数；多房主单只计一次，创建时间不参与。',cashPayments:'房费收款',cashRefunds:'房费退款',cashDeposits:'收押金',cashReturns:'退押金',cashNote:'手工测试流水，不是银行到账。房费和押金分别展示，不与营业房费相加。',capacity:'当日可售',sold:'已订房／床夜',queueEmpty:'当前队列没有订单。',shortcutsNote:'快捷项仅保存在本浏览器当前账号和门店下；至少保留一项。',moveUp:'上移',moveDown:'下移',minimumOne:'至少选择一个快捷入口。',memo_save:'保存门店备忘录',homeReadOnly:'本角色可查看，不能修改备忘录。',noData:'暂无数据',operationalReports:'统计',roomState:'房态',settings:'设置',occupancyRate:'入住率',mixedRevenue:'收益尚未分摊'},
 en:{home:'Home',commonFunctions:'Frequent tasks',configure:'Configure',propertySummary:'Room summary',businessSummary:'Room charges',cashflowSummary:'Cashflow',memo:'Shared property memo',saveMemo:'Save memo',memoNote:'Visible to authorized property staff. Saves automatically 2 seconds after you stop typing. You can also save manually.',nightAudit:'Night audit',arrivals:'Arriving today',arrived:'Arrived / in house',departures:'Departing today',departed:'Departed today',created:'Created today',unassigned:'Unassigned',pending:'Refunds to handle',exceptions:'Overdue exceptions',dataSummary:'Data overview',todayRoomFee:'Today’s booked room charges',monthRoomFee:'Month-to-date charges',yearRoomFee:'Year-to-date charges',roomMetrics:'Room metrics',bedMetrics:'Bed metrics',lastMonth:'Same day last month',lastYear:'Same day last year',updated:'Read at',sourceSeven:'Previous 7 days: booking sources',roomFeeTrend:'7-day room charge trend',statisticsNote:'Order basis: nightly charges by stay date, excluding cancelled bookings, extras, tax and commission. This is not a full accounting ledger. Cashflow uses Malaysian calendar dates. Rooms and beds are separate; suites share physical capacity. Unallocated mixed-suite revenue is shown as —. Historical capacity uses current configuration.',sourceNote:'Unique active parent bookings overlapping the previous 7 stay dates, excluding today; creation date is not used.',cashPayments:'Room payments',cashRefunds:'Room refunds',cashDeposits:'Deposits received',cashReturns:'Deposits returned',cashNote:'Manual test records, not bank settlement. Deposits and room payments are separate from room charges.',capacity:'Saleable today',sold:'Booked unit nights',queueEmpty:'No bookings in this queue.',shortcutsNote:'Saved in this browser for the current account and property. Keep at least one item.',moveUp:'Move up',moveDown:'Move down',minimumOne:'Choose at least one shortcut.',memo_save:'Save property memo',homeReadOnly:'This role can view but cannot edit the memo.',noData:'No data',operationalReports:'Statistics',roomState:'Room state',settings:'Settings',occupancyRate:'Occupancy',mixedRevenue:'Revenue not allocated'},
 ms:{home:'Utama',commonFunctions:'Tugas kerap',configure:'Konfigurasi',propertySummary:'Ringkasan bilik',businessSummary:'Caj bilik',cashflowSummary:'Aliran tunai',memo:'Memo hartanah dikongsi',saveMemo:'Simpan memo',memoNote:'Boleh dilihat oleh staf yang diberi kuasa. Disimpan secara automatik 2 saat selepas anda berhenti menaip. Anda juga boleh menyimpan secara manual.',nightAudit:'Audit malam',arrivals:'Ketibaan hari ini',arrived:'Tiba / menginap',departures:'Berlepas hari ini',departed:'Sudah berlepas',created:'Dicipta hari ini',unassigned:'Belum ditetapkan',pending:'Pulangan perlu diurus',exceptions:'Pengecualian lewat',dataSummary:'Gambaran data',todayRoomFee:'Caj tempahan bilik hari ini',monthRoomFee:'Caj terkumpul bulan ini',yearRoomFee:'Caj terkumpul tahun ini',roomMetrics:'Metrik bilik',bedMetrics:'Metrik katil',lastMonth:'Hari sama bulan lalu',lastYear:'Hari sama tahun lalu',updated:'Dibaca pada',sourceSeven:'Sumber 7 hari lalu, tidak termasuk hari ini',roomFeeTrend:'Trend caj bilik 7 hari',statisticsNote:'Asas pesanan: caj semalam mengikut tarikh penginapan, tidak termasuk tempahan dibatalkan, caj tambahan, cukai atau komisen. Bukan lejar perakaunan penuh. Aliran tunai mengikut tarikh kalendar Malaysia. Bilik dan katil diasingkan; suite berkongsi kapasiti. Hasil suite campuran belum diagih dipaparkan —. Kapasiti sejarah menggunakan konfigurasi semasa.',sourceNote:'Tempahan induk unik bertindih 7 tarikh penginapan lalu, tidak termasuk hari ini; bukan tarikh dicipta.',cashPayments:'Bayaran bilik',cashRefunds:'Pulangan bilik',cashDeposits:'Deposit diterima',cashReturns:'Deposit dipulangkan',cashNote:'Rekod ujian manual, bukan penyelesaian bank. Deposit dan bayaran bilik diasingkan daripada caj bilik.',capacity:'Boleh dijual hari ini',sold:'Malam unit ditempah',queueEmpty:'Tiada tempahan dalam senarai ini.',shortcutsNote:'Disimpan dalam pelayar ini untuk akaun dan hartanah semasa. Pilih sekurang-kurangnya satu.',moveUp:'Naik',moveDown:'Turun',minimumOne:'Pilih sekurang-kurangnya satu pintasan.',memo_save:'Simpan memo hartanah',homeReadOnly:'Peranan ini boleh melihat tetapi tidak mengedit memo.',noData:'Tiada data',operationalReports:'Statistik',roomState:'Status bilik',settings:'Tetapan',occupancyRate:'Penghunian',mixedRevenue:'Hasil belum diagihkan'}
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const homeLabels={
  zh:{
    homeCalendar:'日历房态',homeSingleDay:'单日房态',homeOrders:'住宿订单',homeBusiness:'营业总览',homeAudit:'夜审',homeNotAudited:'未夜审',
    homeCreated:'今日新办',homePending:'待处理',homeExceptions:'异常订单',
    todayTurnover:'今日营业额',monthTurnover:'月累计营业额',yearTurnover:'年累计营业额',
    previousMonthToDate:'去年月累计',previousYearToDate:'去年年累计',roomRevenueLabel:'房费收入',
    turnoverNote:'营业额沿用数据中心的营业日口径，合计房费、违约金和其他消费。折扣与佣金另列，押金不计入营业额。去年累计值截至去年同日。',
    turnoverUnallocated:'有未确定营业日的费用，未计入营业额。'
  },
  en:{
    homeCalendar:'Room calendar',homeSingleDay:'Single day',homeOrders:'Reservations',homeBusiness:'Revenue overview',homeAudit:'Night audit',homeNotAudited:'Not audited',
    homeCreated:'New today',homePending:'Pending',homeExceptions:'Exceptions',
    todayTurnover:'Today’s turnover',monthTurnover:'Month to date',yearTurnover:'Year to date',
    previousMonthToDate:'Same month to date last year',previousYearToDate:'Year to date last year',roomRevenueLabel:'Room revenue',
    turnoverNote:'Turnover follows the data centre’s business dates for room charges, penalties and other consumption. Discounts and commissions are separate. Deposits are excluded. Prior periods end on the corresponding date last year.',
    turnoverUnallocated:'Charges without a business date are excluded from turnover.'
  },
  ms:{
    homeCalendar:'Kalendar bilik',homeSingleDay:'Satu hari',homeOrders:'Tempahan',homeBusiness:'Ringkasan hasil',homeAudit:'Audit malam',homeNotAudited:'Belum diaudit',
    homeCreated:'Baharu hari ini',homePending:'Tertunda',homeExceptions:'Pengecualian',
    todayTurnover:'Hasil hari ini',monthTurnover:'Hasil bulan ini',yearTurnover:'Hasil tahun ini',
    previousMonthToDate:'Bulan sama tahun lalu setakat tarikh ini',previousYearToDate:'Tahun lalu setakat tarikh ini',roomRevenueLabel:'Hasil bilik',
    turnoverNote:'Hasil mengikut tarikh operasi pusat data untuk caj bilik, penalti dan penggunaan lain. Diskaun dan komisen diasingkan. Deposit dikecualikan. Tempoh perbandingan berakhir pada tarikh yang sama tahun lalu.',
    turnoverUnallocated:'Caj tanpa tarikh operasi tidak termasuk dalam hasil.'
  }
};
for(const [lang,labels] of Object.entries(homeLabels))Object.assign(dashboardWords[lang],labels);

const overviewLabels={
  zh:{
    arrivals:'今日预抵',checkedInToday:'已抵',departures:'今日预离',departed:'已离',arrived:'在住',unassigned:'未排房',
    fullDay:'全日住宿概况',dirty:'脏房',blocked:'关房',all:'全部',normal:'正常入住',hourly:'钟点房',
    roomType:'房型',room:'房号 / 床号',guest:'姓名',phone:'手机号',channel:'渠道',stayType:'入住类型',
    date:'日期',arrival:'入住',departure:'离店',charge:'住宿费用',due:'待收 / 待退',details:'详情',
    search:'搜索',placeholder:'姓名、手机、房型或房号',reset:'重置',guests:'人数',orders:'订单数',units:'房间 / 床位数',
    previous:'上一页',next:'下一页',empty:'没有符合条件的住宿项。',
    basis:'按预订到离日和当前入住状态显示。钟点房按使用日统计。',
    allDates:'未排房包含所有日期。',todayOnly:'未排房仅含今日预抵。'
  },
  en:{
    arrivals:'Arriving today',checkedInToday:'Arrived',departures:'Departing today',departed:'Departed',arrived:'In house',unassigned:'Unassigned',
    fullDay:'Overnight stays',dirty:'Dirty',blocked:'Closed',all:'All',normal:'Standard',hourly:'Hourly',
    roomType:'Room type',room:'Room / bed',guest:'Name',phone:'Mobile',channel:'Channel',stayType:'Stay type',
    date:'Date',arrival:'Arrival',departure:'Departure',charge:'Accommodation charges',due:'Balance',details:'Details',
    search:'Search',placeholder:'Name, mobile, room type or room number',reset:'Reset',guests:'Guests',orders:'Reservations',units:'Rooms / beds',
    previous:'Previous',next:'Next',empty:'No matching stays.',
    basis:'Based on booked dates and current stay status. Hourly stays use the date of use.',
    allDates:'Unassigned stays cover all dates.',todayOnly:'Only today’s arrivals appear under Unassigned.'
  },
  ms:{
    arrivals:'Ketibaan hari ini',checkedInToday:'Sudah tiba',departures:'Berlepas hari ini',departed:'Sudah berlepas',arrived:'Menginap',unassigned:'Belum ditetapkan',
    fullDay:'Penginapan semalaman',dirty:'Kotor',blocked:'Ditutup',all:'Semua',normal:'Biasa',hourly:'Mengikut jam',
    roomType:'Jenis bilik',room:'Bilik / katil',guest:'Nama',phone:'Telefon bimbit',channel:'Saluran',stayType:'Jenis penginapan',
    date:'Tarikh',arrival:'Ketibaan',departure:'Berlepas',charge:'Caj penginapan',due:'Baki',details:'Butiran',
    search:'Cari',placeholder:'Nama, telefon, jenis atau nombor bilik',reset:'Tetapkan semula',guests:'Tetamu',orders:'Tempahan',units:'Bilik / katil',
    previous:'Sebelumnya',next:'Seterusnya',empty:'Tiada penginapan yang sepadan.',
    basis:'Mengikut tarikh tempahan dan status penginapan semasa. Bilik mengikut jam dikira pada tarikh penggunaan.',
    allDates:'Penginapan tanpa bilik merangkumi semua tarikh.',todayOnly:'Hanya ketibaan hari ini disenaraikan di bawah Belum ditetapkan.'
  }
};

export function todayOverview(state,propertyId,date,options={}){
  const {lang='en',t=k=>k,currency=String,query='',stayType='all',roomType='',calendar=false}=options;
  const l=overviewLabels[lang]||overviewLabels.en;
  const {tab,counts,summary,metrics,typeLabels,rows,page,pages}=overviewQueues(state,propertyId,date,options);
  const select=(name,value,entries)=>`<label>${l[name]}<select name="${name}">${entries.map(([key,title])=>
    `<option value="${esc(key)}"${value===key?' selected':''}>${esc(title)}</option>`).join('')}</select></label>`;
  const kpis=metrics?`<h3>${l.fullDay}</h3><div class="note-kpis today-kpis">${Object.entries(metrics).map(([key,n])=>
    `<div><small>${l[key]}</small><b>${n}</b></div>`).join('')}</div>`:'';
  const columns=['guest','phone','channel','stayType','roomType','room','arrival','departure','charge','due','details'];
  const when=(day,time)=>esc(time?day+' '+time:day);
  function row({order:o,typeLabel,unitLabel,departure}){
    const f=folio(o);
    return `<tr><td>${esc(o.guest||'—')}</td><td>${esc(o.phone||'—')}</td><td>${esc(t(o.source||'direct'))}</td>
      <td>${o.hourly?l.hourly:l.normal}</td><td>${esc(typeLabel||'—')}</td><td>${esc(unitLabel||(o.resourceId?'—':l.unassigned))}</td>
      <td>${when(o.start,o.hourly?.startTime||o.arrivalTime)}</td><td>${when(departure,o.hourly?.endTime||o.departureTime)}</td>
      <td>${esc(currency(f.charge))}</td><td>${esc(currency(f.due))}</td>
      <td><button type="button" data-open-stay="${esc(o.id)}">${l.details}</button></td></tr>`;
  }
  return `<section class="today-overview" data-today-overview>
    <p class="muted">${l.date} ${esc(date)} · ${l.basis} ${calendar?l.todayOnly:l.allDates}</p>
    ${kpis}
    <div class="order-tabs" role="tablist">${Object.entries(counts).map(([key,n])=>
      `<button type="button" role="tab" data-today-tab="${key}" aria-selected="${tab===key}">${l[key]} <strong>${n}</strong></button>`).join('')}</div>
    <form data-today-filters>
      <label>${l.search}<input type="search" name="query" placeholder="${l.placeholder}" value="${esc(query)}" maxlength="200"></label>
      ${select('stayType',stayType,[['all',l.all],['normal',l.normal],['hourly',l.hourly]])}
      ${select('roomType',roomType,[['',l.all],...typeLabels])}
      <button type="submit" class="primary">${l.search}</button><button type="button" data-today-reset>${l.reset}</button>
    </form>
    <p data-today-summary aria-live="polite">${Object.entries(summary).map(([key,n])=>`${l[key]} <strong data-today-count="${key}">${n}</strong>`).join(' · ')}</p>
    <div class="table-wrap"><table><thead><tr>${columns.map(k=>`<th scope="col">${l[k]}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row).join('')||`<tr><td data-today-empty colspan="${columns.length}">${l.empty}</td></tr>`}</tbody></table></div>
    <div class="today-pagination">
      <button type="button" data-today-page="${page-1}" ${page===1?'disabled':''}>${l.previous}</button>
      <span>${page} / ${pages}</span>
      <button type="button" data-today-page="${page+1}" ${page===pages?'disabled':''}>${l.next}</button>
    </div>
  </section>`;
}

// The fourth field only controls the default selection. Existing per-user choices win.
export const shortcuts=[
  ['calendar','homeCalendar','calendar'],['overview','homeSingleDay','single'],
  ['room-summary','propertySummary','summary'],['orders','homeOrders','orders'],
  ['business','homeBusiness','pig'],['cashflow','cashflowSummary','cash'],
  ['cashNotes','cashNotes','cash',false],['rateHistory','rateHistory','audit',false],
  ['hkList','hkTaskList','clean',false],['enterprises','enterpriseCustomers','customers',false],
  ['parityWorkspace','parityWorkspace','summary',false]
];
const defaultItems=shortcuts.filter(r=>r[3]!==false).map(r=>r[0]);

export function bindShortcutEditor(form,items,lang,t,save,close,error){
  const label=(zh,en,ms)=>lang==='zh'?zh:lang==='ms'?ms:en;
  const options=new Map(shortcuts.map(([id,key])=>[id,t(key)]));
  const selected=items.filter(id=>options.has(id));
  let dragging=null;
  function draw(focus){
    const row=(id,i)=>{
      const active=i>=0;
      const title=esc(options.get(id));
      const move=(dir,key)=>`<button type="button" data-direction="${dir}" aria-label="${esc(t(key))} ${title}" ${i+dir<0||i+dir>=selected.length?'disabled':''}>${esc(t(key))}</button>`;
      return `<div class="shortcut-config" data-shortcut-id="${id}" ${active?'draggable="true"':''}>
        ${active?'<span class="shortcut-grip" aria-hidden="true">⠿</span>':''}
        <label class="check-label"><input type="checkbox" name="shortcut" value="${id}" ${active?'checked':''}>${title}</label>
        ${active?move(-1,'moveUp')+move(1,'moveDown'):''}</div>`;
    };
    const extra=[...options.keys()].filter(id=>!selected.includes(id));
    form.innerHTML=`<p class="muted">${esc(t('shortcutsNote'))}</p>
      <fieldset data-shortcut-selected><legend>${label('已选 · 拖动排序','Selected · drag to reorder','Dipilih · seret untuk menyusun')}</legend>
        ${selected.map(row).join('')||`<p>${esc(t('minimumOne'))}</p>`}</fieldset>
      <fieldset data-shortcut-available><legend>${label('待添加','Available','Boleh ditambah')}</legend>
        ${extra.map(id=>row(id,-1)).join('')||`<p>${esc(t('noData'))}</p>`}</fieldset>
      <div class="actions"><button type="button" data-shortcut-cancel>${label('取消','Cancel','Batal')}</button>
      <button class="primary" type="submit">${esc(t('apply'))} (<span aria-live="polite" data-shortcut-count>${selected.length}</span>)</button></div>`;
    error('');
    if(focus)form.querySelector(`[data-shortcut-id="${focus}"] input`)?.focus({preventScroll:true});
  }
  function move(id,index){
    const from=selected.indexOf(id);
    if(from<0||from===index||index<0||index>=selected.length)return;
    selected.splice(from,1);
    selected.splice(index,0,id);
    draw(id);
  }
  form.onchange=e=>{
    if(!e.target.matches('input[name=shortcut]'))return;
    const id=e.target.value,from=selected.indexOf(id);
    if(!options.has(id))return;
    if(e.target.checked&&from<0)selected.push(id);
    if(!e.target.checked&&from>=0)selected.splice(from,1);
    draw(id);
  };
  form.onclick=e=>{
    if(e.target.closest('[data-shortcut-cancel]'))return close();
    const arrow=e.target.closest('[data-direction]');
    if(!arrow)return;
    const id=arrow.closest('[data-shortcut-id]').dataset.shortcutId;
    move(id,selected.indexOf(id)+Number(arrow.dataset.direction));
  };
  const pick=e=>e.target.closest('[data-shortcut-selected] [data-shortcut-id]');
  const clear=()=>form.querySelectorAll('[data-drop-target]').forEach(el=>el.removeAttribute('data-drop-target'));
  form.ondragstart=e=>{
    dragging=pick(e)?.dataset.shortcutId;
    if(dragging&&e.dataTransfer){
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain',dragging);
    }
  };
  form.ondragover=e=>{
    const target=pick(e);
    clear();
    if(!dragging||!target)return;
    e.preventDefault();
    if(target.dataset.shortcutId!==dragging)target.setAttribute('data-drop-target','');
  };
  form.ondrop=e=>{
    const id=dragging,target=pick(e);
    clear();dragging=null;
    if(!id||!target)return;
    e.preventDefault();move(id,selected.indexOf(target.dataset.shortcutId));
  };
  form.ondragend=()=>{dragging=null;clear();};
  form.onsubmit=e=>{
    e.preventDefault();
    if(!selected.length)return error(t('minimumOne'));
    save(selected.slice());
  };
  draw();
}

// Reuse the data centre's charge lines and categories. A single pass covers all
// seven periods and does not assign undated charges to the current business day.
function homeTurnover(state,pid,{today,lastMonth,lastYear}){
  const values={today:0,lastMonth:0,lastYear:0,month:0,year:0,previousMonthToDate:0,previousYearToDate:0};
  const startOfYear=today.date.slice(0,4)+'-01-01',startOfMonth=today.date.slice(0,7)+'-01';
  const previousYear=lastYear.date.slice(0,4)+'-01-01',previousMonth=lastYear.date.slice(0,7)+'-01';
  let unallocated=false;
  for(const order of state.orders){
    if(order.propertyId!==pid)continue;
    const report=orderChargeLines(order);
    if(report.unallocated.length)unallocated=true;
    for(const line of report.lines){
      if(classifyOverviewLine(line)==='discount')continue;
      const {date,amount}=line;
      if(date===today.date)values.today+=amount;
      if(date===lastMonth.date)values.lastMonth+=amount;
      if(date===lastYear.date)values.lastYear+=amount;
      if(date>=startOfMonth&&date<=today.date)values.month+=amount;
      if(date>=startOfYear&&date<=today.date)values.year+=amount;
      if(date>=previousMonth&&date<=lastYear.date)values.previousMonthToDate+=amount;
      if(date>=previousYear&&date<=lastYear.date)values.previousYearToDate+=amount;
    }
  }
  return {values,unallocated};
}

export function dashboardPage(state,pid,date,language,t,currency,can,{items=defaultItems,memoText,businessDate=null,lastAudit=null}={}) {
  const data=dashboard(state,pid,date),property=state.properties.find(p=>p.id===pid),number=v=>v==null?'—':currency(Math.round(v)),percent=v=>v==null?'—':`${(v*100).toFixed(2)}%`;
  const compare=(v,p,format=number,key='')=>{
    const change=v==null||p==null?null:percentageChange(v,p);
    const prior=key?`<span data-home-turnover="${key}">${format(p)}</span>`:format(p);
    return `${prior} <small class="${change==null||change===0?'neutral':change>0?'up':'down'}">${change===null?'—':`${change===0?'':change>0?'▲ ':'▼ '}${Math.abs(change).toFixed(2)}%`}</small>`;
  };
  const metric=kind=>{
    const r=data.today[kind],m=data.lastMonth[kind],y=data.lastYear[kind];
    return `<dl class="metric-grid" data-home-product="${kind}">${[
      ['fee',t('roomRevenueLabel'),number],['adr','ADR',number],['occ','Occ',percent],['revpar','RevPAR',number]
    ].map(([key,title,format])=>`<div data-home-metric="${key}"><dt>${title}</dt><dd>${format(r[key])}</dd>
      <small>${t('lastMonth')}</small><p>${compare(r[key],m[key],format)}</p>
      <small>${t('lastYear')}</small><p>${compare(r[key],y[key],format)}</p></div>`).join('')}</dl>`;
  };
  const max=Math.max(1,...data.trend.map(r=>r.fee)),primaryKind=data.today.room.available?'room':'bed',secondary=primaryKind==='room'?'bed':'room';
  const queueLabels={created:'homeCreated',pending:'homePending',exceptions:'homeExceptions'};
  const auditStatus=businessDate?esc(businessDate)+' · '+(lastAudit?esc(lastAudit.actor):t('homeNotAudited')):'! '+t('nightAuditUnavailable');
  const auditTile=`<button type="button" class="night-audit-status" ${can('night_audit')?'data-home="nightAudit"':'disabled'}>
    ${icon('moon')}<span>${t('homeAudit')}</span><small>${auditStatus}</small></button>`;
  function revenueColumn(){
    try{
      const {values:v,unallocated}=homeTurnover(state,pid,data);
      const period=(key,previous)=>`<div><span>${t(key+'Turnover')}</span><strong data-home-turnover="${key}">${number(v[key])}</strong>
        <small>${t(previous)}</small><p>${compare(v[key],v[previous],number,previous)}</p></div>`;
      return `<div class="revenue-hero"><h3>${t('todayTurnover')}</h3><strong class="large-money" data-home-turnover="today">${number(v.today)}</strong>
        <div class="metric-grid">${['lastMonth','lastYear'].map(key=>`<div><span>${t(key)}</span><p>${compare(v.today,v[key],number,key)}</p></div>`).join('')}</div></div>
        <div class="period-totals">${period('month','previousMonthToDate')}${period('year','previousYearToDate')}</div>
        ${unallocated?`<small data-home-unallocated>${t('turnoverUnallocated')}</small>`:''}`;
    }catch(error){
      if(error.message!=='report_amount')throw error;
      return `<p role="alert">${t('report_amount')}</p>`;
    }
  }
  return `<div class="home-layout"><div class="home-main"><section class="panel shortcuts-panel"><div class="panel-head"><h2>${t('commonFunctions')}</h2><button data-home="configure">${t('configure')} ›</button></div>
  <div class="shortcut-grid">${items.map(id=>shortcuts.find(s=>s[0]===id)).filter(Boolean).map(([id,key,name])=>`<button class="shortcut-${id}" data-home="${id}"><span class="shortcut-icon">${icon(name)}</span><span>${t(key)}</span></button>`).join('')}${auditTile}</div></section>
  <div class="home-queues">${Object.entries(data.queues).map(([q,n])=>`<button data-home-queue="${q}" title="${esc(t(q))}"><span>${t(queueLabels[q]||q)}</span><strong>${n}</strong></button>`).join('')}</div>
  <section class="panel data-panel"><div class="panel-head"><h2>${t('dataSummary')}</h2><small>${t('date')}: ${esc(date)}</small></div>
  <div class="home-metrics"><div class="revenue-column">${revenueColumn()}</div>
  <section class="metric-column"><h3>${t(primaryKind==='room'?'roomMetrics':'bedMetrics')}</h3>${metric(primaryKind)}
  <details class="secondary-metrics"><summary>${t(secondary==='room'?'roomMetrics':'bedMetrics')}</summary>${metric(secondary)}</details></section></div>
  <details class="formula-note"><summary>${t('viewInstructions')}</summary><p>${t('turnoverNote')}</p>
    <p>${t('todayRoomFee')} ${number(data.today.roomFee)} · ${t('monthRoomFee')} ${number(data.monthFee)} · ${t('yearRoomFee')} ${number(data.yearFee)}</p>
    <p>${t('statisticsNote')}</p></details></section>
  <div class="home-charts"><section class="panel"><div class="panel-head"><h2>${t('sourceSeven')}</h2>
    <details data-source-help><summary aria-label="${esc(t('viewInstructions'))}">?</summary><p>${esc(t('sourceNote'))}</p></details></div>
    <p class="muted" data-source-window>${esc(addDays(date,-7))} – ${esc(addDays(date,-1))} · ${esc(t('orders'))} ${data.sources.reduce((sum,r)=>sum+r.count,0)}</p>${data.sources.length?data.sources.map(r=>`<div class="source-row"><span>${esc(t(r.source))}</span><svg viewBox="0 0 100 8" role="img" aria-label="${r.percentage.toFixed(1)}%"><rect width="100" height="8" class="chart-track"/><rect width="${r.percentage}" height="8" class="chart-bar"/></svg><strong>${r.percentage.toFixed(1)}%</strong><small>${r.count}</small></div>`).join(''):`<p class="empty">${t('noData')}</p>`}</section><section class="panel"><h2>${t('roomFeeTrend')}</h2><svg class="trend-chart" viewBox="0 0 490 190" role="img" aria-label="${t('roomFeeTrend')}">${data.trend.map((r,i)=>{const height=r.fee/max*135;return `<g><title>${r.date}: ${number(r.fee)}</title><rect x="${i*70+12}" y="${145-height}" width="42" height="${height}" class="chart-bar"/><text x="${i*70+33}" y="170" text-anchor="middle">${r.date.slice(5)}</text></g>`;}).join('')}</svg></section></div></div>
  <aside class="home-side"><section class="panel memo-panel"><h2>${t('memo')}</h2><textarea id="home-memo" maxlength="3000" aria-label="${t('memo')}" placeholder="${t('memo')}" ${can('memo_save')?'':'readonly'}>${esc(memoText??property.memo?.text??'')}</textarea><div class="memo-controls"><small>${can('memo_save')?t('memoNote'):''}</small><button data-home="save-memo" ${can('memo_save')?'':'disabled'}>${t('saveMemo')}</button></div>${!can('memo_save')?`<p class="muted">${t('homeReadOnly')}</p>`:''}<small>${esc(property.memo?.actor||'')} ${esc(property.memo?.at||'')}</small><p id="memo-status" role="status"></p></section><section class="panel"><h3>${t('cashflowSummary')}</h3>${[['cashPayments',data.cashflow.payments],['cashRefunds',data.cashflow.refunds],['cashDeposits',data.cashflow.deposits],['cashReturns',data.cashflow.returns]].map(([key,value])=>`<p>${t(key)} <strong>${number(value)}</strong></p>`).join('')}<p class="muted">${t('cashNote')}</p></section></aside></div>`;
}
