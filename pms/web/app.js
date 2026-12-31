import {distributionWords,mountDistribution} from './distribution-ui.js';
import {rateDates} from '../src/rate-dates.js';
import {planDefaultAmount,previewRateBatch} from '../src/rates.js';
import {wholeDeskAction,smartLockBrands,ttLockBrand,smartLockConfig,stayLocks,smartLockName} from '../src/demo-store.js';
import {bookingPreparationPanel,stayMorePanel} from './workspace-ui.js';
import {auditReadPanel,rateHistoryPage} from './workspace-ui.js';
import {boardPageSize,roomBoardReport,roomBoardPage,roomBoardCsv,roomBoardPreview,roomDisplayOrder,stayDisplayName,internalSourcePanel,dailyStayPage,roomTypeSummary,directorySettingPage,bindFrontDeskTabs} from './workspace-ui.js';
import {channelSources,messageDrafts,isDate,importLog} from '../src/demo-store.js';
import {importKinds,importTemplates,parseCsv,toCsv,buildImport,splitImport} from '../src/import-center.js';
import {deskReplies,deskSettings,deskTasks,hourlyInventory,housekeepingTasks,housekeepingSchedule,housekeepingStays,frontDeskRules,lateCheckoutMinutes,taxSettings,tourismTaxStatus,printSettings,invoiceSettings,invoices,nextInvoiceNumber,printPapers,printDocuments} from '../src/demo-store.js';
import {deskPanel,completionPanel,operationsPanel} from './workspace-ui.js';
import {directoryPanel} from './workspace-ui.js';
import {directoryEntries,cashNotes,corporateBalance,corporateLedger,convertToMyr} from '../src/demo-store.js';
import {parityReport,parityCsv,occupancyIcal,previewIcal,overviewPresetRange,matchOverviewPreset} from '../src/financial-reports.js';
import {parityWorkspacePage,parityReportTable,parityLabel,reportScope,reportCell,reportColumn,staffReportValue} from './workspace-ui.js';
import {internalOperationsPanel} from './workspace-ui.js';
import {operationsReports,reminderForAccount} from '../src/demo-store.js';
import {defaultComparisonPeriods} from '../src/financial-reports.js';
import {rateAvailability} from '../src/rate-availability.js';
import {previewCancellation} from '../src/cancellation-policy.js';
import {rateCalendar,handleRateCalendarChange} from './rate-calendar.js';
document.addEventListener('change',handleRateCalendarChange);
import {countryOptions,languageOptions} from './guest-locales.js';
import {financialPage,financialWords,renderFolioHistory,comparisonPage,managerReportPage,guestLedgerPage,roomChargePage,roomBusinessPage,roomMovementPage,extraChargePage,cancellationPenaltyPage,roomOccupantPage,registrationRecordPage,commissionPage,arLedgerPage,arPostForm,arReportsPage,commissionPeriodPanel,dataCenterPage} from './financial-ui.js';
import {filterOrders,orderTabs} from '../src/order-filters.js';
import {settlementStatus,columns,columnsWords,defaultColumns,loadColumns,saveColumns,columnLabel,renderOrderTable} from './order-columns.js';
import {icon,shellWords,navigation,customersPage,channelsPage,channelWords,nightAuditWords,nightAuditPage,handoverWindow,teamAccessPage,teamWords,operationsDisplayWords,bindOperationsDisplay,preferenceOptions,propertySitePage,siteWords,bookingRequestsPage,requestWords,notificationsPage,noticeWords,dataMaintenancePage,cleanupWords} from './workspace-ui.js';
import {checkinWords,createCheckinAdmin} from './checkin-admin-ui.js';
import {communicationWords,createCommunications} from './communication-ui.js';
import { isBoxed, blockType, inventoryState } from '../src/inventory-actions.js';
import { calendarActionWords, bindCalendarActions } from './calendar-actions.js';
import { Backend } from './backend.js';
import { seed, apply, assignmentChoices, preview, folio, folioSplitLines } from '../src/demo-store.js';
import { upgradeCatalog, saleResources, typeName } from '../src/catalog.js';
import { catalogWords, catalogPage, bindCatalog } from './catalog-ui.js';
import { dashboardWords, dashboardPage, shortcuts, bindShortcutEditor, todayOverview } from './dashboard-ui.js';
import { queueOrders, localDay, departureDate } from '../src/dashboard.js';
import { reservationSummary } from '../src/reservations.js';
import { reservationWords, createComposer } from './reservation-ui.js';
const words = {
 zh: { overview:'房态总览', orders:'订单管理', tasks:'清洁与维修', audit:'操作记录', local:'本地测试模式', team:'开发 · 运营 · 现场协作', test:'测试工作区', notice:'全部为合成数据，不代表实际房型库存。未连接 OTA、支付或生产系统。', date:'测试工具：模拟操作日期', new:'＋ 新建测试订单', footer:'仅当前浏览器保存 · 请勿录入真实客人资料', total:'销售单位', booked:'当晚已订', available:'当晚可售', pending:'待分配', units:'房间 / 床位', rooms:'独立房间', beds:'宿舍床位', guest:'测试客人', product:'销售类型', gender:'分区资格', arrival:'入住日期', departure:'退房日期', group:'强制同房组编号（选填）', single:'每次创建一间或一床，相同组编号强制同房。房费与收付均为测试记录，不处理真实资金。', save:'确认测试订单', room:'房间', bed:'床位', female:'女士', male:'男士', any:'不限 / 未指定', clean:'已清洁', dirty:'待清洁', blocked:'维修停用', busy:'已预订', free:'可用', confirmed:'待入住', checked_in:'在住', checked_out:'已退房', assign:'分配 / 换床', checkin:'办理入住', checkout:'办理退房', finish:'完成清洁', block:'停用当日', unblock:'解除停用', empty:'暂无记录，创建一笔测试订单开始。', status:'状态', allocation:'已分配资源', action:'操作', saved:'测试操作已保存', noResource:'请选择资源', search:'搜索客人或订单', conflict:'库存、分区、同房或连续住宿条件不满足。', scope:'门店或资源不匹配。', state:'当前状态不能执行此操作。', occupied:'该资源仍有在住客人。', dateError:'请核对实际操作日期及住宿区间。', input:'请检查输入。', dirtyError:'目标资源尚未清洁。', time:'操作时间', create:'新建订单', cleanAction:'完成清洁', blockAction:'维修停用', snapshot:'本地演示 · 非实时库存', storage:'浏览器保存失败，操作未提交。', guestError:'请填写测试客人姓名。', duplicate:'订单编号重复。' },
 en: { overview:'Property overview', orders:'Reservations', tasks:'Housekeeping', audit:'Activity log', local:'Local test mode', team:'Development · Operations · On-site', test:'TEST WORKSPACE', notice:'Synthetic data only. No live inventory, OTA, payments or production connection.', date:'Test tool: simulated operation date', new:'+ Test reservation', footer:'Saved in this browser only · Do not enter real guest data', total:'Sales units', booked:'Booked tonight', available:'Available tonight', pending:'Unassigned', units:'Rooms / Beds', rooms:'Private rooms', beds:'Dormitory beds', guest:'Test guest', product:'Product', gender:'Zone eligibility', arrival:'Arrival', departure:'Departure', group:'Required same-room group (optional)', single:'One room or bed per reservation. Matching group IDs require the same room. Charges and payments are test records only.', save:'Confirm test reservation', room:'Room', bed:'Bed', female:'Female', male:'Male', any:'Any / unspecified', clean:'Clean', dirty:'Needs cleaning', blocked:'Out of service', busy:'Reserved', free:'Available', confirmed:'Expected', checked_in:'In house', checked_out:'Checked out', assign:'Assign / move', checkin:'Check in', checkout:'Check out', finish:'Mark clean', block:'Block this date', unblock:'Remove block', empty:'No records yet. Create a test reservation to begin.', status:'Status', allocation:'Assigned resource', action:'Actions', saved:'Test operation saved', noResource:'Choose resource', search:'Search guest or reservation', conflict:'Inventory, zone, same-room or continuous-stay constraint failed.', scope:'Property or resource mismatch.', state:'Action unavailable in current state.', occupied:'A guest is still occupying this resource.', dateError:'Check in within the stay; set the simulated date to departure for checkout.', input:'Check your input.', dirtyError:'Target resource needs cleaning.', time:'Time', create:'Create reservation', cleanAction:'Mark clean', blockAction:'Maintenance block', snapshot:'Local demo · Not live inventory', storage:'Browser storage failed. Operation not committed.', guestError:'Enter a test guest name.', duplicate:'Duplicate reservation ID.' },
 ms: { overview:'Gambaran hartanah', orders:'Tempahan', tasks:'Pembersihan', audit:'Log aktiviti', local:'Mod ujian setempat', team:'Pembangunan · Operasi · Pasukan tapak', test:'RUANG KERJA UJIAN', notice:'Data rekaan sahaja. Tiada sambungan inventori sebenar, OTA, bayaran atau produksi.', date:'Tarikh operasi simulasi', new:'+ Tempahan ujian', footer:'Disimpan dalam pelayar ini sahaja · Jangan masukkan data tetamu sebenar', total:'Unit jualan', booked:'Ditempah malam ini', available:'Tersedia malam ini', pending:'Belum ditetapkan', units:'Bilik / Katil', rooms:'Bilik persendirian', beds:'Katil asrama', guest:'Tetamu ujian', product:'Produk', gender:'Kelayakan zon', arrival:'Ketibaan', departure:'Berlepas', group:'Kumpulan wajib sebilik (pilihan)', single:'Satu bilik atau katil setiap tempahan. ID kumpulan sama mesti sebilik. Caj dan bayaran ialah rekod ujian sahaja.', save:'Sahkan tempahan ujian', room:'Bilik', bed:'Katil', female:'Wanita', male:'Lelaki', any:'Bebas / tidak ditetapkan', clean:'Bersih', dirty:'Perlu dibersihkan', blocked:'Tidak beroperasi', busy:'Ditempah', free:'Tersedia', confirmed:'Dijangka tiba', checked_in:'Menginap', checked_out:'Sudah keluar', assign:'Tetapkan / pindah', checkin:'Daftar masuk', checkout:'Daftar keluar', finish:'Tandakan bersih', block:'Sekat tarikh ini', unblock:'Buang sekatan', empty:'Tiada rekod. Cipta tempahan ujian untuk bermula.', status:'Status', allocation:'Unit ditetapkan', action:'Tindakan', saved:'Tindakan ujian disimpan', noResource:'Pilih unit', search:'Cari tetamu atau tempahan', conflict:'Syarat inventori, zon, sebilik atau penginapan berterusan gagal.', scope:'Hartanah atau unit tidak sepadan.', state:'Tindakan tidak tersedia untuk status ini.', occupied:'Tetamu masih menggunakan unit ini.', dateError:'Daftar masuk dalam tempoh penginapan; gunakan tarikh berlepas untuk daftar keluar.', input:'Semak input.', dirtyError:'Unit sasaran belum bersih.', time:'Masa', create:'Cipta tempahan', cleanAction:'Tandakan bersih', blockAction:'Sekatan penyelenggaraan', snapshot:'Demo setempat · Bukan inventori langsung', storage:'Simpanan pelayar gagal. Tindakan tidak disimpan.', guestError:'Masukkan nama tetamu ujian.', duplicate:'ID tempahan berulang.' }
};
const more = {
zh:{secret_required:'请填写 Client Secret',not_configured:'还没有保存 SmartOrder 设置',sync_running:'正在同步，请稍后再试',integration_key_missing:'服务器缺少加密密钥文件，无法保存密钥',integration_key_mismatch:'服务器密钥文件变了，请重新填写 Client Secret',sync_user_inactive:'保存设置的管理员账号已停用，请重新保存',external_locked:'这张单来自 SmartOrder：改期、改价、改房型、取消请在 SmartOrder 操作',external_room_type:'SmartOrder 的订单只能换到同一房型的房间',sync_enabled:'请先关掉自动同步并保存，再转为本地订单',room_type_scope:'你的角色只能操作指定房型，这个操作涉及其他房型',import_undo_unavailable:'这次导入之后已经有其他操作，不能再整批撤销',import_sequence:'导入批次顺序不对，请重新选择文件导入',invoice_disabled:'请先在“发票设置”里开启发票并填写开票方名称',invoice_exists:'这张订单已有有效发票；如需重开，请先作废原发票',invoice_seller:'开启发票时必须填写开票方名称',tourism_country:'已开启旅游税：请先在订单里填写客人国籍再办理入住',cleaning_note:'前台设置已开启"脏 / 净房备注"，请在原因 / 备注里填写说明',dirty_room:'这是脏房，请先转为净房再办理入住（前台设置已开启"脏房不允许办理入住"）',enterpriseDetail:'企业客户详情',corporate:'企业储值',roomBusy:'占用',cancelSelectAll:'选择全部房间',cancelPicked:'已选',cancelTotal:'取消金额',cancelPickRoom:'请至少选择一间要取消的房间',calendar:'多日房态',details:'订单详情',nightly:'每晚房费（MYR）',source:'订单来源',notes:'运营备注',direct:'直接预订',walkin:'现场散客',booking:'Booking.com',airbnb:'Airbnb',agoda:'Agoda',other:'其他',due:'还需付款（负数为应退）',charge:'订单金额',paid:'已付金额',deposit:'押金余额',edit:'修改 / 续住',payment:'记录收款',refund:'记录退款',deposit_in:'收押金',deposit_out:'退押金',kind:'记录类型',amount:'金额（MYR）',method:'收付方式',cash:'现金',bank:'银行转账',card:'银行卡',ota:'OTA代收',record:'保存记录',transactions:'收付记录',cancelled:'已取消',cancel:'取消订单',reason:'取消原因',finalCharge:'取消后最终住宿费用（MYR）',cancelNote:'取消释放库存，不会自动退款。收退款须单独记录；最终费用按已确认政策填写。',locked:'房间已锁定，先解锁再换房。',lock:'锁定 / 解锁房间',lockedLabel:'已锁定',amountError:'请输入有效金额，最多两位小数。',refundError:'退款或退押金超过现有余额。',balance:'请先处理房费余额、超收退款和押金，再退房。',provisional:'内部预留，尚未人工分配',timelineHint:'点击空格建单，点击订单查看详情。虚线为内部预留；尚无拖拽和历史换床时间段视图。',emptyCell:'新建预订',close:'关闭',apply:'保存修改',financialNote:'仅记录测试收付，不扣款、不退款、不向OTA发送信息。',roomLocked:'已锁定房间',export:'导出测试订单CSV',unassigned:'未分配',dateError:'请核对实际操作日期及住宿区间。'},
en:{secret_required:'Enter the client secret',not_configured:'SmartOrder sync is not set up yet',sync_running:'A sync is already running; try again shortly',integration_key_missing:'The server has no encryption key file, so the secret cannot be stored',integration_key_mismatch:'The server key changed; enter the client secret again',sync_user_inactive:'The administrator who saved the settings is inactive; save them again',external_locked:'This stay comes from SmartOrder: change dates, price, room type or cancel it in SmartOrder.',external_room_type:'SmartOrder stays can only move to a room of the same type.',room_type_scope:'Your role is limited to certain room types, and this change touches another one.',import_undo_unavailable:'Something else has changed since this import, so it can no longer be undone as a whole.',import_sequence:'Import parts arrived out of order. Choose the file and import again.',invoice_disabled:'Turn on invoicing and enter the seller name in Invoice settings first.',invoice_exists:'This booking already has a valid invoice. Void it before issuing a new one.',invoice_seller:'Enter the seller name to turn on invoicing.',tourism_country:'Tourism tax is on: enter the guest nationality before check-in.',cleaning_note:'A note is required when changing clean status (front-desk rule is on).',dirty_room:'This room is dirty. Mark it clean before check-in (front-desk rule is on).',enterpriseDetail:'Corporate client',corporate:'Corporate stored value',roomBusy:'Occupied',cancelSelectAll:'Select all rooms',cancelPicked:'Selected',cancelTotal:'Cancelled amount',cancelPickRoom:'Select at least one room to cancel',calendar:'Reservation calendar',details:'Reservation details',nightly:'Nightly room rate (MYR)',source:'Booking source',notes:'Operations notes',direct:'Direct',walkin:'Walk-in',booking:'Booking.com',airbnb:'Airbnb',agoda:'Agoda',other:'Other',due:'Due / negative means refund owed',charge:'Accommodation charge',paid:'Net room payments',deposit:'Deposit held',edit:'Edit / extend stay',payment:'Record payment',refund:'Record refund',deposit_in:'Receive deposit',deposit_out:'Return deposit',kind:'Record type',amount:'Amount (MYR)',method:'Payment method',cash:'Cash',bank:'Bank transfer',card:'Card',ota:'Collected by OTA',record:'Save record',transactions:'Payment records',cancelled:'Cancelled',cancel:'Cancel reservation',reason:'Cancellation reason',finalCharge:'Final accommodation charge after cancellation (MYR)',cancelNote:'Cancellation releases inventory but does not refund money. Record refunds separately; use the agreed cancellation policy.',locked:'Room locked. Unlock before moving.',lock:'Lock / unlock room',lockedLabel:'Locked',amountError:'Enter a valid amount with up to two decimals.',refundError:'Refund exceeds available paid or deposit balance.',balance:'Resolve room balance, refunds and deposit before checkout.',provisional:'Internal hold; not assigned by staff',timelineHint:'Click a free cell to reserve; click a booking for details. Dashed cells are internal holds. No drag-and-drop or historical room-move segments yet.',emptyCell:'New reservation',close:'Close',apply:'Save changes',financialNote:'Test records only. No real charge, refund or OTA messages.',roomLocked:'Room locked',export:'Export test reservations CSV',unassigned:'Unassigned'},
ms:{secret_required:'Masukkan rahsia klien',not_configured:'Segerak SmartOrder belum ditetapkan',sync_running:'Segerak sedang berjalan',integration_key_missing:'Pelayan tiada fail kunci',integration_key_mismatch:'Kunci pelayan berubah; masukkan semula rahsia',sync_user_inactive:'Pentadbir tidak aktif; simpan semula',external_locked:'Penginapan dari SmartOrder: tukar tarikh, harga atau batal di SmartOrder.',external_room_type:'Hanya boleh tukar ke bilik jenis yang sama.',room_type_scope:'Peranan anda terhad kepada jenis bilik tertentu.',import_undo_unavailable:'Import ini tidak boleh dibatalkan lagi.',import_sequence:'Turutan import salah.',invoice_disabled:'Aktifkan invois dan isi nama penjual dalam Tetapan invois dahulu.',invoice_exists:'Tempahan ini sudah ada invois sah. Batalkan dahulu sebelum mengeluarkan semula.',invoice_seller:'Isi nama penjual untuk mengaktifkan invois.',tourism_country:'Cukai pelancongan aktif: isi kewarganegaraan tetamu dahulu.',cleaning_note:'Nota diperlukan untuk tukar status bersih.',dirty_room:'Bilik ini kotor. Bersihkan dahulu sebelum daftar masuk.',enterpriseDetail:'Pelanggan korporat',corporate:'Simpanan korporat',roomBusy:'Diduduki',cancelSelectAll:'Pilih semua bilik',cancelPicked:'Dipilih',cancelTotal:'Jumlah dibatalkan',cancelPickRoom:'Pilih sekurang-kurangnya satu bilik untuk dibatalkan',calendar:'Kalendar tempahan',details:'Butiran tempahan',nightly:'Kadar semalam (MYR)',source:'Sumber tempahan',notes:'Nota operasi',direct:'Terus',walkin:'Walk-in',booking:'Booking.com',airbnb:'Airbnb',agoda:'Agoda',other:'Lain-lain',due:'Baki / negatif bermakna perlu pulangan',charge:'Caj penginapan',paid:'Bayaran bersih',deposit:'Deposit dipegang',edit:'Edit / lanjut penginapan',payment:'Rekod bayaran',refund:'Rekod pulangan',deposit_in:'Terima deposit',deposit_out:'Pulangkan deposit',kind:'Jenis rekod',amount:'Amaun (MYR)',method:'Kaedah bayaran',cash:'Tunai',bank:'Pindahan bank',card:'Kad',ota:'Dikutip OTA',record:'Simpan rekod',transactions:'Rekod bayaran',cancelled:'Dibatalkan',cancel:'Batalkan tempahan',reason:'Sebab pembatalan',finalCharge:'Caj akhir selepas pembatalan (MYR)',cancelNote:'Pembatalan melepaskan inventori, bukan memulangkan wang. Rekod pulangan secara berasingan mengikut polisi.',locked:'Bilik dikunci. Buka kunci sebelum pindah.',lock:'Kunci / buka kunci bilik',lockedLabel:'Dikunci',amountError:'Masukkan amaun sah dengan maksimum dua perpuluhan.',refundError:'Pulangan melebihi baki bayaran atau deposit.',balance:'Selesaikan baki, pulangan dan deposit sebelum daftar keluar.',provisional:'Pegangan dalaman; belum ditetapkan staf',timelineHint:'Klik petak kosong untuk tempahan, klik tempahan untuk butiran. Garis putus ialah pegangan dalaman. Belum menyokong seret atau sejarah pindah mengikut masa.',emptyCell:'Tempahan baharu',close:'Tutup',apply:'Simpan perubahan',financialNote:'Rekod ujian sahaja. Tiada caj, pulangan atau mesej OTA sebenar.',roomLocked:'Bilik dikunci',export:'Eksport tempahan ujian CSV',unassigned:'Belum ditetapkan'}
};
for(const language of Object.keys(more)) Object.assign(words[language],more[language],operationsDisplayWords[language]);
const backend=new Backend();
let writing=false, pendingMutation=null;
let calendarInteractions,communications,selfCheckinUI;
function leaveDialogs(){if(communications?.isBusy()||selfCheckinUI?.isBusy())return false;return (selfCheckinUI?.leave()??true)&&(communications?.leave()??true);}
const key = 'cohub-pms-demo-v1';
let state = seed(), lang = 'zh', propertyId = 'TEST-KL', view = 'home';

const sourceValues=['direct','walkin','booking','airbnb','agoda','tripcom','expedia','traveloka','tiket','bookingengine','chinesesite','rednote','neppan','hostelworld','tujia','vrbo','xiaozhu','temairazu','rakuten','klook','other'];
let calendarGroupsCollapsed=false;
let customerQuery='',navigationCollapsed=false;
let channelView = {};
let calendarDate='2027-01-10', calendarStatus='all', calendarSource='all', dailyDate=null;
const calendarLeadDays=2;
const calendarStartFor=day=>new Date(Date.parse(day+'T00:00:00Z')-calendarLeadDays*86400000).toISOString().slice(0,10);
let displaySource=true, displayBalance=true, displayAvailability=true, compactRows=false;
const calendarSchemes=['status','channel','statusOnly','channelOnly'];
const displayStatuses=['confirmed','checked_in','maintenance','out_of_service','hold'];
const statusPalette=['default','aqua','green','peach','violet','red','slate'];
let displayPrice=false,calendarScheme='status',calendarTone='light',dailyGroup='product',showOccupant=false;
let calendarColors={},lastDisplayKey='';
function displayKey(){return 'jovian.calendar.v2.'+JSON.stringify([backend.user?.id||'local',propertyId]);}
function loadCalendarDisplay(){
  const key=displayKey();
  if(key===lastDisplayKey)return;
  let saved={},legacyScheme,legacyPrice=false;
  try{
    legacyScheme=localStorage.getItem('jovian.calendarScheme');
    legacyPrice=localStorage.getItem('jovian.calendarPrice')==='1';
    saved=JSON.parse(localStorage.getItem(key))||{};
  }catch{}
  const validGroup=value=>['product','room','group'].includes(value)?value:'product';
  calendarGroup=validGroup(saved.group);dailyGroup=validGroup(saved.dailyGroup);
  calendarSpan=[7,14,30].includes(saved.span)?saved.span:30;
  calendarScheme=[saved.scheme,legacyScheme,'status'].find(s=>calendarSchemes.includes(s));
  calendarTone=saved.tone==='dark'?'dark':'light';
  displayPrice=typeof saved.price==='boolean'?saved.price:legacyPrice;
  showOccupant=saved.occupants===true;
  displaySource=saved.source!==false;displayBalance=saved.balance!==false;
  displayAvailability=saved.availability!==false;compactRows=saved.compact===true;
  calendarColors=Object.fromEntries(displayStatuses.map(k=>[k,statusPalette.includes(saved.colors?.[k])?saved.colors[k]:'default']));
  lastDisplayKey=key;
}
function openCalendarDisplay(){
  const key=displayKey(),L=rateLabel;
  const select=(name,title,value,list)=>`<label>${escape(title)}<select name="${name}">${list.map(([id,label])=>`<option value="${id}" ${id===value?'selected':''}>${escape(label)}</option>`).join('')}</select></label>`;
  const grouping=[['product',t('roomTypes')],['room',t('physicalRoom')],['group',t('roomGroups')]];
  const hues=[L('默认','Default','Lalai'),L('青','Aqua','Hijau biru'),L('绿','Green','Hijau'),L('橙','Orange','Jingga'),L('紫','Purple','Ungu'),L('红','Red','Merah'),L('灰','Slate','Kelabu')];
  const flags=[['price',displayPrice,t('showPrice')],['occupants',showOccupant,L('优先显示入住人','Prefer occupant name','Utamakan nama penghuni')],['source',displaySource,t('source')],['balance',displayBalance,t('due')],['availability',displayAvailability,t('dailyAvailable')],['compact',compactRows,t('compactRows')]];
  openUtility('displaySettings',`<form id="display-form" data-calendar-preferences>
    <div class="display-pairs">
    ${select('group',L('日历排序','Calendar order','Susunan kalendar'),calendarGroup,grouping)}
    ${select('dailyGroup',L('单日排序','Day view order','Susunan harian'),dailyGroup,grouping)}
    ${select('scheme',t('colourScheme'),calendarScheme,calendarSchemes.map(v=>[v,t('scheme_'+v)]))}
    ${select('tone',L('底色与文字','Background and text','Latar dan teks'),calendarTone,[['light',L('浅色黑字','Light, black text','Cerah, teks hitam')],['dark',L('深色白字','Dark, white text','Gelap, teks putih')]])}
    ${select('span',t('windowDays'),calendarSpan,[7,14,30].map(n=>[n,String(n)]))}
    <button type="button" id="open-operations-display">${t('operationsDisplay')}</button></div>
    <fieldset class="display-pairs"><legend>${L('显示内容','Display options','Pilihan paparan')}</legend>
    ${flags.map(([name,checked,label])=>`<label class="check-label"><input type="checkbox" name="${name}" ${checked?'checked':''}>${escape(label)}</label>`).join('')}</fieldset>
    <details data-display-colors><summary>${L('状态颜色','Status colours','Warna status')}</summary><div class="display-pairs">
    ${displayStatuses.map(k=>`<div data-status-sample="${k}"><span aria-hidden="true"></span>${select('color-'+k,t(k),calendarColors[k],statusPalette.map((id,i)=>[id,hues[i]]))}</div>`).join('')}</div></details>
    <p class="muted">${L('显示偏好仅在本浏览器对当前账号和门店生效。','Display preferences apply to this account and property in this browser.','Pilihan paparan untuk akaun dan hartanah ini dalam pelayar ini sahaja.')}</p>
    <div class="actions"><button type="button" data-display-cancel>${L('取消','Cancel','Batal')}</button><button class="primary" type="submit">${t('apply')}</button></div>
  </form>`);
  const form=$('#display-form'),f=form.elements;
  const samples=()=>{
    for(const item of form.querySelectorAll('[data-status-sample]')){
      const color=f['color-'+item.dataset.statusSample].value;
      item.className=`tone-${f.tone.value} status-${color}`;
    }
  };
  form.onchange=samples;samples();
  $('#open-operations-display').onclick=()=>goView('operationsDisplay');
  form.querySelector('[data-display-cancel]').onclick=()=>$('#utility-dialog').close();
  form.onsubmit=e=>{
    e.preventDefault();
    if(key!==displayKey())return $('#utility-dialog').close();
    const next={span:Number(f.span.value),group:f.group.value,dailyGroup:f.dailyGroup.value,scheme:f.scheme.value,tone:f.tone.value,
      colors:Object.fromEntries(displayStatuses.map(k=>[k,f['color-'+k].value])),
      ...Object.fromEntries(flags.map(([name])=>[name,f[name].checked]))};
    try{localStorage.setItem(key,JSON.stringify(next));}catch{$('#utility-error').textContent=t('storage');return;}
    lastDisplayKey='';loadCalendarDisplay();
    $('#utility-dialog').close();
    const daily=view==='dailyStays'&&$('[data-daily-query]');
    if(daily)daily.requestSubmit();else render();
  };
}
let boardQuery=null,boardPage=0;
let calendarSpan=30, calendarProduct='all', calendarGender='all', calendarRoomType='all', calendarRoomGroup='all', calendarQuery='', calendarGroup='product';
const $ = s => document.querySelector(s);
const t = k => words[lang][k] || k;
const distributionScreen = {};
const distributionViews = ['bookingEngineSetup','bookingPayments','icalWorkspace'];
for(const [locale, labels] of Object.entries(distributionWords)){
  for(const key of distributionViews)words[locale][key]=labels[key];
}
function renderDistribution(){
  $('#content').innerHTML='<div class="distribution-workspace"></div>';
  const draftUrl = '/api/distribution-draft?' + new URLSearchParams({propertyId});
  const csrf = backend.csrf;
  const remote = backend.shared ? {
    load: () => backend.request(draftUrl),
    save: (revision, draft) => backend.request(draftUrl, {
      method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},
      body:JSON.stringify({revision,draft}),
    }),
  } : null;
  mountDistribution($('.distribution-workspace'), {
    view,state,propertyId,userId:backend.user?.id||'local',editable:can('site_save'),
    storage:remote ? null : localStorage,remote,lang,t,escape,currency,sources:channelSources(state,propertyId),
    openUtility,dialog:$('#utility-dialog'),formError:$('#utility-error'),goView,
    chooseProperty:id=>switchProperty(id,'bookingEngineSetup'),
    screen:distributionScreen,origin:window.location.origin,
    preparation:()=>bookingPreparationPanel({state,propertyId,from:businessDate(),to:businessDate(),lang,escape}),
  });
}

const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function displayPreferences(){return state.properties.find(p=>p.id===propertyId)?.displayPreferences||{};}
const paymentMethodIds=['cash','bank','card','ota'];
function configuredIds(key,defaults,options){return preferenceOptions(defaults,displayPreferences()[key],options).map(row=>row.id);}
function paymentOptions(defaults=paymentMethodIds){
 const base=configuredIds('payments',defaults);
 // Named methods (收款方式设置) follow their base method and are posted as that method.
 const named=directoryEntries(state,propertyId,'paymentMethod').filter(r=>r.active&&base.includes(r.base));
 return opts(base)+named.map(r=>`<option value="pm:${escape(r.entryId)}">${escape(r.name)}（${escape(t(r.base))}）</option>`).join('');
}
function paymentMethodValue(value){if(!String(value).startsWith('pm:'))return {method:value};const r=directoryEntries(state,propertyId,'paymentMethod').find(x=>x.entryId===value.slice(3));return r?{method:r.base,methodId:r.entryId}:{method:value};}
function channelChoices(keep){const rows=channelSources(state,propertyId);return configuredIds('channels',sourceValues,{keep}).filter(id=>id===keep||!rows.some(r=>r.sourceId===id&&!r.active));}
function showOperationsDisplay(){
  $('#content').innerHTML='<div id="operations-display-root"></div>';
  const rooms=state.physicalRooms.filter(room=>room.propertyId===propertyId&&!room.archived);
  const types=state.roomTypes.filter(type=>type.propertyId===propertyId&&!type.archived)
    .sort((a,b)=>a.sortOrder-b.sortOrder).map(type=>({id:type.id,label:typeName(type,lang,type.id)}));
  bindOperationsDisplay($('#operations-display-root'),{view,preferences:displayPreferences(),rooms,types,payments:paymentMethodIds,channels:sourceValues,t,
    editable:can('display_preferences_save'),errorText,save:preferences=>commit({type:'display_preferences_save',preferences})});
  if(view==='operationsDisplay')renderFrontDeskRules();
  bindFrontDeskTabs($('#operations-display-root'),{view,state:nightAuditState(),propertyId,lang,escape,t,can});
}
// 前台设置 · 功能开关 / 住宿默认规则 (reference). Switches save immediately.
function renderFrontDeskRules(){
  const root=$('#operations-display-root');if(!root)return;
  const rules=frontDeskRules(state,propertyId),desk=deskSettings(state,propertyId).frontdesk?.values||{},can_=can('display_preferences_save');
  const row=(key,title,help)=>`<label class="rule-row"><span><b>${escape(title)}</b><small>${escape(help)}</small></span><input type="checkbox" data-rule="${key}" ${rules[key]?'checked':''} ${can_?'':'disabled'}></label>`;
  const box=document.createElement('section');box.className='panel front-desk-rules';
  box.innerHTML=`<div class="panel-head"><h2>${rateLabel('功能开关','Switches','Suis')}</h2></div>
   ${row('channelOrderNo',rateLabel('订单信息 - 渠道订单号','Booking field: channel order number','Nombor pesanan saluran'),rateLabel('录入订单时允许手动填写渠道订单号。','Allow typing a channel order number when entering a booking.','Benarkan isi nombor pesanan saluran.'))}
   ${row('blockDirtyCheckin',rateLabel('脏房不允许办理入住','No check-in to a dirty room','Tiada daftar masuk ke bilik kotor'),rateLabel('开启后，脏房必须先转为净房才可以办理入住。','When on, a dirty room must be cleaned before check-in.','Bilik kotor mesti dibersihkan dahulu.'))}
   ${row('stayoverDirty',rateLabel('连住房自动置为脏房','Stay-over rooms turn dirty','Bilik penginapan jadi kotor'),rateLabel('夜审时自动把连住房置为脏房；连住最后一天不置脏，仍由办理退房控制。','At night audit, rooms with a guest staying on turn dirty; the last night is still handled by checkout.','Semasa audit malam, bilik penginapan jadi kotor.'))}
   ${row('cleaningNote',rateLabel('脏 / 净房备注','Note when changing clean status','Nota status bersih'),rateLabel('开启后，转脏 / 净房时弹出备注框。','When on, changing a room to dirty / clean asks for a note.','Minta nota semasa tukar status.'))}
   ${row('closedInMetrics',rateLabel('关房计入经营指标','Closed rooms count in metrics','Bilik ditutup dikira'),rateLabel('开启后，关闭（维修 / 停售）的房间仍算在 Occ、RevPAR 的可售房数里；关闭时不算。','When on, closed (maintenance / off-sale) rooms stay in the available count for Occ and RevPAR; when off they are left out.','Bilik ditutup kekal dalam kiraan Occ dan RevPAR.'))}
   ${row('hourlyAsNight',rateLabel('钟点房计入间夜','Hourly stays count as room-nights','Bilik jam dikira malam bilik'),rateLabel('开启后，钟点房按一个间夜计入已售房数（影响 Occ、ADR）；关闭时只计房费不计间夜。','When on, an hourly stay counts as one sold room-night (affects Occ and ADR); when off only its revenue counts.','Penginapan jam dikira satu malam bilik.'))}
   <label class="rule-row"><span><b>${rateLabel('延迟退房判定','Late check-out rule','Peraturan daftar keluar lewat')}</b><small>${rateLabel('退房当天超过默认退房时间多少分钟，算延迟退房（0 = 不判定）。办理退房时会提示，并记在订单上。','Minutes past the default check-out time on the departure day before a check-out counts as late (0 = off). Check-out shows a notice and records it on the booking.','Minit selepas masa daftar keluar (0 = tutup).')}</small></span><input type="number" min="0" max="720" step="5" data-rule-number="lateCheckoutMinutes" value="${rules.lateCheckoutMinutes}" ${can_?'':'disabled'}></label>
   <p class="muted">${rateLabel('预离房不允许办理入住：JOVIAN 一直如此，房间有在住客人时不能再办理入住。','Due-out rooms: JOVIAN never allows a check-in while a guest is still in the room.','Bilik dengan tetamu menginap tidak boleh didaftar masuk.')}</p>
   <h3>${rateLabel('住宿默认规则','Stay defaults','Lalai penginapan')}</h3><form id="stay-default-times" class="filter-bar"><label>${rateLabel('默认入住时间','Default check-in time','Masa daftar masuk')}<input type="time" name="checkinTime" value="${escape(desk.checkinTime||'15:00')}"></label><label>${rateLabel('默认退房时间','Default check-out time','Masa daftar keluar')}<input type="time" name="checkoutTime" value="${escape(desk.checkoutTime||'12:00')}"></label><button class="primary" ${can('desk_setting_save')||can('room_type_save')?'':'disabled'}>${rateLabel('保存','Save','Simpan')}</button></form><p id="rules-error" class="error"></p>`;
  root.prepend(box);
  box.querySelectorAll('[data-rule-number]').forEach(input=>input.onchange=async()=>{const v=Number(input.value);try{await commit({type:'display_preferences_save',preferences:{frontDeskRules:{[input.dataset.ruleNumber]:v}}});$('#rules-error').textContent='';successFlash();}catch(err){input.value=rules[input.dataset.ruleNumber];$('#rules-error').textContent=errorText(err);}});
  box.querySelectorAll('[data-rule]').forEach(cb=>cb.onchange=async()=>{try{await commit({type:'display_preferences_save',preferences:{frontDeskRules:{[cb.dataset.rule]:cb.checked}}});}catch(err){cb.checked=!cb.checked;$('#rules-error').textContent=errorText(err);}});
  $('#stay-default-times').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{await commit({type:'desk_setting_save',section:'frontdesk',...Object.fromEntries((['checkinTime','checkoutTime','welcome','checklist']).map(k=>[k,k in v?v[k]:(desk[k]||'')]))});$('#rules-error').textContent='';successFlash();}catch(err){$('#rules-error').textContent=errorText(err);}};
}

const opts = (values, selected) => values.map(v => `<option value="${escape(v)}" ${selected===v?'selected':''}>${escape(t(v))}</option>`).join('');
const businessDate = () => $('#date').value;
const nextDay = d => new Date(Date.parse(`${d}T00:00:00Z`)+86400000).toISOString().slice(0,10);
function errorText(error) { const map = { dirty:'dirtyError', date:'dateError', guest:'guestError', amount:'amountError', refund:'refundError' }; return t(map[error.message] || (words[lang][error.message] ? error.message : 'conflict')); }
// Role changes need not increment a property revision. Only the latest
// snapshot requested by this login may update the shared desk.
let deskRead=0,deskReadFailed=false;
function accessKey(source,id){
  if(!source?.deskAccess)return null;
  const access=source.deskAccess;
  return JSON.stringify([id,access.role,access.propertyRoles?.[id],(access.allowedActionsByProperty?.[id]||[]).slice().sort(),
    source.roomScopeLimited?.includes(id)||false,
    source.roomScopeLimited?.includes(id)?source.roomTypes.filter(t=>t.propertyId===id).map(t=>t.id).sort():null]);
}
function clearDeskOverlays(){
  for(const id of ['utility','order','detail','property']){
    const dialog=$('#'+id+'-dialog');
    if(dialog.open)dialog.close();
  }
  $('#utility-body').replaceChildren();
  $('#detail-body').replaceChildren();
  $('#property-cards').replaceChildren();
  if(composer.isOpen())composer.close();
  detailId=null;
  boardQuery=null;boardPage=0;resetHk();resetMealDesk();resetListFilters('all');
}
function showReadFailure(){
  $('#content').innerHTML=`<section class="panel" role="alert" data-desk-refresh-error>
    <h2>${rateLabel('暂时无法核对门店权限','Unable to verify property access','Akses premis tidak dapat disahkan')}</h2>
    <p>${rateLabel('页面已暂停操作。请检查网络后重新刷新。','Actions are paused. Check the connection and refresh.','Tindakan dijeda. Semak sambungan dan muat semula.')}</p>
    <button class="primary" type="button" data-desk-retry>${t('refresh')}</button></section>`;
  $('[data-desk-retry]').onclick=()=>$('#refresh').click();
  $('#nav').replaceChildren();$('#global-nav').replaceChildren();
  for(const id of ['new','guest-messages','self-checkin'])$('#'+id).disabled=true;
  if($('#staff-context'))$('#staff-context').textContent='';
}
async function refreshShared(){
  const seq=++deskRead,user=backend.user;
  const active=()=>seq===deskRead&&backend.user===user;
  let fresh;
  try{
    fresh=await backend.state();
    if(!active())return false;
    if(!fresh.properties.length&&!(fresh.noPropertyYet&&(fresh.deskAccess?.role??user?.role)==='admin'))throw new Error('emptyAccess');
  }catch(error){
    if(!active())return false;
    throw error;
  }
  const previous=accessKey(state,propertyId);
  if(previous&&previous!==accessKey(fresh,propertyId)){
    clearDeskOverlays();
    if(!fresh.properties.some(p=>p.id===propertyId))view='home';
  }
  state=fresh;
  deskReadFailed=false;
  // Keep navigation in sync with the same property grants as this snapshot.
  if(state.deskAccess&&backend.user)Object.assign(backend.user,state.deskAccess);
  // The catalog page hides its create-property panel for a trial account; the server
  // refuses the command for that origin anyway, so this is display only.
  try{window.__pmsUserOrigin=backend.user?.origin||'staff';}catch{}
  // A fresh installation has no property at all. That is a state to show, not an
  // access failure: throwing here would leave the administrator unable to reach the
  // control that creates the first property.
  if(!state.properties.length){
    propertyId=null;
    if(state.noPropertyYet&&backend.user&&backend.user.role==='admin'){view='resourcesSettings';}
    else throw new Error('emptyAccess');
  }else if(!state.properties.some(p=>p.id===propertyId))propertyId=state.properties[0]?.id;
  render();
  return true;
}
// Shared mode returns one merged state for every authorized property, so business-day data is per property.
function nightAuditState(){
  return {...state, businessDate:(state.businessDates?state.businessDates[propertyId]:state.businessDate)??null,
    orders:(state.orders||[]).filter(o=>o.propertyId===propertyId),
    nightAudits:(state.nightAudits||[]).filter(a=>a.propertyId===propertyId),
    shiftTypes:(state.shiftTypes||[]).filter(s=>s.propertyId===propertyId),
    handovers:(state.handovers||[]).filter(h=>h.propertyId===propertyId)};
}
let flashTimer;
function clearFlash(){clearTimeout(flashTimer);$('#message').textContent='';}
function successFlash(){clearFlash();const message=t('saved');$('#message').textContent=message;flashTimer=setTimeout(()=>{if($('#message').textContent===message)$('#message').textContent='';},4000);flashTimer?.unref?.();}
async function commit(command) {
  if(command.type==='checkin'){
    const o=state.orders.find(o=>o.id===command.orderId);
    if(o?.hourly&&Date.now()<Date.parse(o.hourly.usageDate+'T'+o.hourly.startTime+':00+08:00')&&!window.confirm('钟点房尚未到预订时段，确认提前入住？ / Before hourly window. Check in early?'))return;
  }
  if(command.type==='checkout'&&!command.checkoutReviewed){openCheckout(command.orderId);return;}
  if(deskReadFailed)throw new Error('connection');
  if(writing)throw new Error('busy');
  if(backend.shared)deskRead++;
  writing=true;let savedResult;
  try{
    if(backend.shared){
      if(!backend.user)throw new Error('login_required');
      // A transport retry reuses this exact request key; never blindly create a second payment.
      // An explicit date in the command wins; the work date is only a default.
      const payload={propertyId,date:businessDate(),...command}, fingerprint=JSON.stringify(payload);
      if(pendingMutation&&pendingMutation.fingerprint!==fingerprint)throw new Error('uncertain');
      pendingMutation??={key:crypto.randomUUID(),revision:state.revisions[propertyId],fingerprint};
      const {key,revision}=pendingMutation;
      let result;
      try{result=await backend.execute(payload,revision,key);}
      catch(e){
        if(e instanceof TypeError)result=await backend.execute(payload,revision,key);
        else{if(e.status)pendingMutation=null;throw e;}
      }
      savedResult=result;await refreshShared();pendingMutation=null;
    }else{
      const commandId=crypto.randomUUID();const updated=apply(state,{propertyId,id:commandId,at:new Date().toISOString(),date:businessDate(),...command});savedResult={id:commandId};
      try{localStorage.setItem(key,JSON.stringify(updated));}catch{throw new Error('storage');}
      state=updated;render();
    }
    successFlash();queueDepartureCleaning(command,savedResult);return savedResult;
  }catch(e){
    if(e.status)pendingMutation=null;
    if(backend.shared && e.message==='stale_revision')await refreshShared();
    if(e.status===401){backend.user=null;showLogin();}
    throw e;
  }finally{writing=false;if($('#message').textContent===t('busy'))successFlash();}
}

function roomAllocation(o){
  const L=rateLabel,moving=!!o.resourceId;
  const type=state.roomTypes.find(r=>r.propertyId===propertyId&&r.id===o.roomTypeId);
  const roomType=typeName(type,lang,t(o.productId)+' · '+t(o.gender));
  const end=new Date(Date.parse(o.end+'T00:00:00Z')-86400000).toISOString().slice(0,10);
  const fixed=o.hourly||o.group,day=businessDate();
  const first=!fixed&&day>o.start&&day<o.end?day:o.start;
  const title=moving?L('换房 / 换床','Move room or bed','Pindah bilik atau katil'):L('排房 / 分配床位','Assign room or bed','Tetapkan bilik atau katil');
  return `<section class="calendar-allocation" data-stay-allocation>
    <h3>${title}</h3>
    <label>${t('roomTypes')}<select disabled><option>${escape(roomType)}</option></select></label>
    ${moving?`<label>${L('换房起始夜','Move from','Mula pindah')}
      <input id="detail-move-from" type="date" min="${o.start}" max="${fixed?o.start:end}" value="${first}" required ${fixed?'readonly':''}></label>`:''}
    <label>${L('房间 / 床位','Room or bed','Bilik atau katil')}
      <select id="detail-resource" aria-describedby="allocation-state"></select></label>
    ${moving?`<label class="allocation-reason">${L('换房原因','Reason for move','Sebab pindah')}
      <input id="detail-move-reason" required maxlength="200"></label>`:''}
    <button type="button" class="primary" id="detail-assign">${moving?L('确认换房','Confirm move','Sahkan pindahan'):L('确认排房','Assign','Tetapkan')}</button>
    <label class="check-label"><input type="checkbox" id="toggle-lock" ${o.locked?'checked':''} ${can('lock')&&moving?'':'disabled'}>${t('lockStay')}</label>
    <p id="allocation-state" role="status" class="muted"></p>
  </section>`;
}
function bindRoomAllocation(o,act){
  const root=$('[data-stay-allocation]');
  if(!root)return;
  const L=rateLabel,select=$('#detail-resource'),date=$('#detail-move-from'),reason=$('#detail-move-reason');
  const submit=$('#detail-assign'),info=$('#allocation-state'),pid=propertyId;
  const issues={
    current:L('当前房间','Current assignment','Penempatan semasa'),
    occupied:t('roomBusy'),dirty:t('dirty'),blocked:L('关房','Blocked','Ditutup'),
    review:L('需核对库存','Check availability','Semak ketersediaan'),
    scope:L('没有排房权限。','No permission to assign rooms.','Tiada kebenaran untuk menetapkan bilik.'),
    locked:t('locked'),date:t('dateError'),state:L('请重新打开订单。','Reopen the stay.','Buka semula penginapan.'),
    audited:L('已夜审的日期不能调整。','An audited night cannot be changed.','Malam yang telah diaudit tidak boleh diubah.'),
    future_room_move:L('在住订单不能提前执行未来的换房。','An in-house stay cannot move to a future date.','Tetamu yang menginap tidak boleh dipindah ke tarikh akan datang.'),
    segmented_stay:L('同房住宿只能整段换房。','Grouped stays move for the full stay.','Penginapan berkumpulan dipindah untuk seluruh tempoh.')
  };
  function update(){
    const wanted=select.value,from=date?date.value:o.start;
    const live=state.orders.find(r=>r.id===o.id&&r.propertyId===pid);
    const stale=propertyId!==pid||!live||live.resourceId!==o.resourceId||o.start!==live.start||o.end!==live.end||o.status!==live.status;
    const result=stale?{issue:'state',choices:[]}:assignmentChoices(state,pid,o.id,from,businessDate());
    const issue=result.issue||(!can('assign')?'scope':'');
    const choices=result.choices;
    select.innerHTML=`<option value="">${t('noResource')}</option>`+choices.map(r=>{
      const desc=[r.label,r.reason&&issues[r.reason],r.reason!=='dirty'&&t(r.clean?'clean':'dirty')].filter(Boolean);
      return `<option value="${escape(r.id)}" ${r.reason?'disabled':''} data-room-option="${r.reason||'available'}">${escape(desc.join(' · '))}</option>`;
    }).join('');
    const target=choices.find(r=>r.id===wanted&&!r.reason);
    select.value=target?.id||o.resourceId||'';
    const count=choices.filter(r=>!r.reason).length;
    const unavailable=!!issue||!count;
    select.disabled=submit.disabled=unavailable;
    if(date)date.disabled=stale||!can('assign')||!!live.locked;
    if(reason)reason.disabled=unavailable;
    info.textContent=issue?issues[issue]:count?
      `${from} → ${o.end} · ${L('可选房间 / 床位','Available rooms or beds','Bilik atau katil tersedia')} ${count}`:
      L('该时段没有其他可选房间或床位。','No other room or bed is available for this period.','Tiada bilik atau katil lain tersedia untuk tempoh ini.');
    return target;
  }
  update();
  if(date)date.onchange=()=>{update();$('#detail-error').textContent='';};
  select.onchange=()=>{$('#detail-error').textContent='';};
  submit.onclick=async()=>{
    if(!root.isConnected||submit.disabled||writing)return;
    const target=update();
    if(submit.disabled)return;
    if(!target){$('#detail-error').textContent=L('请选择可用房间或床位。','Select an available room or bed.','Pilih bilik atau katil yang tersedia.');return;}
    if(reason&&!reason.value.trim()){
      $('#detail-error').textContent=L('请填写换房原因。','Enter a reason for the move.','Masukkan sebab pindah.');reason.focus();return;
    }
    submit.disabled=true;
    try{
      await act({type:'assign',resourceId:target.id,...(date?{fromDate:date.value,reason:reason.value.trim()}:{})});
    }finally{if(root.isConnected)update();}
  };
}
// Reference "改价记录": one row per save (batch), grouped by plan and room type, with filters.
let rateHistoryFilter={};
function renderRateHistory(){
  $('#content').innerHTML=rateHistoryPage({state,propertyId,lang,t,escape,currency,filter:rateHistoryFilter});
  const form=$('#rate-history-filter');
  form.onsubmit=e=>e.preventDefault();
  form.onchange=()=>{rateHistoryFilter=Object.fromEntries(new FormData(form));renderRateHistory();};
  form.querySelector('[data-rate-history-reset]').onclick=()=>{rateHistoryFilter={};renderRateHistory();};
}
// 记一笔 (store bookkeeping). Reference: 设置 → 财务设置 → 记一笔设置, and 统计 → 数据中心 → 记一笔.
function renderCashNoteSettings(){
  const items=directoryEntries(state,propertyId,'noteItem');
  const col=dir=>`<div class="note-col"><div class="panel-head"><h3>${dir==='income'?rateLabel('收入项','Income items','Item pendapatan'):rateLabel('支出项','Expense items','Item perbelanjaan')}</h3></div><ul class="note-items">${items.filter(r=>r.direction===dir).map(r=>`<li class="${r.active?'':'muted'}"><span>${escape(r.name)}</span><button type="button" data-note-toggle="${escape(r.entryId)}">${r.active?rateLabel('停用','Disable','Nyahaktif'):rateLabel('启用','Enable','Aktifkan')}</button></li>`).join('')||`<li class="muted">${rateLabel('暂无','None yet','Tiada')}</li>`}</ul><form class="note-add" data-note-add="${dir}"><input name="name" maxlength="100" required placeholder="${escape(dir==='income'?rateLabel('新增收入项，例如 停车费','New income item, e.g. parking','Item baharu'):rateLabel('新增支出项，例如 水电费','New expense item, e.g. utilities','Item baharu'))}"><button class="primary" ${can('directory_entry_save')||can('room_type_save')?'':'disabled'}>＋</button></form></div>`;
  $('#content').innerHTML=`<section class="panel cash-note-settings"><div class="panel-head"><h2>${t('cashNoteSettings')}</h2></div><p class="muted">${rateLabel('记一笔用于门店日常收支（如停车费、水电费、员工开支），不进入客人账单，也不计入住宿营业额。','Bookkeeping records day-to-day store income and expenses (parking, utilities, staff costs). It never touches a guest bill and is not accommodation revenue.','Untuk pendapatan dan perbelanjaan harian kedai; tidak masuk bil tetamu.')}</p><div class="note-grid">${col('income')}${col('expense')}</div><p id="note-settings-error" class="error"></p></section>`;
  $('#content').querySelectorAll('[data-note-add]').forEach(form=>form.onsubmit=async e=>{e.preventDefault();try{await commit({type:'directory_entry_save',kind:'noteItem',name:form.elements.name.value,direction:form.dataset.noteAdd,active:true});renderCashNoteSettings();}catch(err){$('#note-settings-error').textContent=errorText(err);}});
  $('#content').querySelectorAll('[data-note-toggle]').forEach(b=>b.onclick=async()=>{const r=items.find(x=>x.entryId===b.dataset.noteToggle);try{await commit({type:'directory_entry_save',kind:'noteItem',entryId:r.entryId,name:r.name,direction:r.direction,active:!r.active});renderCashNoteSettings();}catch(err){$('#note-settings-error').textContent=errorText(err);}});
}
let cashNoteFilter=null,cashNoteTab='item',cashNoteOpen=false;
function renderCashNotes(){
  const today=businessDate()||new Date().toISOString().slice(0,10);
  cashNoteFilter??={from:today.slice(0,8)+'01',to:today};
  const f=cashNoteFilter,items=directoryEntries(state,propertyId,'noteItem'),rooms=state.resources.filter(r=>r.propertyId===propertyId&&!r.archived);
  const all=cashNotes(state,propertyId).filter(n=>n.date>=f.from&&n.date<=f.to).sort((a,b)=>(b.date+b.at).localeCompare(a.date+a.at));
  const live=all.filter(n=>!n.voided),sum=d=>live.filter(n=>n.direction===d).reduce((x,n)=>x+n.amount,0);
  const income=sum('income'),expense=sum('expense');
  const groupBy=key=>{const m=new Map();for(const n of live){const k=n[key];const g=m.get(k)||{key:k,income:0,expense:0};g[n.direction]+=n.amount;m.set(k,g);}return [...m.values()];};
  const methodName=m=>t(m)||m,roomName=id=>rooms.find(r=>r.id===id)?.name||'';
  const groups=groupBy(cashNoteTab==='item'?'itemName':'method');
  $('#content').innerHTML=`<section class="panel cash-notes"><div class="panel-head"><h2>${t('cashNotes')}</h2><form id="cash-note-range" class="range"><input type="date" name="from" value="${f.from}">${rateLabel('至','to','hingga')}<input type="date" name="to" value="${f.to}"></form></div>
  <div class="note-kpis"><div><small>${rateLabel('净收入','Net','Bersih')}</small><b>${currency(income-expense)}</b></div><div><small>${rateLabel('总收入','Income','Pendapatan')}</small><b>${currency(income)}</b></div><div><small>${rateLabel('总支出','Expense','Perbelanjaan')}</small><b>${currency(expense)}</b></div></div>
  <details class="note-new" ${cashNoteOpen||!items.some(i=>i.active)?'open':''}><summary>＋ ${rateLabel('记一笔','Add entry','Tambah catatan')}</summary>${limitedDesk()?`<p class="muted" data-note-scope>${rateLabel('仅可查看和登记关联授权房间的收支。','Only entries linked to your permitted rooms can be viewed and recorded.','Hanya catatan bagi bilik yang dibenarkan boleh dilihat dan direkodkan.')}</p>`:''}${items.some(i=>i.active)?`<form id="cash-note-form" class="form-grid"><label>${rateLabel('类型','Type','Jenis')}<select name="direction"><option value="income">${rateLabel('收入','Income','Pendapatan')}</option><option value="expense">${rateLabel('支出','Expense','Perbelanjaan')}</option></select></label><label>${rateLabel('项目','Item','Item')}<select name="itemId" required></select></label><label>${rateLabel('日期','Date','Tarikh')}<input type="date" name="date" value="${today}" required></label><label>${rateLabel('金额','Amount','Amaun')}<input name="amount" type="number" min="0.01" max="1000000" step="0.01" required></label><label>${rateLabel('收款方式','Method','Kaedah')}<select name="method" required>${paymentOptions()}</select></label><label>${rateLabel('关联房间','Room','Bilik')}<select name="resourceId" ${limitedDesk()?'required':''}><option value="">—</option>${rooms.map(r=>`<option value="${escape(r.id)}">${escape(r.name)}</option>`).join('')}</select></label><label>${rateLabel('凭证号','Voucher','Baucar')}<input name="voucher" maxlength="200"></label><label class="wide">${rateLabel('备注','Note','Nota')}<input name="note" maxlength="500"></label><button class="primary" ${can('cash_note')||can('payment')?'':'disabled'}>${rateLabel('保存','Save','Simpan')}</button></form>`:`<p class="muted">${rateLabel('请先到 设置 → 财务设置 → 记一笔设置 添加收入项和支出项。','Add income and expense items first under Settings → Finance → Bookkeeping items.','Tambah item dahulu di Tetapan.')}</p>`}<p id="cash-note-error" class="error"></p></details>
  <div class="segmented"><button type="button" data-note-tab="item" class="${cashNoteTab==='item'?'active':''}">${rateLabel('按项目','By item','Ikut item')}</button><button type="button" data-note-tab="method" class="${cashNoteTab==='method'?'active':''}">${rateLabel('按支付方式','By method','Ikut kaedah')}</button></div>
  <div class="table-wrap"><table><thead><tr><th>${cashNoteTab==='item'?rateLabel('项目','Item','Item'):rateLabel('支付方式','Method','Kaedah')}</th><th>${rateLabel('收入','Income','Pendapatan')}</th><th>${rateLabel('支出','Expense','Perbelanjaan')}</th><th>${rateLabel('净额','Net','Bersih')}</th></tr></thead><tbody>${groups.map(g=>`<tr><td>${escape(cashNoteTab==='item'?g.key:methodName(g.key))}</td><td>${currency(g.income)}</td><td>${currency(g.expense)}</td><td>${currency(g.income-g.expense)}</td></tr>`).join('')||`<tr><td colspan="4" class="muted">${rateLabel('暂无数据','No data','Tiada data')}</td></tr>`}</tbody></table></div>
  <h3>${rateLabel('明细','Entries','Butiran')}</h3><div class="table-wrap"><table><thead><tr>${[rateLabel('日期','Date','Tarikh'),rateLabel('类型','Type','Jenis'),rateLabel('项目','Item','Item'),rateLabel('金额','Amount','Amaun'),rateLabel('收款方式','Method','Kaedah'),rateLabel('关联房间','Room','Bilik'),rateLabel('凭证','Voucher','Baucar'),rateLabel('备注','Note','Nota'),rateLabel('操作人','By','Oleh'),''].map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${all.map(n=>`<tr class="${n.voided?'voided':''}"><td>${escape(n.date)}</td><td>${n.direction==='income'?rateLabel('收入','Income','Pendapatan'):rateLabel('支出','Expense','Perbelanjaan')}</td><td>${escape(n.itemName)}</td><td>${currency(n.amount)}</td><td>${escape(methodName(n.method))}</td><td>${escape(roomName(n.resourceId))}</td><td>${escape(n.voucher)}</td><td>${escape(n.note)}${n.voided?`<small>${rateLabel('已作废','Voided','Dibatalkan')}：${escape(n.voidReason)}</small>`:''}</td><td>${escape(n.actor)}</td><td>${n.voided?'':`<button type="button" data-note-void="${escape(n.id)}">${rateLabel('作废','Void','Batal')}</button>`}</td></tr>`).join('')||`<tr><td colspan="10" class="muted">${rateLabel('暂无数据','No data','Tiada data')}</td></tr>`}</tbody></table></div>
  <p class="muted">${rateLabel('共','Total','Jumlah')} ${live.length} · ${rateLabel('净收入','Net','Bersih')} ${currency(income-expense)} | ${rateLabel('总收入','Income','Pendapatan')} ${currency(income)} | ${rateLabel('总支出','Expense','Perbelanjaan')} ${currency(expense)}</p></section>`;
  const range=$('#cash-note-range');range.onchange=()=>{cashNoteFilter={from:range.elements.from.value,to:range.elements.to.value};renderCashNotes();};
  $('#content').querySelectorAll('[data-note-tab]').forEach(b=>b.onclick=()=>{cashNoteTab=b.dataset.noteTab;renderCashNotes();});
  const form=$('#cash-note-form');
  if(form){const fill=()=>{const d=form.elements.direction.value;form.elements.itemId.innerHTML=items.filter(i=>i.active&&i.direction===d).map(i=>`<option value="${escape(i.entryId)}">${escape(i.name)}</option>`).join('');};fill();form.elements.direction.onchange=fill;
    form.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));try{await commit({type:'cash_note',direction:v.direction,itemId:v.itemId,date:v.date,amount:toMinor(v.amount),method:v.method,resourceId:v.resourceId,voucher:v.voucher,note:v.note});cashNoteOpen=true;renderCashNotes();}catch(err){$('#cash-note-error').textContent=errorText(err);}};}
  $('#content').querySelectorAll('[data-note-void]').forEach(b=>b.onclick=async()=>{const row=b.closest('tr');if(row.querySelector('.void-form'))return;row.lastElementChild.innerHTML=`<form class="void-form"><input name="reason" required maxlength="500" placeholder="${escape(rateLabel('作废原因','Reason','Sebab'))}"><button>${rateLabel('确认作废','Confirm','Sahkan')}</button></form>`;const vf=row.querySelector('.void-form');vf.elements.reason.focus();vf.onsubmit=async e=>{e.preventDefault();try{await commit({type:'cash_note_void',noteId:b.dataset.noteVoid,reason:vf.elements.reason.value});renderCashNotes();}catch(err){$('#cash-note-error').textContent=errorText(err);}};});
}
// 企业客户 (reference: 客户 → 企业客户): profile, credit limit, stored value with top-up log.
let enterpriseFilter={},enterpriseOpen=null;
function limitedDesk(){return !!state.roomScopeLimited?.includes(propertyId);}
function deskFinanceNote(){return `<p class="muted" role="status" data-desk-scope>${escape(t('deskScopeFinance'))}</p>`;}
function accountMoney(value){return value==null?'—':currency(value);}
function enterpriseRows(){
  const items=(state.arItems||[]).filter(i=>i.propertyId===propertyId&&!i.reversedBy);
  const links=(state.deskHistory||[]).filter(r=>r.propertyId===propertyId&&r.type==='corporate_link');
  const latest=new Map();for(const r of links)latest.set(r.orderId,r.companyId);
  return directoryEntries(state,propertyId,'corporate').map(c=>{const orders=state.orders.filter(o=>o.propertyId===propertyId&&latest.get(o.id)===c.entryId);return {...c,open:!can('ar_report_view')?null:c.arAccountId?items.filter(i=>i.accountId===c.arAccountId).reduce((n,i)=>n+(i.open||0),0):0,stored:limitedDesk()?null:corporateBalance(state,propertyId,c.entryId),booked:orders.filter(o=>o.status!=='cancelled').reduce((n,o)=>n+folio(o).charge,0),done:orders.filter(o=>o.status==='checked_out').reduce((n,o)=>n+folio(o).charge,0)};});
}
function corpTypeLabel(k){return {agency:rateLabel('旅行社','Travel agency','Agensi pelancongan'),company:rateLabel('协议公司','Contract company','Syarikat kontrak'),other:rateLabel('其他','Other','Lain-lain')}[k||'company'];}
function renderEnterprises(){
  const f=enterpriseFilter;
  const rows=enterpriseRows().filter(r=>(!f.type||r.corpType===f.type)&&(!f.credit||String(!!r.creditAllowed)===f.credit)&&(!f.q||[r.name,r.contact,r.phone,r.code].some(v=>String(v||'').toLowerCase().includes(f.q.toLowerCase()))));
  const accounts=(state.arAccounts||[]).filter(a=>a.propertyId===propertyId);
  const admin=!backend.shared||backend.user?.role==='admin'&&can('room_type_save');
  const editing=enterpriseOpen&&enterpriseOpen!=='new'?enterpriseRows().find(r=>r.entryId===enterpriseOpen):null;
  const form=admin&&enterpriseOpen?`<form id="enterprise-form" class="panel form-grid enterprise-form"><h3 class="wide">${editing?rateLabel('编辑企业客户','Edit corporate client','Ubah pelanggan korporat'):rateLabel('添加企业客户','Add corporate client','Tambah pelanggan korporat')}</h3>
    <label>${rateLabel('企业类型','Type','Jenis')}<select name="corpType">${['agency','company','other'].map(k=>`<option value="${k}" ${(editing?.corpType||'company')===k?'selected':''}>${escape(corpTypeLabel(k))}</option>`).join('')}</select></label>
    <label>${rateLabel('企业名称','Name','Nama')}<input name="name" maxlength="40" required value="${escape(editing?.name||'')}"></label>
    <label>${rateLabel('企业编号','Code','Kod')}<input name="code" maxlength="20" value="${escape(editing?.code||'')}"></label>
    <label>${rateLabel('联系人','Contact','Hubungan')}<input name="contact" maxlength="100" value="${escape(editing?.contact||'')}"></label>
    <label>${rateLabel('联系号码','Phone','Telefon')}<input name="phone" maxlength="100" value="${escape(editing?.phone||'')}"></label>
    <label>${rateLabel('是否可挂账','Credit allowed','Kredit dibenarkan')}<select name="creditAllowed"><option value="false">${rateLabel('否','No','Tidak')}</option><option value="true" ${editing?.creditAllowed?'selected':''}>${rateLabel('是','Yes','Ya')}</option></select></label>
    <label>${rateLabel('挂账额度（空 = 不限）','Credit limit (blank = unlimited)','Had kredit (kosong = tiada had)')}<input name="creditLimit" type="number" min="0" step="0.01" value="${editing?.creditLimit!=null?editing.creditLimit/100:''}"></label>
    <label>${rateLabel('关联 AR 账户','AR account','Akaun AR')}<select name="arAccountId"><option value="">—</option>${accounts.map(a=>`<option value="${escape(a.id)}" ${editing?.arAccountId===a.id?'selected':''}>${escape(a.name||a.id)}</option>`).join('')}</select></label>
    <label>${rateLabel('有效时间（开始）','Valid from','Sah dari')}<input type="date" name="validFrom" value="${escape(editing?.validFrom||'')}"></label>
    <label>${rateLabel('有效时间（结束）','Valid to','Sah hingga')}<input type="date" name="validTo" value="${escape(editing?.validTo||'')}"></label>
    <label class="wide">${rateLabel('企业地址','Address','Alamat')}<input name="address" maxlength="80" value="${escape(editing?.address||'')}"></label>
    <label class="wide">${rateLabel('备注','Note','Nota')}<input name="note" maxlength="200" value="${escape(editing?.note||'')}"></label>
    <div class="wide actions"><button type="button" data-enterprise-close>${rateLabel('取消','Cancel','Batal')}</button><button class="primary">${rateLabel('完成','Save','Simpan')}</button></div><p id="enterprise-error" class="error wide"></p></form>`:'';
  $('#content').innerHTML=`<section class="panel enterprises"><div class="panel-head"><h2>${t('enterpriseCustomers')}</h2><button class="primary" data-enterprise-new ${admin?'':'disabled'}>${rateLabel('添加企业客户','Add corporate client','Tambah')}</button></div>${limitedDesk()?deskFinanceNote():''}
  <form id="enterprise-filter" class="filter-bar"><input name="q" placeholder="${escape(rateLabel('查找名称 / 联系人 / 电话 / 编号','Search name / contact / phone / code','Cari'))}" value="${escape(f.q||'')}"><label>${rateLabel('企业类型','Type','Jenis')}<select name="type"><option value="">${rateLabel('全部','All','Semua')}</option>${['agency','company','other'].map(k=>`<option value="${k}" ${f.type===k?'selected':''}>${escape(corpTypeLabel(k))}</option>`).join('')}</select></label><label>${rateLabel('是否可挂账','Credit','Kredit')}<select name="credit"><option value="">${rateLabel('全部','All','Semua')}</option><option value="true" ${f.credit==='true'?'selected':''}>${rateLabel('是','Yes','Ya')}</option><option value="false" ${f.credit==='false'?'selected':''}>${rateLabel('否','No','Tidak')}</option></select></label></form>
  ${form}
  <div class="table-wrap"><table><thead><tr>${[rateLabel('企业类型','Type','Jenis'),rateLabel('企业名称','Name','Nama'),rateLabel('联系人','Contact','Hubungan'),rateLabel('联系号码','Phone','Telefon'),rateLabel('是否可挂账','Credit','Kredit'),rateLabel('挂账额度','Limit','Had'),rateLabel('未收账款','Receivable','Belum terima'),rateLabel('储值余额','Stored value','Baki simpanan'),rateLabel('累计下单金额','Booked','Ditempah'),rateLabel('累计完成金额','Completed','Selesai'),rateLabel('有效时间','Valid','Sah'),''].map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td>${escape(corpTypeLabel(r.corpType))}</td><td><b>${escape(r.name)}</b>${r.code?`<small class="muted"> ${escape(r.code)}</small>`:''}</td><td>${escape(r.contact||'—')}</td><td>${escape(r.phone||'—')}</td><td>${r.creditAllowed?rateLabel('是','Yes','Ya'):rateLabel('否','No','Tidak')}</td><td>${r.creditAllowed?(r.creditLimit==null?rateLabel('不限','Unlimited','Tiada had'):currency(r.creditLimit)):'—'}</td><td>${accountMoney(r.open)}</td><td>${accountMoney(r.stored)}</td><td>${currency(r.booked)}</td><td>${currency(r.done)}</td><td>${escape(r.validFrom||r.validTo?`${r.validFrom||'…'} → ${r.validTo||'…'}`:rateLabel('不限','Any','Tiada had'))}</td><td class="row-actions"><button type="button" data-enterprise-detail="${escape(r.entryId)}">${rateLabel('详情','Details','Butiran')}</button><button type="button" data-enterprise-edit="${escape(r.entryId)}" ${admin?'':'disabled'}>${rateLabel('编辑','Edit','Ubah')}</button></td></tr>`).join('')||`<tr><td colspan="12" class="muted">${rateLabel('暂无企业客户','No corporate clients yet','Tiada')}</td></tr>`}</tbody></table></div>
  <p class="muted">${rateLabel('总计未收账款','Total receivable','Jumlah belum terima')}：${can('ar_report_view')?currency(rows.reduce((n,r)=>n+r.open,0)):'—'}，${rateLabel('总计储值余额','total stored value','jumlah baki simpanan')}：${limitedDesk()?'—':currency(rows.reduce((n,r)=>n+r.stored,0))}</p></section>`;
  const ff=$('#enterprise-filter');ff.oninput=ff.onchange=()=>{enterpriseFilter=Object.fromEntries([...new FormData(ff)].filter(([,v])=>v));const pos=ff.elements.q.selectionStart;renderEnterprises();const q=$('#enterprise-filter').elements.q;if(document.activeElement!==q&&f.q!==undefined){q.focus();q.setSelectionRange(pos,pos);}};
  $('[data-enterprise-new]').onclick=()=>{enterpriseOpen='new';renderEnterprises();};
  $('#content').querySelectorAll('[data-enterprise-edit]').forEach(b=>b.onclick=()=>{enterpriseOpen=b.dataset.enterpriseEdit;renderEnterprises();});
  $('#content').querySelectorAll('[data-enterprise-detail]').forEach(b=>b.onclick=()=>openEnterpriseDetail(b.dataset.enterpriseDetail));
  const ef=$('#enterprise-form');
  if(ef){ef.querySelector('[data-enterprise-close]').onclick=()=>{enterpriseOpen=null;renderEnterprises();};
    ef.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(ef));try{await commit({type:'directory_entry_save',kind:'corporate',...(editing?{entryId:editing.entryId}:{}),name:v.name,corpType:v.corpType,code:v.code,contact:v.contact,phone:v.phone,creditAllowed:v.creditAllowed==='true',creditLimit:v.creditLimit===''?null:toMinor(v.creditLimit),arAccountId:v.arAccountId,validFrom:v.validFrom,validTo:v.validTo,address:v.address,note:v.note});enterpriseOpen=null;renderEnterprises();}catch(err){$('#enterprise-error').textContent=errorText(err);}};}
}
function openEnterpriseDetail(id){
  const r=enterpriseRows().find(x=>x.entryId===id);if(!r)return;
  const field=(k,v)=>`<div><small>${escape(k)}</small><span>${escape(v||'—')}</span></div>`;
  const profile=`<div class="enterprise-detail"><h3>${escape(r.name)}</h3><div class="info-grid">${field(rateLabel('企业类型','Type','Jenis'),corpTypeLabel(r.corpType))}${field(rateLabel('企业编号','Code','Kod'),r.code)}${field(rateLabel('联系人','Contact','Hubungan'),r.contact)}${field(rateLabel('联系号码','Phone','Telefon'),r.phone)}${field(rateLabel('是否可挂账','Credit','Kredit'),r.creditAllowed?rateLabel('是','Yes','Ya'):rateLabel('否','No','Tidak'))}${r.creditAllowed?field(rateLabel('挂账额度','Limit','Had'),r.creditLimit==null?rateLabel('不限','Unlimited','Tiada had'):currency(r.creditLimit)):''}${field(rateLabel('有效时间','Valid','Sah'),r.validFrom||r.validTo?`${r.validFrom||'…'} → ${r.validTo||'…'}`:rateLabel('不限制','Any','Tiada had'))}${field(rateLabel('地址','Address','Alamat'),r.address)}${field(rateLabel('备注','Note','Nota'),r.note)}</div>`;
  if(limitedDesk())return openUtility('enterpriseDetail',profile+deskFinanceNote()+'</div>');
  const ledger=corporateLedger(state,propertyId,id).slice().reverse(),kindName={topup:rateLabel('充值','Top-up','Tambah nilai'),topup_refund:rateLabel('退款','Refund','Bayaran balik'),deduct:rateLabel('订单抵扣','Booking deduction','Potongan tempahan'),deduct_refund:rateLabel('抵扣退回','Deduction returned','Potongan dipulangkan')};
  const total=k=>ledger.filter(x=>x.kind===k).reduce((n,x)=>n+x.amount,0);
  openUtility('enterpriseDetail',profile+`
  <h3>${rateLabel('企业账户','Account','Akaun')}</h3><div class="note-kpis"><div><small>${rateLabel('储值余额','Stored value','Baki simpanan')}</small><b>${currency(r.stored)}</b></div><div><small>${rateLabel('未收账款','Receivable','Belum terima')}</small><b>${accountMoney(r.open)}</b></div><div><small>${rateLabel('累计充值 / 累计退款','Topped up / refunded','Tambah / balik')}</small><b>${currency(total('topup'))} / ${currency(total('topup_refund'))}</b></div></div>
  <form id="enterprise-topup" class="form-grid"><label>${rateLabel('操作','Action','Tindakan')}<select name="type"><option value="corporate_topup">${rateLabel('充值','Top-up','Tambah nilai')}</option><option value="corporate_topup_refund">${rateLabel('退款','Refund','Bayaran balik')}</option></select></label><label>${rateLabel('金额','Amount','Amaun')}<input name="amount" type="number" min="0.01" max="1000000" step="0.01" required></label><label>${rateLabel('方式','Method','Kaedah')}<select name="method">${['cash','bank','card'].map(m=>`<option value="${m}">${escape(t(m))}</option>`).join('')}</select></label><label>${rateLabel('备注','Note','Nota')}<input name="note" maxlength="200"></label><button class="primary" ${can('payment')?'':'disabled'}>${rateLabel('确定','Confirm','Sahkan')}</button></form>
  <h3>${rateLabel('充值日志','Stored-value log','Log simpanan')}</h3><div class="table-wrap"><table><thead><tr>${[rateLabel('操作时间','Time','Masa'),rateLabel('操作类型','Type','Jenis'),rateLabel('金额','Amount','Amaun'),rateLabel('支付方式','Method','Kaedah'),rateLabel('操作人','By','Oleh'),rateLabel('备注','Note','Nota'),rateLabel('余额','Balance','Baki')].map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${ledger.map(x=>`<tr><td>${escape(x.at.replace('T',' ').slice(0,16))}</td><td>${escape(kindName[x.kind])}${x.guest?`<small> · ${escape(x.guest)}</small>`:''}</td><td>${currency(x.amount)}</td><td>${escape(x.method==='corporate'?rateLabel('企业储值','Stored value','Simpanan'):t(x.method))}</td><td>${escape(x.actor||'')}</td><td>${escape(x.note||'')}</td><td>${currency(x.balance)}</td></tr>`).join('')||`<tr><td colspan="7" class="muted">${rateLabel('暂无数据','No data','Tiada data')}</td></tr>`}</tbody></table></div></div>`);
  $('#enterprise-topup').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{await commit({type:v.type,corporateId:id,amount:toMinor(v.amount),method:v.method,note:v.note});openEnterpriseDetail(id);if(view==='enterprises')renderEnterprises();}catch(err){$('#utility-error').textContent=errorText(err);}};
}
function currencySelectFor(){const list=directoryEntries(state,propertyId,'cashierCurrency').filter(c=>c.active);return list.length?`<label>${escape(rateLabel('币种','Currency','Mata wang'))}<select name="currency"><option value="MYR">MYR</option>${list.map(c=>`<option value="${escape(c.name)}">${escape(c.name)}</option>`).join('')}</select></label>`:'';}
function renderCashierRates(){
  const list=directoryEntries(state,propertyId,'cashierCurrency'),admin=can('directory_entry_save')||can('room_type_save');
  const rate=c=>(c.rateMicro/1e6).toFixed(6);
  $('#content').innerHTML=`<section class="panel cashier-rates"><div class="panel-head"><h2>${t('cashierRates')}</h2></div><p class="muted">${rateLabel('配置本门店的收银币种及参考汇率。门店币种：MYR。1. 已配置币种可用于现金及刷卡收款 / 退款；2. 汇率格式：1 收银币种 = X MYR，最多保留 6 位小数；3. 汇率变更仅对之后的交易生效，历史记录不重新计算。','Cashier currencies and reference rates. Property currency: MYR. 1. Configured currencies can be used for cash and card payments / refunds. 2. Rate: 1 cashier currency = X MYR, up to 6 decimals. 3. A rate change applies to later transactions only; history is not recalculated.','Mata wang juruwang. Mata wang hartanah: MYR.')}</p>
  <form id="fx-form" class="filter-bar"><label>${rateLabel('收银币种（3 位代码）','Currency (ISO code)','Mata wang')}<input name="name" maxlength="3" pattern="[A-Za-z]{3}" required placeholder="SGD"></label><label>${rateLabel('汇率：1 收银币种 =','Rate: 1 unit =','Kadar: 1 =')}<input name="rate" type="number" min="0.000001" step="0.000001" required> MYR</label><button class="primary" ${admin?'':'disabled'}>${rateLabel('添加 / 更新','Add / update','Tambah / kemas kini')}</button><p id="fx-error" class="error"></p></form>
  <div class="table-wrap"><table><thead><tr>${[rateLabel('收银币种','Currency','Mata wang'),rateLabel('币种换算','Conversion','Penukaran'),rateLabel('汇率','Rate','Kadar'),rateLabel('操作人','By','Oleh'),rateLabel('更新时间','Updated','Dikemas kini'),rateLabel('状态','Status','Status'),''].map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${list.map(c=>`<tr class="${c.active?'':'muted'}"><td><b>${escape(c.name)}</b></td><td>${escape(c.name)} → MYR</td><td>${rate(c)}<small class="muted"> · 1 ${escape(c.name)} = ${Number(rate(c))} MYR</small></td><td>${escape(c.actor||'')}</td><td>${escape(String(c.at||'').replace('T',' ').slice(0,16))}</td><td>${c.active?rateLabel('启用','On','Aktif'):rateLabel('停用','Off','Tidak aktif')}</td><td><button type="button" data-fx-toggle="${escape(c.entryId)}" ${admin?'':'disabled'}>${c.active?rateLabel('停用','Disable','Nyahaktif'):rateLabel('启用','Enable','Aktifkan')}</button></td></tr>`).join('')||`<tr><td colspan="7" class="muted">${rateLabel('暂无收银币种','No cashier currencies yet','Tiada')}</td></tr>`}</tbody></table></div></section>`;
  const f=$('#fx-form');f.onsubmit=async e=>{e.preventDefault();const name=f.elements.name.value.trim().toUpperCase(),old=list.find(c=>c.name===name);try{await commit({type:'directory_entry_save',kind:'cashierCurrency',...(old?{entryId:old.entryId}:{}),name,rateMicro:Math.round(Number(f.elements.rate.value)*1e6),active:true});renderCashierRates();}catch(err){$('#fx-error').textContent=errorText(err);}};
  $('#content').querySelectorAll('[data-fx-toggle]').forEach(b=>b.onclick=async()=>{const c=list.find(x=>x.entryId===b.dataset.fxToggle);try{await commit({type:'directory_entry_save',kind:'cashierCurrency',entryId:c.entryId,name:c.name,rateMicro:c.rateMicro,active:!c.active});renderCashierRates();}catch(err){$('#fx-error').textContent=errorText(err);}});
}
function corporateOptionsFor(){return !limitedDesk()&&directoryEntries(state,propertyId,'corporate').length?`<option value="corporate">${escape(t('corporate'))}</option>`:'';}
function corporateSelectFor(){if(limitedDesk())return '';const list=directoryEntries(state,propertyId,'corporate');return list.length?`<label class="corp-pick" hidden>${escape(t('enterpriseCustomers'))}<select name="corporateId">${list.map(c=>`<option value="${escape(c.entryId)}">${escape(c.name)} · ${escape(currency(corporateBalance(state,propertyId,c.entryId)))}</option>`).join('')}</select></label>`:'';}
// 促销码 (reference: 设置 → 促销码). Codes apply to the public booking site; once saved only
// the campaign name, added room types and on/off can change.
let promoOpen=null,promoQuery='';
function renderPromoCodes(){
  const types=(state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived);
  const typeLabel=id=>{const r=types.find(x=>x.id===id);return r?typeName(r,lang,t(r.productId)):id;};
  const uses=code=>(state.promoUses||[]).find(u=>u.propertyId===propertyId&&u.code===code)?.used||0;
  const all=directoryEntries(state,propertyId,'promoCode').filter(r=>!promoQuery||[r.name,r.campaign].some(v=>String(v||'').toLowerCase().includes(promoQuery.toLowerCase())));
  const admin=can('directory_entry_save')||can('room_type_save');
  const editing=promoOpen&&promoOpen!=='new'?all.find(r=>r.entryId===promoOpen):null;
  const lock=editing?'disabled':'';
  const range=(a,b,none)=>a||b?`${a||'…'} → ${b||'…'}`:none;
  const off=r=>r.discountType==='percent'?`${r.value}%`:currency(r.value);
  const form=promoOpen?`<form id="promo-form" class="panel enterprise-form"><h3 class="wide">${editing?rateLabel('编辑促销码','Edit promo code','Ubah kod'):rateLabel('新增促销码','New promo code','Kod baharu')}</h3><p class="muted wide">${rateLabel('保存后仅可修改促销名称、追加房型和启用 / 停用。','After saving, only the campaign name, added room types and on/off can change.','Selepas disimpan, hanya nama, jenis bilik tambahan dan aktif boleh diubah.')}</p>
   <label>${rateLabel('促销名称（仅员工可见）','Campaign (staff only)','Kempen')}<input name="campaign" maxlength="60" value="${escape(editing?.campaign||'')}"></label>
   <label>${rateLabel('促销码（6–12 位字母或数字）','Code (6–12 letters or digits)','Kod (6–12)')}<input name="name" required pattern="[A-Za-z0-9]{6,12}" ${lock} value="${escape(editing?.name||'')}"></label>
   <label>${rateLabel('优惠类型','Discount type','Jenis diskaun')}<select name="discountType" ${lock}><option value="percent">${rateLabel('百分比','Percent','Peratus')}</option><option value="amount" ${editing?.discountType==='amount'?'selected':''}>${rateLabel('固定金额','Fixed amount','Amaun tetap')}</option></select></label>
   <label>${rateLabel('优惠（% 或 金额）','Discount (% or amount)','Diskaun')}<input name="value" type="number" min="0.01" step="0.01" required ${lock} value="${editing?(editing.discountType==='percent'?editing.value:editing.value/100):''}"></label>
   <label>${rateLabel('预订有效期 开始（空 = 永久）','Book from (blank = always)','Tempah dari')}<input type="date" name="bookFrom" ${lock} value="${escape(editing?.bookFrom||'')}"></label><label>${rateLabel('预订有效期 结束','Book to','Tempah hingga')}<input type="date" name="bookTo" ${lock} value="${escape(editing?.bookTo||'')}"></label>
   <label>${rateLabel('适用入住日期 开始（空 = 不限）','Stay from (blank = any)','Inap dari')}<input type="date" name="stayFrom" ${lock} value="${escape(editing?.stayFrom||'')}"></label><label>${rateLabel('适用入住日期 结束','Stay to','Inap hingga')}<input type="date" name="stayTo" ${lock} value="${escape(editing?.stayTo||'')}"></label>
   <label>${rateLabel('使用次数限制（空 = 不限）','Max uses (blank = unlimited)','Had guna')}<input name="maxUses" type="number" min="1" step="1" ${lock} value="${editing?.maxUses??''}"></label>
   <label>${rateLabel('状态','Status','Status')}<select name="active"><option value="true">${rateLabel('启用','On','Aktif')}</option><option value="false" ${editing&&!editing.active?'selected':''}>${rateLabel('停用','Off','Tidak aktif')}</option></select></label>
   <fieldset class="wide promo-types"><legend>${rateLabel('适用房型（都不勾 = 全部房型）','Room types (none ticked = all)','Jenis bilik')}</legend>${types.map(r=>{const had=editing?.roomTypeIds?.includes(r.id);return `<label><input type="checkbox" name="roomTypeIds" value="${escape(r.id)}" ${had?'checked disabled':''}${editing&&!editing.roomTypeIds?.length?' checked disabled':''}> ${escape(typeLabel(r.id))}</label>`;}).join('')}</fieldset>
   <div class="wide actions"><button type="button" data-promo-close>${rateLabel('取消','Cancel','Batal')}</button><button class="primary">${rateLabel('保存','Save','Simpan')}</button></div><p id="promo-error" class="error wide"></p></form>`:'';
  $('#content').innerHTML=`<section class="panel promo-codes"><div class="panel-head"><h2>${t('promoCodes')}</h2><button class="primary" data-promo-new ${admin?'':'disabled'}>${rateLabel('新增促销码','New promo code','Kod baharu')}</button></div>
  <p class="muted">${rateLabel('促销码用于对外预订网站：客人填写后按规则打折，前台接受预订时沿用打折后的报价。','Promo codes apply on the public booking site; the discounted quote carries into the booking when the desk accepts it.','Kod promosi untuk laman tempahan awam.')}</p>
  <input id="promo-search" placeholder="${escape(rateLabel('搜索促销码 / 名称','Search code / campaign','Cari'))}" value="${escape(promoQuery)}">${form}
  <div class="table-wrap"><table><thead><tr>${[rateLabel('促销活动','Campaign','Kempen'),rateLabel('促销码','Code','Kod'),rateLabel('优惠','Discount','Diskaun'),rateLabel('预订有效期','Booking window','Tempoh tempah'),rateLabel('入住日期','Stay dates','Tarikh inap'),rateLabel('已用次数','Used','Diguna'),rateLabel('房型','Room types','Jenis bilik'),rateLabel('状态','Status','Status'),''].map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${all.map(r=>`<tr class="${r.active?'':'muted'}"><td>${escape(r.campaign||'—')}</td><td><b>${escape(r.name)}</b></td><td>${escape(off(r))}</td><td>${escape(range(r.bookFrom,r.bookTo,rateLabel('永久有效','Always','Sentiasa')))}</td><td>${escape(range(r.stayFrom,r.stayTo,rateLabel('不限日期','Any date','Mana-mana')))}</td><td>${uses(r.name)}${r.maxUses!=null?` / ${r.maxUses}`:''}</td><td>${escape(r.roomTypeIds?.length?r.roomTypeIds.map(typeLabel).join('、'):rateLabel('全部','All','Semua'))}</td><td>${r.active?rateLabel('启用','On','Aktif'):rateLabel('停用','Off','Tidak aktif')}</td><td><button type="button" data-promo-edit="${escape(r.entryId)}" ${admin?'':'disabled'}>${rateLabel('编辑','Edit','Ubah')}</button></td></tr>`).join('')||`<tr><td colspan="9" class="muted">${rateLabel('暂无促销码','No promo codes yet','Tiada kod')}</td></tr>`}</tbody></table></div></section>`;
  $('#promo-search').onchange=e=>{promoQuery=e.target.value.trim();renderPromoCodes();};
  $('[data-promo-new]').onclick=()=>{promoOpen='new';renderPromoCodes();};
  $('#content').querySelectorAll('[data-promo-edit]').forEach(b=>b.onclick=()=>{promoOpen=b.dataset.promoEdit;renderPromoCodes();});
  const pf=$('#promo-form');if(!pf)return;
  pf.querySelector('[data-promo-close]').onclick=()=>{promoOpen=null;renderPromoCodes();};
  pf.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(pf));const base=editing||{};
    const ticked=[...pf.querySelectorAll('[name=roomTypeIds]:checked')].map(x=>x.value);
    const roomTypeIds=editing&&!editing.roomTypeIds?.length?[]:[...new Set([...(editing?.roomTypeIds||[]),...ticked])];
    const dt=editing?base.discountType:v.discountType,val=editing?base.value:(dt==='percent'?Math.round(Number(v.value)):toMinor(v.value));
    try{await commit({type:'directory_entry_save',kind:'promoCode',...(editing?{entryId:editing.entryId}:{}),name:editing?base.name:v.name,campaign:v.campaign,discountType:dt,value:val,bookFrom:editing?base.bookFrom:v.bookFrom,bookTo:editing?base.bookTo:v.bookTo,stayFrom:editing?base.stayFrom:v.stayFrom,stayTo:editing?base.stayTo:v.stayTo,maxUses:editing?base.maxUses:(v.maxUses?Number(v.maxUses):null),roomTypeIds,active:v.active==='true'});promoOpen=null;renderPromoCodes();}
    catch(err){$('#promo-error').textContent=errorText(err);}};
}
// 包栋 (reference: 设置 → 包栋设置, and 房态 → 包栋). A bundle is a suite room type with one
// sales unit made of several rooms; booking it holds every room in it through the normal
// inventory rules.
function bundleRows(){
  const rooms=state.physicalRooms.filter(r=>r.propertyId===propertyId);
  return (state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&r.productId==='suite'&&!r.archived).map(type=>{
    const unit=state.resources.find(x=>x.propertyId===propertyId&&x.roomTypeId===type.id&&x.productId==='suite'&&!x.archived);
    const plan=(state.ratePlans||[]).find(p=>p.propertyId===propertyId&&p.code===type.defaultRatePlanCode);
    const week=plan?(Array.isArray(plan.weekdayAmounts)&&plan.weekdayAmounts.length===7?plan.weekdayAmounts:Number.isSafeInteger(plan.defaultAmount)?Array(7).fill(plan.defaultAmount):null):null;
    return {type,unit,week,rooms:(unit?.componentRoomIds||[]).map(id=>rooms.find(r=>r.id===id)?.label||id)};
  });
}
let bundleOpen=false;
function renderBundles(){
  const rows=bundleRows(),rooms=state.physicalRooms.filter(r=>r.propertyId===propertyId&&!r.archived),admin=can('room_type_save')&&can('suite_save');
  const W=['一','二','三','四','五','六','日'];
  const form=bundleOpen?`<form id="bundle-form" class="panel enterprise-form"><h3 class="wide">${rateLabel('新增包栋','New bundle','Pakej baharu')}</h3>
   <label>${rateLabel('包栋名称','Bundle name','Nama pakej')}<input name="name" maxlength="60" required></label><label>${rateLabel('简称（日历上显示）','Short name (shown on calendar)','Nama ringkas')}<input name="short" maxlength="30" required></label>
   <label>${rateLabel('最大入住人数','Max guests','Tetamu maks')}<input name="maxGuests" type="number" min="1" max="99" value="4" required></label>
   <fieldset class="wide weekday-fields"><legend>${rateLabel('默认价（MYR）','Default price (MYR)','Harga lalai')}</legend><label>${rateLabel('快速填充','Fill all','Isi semua')}<input type="number" min="0" step="0.01" data-fill-week></label>${W.map((d,i)=>`<label>${d}<input name="wk${i}" type="number" min="0" max="1000000" step="0.01" required></label>`).join('')}</fieldset>
   <fieldset class="wide promo-types"><legend>${rateLabel('选择房间','Rooms','Bilik')}</legend>${rooms.map(r=>`<label><input type="checkbox" name="roomIds" value="${escape(r.id)}"> ${escape(r.label)}</label>`).join('')}</fieldset>
   <div class="wide actions"><button type="button" data-bundle-close>${rateLabel('取消','Cancel','Batal')}</button><button class="primary">${rateLabel('完成','Save','Simpan')}</button></div><p id="bundle-error" class="error wide"></p></form>`:'';
  $('#content').innerHTML=`<section class="panel bundles"><div class="panel-head"><h2>${t('bundleSettings')}</h2><button class="primary" data-bundle-new ${admin?'':'disabled'}>${rateLabel('新增','Add','Tambah')}</button></div>
  <p class="muted">${rateLabel('包栋把几间房合成一个可售单位整体出租；订包栋会同时占用其中每一间房。日历上用 房态 → 工具 → 包栋 快速下单。','A bundle sells several rooms together as one unit; booking it holds every room in it. Book from Room status → Tools → Bundle.','Pakej menjual beberapa bilik sebagai satu unit.')}</p>${form}
  <div class="table-wrap"><table><thead><tr><th>${rateLabel('包栋名称','Bundle','Pakej')}</th><th>${rateLabel('简称','Short name','Ringkas')}</th>${W.map(d=>`<th>${d}</th>`).join('')}<th>${rateLabel('选择房间','Rooms','Bilik')}</th><th>${rateLabel('最大入住人数','Max guests','Maks')}</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${escape(typeName(r.type,lang,''))}</b></td><td>${escape(r.unit?.label||'—')}</td>${(r.week||Array(7).fill(null)).map(v=>`<td>${v==null?'—':currency(v)}</td>`).join('')}<td>${escape(r.rooms.join('、')||'—')}</td><td>${r.type.maxGuests}</td></tr>`).join('')||`<tr><td colspan="11" class="muted">${rateLabel('暂无包栋','No bundles yet','Tiada pakej')}</td></tr>`}</tbody></table></div><p class="muted">${rateLabel('改价、改房间请到 房间设置 修改对应的"整套"房型和销售单位。','To change prices or rooms, edit the matching suite room type and sales unit under Room settings.','Ubah di Tetapan bilik.')}</p></section>`;
  $('[data-bundle-new]').onclick=()=>{bundleOpen=true;renderBundles();};
  const bf=$('#bundle-form');if(!bf)return;
  bf.querySelector('[data-bundle-close]').onclick=()=>{bundleOpen=false;renderBundles();};
  bf.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(bf)),roomIds=new FormData(bf).getAll('roomIds');
    if(roomIds.length<2){$('#bundle-error').textContent=rateLabel('至少选择两间房','Pick at least two rooms','Pilih sekurang-kurangnya dua bilik');return;}
    const week=[0,1,2,3,4,5,6].map(i=>toMinor(v['wk'+i]));const typeId=crypto.randomUUID();
    try{await commit({type:'room_type_save',id:typeId,productId:'suite',gender:'any',names:{zh:v.name,en:v.name,ms:v.name},maxGuests:Number(v.maxGuests),sortOrder:0,defaultRate:week[0],weekdayRates:week});
      const created=(state.roomTypes||[]).find(r=>r.propertyId===propertyId&&r.productId==='suite'&&r.names?.zh===v.name);
      await commit({type:'suite_save',roomTypeId:created?.id||typeId,label:v.short,roomIds});bundleOpen=false;renderBundles();}
    catch(err){$('#bundle-error').textContent=errorText(err);}};
}
function openBundleBooking(){
  const rows=bundleRows().filter(r=>r.unit);const day=businessDate();
  if(!rows.length){openUtility('bundleSettings',`<p>${rateLabel('还没有包栋。请先到 设置 → 包栋设置 新增。','No bundles yet. Add one under Settings → Bundles first.','Tiada pakej.')}</p>`);return;}
  openUtility('bundleSettings',`<form id="bundle-book" class="form-grid"><label>${rateLabel('入住','Check-in','Masuk')}<input type="date" name="start" value="${day}" required></label><label>${rateLabel('离店','Check-out','Keluar')}<input type="date" name="end" value="${nextDay(day)}" required></label><fieldset class="wide"><legend>${rateLabel('选择包栋','Choose bundle','Pilih pakej')}</legend>${rows.map((r,i)=>`<label class="bundle-pick"><input type="radio" name="resourceId" value="${escape(r.unit.id)}" ${i?'':'checked'}> <b>${escape(typeName(r.type,lang,''))}</b> <small>${escape(r.rooms.join('、'))}</small></label>`).join('')}</fieldset><button class="primary">${rateLabel('确定','Continue','Teruskan')}</button></form>`);
  $('#bundle-book').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));if(v.end<=v.start){$('#utility-error').textContent=rateLabel('离店日期须晚于入住日期','Check-out must be after check-in','Tarikh keluar mesti selepas masuk');return;}$('#utility-dialog').close();composer.open({day:v.start,end:v.end,resourceId:v.resourceId,mode:'reserve'});};
}
// 报表中心 · 我的收藏: star the reports you use; they are listed first. Kept per browser.
function reportFavorites(){try{return JSON.parse(localStorage.getItem('jovian.reportFavorites')||'[]');}catch{return [];}}
function decorateReportFavorites(){
  const sel=$('[data-parity-query] select[name=kind]');if(!sel)return;
  const favs=reportFavorites().filter(k=>sel.querySelector(`option[value="${k}"]`));
  if(favs.length){const g=document.createElement('optgroup');g.label=rateLabel('★ 我的收藏','★ Favourites','★ Kegemaran');for(const k of favs){const o=sel.querySelector(`option[value="${k}"]`).cloneNode(true);o.selected=false;g.append(o);}sel.prepend(g);}
  const star=document.createElement('button');star.type='button';star.className='fav-star';
  const sync=()=>{const on=reportFavorites().includes(sel.value);star.textContent=on?'★':'☆';star.title=on?rateLabel('取消收藏','Remove from favourites','Buang'):rateLabel('收藏此报表','Add to favourites','Tambah');star.setAttribute('aria-pressed',String(on));};
  star.onclick=()=>{const list=reportFavorites(),k=sel.value,next=list.includes(k)?list.filter(x=>x!==k):[...list,k];try{localStorage.setItem('jovian.reportFavorites',JSON.stringify(next));}catch{}const v=sel.value;render();const s2=$('[data-parity-query] select[name=kind]');if(s2){s2.value=v;s2.dispatchEvent(new window.Event('change',{bubbles:true}));}};
  sel.after(star);sel.addEventListener('change',sync);sync();
}
// 保洁 (reference: 房态 → 保洁 → 任务概览 / 任务列表 / 生成任务, 设置 → 保洁设置 → 易耗品).
const hkTypeLabel=k=>({checkout:rateLabel('退房清洁','Checkout clean','Pembersihan keluar'),stayover:rateLabel('续住清洁','Stay-over clean','Pembersihan penginapan'),other:rateLabel('其他','Other','Lain-lain')}[k||'other']);
const hkStatusLabel=k=>({open:rateLabel('待处理','Open','Terbuka'),in_progress:rateLabel('进行中','In progress','Sedang'),done:rateLabel('已完成','Done','Selesai'),cancelled:rateLabel('已取消','Cancelled','Dibatal')}[k]||k);
// The meal desk lists the saved entitlements, never inferred meal charges.
// Both tabs use the same report filters and only join the current visible stays.
let mealQuery=null,mealTab='detail';
function resetMealDesk(){mealQuery=null;mealTab='detail';}
function mealManager(){return !backend.shared||backend.user?.role==='admin'&&can('room_type_save');}
function mealStatusLabel(status){
  const L=rateLabel;
  return {confirmed:L('已预订','Reserved','Ditempah'),checked_in:L('在住','In house','Menginap'),
    checked_out:L('已退房','Checked out','Telah daftar keluar'),cancelled:L('已取消','Cancelled','Dibatalkan')}[status]||status;
}
function renderMealDesk(){
  const L=rateLabel,today=localDay(new Date().toISOString()),summary=mealTab==='summary';
  if(mealQuery?.propertyId!==propertyId)mealQuery={propertyId,from:today,to:today,source:'all'};
  const f=mealQuery;
  const orders=new Map(state.orders.filter(o=>o.propertyId===propertyId).map(o=>[o.id,o]));
  const rooms=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r.label]));
  const history=(state.operationsHistory||[]).filter(r=>r.propertyId===propertyId&&orders.has(r.orderId));
  const meals=new Map(),sources=new Map(),reversed=new Set(),used=new Map();
  for(const r of history){
    if(r.type==='meal_grant'){
      const source=orders.get(r.orderId).source;
      if(source)sources.set(source,t(source));
      meals.set(r.mealId,r.name);
    }else if(r.type==='meal_redeem'){
      if(!used.has(r.entitlementId))used.set(r.entitlementId,[]);
      used.get(r.entitlementId).push(r);
    }else if(r.type==='meal_reverse')reversed.add(r.redemptionId);
  }
  const redemption={none:L('未核销','Not redeemed','Belum ditebus'),partial:L('部分核销','Partly redeemed','Sebahagian ditebus'),
    full:L('已全部核销','Fully redeemed','Ditebus sepenuhnya')};
  const datesOk=isDate(f.from)&&isDate(f.to)&&f.from<=f.to&&Date.parse(f.to)-Date.parse(f.from)<=365*86400000;
  const rows=datesOk?parityReport(state,{...f,propertyId,kind:summary?'mealSummary':'mealRedemption'}).rows:[];
  const tab=(key,label)=>`<button type="button" role="tab" data-meal-tab="${key}" aria-selected="${mealTab===key}">${label}</button>`;
  const select=(name,label,items,all='')=>{
    const option=([k,v])=>`<option value="${escape(k)}"${f[name]===k?' selected':''}>${escape(v)}</option>`;
    return `<label>${label}<select name="${name}">${option([all,L('全部','All','Semua')])}${items.map(option).join('')}</select></label>`;
  };
  const counts=rows.reduce((t,r)=>[t[0]+r.quantity,t[1]+r.redeemed,t[2]+r.remaining],[0,0,0]);
  const quantities=[L('数量','Quantity','Kuantiti'),L('已核销','Redeemed','Ditebus'),L('剩余','Remaining','Baki')];
  const columns=[L('使用日期','Usage date','Tarikh guna'),L('餐食名称','Meal','Hidangan'),L('分类','Category','Kategori'),
    L('计价方式','Pricing unit','Unit harga'),...quantities,L('权益单价','Grant unit price','Harga seunit')];
  if(!summary)columns.push(L('核销状态','Redemption','Penebusan'),L('房间 / 床位','Room / bed','Bilik / katil'),
    L('住宿状态','Stay status','Status penginapan'),L('联系人','Contact','Kenalan'),L('渠道','Channel','Saluran'),
    L('订单号','Order number','Nombor tempahan'),L('操作','Actions','Tindakan'));
  function actions(e,o){
    const links=[];
    if(o.status!=='cancelled'&&!isBoxed(o)&&e.remaining>0&&can('checkin')){
      if(e.usageDate===today)links.push(`<button type="button" data-meal-redeem="${escape(e.id)}">${L('核销','Redeem','Tebus')}</button>`);
      else links.push(`<small>${L('仅限使用当天','Usage day only','Hari guna sahaja')}</small>`);
    }
    if(mealManager())for(const event of used.get(e.id)||[]){
      if(!reversed.has(event.id))links.push(`<button type="button" data-meal-reverse="${escape(event.id)}"
        title="${escape(event.actor||'')}">${L('撤销核销','Reverse','Balikkan')} × ${event.quantity} · ${deskStamp.format(new Date(event.at))}</button>`);
    }
    return links.join(' ')||'—';
  }
  const row=e=>{
    const o=orders.get(e.orderId);
    const base=`<td>${escape(e.usageDate)}</td><th scope="row">${escape(e.name)}</th><td>${escape(e.category||'—')}</td>
      <td>${escape(parityLabel(e.pricingMethod,lang)||'—')}</td><td>${e.quantity}</td><td>${e.redeemed}</td>
      <td data-meal-remaining>${e.remaining}</td><td>${Number.isSafeInteger(e.unitAmount)?escape(currency(e.unitAmount)):'—'}</td>`;
    if(summary)return `<tr data-meal-group="${escape(e.mealId)}">${base}</tr>`;
    const status=isBoxed(o)?L('暂存箱','Reservation box','Kotak tempahan'):mealStatusLabel(o.status);
    return `<tr data-meal-row="${escape(e.id)}">${base}
      <td><span data-meal-state="${e.redemption}">${redemption[e.redemption]}</span></td>
      <td>${escape(rooms.get(e.resourceId)||'—')}</td><td>${escape(status)}</td><td>${escape(o.guest||'—')}</td><td>${escape(t(e.source)||'—')}</td>
      <td><button type="button" class="link" data-open-stay="${escape(e.orderId)}">${escape(o.reservationId||e.orderId)}</button></td>
      <td class="meal-actions">${actions(e,o)}</td></tr>`;
  };
  $('#content').innerHTML=`<section class="panel" data-meal-desk>
    <div class="meal-heading"><h2>${t('mealDesk')}</h2><div role="tablist" aria-label="${t('mealDesk')}">
      ${tab('detail',L('餐食核销','Meal redemption','Penebusan hidangan'))}${tab('summary',L('餐食汇总','Meal summary','Ringkasan hidangan'))}</div></div>
    <form id="meal-filter" novalidate>
      <label>${L('使用日期起','From','Dari')}<input type="date" name="from" value="${escape(f.from)}"></label>
      <label>${L('使用日期止','To','Hingga')}<input type="date" name="to" value="${escape(f.to)}"></label>
      <label class="meal-search">${L('搜索订单','Find order','Cari tempahan')}<input type="search" name="search" autocomplete="off" value="${escape(f.search||'')}"
        placeholder="${L('订单号、渠道订单号或联系人','Order, channel reference or contact','Tempahan, rujukan saluran atau kenalan')}"></label>
      ${select('redemption',L('核销状态','Redemption','Penebusan'),Object.entries(redemption))}
      ${select('source',L('渠道','Channel','Saluran'),[...sources],'all')}
      ${select('status',L('住宿状态','Stay status','Status penginapan'),['confirmed','checked_in','checked_out','cancelled'].map(s=>[s,mealStatusLabel(s)]))}
      ${select('mealId',L('餐食','Meal','Hidangan'),[...meals])}
      <div class="meal-buttons"><button type="button" data-meal-reset>${L('重置','Reset','Tetap semula')}</button><button type="submit" class="primary">${L('查询','Search','Cari')}</button></div>
    </form>
    <p class="meal-note">${L('按马来西亚使用日核销。单价取分配时的记录，核销不计入房账。',
      'Redeem on the Malaysian usage date. Unit prices are recorded at grant. Redemption does not charge the stay.',
      'Tebus pada tarikh guna Malaysia. Harga seunit direkod semasa pemberian. Penebusan tidak dicaj ke bilik.')}</p>
    <p data-meal-pending hidden role="status">${L('筛选已更改，请重新查询。','Filters changed. Search again.','Penapis berubah. Cari semula.')}</p>
    ${!datesOk?`<p class="error" role="alert" data-meal-error>${L('请选择有效的起止日期，含首尾最多 366 天。','Choose valid dates in order, up to 366 days inclusive.','Pilih tarikh yang sah mengikut urutan, maksimum 366 hari.')}</p>`:`
    <div class="meal-counts" aria-live="polite">${quantities.map((v,i)=>`<span>${v} <b>${counts[i]}</b></span>`).join('')}</div>
    <div data-meal-table class="table-wrap" tabindex="0"><table><thead><tr>${columns.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row).join('')||`<tr><td colspan="${columns.length}" class="muted">${L('暂无餐食记录','No meals found','Tiada rekod hidangan')}</td></tr>`}</tbody></table></div>`}
  </section>`;
  const pane=$('[data-meal-desk]'),form=$('#meal-filter');
  const applyFilters=()=>{mealQuery={...Object.fromEntries(new FormData(form)),propertyId};renderMealDesk();};
  form.onsubmit=ev=>{ev.preventDefault();applyFilters();};
  form.oninput=form.onchange=()=>{
    $('[data-meal-pending]').hidden=false;
    for(const b of pane.querySelectorAll('[data-meal-table] button'))b.disabled=true;
  };
  $('[data-meal-reset]').onclick=()=>{mealQuery=null;renderMealDesk();};
  for(const b of pane.querySelectorAll('[data-meal-tab]'))b.onclick=()=>{mealTab=b.dataset.mealTab;applyFilters();};
  for(const b of pane.querySelectorAll('[data-meal-redeem]'))b.onclick=()=>openMealAction(rows.find(e=>e.id===b.dataset.mealRedeem));
  for(const b of pane.querySelectorAll('[data-meal-reverse]'))b.onclick=()=>{
    const event=history.find(r=>r.type==='meal_redeem'&&r.id===b.dataset.mealReverse);
    openMealAction(rows.find(e=>e.id===event.entitlementId),event);
  };
}

function openMealAction(e,event){
  const reverse=!!event,L=rateLabel,pid=propertyId;
  if(!e||!(reverse?mealManager():can('checkin')))return;
  const order=state.orders.find(o=>o.propertyId===pid&&o.id===e.orderId);
  if(!order||!reverse&&(isBoxed(order)||order.status==='cancelled'||!e.remaining||e.usageDate!==localDay(new Date().toISOString())))return;
  const id=reverse?'meal-reverse-form':'meal-redeem-form';
  const label=reverse?L('撤销核销','Reverse redemption','Batalkan penebusan'):L('核销餐食','Redeem meal','Tebus hidangan');
  openUtility('mealDesk',`<form id="${id}" data-meal-action>
    <h3>${label}</h3><p>${escape(e.name)} · ${escape(e.usageDate)} · ${escape(order.guest)}</p>
    ${reverse?`<p>${escape(localDay(event.at))} ${deskStamp.format(new Date(event.at))} · ${escape(event.actor||'—')} · ${event.quantity}</p>
      <label>${L('撤销原因','Reason','Sebab')}<textarea name="reason" required maxlength="500"></textarea></label>`:
      `<p>${L('剩余','Remaining','Baki')} · ${e.remaining}</p>
      <label>${L('本次核销数量','Quantity to redeem','Kuantiti untuk ditebus')}<input type="number" name="quantity" required value="1" step="1" min="1" max="${e.remaining}"></label>`}
    <button class="primary" type="submit">${label}</button></form>`);
  const form=$('#'+id),submit=form.querySelector('[type=submit]');
  form.onsubmit=async ev=>{
    ev.preventDefault();
    if(pid!==propertyId||!form.isConnected||submit.disabled)return;
    const reason=reverse?form.elements.reason.value.trim():'';
    if(reverse&&!reason){$('#utility-error').textContent=L('请填写撤销原因。','Enter a reason.','Masukkan sebab.');return;}
    if(!form.reportValidity())return;
    submit.disabled=true;
    try{
      await commit(reverse?{type:'meal_reverse',redemptionId:event.id,reason}:
        {type:'meal_redeem',entitlementId:e.id,quantity:Number(form.elements.quantity.value)});
      if(form.isConnected)$('#utility-dialog').close();
    }catch(err){
      if(!form.isConnected)return;
      $('#utility-error').textContent=errorText(err);
      if(err.message!=='stale_revision')submit.disabled=false;
    }
  };
}

const hkTypes=['checkout','stayover','other'],hkStatuses=['open','in_progress','done','cancelled'];
const hkWritable=()=>can('clean');
const hkActive=x=>x.status==='open'||x.status==='in_progress';
const deskStamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
let hkStart=null,hkFilter=null;
function resetHk(){hkStart=null;hkFilter=null;}
function hkRooms(){
  return state.resources.filter(r=>r.propertyId===propertyId&&!r.archived)
    .sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.label.localeCompare(b.label));
}
function hkModel(calendar){
  const today=businessDate(),L=rateLabel;
  hkStart??=today;
  hkFilter??={from:today,to:today};
  const f=hkFilter,days=[];
  if(calendar)for(let d=hkStart,i=0;i<14;i++,d=nextDay(d))days.push(d);
  const from=calendar?days[0]:f.from,to=calendar?days.at(-1):f.to;
  const invalid=!isDate(from)||!isDate(to)||from>to;
  const types=new Map(state.roomTypes.filter(x=>x.propertyId===propertyId).map(x=>[x.id,typeName(x,lang,t(x.productId))]));
  const rooms=hkRooms(),all=new Map(state.resources.filter(x=>x.propertyId===propertyId).map(x=>[x.id,x]));
  const fits=r=>r&&(!f.roomTypeId||r.roomTypeId===f.roomTypeId)&&(!f.resourceId||r.id===f.resourceId);
  const cleaner=(f.assignee||'').trim().toLowerCase();
  const list=invalid?[]:housekeepingTasks(state,propertyId).filter(x=>
    fits(all.get(x.resourceId))&&(!calendar||!all.get(x.resourceId).archived)&&from<=x.date&&x.date<=to&&(!f.status||x.status===f.status)&&
    (!f.type||(x.taskType||'other')===f.type)&&(!cleaner||x.assignee?.toLowerCase().includes(cleaner)))
    .sort((a,b)=>a.date.localeCompare(b.date)||all.get(a.resourceId).label.localeCompare(all.get(b.resourceId).label,undefined,{numeric:true}));
  const taskRooms=new Set(list.map(x=>x.resourceId));
  const visible=rooms.filter(r=>fits(r)&&(!(f.status||f.type||cleaner)||taskRooms.has(r.id)));
  const labels={
    date:L('日期','Date','Tarikh'),roomTypeId:L('房型','Room type','Jenis bilik'),resourceId:L('房间 / 床位','Room / bed','Bilik / katil'),
    status:L('任务状态','Task status','Status tugas'),type:L('任务类型','Task type','Jenis tugas'),
    time:L('任务时段','Scheduled time','Waktu dijadualkan'),assignee:L('保洁员','Cleaner','Petugas'),
    approver:L('审批人','Approver','Pelulus'),updated:L('最近操作（马来西亚）','Updated (Malaysia)','Dikemas kini (Malaysia)'),
    consumables:L('易耗品','Consumables','Bahan guna habis'),note:L('备注','Note','Nota')
  };
  const values=list.map(x=>{
    const r=all.get(x.resourceId);
    return {date:x.date,roomTypeId:types.get(r.roomTypeId)||t(r.productId),resourceId:r.label,
      status:hkStatusLabel(x.status),type:hkTypeLabel(x.taskType),time:'',assignee:x.assignee,approver:'',
      updated:localDay(x.at)?localDay(x.at)+' '+deskStamp.format(new Date(x.at)):'',
      consumables:(x.consumables||[]).map(c=>c.name+'×'+c.quantity).join('、'),note:x.note};
  });
  return {calendar,f,from,to,invalid,types,rooms,visible,all,list,days,labels,values};
}
function hkFilters({calendar,f,labels,rooms,types}){
  const L=rateLabel;
  const sel=(key,options)=>`<label>${labels[key]}<select name="${key}"><option value="">${L('全部','All','Semua')}</option>${
    options.map(([v,l])=>`<option value="${escape(v)}" ${f[key]===v?'selected':''}>${escape(l)}</option>`).join('')}</select></label>`;
  const date=(name,label)=>`<label>${label}<input type="date" name="${name}" value="${escape(f[name]||'')}"></label>`;
  return `<form id="hk-filter" novalidate>
   ${calendar?'':date('from',L('开始日期','From','Dari'))+date('to',L('结束日期','To','Hingga'))}
   ${sel('roomTypeId',[...types])}${sel('resourceId',rooms.map(r=>[r.id,r.label]))}
   ${sel('type',hkTypes.map(k=>[k,hkTypeLabel(k)]))}${sel('status',hkStatuses.map(k=>[k,hkStatusLabel(k)]))}
   <label>${labels.assignee}<input type="search" name="assignee" autocomplete="off" value="${escape(f.assignee||'')}" placeholder="${L('搜索保洁员','Search cleaners','Cari petugas')}"></label>
   <div class="hk-actions"><button type="button" data-hk-reset>${L('重置','Reset','Tetap semula')}</button>
   <button type="submit" class="primary">${L('查询','Search','Cari')}</button></div></form>`;
}
function hkGrid({days,list,visible,types}){
  const L=rateLabel,events=new Map(),jobs=new Map(),pending=new Map();
  const add=(map,key,val)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(val);};
  for(const day of days)for(const s of housekeepingStays(state,propertyId,day))add(events,s.resourceId+'|'+day,s);
  for(const x of list){
    add(jobs,x.resourceId+'|'+x.date,x);
    if(hkActive(x))pending.set(x.date,(pending.get(x.date)||0)+1);
  }
  const cell=(r,d)=>{
    const key=r.id+'|'+d;
    const stays=(events.get(key)||[]).map(s=>{
      const kind=s.hourly?'hourly':s.end===d?'checkout':s.start===d?'arrival':'stayover';
      const label={hourly:L('钟点','Hourly','Jam'),checkout:L('离店','Departure','Keluar'),
        arrival:L('到店','Arrival','Masuk'),stayover:L('续住','Stay-over','Sambung')}[kind];
      return `<small data-hk-span="${kind}" title="${escape(s.start+' → '+s.end)}">${label}</small>`;
    }).join('');
    const chips=(jobs.get(key)||[]).map(x=>`<button type="button" data-hk-open="${escape(x.taskId)}" class="hk-chip ${escape(x.status)} ${escape(x.taskType||'other')}">
      ${escape(hkTypeLabel(x.taskType))}<small>${escape(hkStatusLabel(x.status))}${x.assignee?' · '+escape(x.assignee):''}</small></button>`).join('');
    return `<td>${stays}${chips}</td>`;
  };
  return `<div class="table-wrap" tabindex="0"><table class="hk-grid"><thead><tr><th>${L('房间 / 床位','Room / bed','Bilik / katil')}</th>
   ${days.map(d=>`<th data-hk-day="${d}" data-pending="${pending.get(d)||0}" title="${d}">${d.slice(5)}<small>${L('待完成','Pending','Belum siap')} ${pending.get(d)||0}</small></th>`).join('')}</tr></thead>
   <tbody>${visible.map(r=>`<tr data-hk-unit="${escape(r.id)}"><th scope="row">${escape(r.label)}<small>${escape(types.get(r.roomTypeId)||t(r.productId))}</small></th>${days.map(d=>cell(r,d)).join('')}</tr>`).join('')||
   `<tr><td colspan="15">${L('没有匹配的房间','No matching rooms','Tiada bilik sepadan')}</td></tr>`}</tbody></table></div>`;
}
function hkTable({labels,values,list,invalid,all}){
  const L=rateLabel;
  if(invalid)return `<p class="error" data-hk-invalid role="alert">${L('请选择有效且顺序正确的起止日期。','Choose valid dates in order.','Pilih tarikh mengikut urutan.')}</p>`;
  const actions=x=>{
    if(!hkWritable()||!hkActive(x)||all.get(x.resourceId).archived)return '—';
    const id=escape(x.taskId);
    return `<button type="button" data-hk-assign="${id}">${L('分配','Assign','Tugaskan')}</button>
     ${x.status==='open'?`<button type="button" data-hk-set="in_progress" data-task="${id}">${L('开始','Start','Mula')}</button>`:''}
     <button type="button" data-hk-done="${id}">${L('完成','Done','Selesai')}</button>
     <button type="button" data-hk-set="cancelled" data-task="${id}">${L('取消','Cancel','Batal')}</button>`;
  };
  const columns=Object.keys(labels);
  return `<div data-hk-list class="table-wrap" tabindex="0"><table><thead><tr>${Object.values(labels).map(l=>`<th>${l}</th>`).join('')}<th>${L('操作','Actions','Tindakan')}</th></tr></thead>
    <tbody>${list.map((x,i)=>`<tr data-hk-row="${escape(x.taskId)}">${columns.map(k=>`<td data-hk-${k.toLowerCase()}>${escape(values[i][k]||'—')}</td>`).join('')}
     <td class="row-actions">${actions(x)}</td></tr>`).join('')||
     `<tr><td colspan="${columns.length+1}" class="muted">${L('暂无数据','No data','Tiada data')}</td></tr>`}</tbody></table></div>`;
}
function renderHkCalendar(){renderHk(true);}
function renderHkList(){renderHk(false);}
function renderHk(calendar){
  const model=hkModel(calendar),{from,to,labels,values,list,invalid}=model,L=rateLabel;
  const dateNav=`<div class="hk-actions">
    <button type="button" data-hk-shift="-7" aria-label="${L('上周','Previous week','Minggu lalu')}">‹</button>
    <input id="hk-start" type="date" aria-label="${labels.date}" value="${escape(from)}">
    <button type="button" data-hk-shift="7" aria-label="${L('下周','Next week','Minggu depan')}">›</button></div>`;
  const hint=calendar?L('到店、续住及离店为住宿提示。点击任务查看当天该房的记录，待完成数量按当前筛选统计。',
    'Arrival, stay-over and departure indicate stays. Select a task for that room and day. Pending counts follow the filters.',
    'Ketibaan, sambungan dan keluar menunjukkan penginapan. Pilih tugas untuk rekod bilik pada tarikh itu. Jumlah belum siap mengikut penapis.'):
    L('未记录任务时段或审批人时显示「—」。最近操作时间独立显示，房间检查不代表任务审批。',
    'A dash marks unrecorded schedules or approvers. Last update is separate. Room inspections do not approve tasks.',
    'Tanda sengkang menunjukkan jadual atau pelulus yang tiada. Kemas kini terakhir berasingan. Pemeriksaan bilik tidak meluluskan tugas.');
  $('#content').innerHTML=`<section class="panel hk" data-hk-desk>
    <div class="panel-head"><h2>${t(calendar?'hkOverview':'hkTaskList')}</h2>${calendar?dateNav:''}
    <div class="hk-actions"><button type="button" data-hk-settings>${t('consumables')}</button>
    ${calendar?'':`<button type="button" data-hk-csv ${!list.length?'disabled':''}>${L('导出 CSV','Export CSV','Eksport CSV')}</button>`}
    ${hkWritable()?`<button type="button" class="primary" data-hk-generate ${invalid?'disabled':''}>${L('生成任务','Generate tasks','Jana tugas')}</button>`:''}</div></div>
    ${hkFilters(model)}
    <p class="hk-summary"><b data-hk-count>${L('任务','Tasks','Tugas')} · ${list.length}</b>
    <span class="muted">${hint}</span></p>
    <p id="hk-error" class="error" role="alert"></p>${calendar?hkGrid(model):hkTable(model)}</section>`;
  const pane=$('[data-hk-desk]'),form=$('#hk-filter');
  const redraw=()=>renderHk(calendar);
  const read=()=>{hkFilter={...hkFilter,...Object.fromEntries(new FormData(form))};};
  form.onsubmit=e=>{e.preventDefault();read();redraw();};
  form.onchange=e=>{if(e.target.type!=='search'){read();redraw();}};
  form.oninput=()=>{
    for(const b of pane.querySelectorAll('[data-hk-csv],[data-hk-generate]'))b.disabled=true;
    $('#hk-error').textContent=L('筛选已变更，请先查询。','Filters changed. Search again.','Penapis berubah. Cari semula.');
  };
  $('[data-hk-reset]').onclick=()=>{resetHk();redraw();};
  $('[data-hk-settings]').onclick=()=>goView('consumables');
  const generate=pane.querySelector('[data-hk-generate]');
  if(generate)generate.onclick=()=>openHkGenerate(model);
  if(calendar){
    for(const b of pane.querySelectorAll('[data-hk-shift]'))b.onclick=()=>{
      const d=new Date(from+'T00:00:00Z');
      d.setUTCDate(d.getUTCDate()+Number(b.dataset.hkShift));
      const start=d.toISOString().slice(0,10);
      if(isDate(start)){hkStart=start;read();redraw();}
    };
    $('#hk-start').onchange=e=>{hkStart=isDate(e.target.value)?e.target.value:businessDate();read();redraw();};
    for(const b of pane.querySelectorAll('[data-hk-open]'))b.onclick=()=>{
      const x=list.find(r=>r.taskId===b.dataset.hkOpen);
      hkFilter={...hkFilter,resourceId:x.resourceId,from:x.date,to:x.date};
      goView('hkList');
    };
  }else{
    $('[data-hk-csv]').onclick=()=>parityDownload(parityCsv({columns:Object.keys(labels),rows:values},k=>labels[k]),
      'jovian-housekeeping-'+from+'-'+to+'.csv','text/csv;charset=utf-8');
    if(hkWritable())bindHkActions(model);
  }
}
function openHkGenerate({from,f,all}){
  const L=rateLabel,pid=propertyId;
  openUtility('hkOverview',`<form id="hk-gen"><label>${L('日期','Date','Tarikh')}<input type="date" name="date" value="${from}" required></label>
    <p>${L('按所选日期、房型、房间和任务类型预览。仅生成下方退房或续住任务，已存在且未取消的任务会跳过。保洁员和状态筛选仅用于查询。',
    'Preview by date, room type, room and task type. Only the listed departure and stay-over tasks will be created. Existing non-cancelled tasks are skipped. Cleaner and status only filter saved tasks.',
    'Pratonton mengikut tarikh, jenis bilik, bilik dan jenis tugas. Hanya tugas keluar dan sambungan yang disenaraikan akan dijana. Tugas sedia ada selain yang dibatalkan dilangkau. Petugas dan status hanya menapis rekod tersimpan.')}</p>
    <div id="hk-preview" aria-live="polite"></div><button type="submit" class="primary">${L('生成','Generate','Jana')}</button></form>`);
  const form=$('#hk-gen'),submit=form.querySelector('button'),input=form.elements.date;
  const candidates=()=>housekeepingSchedule(state,pid,input.value).filter(j=>
    (!f.resourceId||j.resourceId===f.resourceId)&&(!f.roomTypeId||all.get(j.resourceId)?.roomTypeId===f.roomTypeId)&&
    (!f.type||f.type===j.taskType));
  let shown='',busy=false;
  function preview(){
    const jobs=candidates();
    shown=JSON.stringify([input.value,jobs]);
    $('#hk-preview').innerHTML=jobs.map(j=>`<p data-hk-candidate>${escape(all.get(j.resourceId)?.label||'')} · ${hkTypeLabel(j.taskType)}</p>`).join('')||
      L('没有需要生成的任务','No tasks to generate','Tiada tugas untuk dijana');
    submit.disabled=!jobs.length||!hkWritable();
  }
  input.onchange=preview;preview();
  form.onsubmit=async e=>{
    e.preventDefault();
    if(pid!==propertyId||busy||!hkWritable())return;
    const date=input.value,jobs=candidates();
    if(shown!==JSON.stringify([date,jobs])){preview();return;}
    busy=true;input.disabled=true;submit.disabled=true;
    let completed=0;
    try{
      for(const j of jobs){
        if(propertyId!==pid||!form.isConnected||!$('#utility-dialog').open)break;
        // Each commit refreshes the shared revision. Never apply an earlier
        // preview to new rooms, or create a task another operator just added.
        if(!hkWritable()||JSON.stringify(jobs.slice(completed))!==JSON.stringify(candidates())){
          busy=false;input.disabled=false;preview();
          $('#utility-error').textContent=L(
            '已生成 '+completed+' / '+jobs.length+'。房间或任务已变更，请重新核对剩余任务。',
            'Created '+completed+' / '+jobs.length+'. Rooms or tasks changed. Review the remaining tasks.',
            'Dijana '+completed+' / '+jobs.length+'. Bilik atau tugas berubah. Semak semula tugas yang tinggal.');
          return;
        }
        await commit({type:'housekeeping_task',...j,date,status:'open',note:'',assignee:''});
        completed++;
      }
      if(form.isConnected&&propertyId===pid)$('#utility-dialog').close();
    }catch(err){
      if(form.isConnected&&propertyId===pid){
        $('#utility-error').textContent=`${L('已生成','Created','Dijana')} ${completed} / ${jobs.length} · ${errorText(err)}`;
        busy=false;input.disabled=false;preview();
      }
    }
  };
}
function bindHkActions({list,all}){
  const pid=propertyId,L=rateLabel,byId=new Map(list.map(x=>[x.taskId,x]));
  const save=async(x,status,extra={},form)=>{
    if(pid!==propertyId||!hkWritable()||!x||writing)return;
    const active=housekeepingTasks(state,pid).find(t=>t.taskId===x.taskId);
    const button=form?.querySelector('button[type=submit]');
    if(button)button.disabled=true;
    try{
      if(active?.id!==x.id)throw Error('stale_revision');
      await commit({type:'housekeeping_task',taskId:x.taskId,resourceId:x.resourceId,date:x.date,
        status,note:x.note||'',assignee:x.assignee||'',...extra});
      if(form?.isConnected)$('#utility-dialog').close();
    }catch(err){
      const out=form?.isConnected?$('#utility-error'):$('#hk-error');
      if(out)out.textContent=err.message==='scope'&&extra.assignee?
        L('请填写可清洁此房间的本店账号，或留空解除分配。','Use an active staff account with cleaning access to this room, or clear the field to unassign.',
          'Masukkan akaun aktif dengan akses pembersihan bilik ini atau kosongkan untuk membatalkan tugasan.'):errorText(err);
      if(button)button.disabled=false;
    }
  };
  const summary=x=>`<p>${escape(all.get(x.resourceId)?.label||'')} · ${escape(x.date)} · ${escape(hkTypeLabel(x.taskType))}</p>`;
  const pane=$('[data-hk-list]');
  if(!pane)return;
  for(const b of pane.querySelectorAll('[data-hk-set]'))b.onclick=()=>save(byId.get(b.dataset.task),b.dataset.hkSet);
  for(const b of pane.querySelectorAll('[data-hk-assign]'))b.onclick=()=>{
    const x=byId.get(b.dataset.hkAssign);
    openUtility('hkTaskList',`<form id="hk-assign">${summary(x)}<label>${L('保洁员账号','Cleaner account','Akaun petugas')}
      <input name="assignee" value="${escape(x.assignee||'')}" maxlength="100" autocomplete="off"></label>
      <p class="muted">${L('填写有该房清洁权限的本店账号。留空可解除分配。','Use a staff account with cleaning access to this room. Leave blank to unassign.',
      'Gunakan akaun dengan akses pembersihan bilik ini. Kosongkan untuk membatalkan tugasan.')}</p>
      <button type="submit" class="primary">${L('保存','Save','Simpan')}</button></form>`);
    $('#hk-assign').onsubmit=e=>{
      e.preventDefault();
      const assignee=e.target.elements.assignee.value.trim();
      if(assignee===(x.assignee||''))return $('#utility-dialog').close();
      return save(x,x.status,{assignee},e.target);
    };
  };
  for(const b of pane.querySelectorAll('[data-hk-done]'))b.onclick=()=>{
    const x=byId.get(b.dataset.hkDone);
    const items=directoryEntries(state,pid,'consumable').filter(i=>i.active!==false);
    openUtility('hkTaskList',`<form id="hk-done">${summary(x)}
      ${items.length?`<fieldset><legend>${L('本次使用的易耗品','Consumables used','Bahan digunakan')}</legend>
       ${items.map(i=>`<label class="hk-use">${escape(i.name)}<input type="number" min="0" max="1000" step="1" name="use_${escape(i.entryId)}" value="0"></label>`).join('')}</fieldset>`:
       `<p class="muted">${L('可在设置中的保洁设置添加易耗品，完成时记录用量。','Add consumables in housekeeping settings to record usage.','Tambah bahan dalam tetapan pengemasan untuk merekod penggunaan.')}</p>`}
      <button type="submit" class="primary">${L('确认完成','Mark done','Tanda selesai')}</button></form>`);
    $('#hk-done').onsubmit=e=>{
      e.preventDefault();
      const consumables=items.map(i=>({itemId:i.entryId,quantity:Number(e.target.elements['use_'+i.entryId]?.value||0)})).filter(u=>u.quantity>0);
      return save(x,'done',{consumables},e.target);
    };
  };
}
function renderConsumables(){
  const items=directoryEntries(state,propertyId,'consumable'),admin=can('directory_entry_save')||can('room_type_save');
  const used=new Map();for(const x of housekeepingTasks(state,propertyId))for(const c of x.consumables||[])used.set(c.itemId,(used.get(c.itemId)||0)+c.quantity);
  $('#content').innerHTML=`<section class="panel cash-note-settings"><div class="panel-head"><h2>${t('consumables')}</h2></div><p class="muted">${rateLabel('保洁完成任务时可记录每间房用了多少易耗品（毛巾、牙刷、拖鞋等）。','Record consumables (towels, toothbrushes, slippers…) used per room when a cleaning task is done.','Rekod bahan guna habis.')}</p>
  <ul class="note-items">${items.map(i=>`<li class="${i.active===false?'muted':''}"><span>${escape(i.name)} <small class="muted">${rateLabel('累计用量','Used','Diguna')} ${used.get(i.entryId)||0}</small></span><button type="button" data-cons-toggle="${escape(i.entryId)}" ${admin?'':'disabled'}>${i.active===false?rateLabel('启用','Enable','Aktifkan'):rateLabel('停用','Disable','Nyahaktif')}</button></li>`).join('')||`<li class="muted">${rateLabel('暂无','None yet','Tiada')}</li>`}</ul>
  <form id="cons-add" class="note-add"><input name="name" maxlength="100" required placeholder="${escape(rateLabel('添加易耗品，例如 毛巾','Add consumable, e.g. towel','Tambah'))}"><button class="primary" ${admin?'':'disabled'}>＋</button></form><p id="cons-error" class="error"></p></section>`;
  $('#cons-add').onsubmit=async e=>{e.preventDefault();try{await commit({type:'directory_entry_save',kind:'consumable',name:e.target.elements.name.value});renderConsumables();}catch(err){$('#cons-error').textContent=errorText(err);}};
  $('#content').querySelectorAll('[data-cons-toggle]').forEach(b=>b.onclick=async()=>{const i=items.find(x=>x.entryId===b.dataset.consToggle);try{await commit({type:'directory_entry_save',kind:'consumable',entryId:i.entryId,name:i.name,active:i.active===false});renderConsumables();}catch(err){$('#cons-error').textContent=errorText(err);}});
}
// 今日概览 and 房态分享 (reference calendar tools).
function openTodayOverview(tab='arrivals',calendar=true){
  const day=businessDate(),pid=propertyId;
  const filters={tab,calendar,query:'',roomType:'',stayType:'all',page:1};
  function draw(){
    if(propertyId!==pid)return;
    openUtility('calendarTools',todayOverview(state,pid,day,{lang,t,currency,...filters}));
    $('#utility-title').textContent=rateLabel('今日概览','Today overview','Gambaran hari ini');
    const root=$('[data-today-overview]'),form=root.querySelector('[data-today-filters]');
    const read=()=>{
      const values=new FormData(form);
      filters.query=String(values.get('query')||'').trim();
      filters.roomType=values.get('roomType')||'';
      filters.stayType=values.get('stayType')||'all';
      filters.page=1;
    };
    form.onsubmit=e=>{e.preventDefault();read();draw();};
    root.onclick=e=>{
      const action=e.target.closest('[data-today-tab],[data-today-page],[data-today-reset]');
      if(!action)return;
      e.preventDefault();
      if(action.hasAttribute('data-today-reset')){
        Object.assign(filters,{page:1,query:'',roomType:'',stayType:'all'});
      }else if(action.dataset.todayTab){
        read();
        filters.tab=action.dataset.todayTab;
      }else{
        const previous=[filters.query,filters.stayType,filters.roomType];
        read();
        if(previous[0]===filters.query&&previous[1]===filters.stayType&&previous[2]===filters.roomType)filters.page=Number(action.dataset.todayPage);
      }
      draw();
    };
  }
  draw();
}
function openAvailabilityShare(){
  const day=businessDate(),types=(state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived);
  openUtility('calendarTools',`<form id="share-form" class="form-grid"><label>${rateLabel('从','From','Dari')}<input type="date" name="from" value="${day}"></label><label>${rateLabel('天数','Days','Hari')}<input type="number" name="days" min="1" max="31" value="7"></label><label class="wide"><input type="checkbox" name="hideFull" checked> ${rateLabel('不显示已满的日期','Hide sold-out dates','Sembunyi penuh')}</label></form><textarea id="share-text" rows="12" readonly></textarea><button type="button" class="primary" id="share-copy">${rateLabel('复制文字','Copy text','Salin')}</button><p class="muted">${rateLabel('复制后可直接发到 WhatsApp / 微信。只显示可售间数，不含价格和客人信息。','Copy and paste into WhatsApp / WeChat. Shows rooms available only — no prices or guest details.','Salin ke WhatsApp.')}</p>`);
  const f=$('#share-form'),build=()=>{const from=f.elements.from.value||day,n=Math.min(31,Math.max(1,Number(f.elements.days.value)||7)),hide=f.elements.hideFull.checked;const dates=[];for(let d=from,i=0;i<n;i++,d=nextDay(d))dates.push(d);
    const name=state.properties.find(p=>p.id===propertyId)?.name||propertyId;const lines=[`${name} · ${rateLabel('房态','Availability','Ketersediaan')} ${from} → ${dates.at(-1)}`];
    for(const type of types){let free;const cells=dates.map(d=>{try{free=rateAvailability(state,propertyId,type.id,d,day);}catch{free=null;}return [d,free];}).filter(([,v])=>!(hide&&v===0));if(!cells.length)continue;lines.push('',`【${typeName(type,lang,'')}】`,...cells.map(([d,v])=>`${d.slice(5)} ${rateLabel('剩','left','baki')} ${v==null?'?':v}`));}
    $('#share-text').value=lines.join('\n');};
  build();f.oninput=f.onchange=build;
  $('#utility-title').textContent=rateLabel('房态分享','Share availability','Kongsi ketersediaan');$('#share-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#share-text').value);$('#share-copy').textContent=rateLabel('已复制','Copied','Disalin');}catch{$('#share-text').select();}};
}
// 打印设置里勾了“自动打开打印”的单据，在对应操作成功后打开打印预览（仍由前台点打印）。
function autoPrintAfter(type,orderId){
 const d=printSettings(state,propertyId).documents,doc={checkin:['registration','registration'],checkout:['bill','general'],payment:['receipt','general']}[type];
 if(doc&&d[doc[0]].auto)showStayPreview('print',doc[1],orderId);
}
// 打印：按打印设置的纸张尺寸套用 @page，打印完恢复。
function printWithPaper(mode){
 const paper=printSettings(state,propertyId).paper,cls='paper-'+paper.toLowerCase();
 let page=document.getElementById('print-page-size');if(!page){page=document.createElement('style');page.id='print-page-size';document.head.append(page);}
 page.textContent=`@page{size:${{A4:'A4',A5:'A5','80mm':'80mm auto','58mm':'58mm auto'}[paper]};margin:${paper.endsWith('mm')?'3mm':'12mm'}}`;
 document.body.classList.add(mode,cls);try{window.print();}finally{document.body.classList.remove(mode,cls);}
}
// 打印设置
function renderPrintSettings(){
 const ps=printSettings(state,propertyId),admin=can('display_preferences_save');
 const docName={registration:rateLabel('入住登记单','Registration card','Kad pendaftaran'),bill:rateLabel('结账单 / 一般单据','Bill / general document','Bil / dokumen am'),receipt:rateLabel('收款收据','Payment receipt','Resit bayaran'),invoice:rateLabel('发票','Invoice','Invois')};
 const autoNote={registration:rateLabel('办理入住后自动打开打印预览','Open print preview after check-in','Buka pratonton selepas daftar masuk'),bill:rateLabel('办理退房后自动打开打印预览','Open print preview after check-out','Buka pratonton selepas daftar keluar'),receipt:rateLabel('收款后自动打开打印预览','Open print preview after a payment','Buka pratonton selepas bayaran'),invoice:rateLabel('开票后自动打开打印预览','Open print preview after issuing','Buka pratonton selepas keluarkan')};
 $('#content').innerHTML=`<section class="panel print-settings"><div class="panel-head"><h2>${t('printSettings')}</h2></div>
 <form id="print-form" class="enterprise-form">
  <label>${rateLabel('纸张','Paper','Kertas')}<select name="paper">${printPapers.map(p=>`<option value="${p}" ${ps.paper===p?'selected':''}>${p==='80mm'||p==='58mm'?p+' '+rateLabel('小票','receipt roll','gulung resit'):p}</option>`).join('')}</select></label>
  <label>${rateLabel('页眉（每张单据顶部）','Header (top of every document)','Pengepala')}<input name="header" maxlength="200" value="${escape(ps.header)}"></label>
  <label class="wide">${rateLabel('页脚（每张单据底部）','Footer (bottom of every document)','Pengaki')}<textarea name="footer" maxlength="500">${escape(ps.footer)}</textarea></label>
  <label>${rateLabel('打印签名栏','Print signature lines','Cetak ruang tandatangan')} <input type="checkbox" name="showSignature" ${ps.showSignature?'checked':''}></label>
  <table class="wide"><thead><tr><th>${rateLabel('单据','Document','Dokumen')}</th><th>${rateLabel('份数','Copies','Salinan')}</th><th>${rateLabel('自动打开打印','Auto-open print','Buka cetak automatik')}</th></tr></thead><tbody>
  ${printDocuments.map(k=>`<tr><td>${docName[k]}</td><td><input type="number" name="copies-${k}" min="1" max="5" value="${ps.documents[k].copies}"></td><td><label><input type="checkbox" name="auto-${k}" ${ps.documents[k].auto?'checked':''}> ${autoNote[k]}</label></td></tr>`).join('')}
  </tbody></table>
  <p class="muted wide">${rateLabel('浏览器打印时仍需在系统打印窗口里点“打印”；系统不会绕过打印确认直接出纸。小票机请在系统里设好默认打印机。','The browser still asks you to confirm in the print window; the system never prints silently. Set your receipt printer as the default printer.','Pelayar masih meminta pengesahan cetak.')}</p>
  <div class="wide actions"><button class="primary" ${admin?'':'disabled'}>${rateLabel('保存','Save','Simpan')}</button></div><p id="print-error" class="error wide"></p></form></section>`;
 $('#print-form').onsubmit=async e=>{e.preventDefault();const f=e.target.elements,documents={};
  for(const k of printDocuments)documents[k]={copies:Number(f['copies-'+k].value||1),auto:f['auto-'+k].checked};
  try{await commit({type:'display_preferences_save',preferences:{printing:{paper:f.paper.value,header:f.header.value,footer:f.footer.value,showSignature:f.showSignature.checked,documents}}});successFlash();renderPrintSettings();}
  catch(err){$('#print-error').textContent=errorText(err);}};
}
// 发票设置 + 已开发票
function renderInvoiceSettings(){
 const c=invoiceSettings(state,propertyId),admin=can('display_preferences_save'),list=invoices(state,propertyId).slice().reverse(),preview=nextInvoiceNumber(state,propertyId,businessDate());
 const field=(name,label,max,wide)=>`<label${wide?' class="wide"':''}>${label}<input name="${name}" maxlength="${max}" value="${escape(c[name])}"></label>`;
 $('#content').innerHTML=`<section class="panel invoice-settings"><div class="panel-head"><h2>${t('invoiceSettings')}</h2></div>
 <form id="invoice-form" class="enterprise-form">
  <label>${rateLabel('开启发票','Invoicing on','Invois aktif')} <input type="checkbox" name="enabled" ${c.enabled?'checked':''}></label>
  <h3 class="wide">${rateLabel('开票方（印在发票上）','Seller (printed on the invoice)','Penjual')}</h3>
  ${field('sellerName',rateLabel('公司 / 门店名称','Company / property name','Nama syarikat'),120)}${field('companyNo',rateLabel('公司注册号（SSM）','Company reg. no. (SSM)','No. pendaftaran syarikat'),40)}
  ${field('taxNo',rateLabel('税号（留空则用 SST 注册号）','Tax no. (blank = SST no.)','No. cukai'),40)}${field('phone',rateLabel('电话','Phone','Telefon'),40)}${field('email',rateLabel('邮箱','Email','E-mel'),120)}${field('address',rateLabel('地址','Address','Alamat'),300,true)}
  <h3 class="wide">${rateLabel('编号规则','Numbering','Penomboran')}</h3>
  <label>${rateLabel('前缀','Prefix','Awalan')}<input name="prefix" maxlength="12" pattern="[A-Za-z0-9-]{0,12}" value="${escape(c.prefix)}"></label>
  <label>${rateLabel('流水号位数','Digits','Digit')}<input name="digits" type="number" min="3" max="10" value="${c.digits}"></label>
  <label>${rateLabel('起始号','Start number','Nombor mula')}<input name="startNumber" type="number" min="1" value="${c.startNumber}"></label>
  <label>${rateLabel('每年重新编号','Restart every year','Mula semula setiap tahun')} <input type="checkbox" name="resetYearly" ${c.resetYearly?'checked':''}></label>
  <p class="wide">${rateLabel('下一张发票号','Next invoice number','Nombor seterusnya')}：<strong data-next-invoice>${escape(preview.number)}</strong></p>
  <h3 class="wide">${rateLabel('内容','Content','Kandungan')}</h3>
  <label>${rateLabel('显示 SST 税额','Show SST amount','Papar SST')} <input type="checkbox" name="showTax" ${c.showTax?'checked':''}></label>
  <label class="wide">${rateLabel('发票备注（印在底部）','Notes (printed at the bottom)','Nota')}<textarea name="notes" maxlength="500">${escape(c.notes)}</textarea></label>
  <p class="muted wide">${rateLabel('这是门店自己开给客人的发票 / 收据，不会提交到马来西亚税务局 MyInvois 电子发票系统；如需提交电子发票，要另外对接（需要税务局账号）。已开的发票不能修改，只能作废后重开，号码不会复用。','This is the property’s own invoice to the guest. It is not submitted to LHDN MyInvois; e-invoice submission needs a separate integration and an LHDN account. Issued invoices cannot be edited, only voided and reissued; numbers are never reused.','Invois ini tidak dihantar ke MyInvois LHDN.')}</p>
  <div class="wide actions"><button class="primary" ${admin?'':'disabled'}>${rateLabel('保存','Save','Simpan')}</button></div><p id="invoice-error" class="error wide"></p></form>
  <h3>${rateLabel('已开发票','Issued invoices','Invois dikeluarkan')}（${list.length}）</h3>
  <table data-invoice-list><thead><tr><th>${rateLabel('发票号','Number','Nombor')}</th><th>${rateLabel('日期','Date','Tarikh')}</th><th>${rateLabel('订单','Booking','Tempahan')}</th><th>${rateLabel('抬头','Bill to','Kepada')}</th><th>${rateLabel('金额','Total','Jumlah')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>
  ${list.map(r=>`<tr><td>${escape(r.number)}</td><td>${escape(r.date)}</td><td>${escape(r.orderId)}</td><td>${escape(r.buyerName)}</td><td>${currency(r.total)}</td><td>${r.voided?rateLabel('已作废','Voided','Dibatalkan')+'：'+escape(r.voidReason):rateLabel('有效','Valid','Sah')}</td><td><button type="button" data-show-invoice="${escape(r.id)}">${rateLabel('查看 / 打印','View / print','Lihat / cetak')}</button>${r.voided?'':`<button type="button" data-void-invoice="${escape(r.id)}" ${can('settle_undo')?'':'disabled'}>${rateLabel('作废','Void','Batal')}</button>`}</td></tr>`).join('')||`<tr><td colspan="7">${rateLabel('暂无','None yet','Tiada')}</td></tr>`}
  </tbody></table></section>`;
 const form=$('#invoice-form');
 form.oninput=()=>{const f=form.elements,cfg={...c,prefix:f.prefix.value.toUpperCase(),digits:Number(f.digits.value)||5,startNumber:Number(f.startNumber.value)||1,resetYearly:f.resetYearly.checked};$('[data-next-invoice]').textContent=cfg.prefix+(cfg.resetYearly?businessDate().slice(0,4)+'-':'')+String(Math.max(cfg.startNumber,preview.seq)).padStart(cfg.digits,'0');};
 form.onsubmit=async e=>{e.preventDefault();const f=e.target.elements;
  try{await commit({type:'display_preferences_save',preferences:{invoicing:{enabled:f.enabled.checked,sellerName:f.sellerName.value,companyNo:f.companyNo.value,taxNo:f.taxNo.value,address:f.address.value,phone:f.phone.value,email:f.email.value,prefix:f.prefix.value,digits:Number(f.digits.value),startNumber:Number(f.startNumber.value),resetYearly:f.resetYearly.checked,showTax:f.showTax.checked,notes:f.notes.value}}});successFlash();renderInvoiceSettings();}
  catch(err){$('#invoice-error').textContent=errorText(err);}};
 $('[data-invoice-list]').onclick=async e=>{
  const show=e.target.closest('[data-show-invoice]');if(show){showInvoice(show.dataset.showInvoice);return;}
  const v=e.target.closest('[data-void-invoice]');if(!v)return;
  const reason=prompt(rateLabel('作废原因（必填）','Reason for voiding (required)','Sebab pembatalan'));if(!reason||!reason.trim())return;
  try{await commit({type:'invoice_void',invoiceId:v.dataset.voidInvoice,reason});renderInvoiceSettings();}catch(err){$('#invoice-error').textContent=errorText(err);}};
}
function invoiceHtml(r){
 const ps=printSettings(state,propertyId),label=l=>l.kind==='room'?rateLabel('房费','Room charge','Caj bilik')+` × ${l.quantity} ${rateLabel('晚','night(s)','malam')}`:l.taxType==='tourism'?rateLabel('旅游税','Tourism tax','Cukai pelancongan'):(l.name||(l.kind==='charge'?rateLabel('其他消费','Other charge','Caj lain'):rateLabel('优惠 / 冲减','Discount / credit','Diskaun')));
 const one=`<article class="invoice-doc print-copy">${ps.header?`<p class="print-header">${escape(ps.header)}</p>`:''}${r.voided?`<p class="invoice-void">${rateLabel('已作废','VOID','BATAL')}：${escape(r.voidReason)}</p>`:''}
  <header><div><h2>${escape(r.seller.name)}</h2><p>${[r.seller.companyNo&&('Reg. '+r.seller.companyNo),r.seller.taxNo&&(rateLabel('税号','Tax no.','No. cukai')+' '+r.seller.taxNo)].filter(Boolean).map(escape).join(' · ')}</p><p>${escape(r.seller.address)}</p><p>${[r.seller.phone,r.seller.email].filter(Boolean).map(escape).join(' · ')}</p></div>
  <div><h3>${rateLabel('发票','INVOICE','INVOIS')}</h3><p>${rateLabel('发票号','No.','No.')}：<strong>${escape(r.number)}</strong></p><p>${rateLabel('日期','Date','Tarikh')}：${escape(r.date)}</p><p>${rateLabel('订单','Booking','Tempahan')}：${escape(r.orderId)}</p></div></header>
  <section><p><strong>${rateLabel('开给','Bill to','Kepada')}</strong>：${escape(r.buyerName)}${r.buyerCompanyNo?' · Reg. '+escape(r.buyerCompanyNo):''}${r.buyerTaxNo?' · '+rateLabel('税号','Tax no.','No. cukai')+' '+escape(r.buyerTaxNo):''}</p>${r.buyerAddress?`<p>${escape(r.buyerAddress)}</p>`:''}
  <p>${rateLabel('入住','Stay','Penginapan')}：${escape(r.stay.guest)} · ${escape(r.stay.room)} · ${escape(r.stay.start)} → ${escape(r.stay.end)}</p></section>
  <table><thead><tr><th>${rateLabel('项目','Item','Item')}</th><th>${rateLabel('金额','Amount','Amaun')}</th></tr></thead><tbody>${r.lines.map(l=>`<tr><td>${escape(label(l))}</td><td>${currency(l.amount)}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td>${rateLabel('小计','Subtotal','Subjumlah')}</td><td>${currency(r.subtotal)}</td></tr>${r.showTax&&r.sst.rateBp?`<tr><td>SST ${r.sst.rateBp/100}%${r.sst.mode==='included'?' '+rateLabel('（已含）','(included)','(termasuk)'):''}</td><td>${currency(r.sst.amount)}</td></tr>`:''}<tr><th>${rateLabel('合计','Total','Jumlah')}</th><th>${currency(r.total)}</th></tr><tr><td>${rateLabel('已付','Paid','Dibayar')}</td><td>${currency(r.paid)}</td></tr><tr><td>${rateLabel('未付','Balance','Baki')}</td><td>${currency(r.due)}</td></tr></tfoot></table>
  ${r.notes?`<p>${escape(r.notes)}</p>`:''}${ps.footer?`<p class="print-footer">${escape(ps.footer)}</p>`:''}</article>`;
 return Array.from({length:ps.documents.invoice.copies},()=>one).join('');
}
function showInvoice(id){
 const r=invoices(state,propertyId).find(x=>x.id===id);if(!r)return;
 openUtility(rateLabel('发票','Invoice','Invois')+' '+r.number,`<section data-internal-invoice-view data-invoice-doc><button type="button" data-invoice-print>${rateLabel('打印','Print','Cetak')}</button>${invoiceHtml(r)}</section>`);
}
function showIssueInvoice(orderId){
 const o=state.orders.find(x=>x.id===orderId&&x.propertyId===propertyId);if(!o)return;
 const existing=invoices(state,propertyId).find(r=>r.orderId===o.id&&!r.voided);if(existing){showInvoice(existing.id);return;}
 const cfg=invoiceSettings(state,propertyId);
 if(!cfg.enabled){openUtility(rateLabel('开具发票','Issue invoice','Keluarkan invois'),`<p>${escape(errorText({message:'invoice_disabled'}))}</p>`);return;}
 openUtility(rateLabel('开具发票','Issue invoice','Keluarkan invois'),`<form data-issue-invoice-form class="enterprise-form"><p class="wide">${rateLabel('发票号将为','Invoice number will be','Nombor invois')} <strong>${escape(nextInvoiceNumber(state,propertyId,businessDate()).number)}</strong>；${rateLabel('金额按当前账单生成，开出后不能修改。','Amounts come from the current bill and cannot be edited after issuing.','Amaun daripada bil semasa.')}</p>
  <label>${rateLabel('抬头（客人或公司名）','Bill to (guest or company)','Kepada')}<input name="buyerName" maxlength="120" value="${escape(o.guest||'')}" required></label>
  <label>${rateLabel('公司注册号','Company reg. no.','No. syarikat')}<input name="buyerCompanyNo" maxlength="40"></label><label>${rateLabel('税号','Tax no.','No. cukai')}<input name="buyerTaxNo" maxlength="40"></label>
  <label>${rateLabel('邮箱','Email','E-mel')}<input name="buyerEmail" maxlength="120" value="${escape(o.email||'')}"></label><label class="wide">${rateLabel('地址','Address','Alamat')}<input name="buyerAddress" maxlength="300"></label>
  <div class="wide actions"><button class="primary">${rateLabel('确认开票','Issue','Keluarkan')}</button></div></form>`);
 $('[data-issue-invoice-form]').onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));
  try{await commit({type:'invoice_issue',orderId:o.id,date:businessDate(),...data});const r=invoices(state,propertyId).find(x=>x.orderId===o.id&&!x.voided);showInvoice(r.id);if(printSettings(state,propertyId).documents.invoice.auto)printWithPaper('invoice-print');}
  catch(err){$('#utility-error').textContent=errorText(err);}};
}
// 收款方式设置: named methods on top of the four base methods. Order and on/off of the base
// methods stay on the front-desk display settings page.
const paymentPresets=[['Airbnb代收','ota'],['Booking代收','ota'],['Agoda代收','ota'],['Trip代收','ota'],['Expedia代收','ota'],['微信','bank'],['支付宝','bank'],['DuitNow QR','bank'],['银行转账','bank'],['Stripe','card']];
function renderPaymentMethods(){
 const rows=directoryEntries(state,propertyId,'paymentMethod'),admin=can('display_preferences_save')||can('room_type_save');
 const baseName=b=>t(b);
 $('#content').innerHTML=`<section class="panel payment-methods"><div class="panel-head"><h2>${t('paymentMethods')}</h2></div>
  <p>${rateLabel('收银时除了现金、银行、刷卡、OTA 四种基本方式，还可以选这里新增的收款方式（例如“Airbnb代收”“DuitNow QR”）。每个收款方式归到一种基本方式下，所以现金盘点、对账和报表不变；账单里会显示具体名称。','Besides cash, bank, card and OTA, the cashier can pick the methods added here (for example “Airbnb collect” or “DuitNow QR”). Each belongs to one base method, so cash counts, reconciliation and reports stay the same; the bill shows the specific name.','Kaedah bayaran bernama.')}</p>
  <p class="muted">${rateLabel('四种基本方式的启用和排序在“前台与排序设置”里调整。停用的收款方式不再出现在收银里，历史记录保留。','Turn the four base methods on or off and reorder them under Front desk & sorting. A method turned off no longer appears at the cashier; past records keep it.','Tetapan asas di halaman susunan.')}</p>
  <table data-payment-methods><thead><tr><th>${rateLabel('名称','Name','Nama')}</th><th>${rateLabel('归入','Booked as','Direkod sebagai')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td>${escape(r.name)}</td><td>${escape(baseName(r.base))}</td><td>${r.active?rateLabel('启用','On','Aktif'):rateLabel('停用','Off','Tutup')}</td><td>${admin?`<button type="button" data-pm-toggle="${escape(r.entryId)}">${r.active?rateLabel('停用','Turn off','Tutup'):rateLabel('启用','Turn on','Aktifkan')}</button>`:''}</td></tr>`).join('')||`<tr><td colspan="4">${rateLabel('还没有新增的收款方式','No methods added yet','Tiada')}</td></tr>`}
  </tbody></table>
  ${admin?`<h3>${rateLabel('新增收款方式','Add a method','Tambah kaedah')}</h3><form id="pm-new" class="filter-bar"><label>${rateLabel('名称','Name','Nama')}<input name="name" maxlength="40" required></label><label>${rateLabel('归入','Booked as','Direkod sebagai')}<select name="base">${paymentMethodIds.map(b=>`<option value="${b}">${escape(baseName(b))}</option>`).join('')}</select></label><button class="primary">${rateLabel('新增','Add','Tambah')}</button></form>
  <p>${rateLabel('常用','Common','Biasa')}：${paymentPresets.filter(([n])=>!rows.some(r=>r.name===n)).map(([n,b])=>`<button type="button" data-pm-preset="${escape(n)}" data-base="${b}">＋ ${escape(n)}</button>`).join(' ')}</p>`:''}
  <p id="pm-error" class="error"></p></section>`;
 const save=async(name,base,active,entryId)=>{try{await commit({type:'directory_entry_save',kind:'paymentMethod',name,base,active,...(entryId?{entryId}:{})});renderPaymentMethods();}catch(err){$('#pm-error').textContent=errorText(err);}};
 $('#pm-new')?.addEventListener('submit',e=>{e.preventDefault();const f=e.target.elements;save(f.name.value.trim(),f.base.value,true);});
 $('#content').querySelectorAll('[data-pm-preset]').forEach(b=>b.onclick=()=>save(b.dataset.pmPreset,b.dataset.base,true));
 $('[data-payment-methods]').onclick=e=>{const b=e.target.closest('[data-pm-toggle]');if(!b)return;const r=rows.find(x=>x.entryId===b.dataset.pmToggle);if(r)save(r.name,r.base,!r.active,r.entryId);};
}
// SmartOrder 只读同步设置：密钥由管理员本人填写，只进不出；先试运行，再启用自动同步。
// Agoda、Trip.com 把客人留言转发到门店邮箱；JOVIAN 每分钟读这个邮箱，按订单号挂到订单会话里。
async function renderMailSection(box,pid,feedback=''){
 if(!box)return;const L=rateLabel;
 let st;try{st=await backend.request('/api/mail?'+new URLSearchParams({propertyId:pid}));}catch(e){box.querySelector('p').textContent=errorText(e);return;}
 const r=st.report,cell=v=>escape(String(v??'—'));
 const errs={mail_auth:L('邮箱密码不对','Mailbox password rejected','Kata laluan ditolak'),mail_unreachable:L('连不上邮件服务器','Mail server unreachable','Pelayan tidak dapat dihubungi'),integration_key_mismatch:L('无法解密已保存的密码','Saved password cannot be decrypted','Gagal nyahsulit')};
 box.innerHTML=`<h3>${L('Agoda / Trip.com 客人消息（邮件）','Agoda / Trip.com guest messages (email)','Mesej tetamu Agoda / Trip.com (e-mel)')}</h3>
  <p class="muted">${L('Nobeds 不提供 Agoda、Trip.com 的聊天接口。两家都把客人留言转发到门店邮箱（Agoda 在 YCS「联系人 → 订阅 → Customer Messages」里设置收件邮箱）。JOVIAN 每分钟读一次这个邮箱，按邮件里的订单号挂到对应订单，在「客人消息」里查看；回复发到平台的转发地址，由平台转给客人。','Agoda and Trip.com forward guest messages to the property mailbox. JOVIAN reads it every minute and files each message under its booking.','Agoda dan Trip.com memajukan mesej tetamu ke peti mel hartanah.')}</p>
  <form data-mail-form class="form-grid">
   <label>${L('邮箱地址','Mailbox','Peti mel')}<input name="address" type="email" required maxlength="160" value="${escape(st.address||'info@jovianhome.com')}"></label>
   <label>${L('邮箱密码','Mailbox password','Kata laluan')}<input name="password" type="password" autocomplete="new-password" maxlength="300" ${st.configured?'':'required'} placeholder="${st.configured?L('已保存；不改就留空','Saved. Leave blank to keep it.','Disimpan.'):''}"></label>
   <label>IMAP<input name="imapHost" required value="${escape(st.imapHost||'imap.hostinger.com')}"></label>
   <label>SMTP<input name="smtpHost" required value="${escape(st.smtpHost||'smtp.hostinger.com')}"></label>
   <div class="form-actions"><button type="submit">${L('保存','Save','Simpan')}</button>
    <button type="button" data-mail-run ${st.configured?'':'disabled'}>${L('立即收件','Collect now','Kutip sekarang')}</button>
    ${st.configured?`<button type="button" data-mail-send="${st.sendEnabled?'off':'on'}">${st.sendEnabled?L('关闭回复','Turn replies off','Matikan balasan'):L('打开回复','Turn replies on','Hidupkan balasan')}</button>`:''}</div>
  </form><p role="status"></p>
  ${st.configured?`<table><tbody>
   <tr><th scope="row">${L('最近收件','Last collection','Kutipan terakhir')}</th><td>${r?escape(new Date(r.at).toLocaleString(lang)+' · '+L(`读到 ${r.fetched} 封，新消息 ${r.imported}，新会话 ${r.linked}`,`read ${r.fetched}, new ${r.imported}, threads ${r.linked}`,`${r.imported} baharu`)+(r.errors?.length?' · '+r.errors.map(e=>errs[e]||e).join('，'):'')):'—'}</td></tr>
   <tr><th scope="row">${L('允许从 JOVIAN 回复','Replies from JOVIAN','Balas dari JOVIAN')}</th><td>${st.sendEnabled?L('是','Yes','Ya'):L('否','No','Tidak')}</td></tr>
   ${r?.unmatched?.length?`<tr><th scope="row">${L('对不上订单的邮件','Unmatched emails','Tidak dipadankan')}</th><td>${r.unmatched.map(u=>cell((u.channel==='agoda'?'Agoda':'Trip.com')+' · '+u.subject)).join('<br>')}</td></tr>`:''}
  </tbody></table>`:''}`;
 const msg=box.querySelector('[role="status"]');msg.textContent=feedback;
 const post=async(path,data,done)=>{msg.textContent=L('处理中…','Working…','Sedang diproses…');
  try{await backend.request('/api/mail/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':backend.csrf},body:JSON.stringify({propertyId:pid,...data})});await renderMailSection(box,pid,done);}
  catch(e){msg.textContent=({mail_input:L('请检查邮箱地址和服务器','Check the address and servers','Semak alamat'),mail_password_required:L('请填写邮箱密码','Enter the mailbox password','Masukkan kata laluan')})[e.message]||errorText(e);}};
 const form=box.querySelector('[data-mail-form]');
 form.onsubmit=ev=>{ev.preventDefault();const f=form.elements,data={address:f.address.value.trim(),password:f.password.value,imapHost:f.imapHost.value.trim(),smtpHost:f.smtpHost.value.trim()};f.password.value='';post('config',data,L('已保存。','Saved.','Disimpan.'));};
 box.querySelector('[data-mail-run]')?.addEventListener('click',()=>post('run',{},L('收件完成。','Collected.','Selesai.')));
 const tg=box.querySelector('[data-mail-send]');if(tg)tg.onclick=()=>{const on=tg.dataset.mailSend==='on';
  if(on&&!confirm(L('打开后，前台在「客人消息」里点发送，回复会从这个邮箱发到 Agoda / Trip.com 的转发地址，再转给客人，发出后收不回。确定打开？','Replies will be emailed to the Agoda / Trip.com relay and reach the guest; they cannot be recalled. Turn on?','Hidupkan balasan?')))return;
  post('send',{enabled:on},L('已保存。','Saved.','Disimpan.'));};
}
// Nobeds 订单导入：先把 Nobeds 房源对应到 JOVIAN 房型，试运行看结果，再打开自动导入（每分钟）。
async function renderNobedsOrders(box,pid,nobeds,feedback=''){
 if(!box)return;const L=rateLabel;
 if(!nobeds.configured){box.innerHTML='';return;}
 let st;try{st=await backend.request('/api/nobeds/orders?'+new URLSearchParams({propertyId:pid}));}catch(e){box.querySelector('p').textContent=errorText(e);return;}
 const rentals=(nobeds.lastReport?.rentals||[]).filter(r=>Number.isSafeInteger(r.roomId));
 const types=state.roomTypes.filter(t=>t.propertyId===pid&&!t.archived);
 const mapped=Object.fromEntries(st.map.map(m=>[m.nobedsRoomId,m.roomTypeId]));
 const r=st.report;
 const typeName=t=>escape((t.names?.[lang]||t.names?.zh||t.names?.en||t.id).split('|')[0]);
 box.innerHTML=`<h3>${L('OTA 订单导入（经 Nobeds）','OTA bookings via Nobeds','Tempahan OTA melalui Nobeds')}</h3>
  <p class="muted">${L('OTA 经 Nobeds 进来的新单、改单、取消，每分钟写进 JOVIAN（不指定房间，由前台排房；前台已办的入住、收款不被覆盖）。过渡期同一张 OTA 单如果已经从 SmartOrder 进来，不会重复建单。房型满了的单放进订单盒子并在这里列出。','New, changed and cancelled OTA bookings arriving through Nobeds are written to JOVIAN every minute.','Tempahan OTA melalui Nobeds ditulis ke JOVIAN setiap minit.')}</p>
  ${rentals.length?`<table><thead><tr><th>${L('Nobeds 房源','Nobeds rental','Unit Nobeds')}</th><th>${L('JOVIAN 房型','JOVIAN room type','Jenis bilik JOVIAN')}</th></tr></thead><tbody>
   ${rentals.map(x=>`<tr><td>${escape(String(x.title||''))} · ${x.roomId}</td><td><select data-map-room="${x.roomId}"><option value="">${L('不导入','Skip','Langkau')}</option>${types.map(t=>`<option value="${escape(t.id)}" ${mapped[x.roomId]===t.id?'selected':''}>${typeName(t)}</option>`).join('')}</select></td></tr>`).join('')}
  </tbody></table>`:`<p class="muted">${L('先点上面的「试运行」，读到 Nobeds 房源后才能配对应关系。','Run the trial above first to load Nobeds rentals.','Jalankan semakan dahulu.')}</p>`}
  <div class="form-actions">${rentals.length?`<button type="button" data-map-save>${L('保存对应关系','Save mapping','Simpan')}</button>`:''}
   <button type="button" data-orders-dry ${st.map.length?'':'disabled'}>${L('试运行导入（只看不写）','Trial import (no writes)','Cuba (tanpa tulis)')}</button>
   <button type="button" data-orders-toggle="${st.enabled?'off':'on'}" ${st.map.length?'':'disabled'}>${st.enabled?L('关闭自动导入','Turn import off','Matikan'):L('打开自动导入','Turn import on','Hidupkan')}</button></div>
  <p role="status"></p>
  ${r?`<p class="muted">${escape((r.dryRun?L('试运行','Trial','Cubaan'):L('最近导入','Last import','Terakhir'))+' · '+new Date(r.at).toLocaleString(lang)+' · '+L(`Nobeds 订单 ${r.bookings}，新建 ${r.created}，更新 ${r.updated}，无变化 ${r.unchanged}`+(r.wouldWrite?`，将写入 ${r.wouldWrite}`:''),`bookings ${r.bookings}, new ${r.created}, updated ${r.updated}`,`${r.bookings} tempahan`))}
   ${r.duplicates?.length?'<br>'+escape(L(`${r.duplicates.length} 张已经在 JOVIAN（SmartOrder 或手工录入），没有重复建单`,`${r.duplicates.length} already in JOVIAN`,'')):''}
   ${r.boxed?.length?'<br>'+escape(L(`${r.boxed.length} 张房型已满，放进了订单盒子：`,`${r.boxed.length} put in the order box: `,'')+r.boxed.join(', ')):''}
   ${r.problems?.length?'<br>'+escape(L(`${r.problems.length} 张对不上房型（Nobeds 房源没配对应关系）`,`${r.problems.length} without a room type mapping`,'')):''}
   ${r.errors?.length?'<br>'+escape(r.errors.join('; ')):''}</p>`:''}`;
 const msg=box.querySelector('[role="status"]');msg.textContent=feedback;
 const post=async(path,data,done)=>{msg.textContent=L('处理中…','Working…','Sedang diproses…');
  try{await backend.request('/api/nobeds/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':backend.csrf},body:JSON.stringify({propertyId:pid,...data})});await renderNobedsOrders(box,pid,nobeds,done);}
  catch(e){msg.textContent=({nobeds_map_required:L('请先保存房源和房型的对应关系','Save the mapping first','Simpan pemetaan dahulu')})[e.message]||errorText(e);}};
 box.querySelector('[data-map-save]')?.addEventListener('click',()=>post('room-map',{map:[...box.querySelectorAll('[data-map-room]')].filter(x=>x.value).map(x=>({nobedsRoomId:Number(x.dataset.mapRoom),roomTypeId:x.value}))},L('已保存。','Saved.','Disimpan.')));
 box.querySelector('[data-orders-dry]')?.addEventListener('click',()=>post('orders-run',{dryRun:true},L('试运行完成，没有写入任何订单。','Trial done; nothing written.','Selesai.')));
 const tg=box.querySelector('[data-orders-toggle]');if(tg)tg.onclick=()=>{const on=tg.dataset.ordersToggle==='on';
  if(on&&!confirm(L('打开后每分钟把 Nobeds 的 OTA 订单写进 JOVIAN。过渡期同一张单不会重复建，但请确认 OTA 已经改由 Nobeds 连接。确定打开？','Bookings from Nobeds will be written into JOVIAN every minute. Turn on?','Hidupkan?')))return;
  post('orders-enabled',{enabled:on},L('已保存。','Saved.','Disimpan.'));};
}
// 房态房价推送：按房源对应关系，把未来 N 天的可售数、价格（选定的价格计划）、最少晚数推给 Nobeds，只推变化。
async function renderNobedsPush(box,pid,nobeds,feedback=''){
 if(!box)return;const L=rateLabel;
 if(!nobeds.configured){box.innerHTML='';return;}
 let st;try{st=await backend.request('/api/nobeds/push?'+new URLSearchParams({propertyId:pid}));}catch(e){box.querySelector('p').textContent=errorText(e);return;}
 const r=st.report;
 box.innerHTML=`<h3>${L('房态房价推送（到 Nobeds）','Push availability & rates to Nobeds','Hantar ketersediaan ke Nobeds')}</h3>
  <p class="muted">${L('按上面的房源对应关系，把未来几天每天的可售房数、价格、最少入住晚数推给 Nobeds，再由 Nobeds 推给各 OTA。只推有变化的日期，每 5 分钟一次。Nobeds 接口只收一个价格：各渠道加价或减价请在 Nobeds 后台按渠道设置。','Pushes daily availability, price and minimum stay for the mapped rentals to Nobeds every 5 minutes (changes only). Per-channel markups are set in Nobeds.','Menghantar ketersediaan dan harga ke Nobeds setiap 5 minit.')}</p>
  <div class="form-grid"><label>${L('用哪个价格计划的价格','Rate plan to push','Pelan harga')}<select data-push-plan>${st.plans.map(p=>`<option value="${escape(p.code)}" ${p.code===st.plan?'selected':''}>${escape(p.name)} (${escape(p.code)})</option>`).join('')}</select></label>
   <label>${L('推送未来几天','Days ahead','Hari ke hadapan')}<input data-push-days type="number" min="7" max="365" value="${st.days}"></label></div>
  <div class="form-actions"><button type="button" data-push-save>${L('保存','Save','Simpan')}</button>
   <button type="button" data-push-dry>${L('试运行（只算不推）','Trial (no push)','Cuba (tanpa hantar)')}</button>
   <button type="button" data-push-toggle="${st.enabled?'off':'on'}">${st.enabled?L('关闭自动推送','Turn push off','Matikan'):L('打开自动推送','Turn push on','Hidupkan')}</button></div>
  <p role="status"></p>
  ${r?`<p class="muted">${escape((r.dryRun?L('试运行','Trial','Cubaan'):L('最近推送','Last push','Terakhir'))+' · '+new Date(r.at).toLocaleString(lang)+' · '+L(`共 ${r.cells} 格，有变化 ${r.changed}`+(r.dryRun?'':`，已推 ${r.pushed}，失败 ${r.failed}`),`${r.cells} cells, ${r.changed} changed`,''))}
   ${r.sample?.length?'<br>'+r.sample.map(x=>escape(`${x.date} · ${L('房源','rental','unit')} ${x.nobedsRoomId} · ${L('可售','available','ada')} ${x.available} · ${x.price}${x.minStay?' · '+L('最少','min','min')+' '+x.minStay:''}`)).join('<br>'):''}
   ${r.problems?.length?'<br>'+escape(r.problems.join('; ')):''}${r.errors?.length?'<br>'+escape(r.errors.join('; ')):''}</p>`:''}`;
 const msg=box.querySelector('[role="status"]');msg.textContent=feedback;
 const post=async(path,data,done)=>{msg.textContent=L('处理中…','Working…','Sedang diproses…');
  try{await backend.request('/api/nobeds/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':backend.csrf},body:JSON.stringify({propertyId:pid,...data})});await renderNobedsPush(box,pid,nobeds,done);}
  catch(e){msg.textContent=({nobeds_map_required:L('请先在上面保存房源和房型的对应关系','Save the rental mapping first','Simpan pemetaan dahulu')})[e.message]||errorText(e);}};
 box.querySelector('[data-push-save]').onclick=()=>post('push',{plan:box.querySelector('[data-push-plan]').value,days:Number(box.querySelector('[data-push-days]').value)},L('已保存。','Saved.','Disimpan.'));
 box.querySelector('[data-push-dry]').onclick=()=>post('push-run',{dryRun:true},L('试运行完成，没有推送。','Trial done; nothing pushed.','Selesai.'));
 const tg=box.querySelector('[data-push-toggle]');tg.onclick=()=>{const on=tg.dataset.pushToggle==='on';
  if(on&&!confirm(L('打开后 JOVIAN 会改 Nobeds 上的可售房数和价格，Nobeds 再推给 OTA，客人马上看得到。请确认 OTA 已经改由 Nobeds 连接、价格计划的价格都已填好。确定打开？','JOVIAN will change availability and prices in Nobeds, which pushes them to the OTAs immediately. Turn on?','Hidupkan?')))return;
  post('push',{enabled:on},L('已保存。','Saved.','Disimpan.'));};
}
async function renderNobedsSync(feedback=''){
 const L=rateLabel,pid=propertyId,content=$('#content'),title=t('nobedsSync');
 const panel=document.createElement('section');
 panel.className='panel smartorder-sync';
 content.replaceChildren(panel);
 const canConfigure=backend.user?.role==='admin'&&backend.user.propertyIds.includes(pid);
 panel.innerHTML=`<div class="panel-head"><h2>${title}</h2></div><p role="status"></p>`;
 const status=panel.querySelector('[role="status"]');
 if(!canConfigure){
  status.textContent=L('仅限本门店管理员。','Available to administrators of this property.','Untuk pentadbir hartanah ini sahaja.');
  return;
 }
 const explainError=err=>({
  nobeds_token_required:L('请输入 Nobeds API 令牌。','Enter the Nobeds API token.','Masukkan token API Nobeds.'),
  nobeds_token_invalid:L('请输入 8 至 300 个有效字符，且不含空白。','Enter 8 to 300 valid characters without spaces.','Masukkan 8 hingga 300 aksara yang sah tanpa ruang.'),
  integration_key_mismatch:L('无法解密已保存的令牌。','The saved token could not be decrypted.','Token yang disimpan gagal dinyahsulit.'),
  integration_key_missing:L('服务器加密密钥不可用。','The server encryption key is unavailable.','Kunci penyulitan pelayan tiada.'),
  nobeds_report_superseded:L('设置或报告已更新，请刷新后重试。','The settings or report changed. Refresh and try again.','Tetapan atau laporan berubah. Muat semula dan cuba lagi.'),
 }[err.message]||L('请求失败，请刷新后重试。','The request failed. Refresh and try again.','Permintaan gagal. Muat semula dan cuba lagi.'));
 status.textContent=L('加载中…','Loading…','Memuatkan…');
 let config;
 try{config=await backend.request('/api/nobeds?'+new URLSearchParams({propertyId:pid}));}
 catch(err){status.textContent=explainError(err);return;}
 if(!panel.isConnected)return;

 const r=config.lastReport,cell=value=>escape(String(value??'—'));
 const yesNo=value=>value==null?'—':value?L('是','Yes','Ya'):L('否','No','Tidak');
 const rows=r?[
  [L('酒店','Hotel','Hotel'),r.hotelName],
  [L('账号启用','Account active','Akaun aktif'),yesNo(r.isActive)],
  [L('订阅到期','Subscription ends','Langganan tamat'),r.subscriptionTill],
  [L('房源数','Rentals','Bilangan unit sewaan'),r.rentalCount],
  [L('订单数','Bookings','Bilangan tempahan'),r.bookingCount],
  [L('入住日期范围','Check-in date range','Julat tarikh daftar masuk'),r.window.fromdate+' – '+r.window.todate],
  [L('检查时间','Checked at','Masa semakan'),new Date(r.at).toLocaleString(lang)],
 ]:[];
 const labels={status:L('账号状态','Account status','Status akaun'),rentals:L('房源','Rentals','Unit sewaan'),bookings:L('订单','Bookings','Tempahan')};
 const messages={
  http:L('上游请求失败','Provider request failed','Permintaan kepada penyedia gagal'),
  unreachable:L('无法访问 Nobeds','Nobeds was unreachable','Nobeds tidak dapat dihubungi'),
  invalid_response:L('Nobeds 返回了无法识别的结果','Unexpected response from Nobeds','Respons Nobeds tidak dapat dikenal pasti'),
 };
 const report=r?`<table><tbody>${rows.map(([key,value])=>`<tr><th scope="row">${key}</th><td>${cell(value)}</td></tr>`).join('')}</tbody></table>
  ${r.rentals.length?`<ul>${r.rentals.map(room=>`<li>${cell(room.title)}${room.roomId==null?'':' · '+cell(room.roomId)}</li>`).join('')}</ul>`:''}
  ${r.errors.length?`<ul class="error">${r.errors.map(e=>`<li>${labels[e.route]} · ${messages[e.code]}${e.status?' (HTTP '+cell(e.status)+')':''}</li>`).join('')}</ul>`:''}`:
  `<p class="muted">${L('还没有运行过。','No trial run yet.','Semakan belum dijalankan.')}</p>`;
 panel.innerHTML=`<div class="panel-head"><h2>${title}</h2></div>
  <p>${L('此页仅保存令牌并执行只读检查。试运行不会写入 JOVIAN 订单、推送库存或房价，也不会连接或切换任何 OTA 渠道。ISOLA 的 OTA 房源继续使用 SmartOrder。','This page saves the token and runs a read-only check. The check leaves JOVIAN bookings, inventory, rates and OTA connections untouched. ISOLA’s OTA listings stay on SmartOrder.','Halaman ini menyimpan token dan menjalankan semakan baca sahaja. Semakan tidak mengubah tempahan JOVIAN, inventori, kadar atau sambungan OTA. Penyenaraian OTA ISOLA kekal di SmartOrder.')}</p>
  <p class="muted">${L('Traveloka 不在本次范围内。青年旅舍床位设置将在后续处理。','Traveloka is outside this release. Hostel bed setup is planned for later.','Traveloka di luar skop keluaran ini. Persediaan katil asrama dibuat kemudian.')}</p>
  <form class="form-grid">
   <label>${L('Nobeds API 令牌','Nobeds API token','Token API Nobeds')}
    <input name="token" type="password" autocomplete="new-password" maxlength="300" ${config.configured?'':'required'} placeholder="${config.configured?L('已保存；不改就留空','Saved. Leave blank to keep it.','Disimpan. Biarkan kosong untuk mengekalkannya.'):''}">
   </label>
   <div class="form-actions"><button type="submit">${L('保存','Save','Simpan')}</button>
    <button type="button" data-nobeds-run ${config.configured?'':'disabled'}>${L('试运行（只读取，不写入）','Trial run (read only)','Jalankan semakan (baca sahaja)')}</button></div>
  </form>
  <p role="status"></p>
  <h3>${L('最近一次结果','Last result','Keputusan terakhir')}</h3>${report}
  ${config.configured?(()=>{const m=config.messages||{},ib=m.lastInbox;return `<h3>${L('OTA 客人聊天','OTA guest chat','Sembang tetamu OTA')}</h3>
  <p class="muted">${L('每分钟经 Nobeds 收一次 Booking.com 和 Airbnb 的客人消息，按 OTA 订单号自动关联到 JOVIAN 订单，在「客人消息」里查看和回复。Agoda、Trip.com 的聊天 Nobeds 不提供接口，仍在各自后台回复。','Every minute JOVIAN collects Booking.com and Airbnb guest messages through Nobeds, links them to stays by OTA booking number, and shows them in Guest messages. Agoda and Trip.com chat is not available through Nobeds.','Mesej Booking.com dan Airbnb dikumpul setiap 5 minit melalui Nobeds.')}</p>
  <table><tbody>
   <tr><th scope="row">${L('Nobeds 酒店编号','Nobeds hotel ID','ID hotel Nobeds')}</th><td>${cell(m.hotelId)}</td></tr>
   <tr><th scope="row">${L('最近收件','Last collection','Kutipan terakhir')}</th><td>${ib?escape(new Date(ib.at).toLocaleString(lang)+' · '+L(`新关联 ${ib.linked}，会话 ${ib.threads}，新消息 ${ib.imported}`,`linked ${ib.linked}, threads ${ib.threads}, new ${ib.imported}`,`${ib.imported} baharu`)+(ib.unmatched?.length?' · '+L(`${ib.unmatched.length} 张 OTA 单在 JOVIAN 找不到`,`${ib.unmatched.length} OTA bookings not found in JOVIAN`,`${ib.unmatched.length} tidak dijumpai`):'')+(ib.errors?.length?' · '+ib.errors.join(', '):'')):'—'}</td></tr>
   <tr><th scope="row">${L('允许从 JOVIAN 回复','Replies from JOVIAN','Balas dari JOVIAN')}</th><td>${yesNo(m.sendEnabled)}</td></tr>
  </tbody></table>
  <div class="form-actions"><button type="button" data-nobeds-inbox>${L('立即收件','Collect now','Kutip sekarang')}</button>
   <button type="button" data-nobeds-send="${m.sendEnabled?'off':'on'}">${m.sendEnabled?L('关闭回复','Turn replies off','Matikan balasan'):L('打开回复','Turn replies on','Hidupkan balasan')}</button></div>`;})():''}
  <section data-nobeds-orders><h3>${L('OTA 订单导入（经 Nobeds）','OTA bookings via Nobeds','Tempahan OTA melalui Nobeds')}</h3><p class="muted">${L('加载中…','Loading…','Memuatkan…')}</p></section>
  <section data-nobeds-push><h3>${L('房态房价推送（到 Nobeds）','Push availability & rates to Nobeds','Hantar ketersediaan ke Nobeds')}</h3><p class="muted">${L('加载中…','Loading…','Memuatkan…')}</p></section>
  <section data-mail-section><h3>${L('Agoda / Trip.com 客人消息（邮件）','Agoda / Trip.com guest messages (email)','Mesej tetamu Agoda / Trip.com (e-mel)')}</h3><p class="muted">${L('加载中…','Loading…','Memuatkan…')}</p></section>`;
 const form=panel.querySelector('form'),run=panel.querySelector('[data-nobeds-run]');
 const input=form.elements.token,save=form.querySelector('[type="submit"]'),message=panel.querySelector('[role="status"]');
 message.textContent=feedback;
 const post=async(path,data,pending,done)=>{
  input.disabled=save.disabled=run.disabled=true;
  message.classList.remove('error');
  message.textContent=pending;
  try{
   await backend.request('/api/nobeds/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':backend.csrf},body:JSON.stringify({propertyId:pid,...data})});
   if(panel.isConnected&&view==='nobedsSync'&&propertyId===pid)await renderNobedsSync(done);
  }catch(err){
   message.classList.add('error');
   message.textContent=explainError(err);
   input.disabled=save.disabled=false;
   run.disabled=!config.configured;
  }
 };
 form.onsubmit=event=>{
  event.preventDefault();
  const token=input.value;
  input.value='';
  post('config',{token},L('正在保存…','Saving…','Sedang menyimpan…'),L('已保存。','Saved.','Disimpan.'));
 };
 run.onclick=()=>post('run',{},L('正在读取 Nobeds…','Reading Nobeds…','Sedang membaca Nobeds…'),L('检查完成。','Check complete.','Semakan selesai.'));
 renderMailSection(panel.querySelector('[data-mail-section]'),pid).catch(()=>{});
 renderNobedsOrders(panel.querySelector('[data-nobeds-orders]'),pid,config).catch(()=>{});
 renderNobedsPush(panel.querySelector('[data-nobeds-push]'),pid,config).catch(()=>{});
 const inbox=panel.querySelector('[data-nobeds-inbox]');
 if(inbox)inbox.onclick=()=>post('inbox-run',{},L('正在收件…','Collecting…','Sedang mengutip…'),L('收件完成。','Collected.','Selesai.'));
 const sendToggle=panel.querySelector('[data-nobeds-send]');
 if(sendToggle)sendToggle.onclick=()=>{const on=sendToggle.dataset.nobedsSend==='on';
  if(on&&!confirm(L('打开后，前台在「客人消息」里点发送，回复会经 Nobeds 直接发到客人的 Booking.com / Airbnb 聊天，发出后收不回。确定打开？','Replies sent from Guest messages will go straight to the guest’s Booking.com / Airbnb chat and cannot be recalled. Turn on?','Balasan akan terus dihantar kepada tetamu. Hidupkan?')))return;
  post('messages-send',{enabled:on},L('正在保存…','Saving…','Sedang menyimpan…'),L('已保存。','Saved.','Disimpan.'));};
}

async function renderSmartOrderSync(){
 const L=rateLabel;
 if(!(backend.user&&backend.user.role==='admin')){$('#content').innerHTML=`<section class="panel"><h2>${t('smartorderSync')}</h2><p>${L('只有管理员可以设置 SmartOrder 同步。','Only administrators can set up SmartOrder sync.','Hanya pentadbir boleh menetapkan segerak SmartOrder.')}</p></section>`;return;}
 $('#content').innerHTML=`<section class="panel smartorder-sync"><div class="panel-head"><h2>${t('smartorderSync')}</h2></div><p class="muted">${L('加载中…','Loading…','Memuatkan…')}</p></section>`;
 let st;try{st=await backend.request('/api/smartorder?propertyId='+encodeURIComponent(propertyId));}catch(e){$('#content .muted').textContent=errorText(e);return;}
 const r=st.lastReport,reportHtml=!r?`<p class="muted">${L('还没有运行过。','Not run yet.','Belum dijalankan.')}</p>`:`<table data-so-report><tbody>
  <tr><th>${L('时间','Time','Masa')}</th><td>${escape(new Date(r.at).toLocaleString())} · ${r.dryRun?L('试运行（未写入）','Trial run (nothing written)','Larian percubaan'):L('正式同步','Live sync','Segerak sebenar')}</td></tr>
  ${r.error?`<tr><th>${L('结果','Result','Keputusan')}</th><td class="error">${escape(r.error)}</td></tr>`:''}
  <tr><th>${L('SmartOrder 订单','SmartOrder orders','Pesanan SmartOrder')}</th><td>${r.orders}</td></tr>
  <tr><th>${L('可映射的住宿','Stays that map','Penginapan dipadankan')}</th><td>${r.stays}</td></tr>
  ${r.dryRun?'':`<tr><th>${L('新增 / 更新 / 无变化','Created / updated / unchanged','Baru / dikemas kini / tiada perubahan')}</th><td>${r.created} / ${r.updated} / ${r.unchanged}</td></tr>`}
  <tr><th>${L('对不上的房间','Rooms that do not map','Bilik tidak dipadankan')}</th><td>${r.problems.length?r.problems.map(p=>escape(`${p.orderNum||''} ${p.roomTypeName||''} ${p.room||''} (${p.code})`)).join('<br>'):'0'}</td></tr>
  <tr><th>${L('错误','Errors','Ralat')}</th><td>${r.errors.length?r.errors.map(e=>escape(`${e.orderNum||''} ${(e.stays||[]).join('; ')} · ${e.error==='No continuous allocation satisfies inventory constraints'?L('这个房型这几天已经满了，JOVIAN 写不进去，请到 SmartOrder 核对是否超订','this room type is full on these dates; check SmartOrder for an overbooking','jenis bilik penuh; semak SmartOrder'):e.error}${e.reserveStatus!=null?` · SmartOrder ${L('状态码','status','status')} ${e.reserveStatus}/${(e.roomStatus||[]).join(',')}`:''}${e.channel?' · '+e.channel:''}`)).join('<br>'):'0'}</td></tr>
  ${(r.boxed||[]).length?`<tr><th>${L('放入订单盒子','Put in order box','Dalam kotak')}</th><td>${r.boxed.map(e=>escape(`${e.orderNum} ${(e.stays||[]).join('; ')}${e.channel?' · '+e.channel:''}`)).join('<br>')}<br><span class="muted">${L('房间和房型都满了，自动放进订单盒子，不占房。如果其中有要入住的客人，请在订单详情里移出盒子并排房。','Room type full, so these went into the order box and hold no room. Move any real guest out of the box and assign a room.','Penuh; dimasukkan ke kotak.')}</span></td></tr>`:''}
  ${(r.floating||[]).length?`<tr><th>${L('暂未排房','Room pending','Bilik belum ditetap')}</th><td>${r.floating.map(e=>escape(`${e.orderNum} ${(e.stays||[]).join('; ')}`)).join('<br>')}<br><span class="muted">${L('SmartOrder 里换了房，原房间在 JOVIAN 还被别的单占着。订单已写入，先按房型占位，下一轮同步会自动排到 SmartOrder 的房间。','Moved rooms in SmartOrder while the room is still held here. The stay is saved and holds its room type; the next sync puts it in the SmartOrder room.','Ditukar bilik di SmartOrder; penyegerakan seterusnya akan menetapkan bilik.')}</span></td></tr>`:''}</tbody></table>`;
 $('#content').innerHTML=`<section class="panel smartorder-sync"><div class="panel-head"><h2>${t('smartorderSync')}</h2></div>
  <p>${L('把 SmartOrder 上的订单只读同步到本门店：只读取，不会改动或删除 SmartOrder 上的任何数据。同步来的订单在 JOVIAN 里只读，只能在 SmartOrder 修改。','Mirror this property\'s SmartOrder bookings here, read-only: nothing on SmartOrder is ever changed or deleted. Mirrored stays are read-only in JOVIAN and are changed in SmartOrder.','Salin tempahan SmartOrder ke sini secara baca sahaja.')}</p>
  <p class="muted">${L('同步前请先在“房间设置”里建好与 SmartOrder 同名的房型和房号；订单不要再用导入中心导入，否则会重复。','Before syncing, set up room types and room numbers with the same names as in SmartOrder. Do not also import the bookings through the import centre, or they will be duplicated.','Sediakan jenis bilik dan nombor bilik yang sama dahulu.')}</p>
  <form id="so-form" class="form-grid">
   <label>Client ID<input name="clientId" autocomplete="off" ${st.configured?'':'required'} value="" placeholder="${st.configured?escape(st.clientId):''}"></label>
   <label>Client Secret<input name="clientSecret" type="password" autocomplete="new-password" placeholder="${st.configured?L('已保存；不改就留空','Saved; leave blank to keep','Disimpan; biarkan kosong'):''}"></label>
   <label>Hotel ID<input name="hotelNum" inputmode="numeric" required value="${st.configured?escape(st.hotelNum):''}"></label>
   <label>${L('从哪天的退房开始','Check-outs from','Daftar keluar dari')}<input name="since" type="date" value="${escape(st.since||'2026-11-01')}"></label>
   <label style="display:flex;flex-direction:row;align-items:center;gap:8px"><input name="enabled" type="checkbox" style="width:auto" ${st.enabled?'checked':''}> ${L('启用自动同步（每 10 分钟）','Turn on automatic sync (every 10 minutes)','Hidupkan segerak automatik')}</label>
   <div class="form-actions"><button type="submit">${L('保存','Save','Simpan')}</button><button type="button" id="so-dry">${L('试运行（只读取，不写入）','Trial run (read only)','Larian percubaan')}</button><button type="button" id="so-live">${L('立即同步一次','Sync now','Segerak sekarang')}</button></div>
  </form><p id="so-msg" class="error"></p>
  ${st.configured?`<p class="muted">${L('同步写入时使用的账号：','Sync writes as: ','Ditulis sebagai: ')}${escape(st.syncUser||'')} · ${L('Client Secret 只保存，不会再显示。','The client secret is stored and never shown again.','Rahsia disimpan dan tidak dipaparkan lagi.')}</p>`:''}
  <h3>${L('最近一次结果','Last result','Keputusan terakhir')}</h3>${reportHtml}
  ${(()=>{const n=state.orders.filter(o=>o.propertyId===propertyId&&o.external&&!o.external.released).length;return n?`<h3>${L('正式切换到 JOVIAN','Switch over to JOVIAN','Tukar ke JOVIAN')}</h3>
  <p class="muted">${L(`停用 SmartOrder 时用：把同步来的 ${n} 张订单转为 JOVIAN 本地订单，之后改期、改价、取消都在 JOVIAN 办，同步不再改它们（原 SmartOrder 订单号保留在渠道信息里）。请先取消上面的“启用自动同步”并保存。`,`When retiring SmartOrder: turn the ${n} mirrored stays into JOVIAN stays you can fully edit here. Turn off automatic sync above first.`,`Tukar ${n} tempahan kepada tempahan JOVIAN. Matikan segerak automatik dahulu.`)}</p>
  <button type="button" id="so-release" ${st.enabled?'disabled':''}>${L('转为本地订单','Convert to JOVIAN stays','Tukar ke tempahan JOVIAN')}</button>`:''})()}</section>`;
 const msg=$('#so-msg'),form=$('#so-form');
 if(st.configured)form.clientId.value='';
 const post=(path,data)=>backend.request(path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':backend.csrf},body:JSON.stringify({propertyId,...data})});
 form.onsubmit=async e=>{e.preventDefault();msg.textContent='';
  const clientId=form.clientId.value.trim();
  try{await post('/api/smartorder/config',{clientId,clientSecret:form.clientSecret.value,hotelNum:form.hotelNum.value.trim(),since:form.since.value,enabled:form.enabled.checked});renderSmartOrderSync();}catch(err){msg.textContent=errorText(err);}};
 const run=async dryRun=>{msg.textContent=L('正在读取 SmartOrder，可能需要一两分钟…','Reading SmartOrder; this can take a minute or two…','Membaca SmartOrder…');
  try{await post('/api/smartorder/run',{dryRun});await refreshShared();renderSmartOrderSync();}catch(err){msg.textContent=errorText(err);}};
 $('#so-dry').onclick=()=>run(true);
 $('#so-live').onclick=()=>{if(confirm(L('把 SmartOrder 订单写入 JOVIAN？SmartOrder 上的数据不会被改动。','Write SmartOrder bookings into JOVIAN? Nothing on SmartOrder changes.','Tulis tempahan ke JOVIAN?')))run(false);};
 $('#so-dry').disabled=$('#so-live').disabled=!st.configured;
 const rel=$('#so-release');if(rel)rel.onclick=async()=>{if(!confirm(L('转为本地订单后，这些订单不再跟 SmartOrder 同步，不能撤回。确定？','After this, these stays no longer follow SmartOrder. This cannot be undone. Continue?','Tidak boleh dibatalkan. Teruskan?')))return;
  try{await commit({type:'external_release',provider:'smartorder',confirm:'RELEASE'});renderSmartOrderSync();}catch(err){msg.textContent=errorText(err);}};
}
// 导入中心: CSV → 预检 → 试运行 → 分批导入；最近一次导入在没有其他操作前可整批撤销。
const importKindName=k=>({roomTypes:rateLabel('房型','Room types','Jenis bilik'),rooms:rateLabel('房间 / 床位','Rooms / beds','Bilik / katil'),customers:rateLabel('客户档案','Guest profiles','Profil tetamu'),corporates:rateLabel('企业客户','Corporate clients','Pelanggan korporat'),bookings:rateLabel('订单（未来 + 在住）','Bookings (future + in-house)','Tempahan')})[k];
const importErrorText=e=>{const m={empty:rateLabel('文件没有数据行','The file has no data rows','Tiada baris data'),missing_columns:rateLabel('缺少必填列','Missing required columns','Lajur wajib tiada'),room_type:rateLabel('找不到这个房型（请先导入房型）','Room type not found (import room types first)','Jenis bilik tiada'),suite_room:rateLabel('整套房型请在“组合整套”里设置','Set up whole-unit types under Combine','Jenis suite'),beds:rateLabel('床位房型要填床位号，客房不要填','Bed types need bed labels; rooms must not have them','Label katil'),product:rateLabel('销售类型只能是 房间 / 床位 / 整套','Type must be room / bed / suite','Jenis'),gender:rateLabel('性别只能是 不限 / 女 / 男','Gender must be any / female / male','Jantina'),max_guests:rateLabel('最多入住人数不对（床位只能 1 人）','Wrong max guests (beds take 1)','Bilangan tetamu'),amount:rateLabel('金额格式不对','Amount format is wrong','Format amaun'),date:rateLabel('日期格式不对','Date format is wrong','Format tarikh'),dates:rateLabel('入住 / 退房日期不对','Check-in / check-out dates are wrong','Tarikh salah'),room:rateLabel('找不到这个房号（请先导入房间）','Room not found (import rooms first)','Bilik tiada'),total_split:rateLabel('总房费不能按晚数整除，请改填每晚房费','Total does not divide evenly by nights; use the nightly rate','Jumlah tidak boleh dibahagi'),status:rateLabel('状态只能是 预订 / 在住','Status must be reserved / in-house','Status'),method:rateLabel('付款方式不认识（现金 / 银行 / 刷卡 / OTA）','Unknown payment method (cash / bank / card / OTA)','Kaedah bayaran'),in_house_date:rateLabel('在住订单的日期必须包含当前营业日','An in-house booking must span the current business date','Tarikh dalam rumah'),corp_type:rateLabel('类型只能是 公司 / 旅行社 / 其他','Type must be company / agency / other','Jenis'),kind:'?'}[e.code];return (m||errorText({message:e.code}))+(e.detail?'：'+e.detail:'');};
let importDraft=null;
function renderImportCenter(){
 const admin=can('import_batch')||can('business_date_init'),log=importLog(state,propertyId);
 $('#content').innerHTML=`<section class="panel import-center"><div class="panel-head"><h2>${t('importCenter')}</h2></div>
  <p>${rateLabel('把其他系统导出的数据一次导进来。按顺序导入：房型 → 房间 → 客户档案 → 企业客户 → 订单。文件用 Excel 另存为“CSV UTF-8”；列名可以用模板里的中文或英文。','Bring data in from another system. Import in this order: room types → rooms → guest profiles → corporate clients → bookings. Save the file from Excel as “CSV UTF-8”; headings can be the Chinese or English ones in the template.','Import data dari sistem lain mengikut turutan.')}</p>
  <p class="muted">${rateLabel('每一行都走和手工录入完全相同的校验。导入前先预检并在本机试运行；任何一行不通过，整批都不会写入。最近一次导入在没有其他操作之前可以整批撤销。','Every row goes through the same checks as manual entry. Rows are checked and dry-run first; if any row fails, nothing is written. The latest import can be undone as a whole until anything else changes.','Setiap baris disemak.')}</p>
  <div class="form-row"><label>${rateLabel('导入内容','What to import','Kandungan')}<select id="import-kind">${importKinds.map(k=>`<option value="${k}">${importKindName(k)}</option>`).join('')}</select></label>
  <button type="button" id="import-template">${rateLabel('下载模板','Download template','Muat turun templat')}</button>
  <label>${rateLabel('CSV 文件','CSV file','Fail CSV')}<input type="file" id="import-file" accept=".csv,text/csv"></label></div>
  <div id="import-preview"></div><p id="import-error" class="error"></p>
  <h3>${rateLabel('导入记录','Import history','Sejarah import')}</h3>
  <table data-import-log><thead><tr><th>${rateLabel('时间','Time','Masa')}</th><th>${rateLabel('内容','Kind','Jenis')}</th><th>${rateLabel('文件','File','Fail')}</th><th>${rateLabel('行数','Rows','Baris')}</th><th>${rateLabel('操作人','By','Oleh')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>
  ${log.map(r=>`<tr><td>${escape(new Date(r.at).toLocaleString())}</td><td>${importKindName(r.kind)}</td><td>${escape(r.fileName)}</td><td>${r.rows}</td><td>${escape(r.actor)}</td><td>${r.rolledBack?rateLabel('已撤销','Undone','Dibatalkan')+'：'+escape(r.rolledBack.reason):r.partsDone<r.parts?rateLabel(`未完成（${r.partsDone}/${r.parts}）`,`Incomplete (${r.partsDone}/${r.parts})`,'Tidak lengkap'):rateLabel('完成','Done','Selesai')}</td><td>${r.undoable&&admin?`<button type="button" data-import-undo="${escape(r.id)}">${rateLabel('撤销这次导入','Undo this import','Batal import')}</button>`:''}</td></tr>`).join('')||`<tr><td colspan="7">${rateLabel('暂无','None yet','Tiada')}</td></tr>`}
  </tbody></table></section>`;
 $('#import-template').onclick=()=>{const k=$('#import-kind').value,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([toCsv(importTemplates[k])],{type:'text/csv;charset=utf-8'}));a.download=`jovian-import-${k}.csv`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},0);};
 const check=async()=>{const file=$('#import-file').files[0];if(!file)return;const text=await file.text();importPreview($('#import-kind').value,file.name,text);};
 $('#import-file').onchange=check;$('#import-kind').onchange=()=>{importDraft=null;$('#import-preview').innerHTML='';check();};
 $('[data-import-log]').onclick=async e=>{const b=e.target.closest('[data-import-undo]');if(!b)return;
  const reason=prompt(rateLabel('撤销原因（必填）。导入的所有数据都会移除。','Reason (required). Everything this import added will be removed.','Sebab'));if(!reason||!reason.trim())return;
  try{await commit({type:'import_rollback',importId:b.dataset.importUndo,reason});renderImportCenter();}catch(err){$('#import-error').textContent=errorText(err);}};
}
function importPreview(kind,fileName,text){
 const importId='IMP-'+crypto.randomUUID().slice(0,18).toUpperCase(),rows=parseCsv(text),built=buildImport(state,propertyId,kind,rows,importId,{businessDate:businessDate()});
 // Dry run on a local copy: the same reducer the server runs, so rejected rows are found before anything is sent.
 const parts=splitImport(built.items);let dryError='';
 if(!built.errors.length&&parts.length){let copy={...state,businessDate:businessDate()};try{parts.forEach((r,i)=>{copy=apply(copy,{type:'import_batch',propertyId,id:importId+'-dry-'+i,at:new Date().toISOString(),actor:'preview',importId,kind,fileName,part:i+1,parts:parts.length,rows:r});});}catch(e){dryError=e.message||'input';}}
 const dry=dryError.match(/^import_row:(\d+):(.*)$/);
 importDraft=!built.errors.length&&!dryError&&parts.length?{importId,kind,fileName,parts}:null;
 const ok=built.items.length,bad=built.errors.length;
 $('#import-preview').innerHTML=`<h3>${rateLabel('预检结果','Check result','Keputusan semakan')}：${escape(fileName)}</h3>
  <p>${rateLabel(`可导入 ${ok} 行，有问题 ${bad} 行，分 ${parts.length} 批提交。`,`${ok} rows ready, ${bad} with problems, sent in ${parts.length} part(s).`,`${ok} baris sedia.`)}</p>
  ${built.unknown.length?`<p class="muted">${rateLabel('这些列不认识，会忽略','These columns are not recognised and will be ignored','Lajur diabaikan')}：${escape(built.unknown.join('、'))}</p>`:''}
  ${bad?`<table><thead><tr><th>${rateLabel('行','Row','Baris')}</th><th>${rateLabel('问题','Problem','Masalah')}</th></tr></thead><tbody>${built.errors.slice(0,200).map(e=>`<tr><td>${e.row}</td><td>${escape(importErrorText(e))}</td></tr>`).join('')}</tbody></table>`:''}
  ${dry?`<p class="error">${rateLabel('试运行在第','Dry run stopped at row','Larian cuba berhenti di baris')} ${dry[1]} ${rateLabel('行被拒绝','','')}：${escape(errorText({message:dry[2]}))}</p>`:dryError?`<p class="error">${escape(errorText({message:dryError}))}</p>`:''}
  ${ok?`<details open><summary>${rateLabel('将导入的内容（前 50 行）','What will be imported (first 50)','Kandungan')}</summary><ol>${built.items.slice(0,50).map(i=>`<li value="${i.row}">${escape(i.label)}</li>`).join('')}</ol></details>`:''}
  <button type="button" class="primary" id="import-run" ${importDraft&&(can('import_batch')||can('business_date_init'))?'':'disabled'}>${rateLabel(`确认导入 ${ok} 行`,`Import ${ok} rows`,`Import ${ok} baris`)}</button>
  ${bad||dryError?`<p class="muted">${rateLabel('请改好文件后重新选择。有问题时整批都不会导入。','Fix the file and choose it again. Nothing is imported while any row has a problem.','Betulkan fail.')}</p>`:''}<p id="import-progress" role="status"></p>`;
 $('#import-run').onclick=async()=>{const d=importDraft;if(!d)return;$('#import-run').disabled=true;
  try{for(let i=0;i<d.parts.length;i++){$('#import-progress').textContent=rateLabel(`正在导入第 ${i+1} / ${d.parts.length} 批…`,`Importing part ${i+1} / ${d.parts.length}…`,`Import ${i+1}/${d.parts.length}`);
    await commit({type:'import_batch',importId:d.importId,kind:d.kind,fileName:d.fileName,part:i+1,parts:d.parts.length,rows:d.parts[i]});}
   importDraft=null;renderImportCenter();$('#message').textContent=rateLabel('导入完成','Import finished','Import selesai');}
  catch(err){const m=String(err.message||'').match(/^import_row:(\d+):(.*)$/);$('#import-progress').textContent='';$('#import-error').textContent=m?rateLabel(`第 ${m[1]} 行被拒绝：`,`Row ${m[1]} was rejected: `,`Baris ${m[1]}: `)+errorText({message:m[2]}):errorText(err);renderImportCenterLogOnly();}};
}
function renderImportCenterLogOnly(){const keep=$('#import-error').textContent;renderImportCenter();$('#import-error').textContent=keep;}
// 税费设置: SST (service tax) and Malaysia tourism tax.
function renderTaxSettings(){
  const tx=taxSettings(state,propertyId),admin=can('display_preferences_save');
  const chk=(name,on)=>`<input type="checkbox" name="${name}" ${on?'checked':''}>`;
  $('#content').innerHTML=`<section class="panel tax-settings"><div class="panel-head"><h2>${t('taxSettings')}</h2></div>
  <form id="tax-form" class="enterprise-form">
   <h3 class="wide">${rateLabel('服务税 SST','Service tax (SST)','Cukai perkhidmatan (SST)')}</h3>
   <p class="muted wide">${rateLabel('马来西亚：住宿业（酒店、民宿、服务式公寓等）过去或未来 12 个月应税营业额超过 RM500,000 必须注册服务税；住宿服务税率 8%。未达门槛的门店保持关闭。税率按当地规定填写，系统可用于其他国家 / 地区。','Malaysia: accommodation operators must register for service tax once taxable turnover exceeds RM500,000 over 12 months; the accommodation rate is 8%. Keep it off below the threshold. Rates are editable for other markets.','Malaysia: daftar SST apabila jualan bercukai melebihi RM500,000 dalam 12 bulan; kadar penginapan 8%.')}</p>
   <label>${rateLabel('启用','On','Aktif')} ${chk('sstEnabled',tx.sst.enabled)}</label>
   <label>${rateLabel('税率 %','Rate %','Kadar %')}<input name="sstRate" type="number" min="0" max="30" step="0.01" value="${tx.sst.rateBp/100}"></label>
   <label>${rateLabel('计税方式','Method','Kaedah')}<select name="sstMode"><option value="added">${rateLabel('价外税（另加）','Added on top','Ditambah')}</option><option value="included" ${tx.sst.mode==='included'?'selected':''}>${rateLabel('价内税（房价已含）','Included in price','Termasuk')}</option></select></label>
   <label>${rateLabel('SST 注册号','SST registration no.','No. pendaftaran SST')}<input name="sstNo" maxlength="40" value="${escape(tx.sst.registrationNo)}"></label>
   <p class="muted wide">${rateLabel('目前 SST 只在"税费明细表"里按房费计算税额；自动加到客人账单待需要的门店开启时再做。','For now SST is calculated in the Tax detail report; adding it to guest bills will follow when a property needs it.','Buat masa ini SST dikira dalam laporan sahaja.')}</p>
   <h3 class="wide">${rateLabel('旅游税 Tourism tax','Tourism tax','Cukai pelancongan')}</h3>
   <p class="muted wide">${rateLabel('马来西亚旅游税：外国客人每间房每晚 RM10，按房间算，不按人数；马来西亚公民和永久居民（MyPR）免收。开启后，办理入住时按国籍自动加到账单；平台已代收的渠道不重复收。','Malaysia tourism tax: RM10 per room per night for foreign guests, per room not per person; Malaysian citizens and permanent residents (MyPR) are exempt. When on, it is added to the bill at check-in by nationality; channels that already collected it are skipped.','RM10 setiap bilik semalam untuk tetamu asing; rakyat Malaysia dan PR dikecualikan.')}</p>
   <label>${rateLabel('启用','On','Aktif')} ${chk('ttxEnabled',tx.tourism.enabled)}</label>
   <label>${rateLabel('每间每晚（RM）','Per room per night (RM)','Setiap bilik semalam (RM)')}<input name="ttxAmount" type="number" min="0" step="0.01" value="${tx.tourism.amount/100}"></label>
   <label>${rateLabel('免收国籍（代码，逗号分隔）','Exempt nationalities (codes)','Kewarganegaraan dikecualikan')}<input name="ttxExempt" value="${escape(tx.tourism.exemptCountries.join(','))}"></label>
   <fieldset class="wide promo-types"><legend>${rateLabel('平台已代收旅游税的渠道（这些渠道的订单不再收）','Channels that already collect it (not charged again)','Saluran yang sudah mengutip')}</legend>${sourceValues.map(v=>`<label><input type="checkbox" name="ttxPlatform" value="${escape(v)}" ${tx.tourism.platformCollected.includes(v)?'checked':''}> ${escape(t(v))}</label>`).join('')}</fieldset>
   <div class="wide actions"><button class="primary" ${admin?'':'disabled'}>${rateLabel('保存','Save','Simpan')}</button></div><p id="tax-error" class="error wide"></p></form></section>`;
  $('#tax-form').onsubmit=async e=>{e.preventDefault();const f=e.target,fd=new FormData(f);
    try{await commit({type:'display_preferences_save',preferences:{taxes:{sst:{enabled:f.elements.sstEnabled.checked,rateBp:Math.round(Number(f.elements.sstRate.value||0)*100),mode:f.elements.sstMode.value,registrationNo:f.elements.sstNo.value},tourism:{enabled:f.elements.ttxEnabled.checked,amount:toMinor(f.elements.ttxAmount.value||'0'),exemptCountries:String(f.elements.ttxExempt.value||'').toUpperCase().split(/[,\s]+/).filter(Boolean),platformCollected:fd.getAll('ttxPlatform')}}}});successFlash();renderTaxSettings();}
    catch(err){$('#tax-error').textContent=errorText(err);}};
}
function tourismTaxLine(o){
  const st=tourismTaxStatus(state,o);if(!st)return '';
  const label={hotel:rateLabel('本店代收','Collected by hotel','Dikutip hotel'),platform:rateLabel('平台已代收','Collected by platform','Dikutip platform'),exempt:rateLabel('免收','Exempt','Dikecualikan'),unknown:rateLabel('缺国籍，入住前请填写','Nationality missing — add before check-in','Tiada kewarganegaraan')}[st];
  const editable=can('payment')&&!o.folioClosed&&['confirmed','checked_in'].includes(o.status);
  return `<p class="ttx-line"><b>${rateLabel('旅游税','Tourism tax','Cukai pelancongan')}</b>：${escape(label)}${o.tourismTaxExempt?` <small>(${escape(o.tourismTaxExempt.reason)})</small>`:''} ${editable&&st!=='unknown'&&st!=='platform'?(o.tourismTaxExempt?`<button type="button" data-ttx="apply">${rateLabel('恢复收取','Charge again','Kenakan semula')}</button>`:st==='hotel'?`<button type="button" data-ttx="exempt">${rateLabel('豁免','Exempt','Kecualikan')}</button>`:''):''}</p>`;
}
// 编辑价格计划 (reference): name, room types, cancellation policy, included meals.
function openRatePlanEdit(code){
  const p=(state.ratePlans||[]).find(x=>x.propertyId===propertyId&&x.code===code);if(!p)return;
  const types=(state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived),meals=directoryEntries(state,propertyId,'meal').filter(m=>m.active!==false);
  const pol=p.cancellationPolicy||{kind:'manual'};
  const incRow=(inc={})=>`<div class="inc-row"><select name="incMeal"><option value="">—</option>${meals.map(m=>`<option value="${escape(m.entryId)}" ${inc.mealId===m.entryId?'selected':''}>${escape(m.name)}</option>`).join('')}</select><input name="incQty" type="number" min="1" max="20" value="${inc.quantity||1}"><select name="incPer"><option value="guest">${rateLabel('每位客人','Per guest','Setiap tetamu')}</option><option value="room" ${inc.per==='room'?'selected':''}>${rateLabel('每间房','Per room','Setiap bilik')}</option></select><span class="muted">${rateLabel('每天','per day','sehari')}</span></div>`;
  openUtility('ratePlanSettings',`<form id="plan-edit" class="form-grid plan-edit"><p class="muted wide">${escape(p.code)} · ${p.kind==='derived'?rateLabel('派生计划，价格跟随 ','Derived from ','Terbitan ')+escape(p.parentCode):rateLabel('手动输入每日房价','Daily prices entered manually','Harga harian manual')}</p>
   <label class="wide">${rateLabel('名称','Name','Nama')}<input name="name" maxlength="100" required value="${escape(p.name||'')}"></label>
   <fieldset class="wide promo-types"><legend>${rateLabel('哪些房型可用此价格计划','Room types','Jenis bilik')}</legend>${types.map(r=>`<label><input type="checkbox" name="roomTypeIds" value="${escape(r.id)}" ${p.roomTypeIds.includes(r.id)?'checked':''}> ${escape(typeName(r,lang,t(r.productId)))}</label>`).join('')}</fieldset>
   <fieldset class="wide"><legend>${rateLabel('取消政策','Cancellation policy','Polisi pembatalan')}</legend><label>${rateLabel('类型','Type','Jenis')}<select name="polKind">${[['manual',rateLabel('人工核定','Manual','Manual')],['free',rateLabel('免费取消','Free cancellation','Batal percuma')],['nonrefundable',rateLabel('不可退款','Non-refundable','Tidak boleh dikembalikan')],['flexible',rateLabel('入住前 N 天前免费','Free until N days before','Percuma hingga N hari')]].map(([v,l])=>`<option value="${v}" ${pol.kind===v?'selected':''}>${escape(l)}</option>`).join('')}</select></label><label>${rateLabel('免费取消截止：入住前天数','Free until (days before)','Hari sebelum')}<input name="polDays" type="number" min="0" max="730" value="${pol.days??7}"></label><label>${rateLabel('之后取消费用 %','Fee after that %','Caj %')}<input name="polPct" type="number" min="0" max="100" value="${pol.percent!=null?pol.percent/100:100}"></label><p class="muted" id="pol-preview"></p></fieldset>
   <fieldset class="wide"><legend>${rateLabel('此价格计划包含的餐食（入住时自动按晚发放）','Included meals (issued per night at check-in)','Makanan termasuk')}</legend><div id="inc-rows">${(p.inclusions||[]).map(incRow).join('')||incRow()}</div><button type="button" id="inc-add">＋ ${rateLabel('添加','Add','Tambah')}</button>${meals.length?'':`<p class="muted">${rateLabel('先到 设置 → 餐食设置 添加餐食。','Add meals under Settings → Meals first.','Tambah makanan dahulu.')}</p>`}</fieldset>
   <button class="primary">${rateLabel('确定','Save','Simpan')}</button></form>`);
  const f=$('#plan-edit'),preview=()=>{const k=f.elements.polKind.value,d=f.elements.polDays.value,pc=f.elements.polPct.value;$('#pol-preview').textContent=k==='flexible'?rateLabel(`免费取消截止至入住前 ${d} 天；入住前 ${d} 天内取消，收取预订总额 ${pc}% 的取消费用；未入住罚金与取消费用相同。`,`Free until ${d} days before arrival; after that ${pc}% of the booking total; no-show is charged the same.`,''):k==='nonrefundable'?rateLabel('预订后取消不退款。','No refund after booking.',''):k==='free'?rateLabel('随时免费取消。','Free cancellation at any time.',''):rateLabel('取消费用由前台人工核定。','Cancellation fee decided by the desk.','');};preview();f.oninput=preview;
  $('#inc-add').onclick=()=>$('#inc-rows').insertAdjacentHTML('beforeend',incRow());
  f.onsubmit=async e=>{e.preventDefault();const k=f.elements.polKind.value;const policy=k==='flexible'?{kind:'flexible',percent:Math.round(Number(f.elements.polPct.value)*100),basis:'total',days:Number(f.elements.polDays.value),time:'23:59'}:{kind:k};
    const inclusions=[...f.querySelectorAll('.inc-row')].map(r=>({mealId:r.querySelector('[name=incMeal]').value,quantity:Number(r.querySelector('[name=incQty]').value),per:r.querySelector('[name=incPer]').value})).filter(x=>x.mealId);
    try{await commit({type:'rate_plan_update',planCode:p.code,name:f.elements.name.value,roomTypeIds:new FormData(f).getAll('roomTypeIds'),cancellationPolicy:policy,inclusions});$('#utility-dialog').close();render();}catch(err){$('#utility-error').textContent=errorText(err);}};
}
// 住宿订单 · 导出明细 (reference): the orders matching the current tab and filters, as CSV.
function exportOrders(){
  const {details:list}=matchingReservations();
  const units=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
  const types=new Map(state.roomTypes.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
  const unit=o=>o.resourceId&&!isBoxed(o)?units.get(o.resourceId):null;
  const type=o=>typeName(types.get(unit(o)?.roomTypeId||o.roomTypeId),lang,'');
  const head=[rateLabel('订单号','Order','Pesanan'),rateLabel('渠道订单号','Channel ref','Ruj. saluran'),rateLabel('渠道','Channel','Saluran'),rateLabel('联系人','Guest','Tetamu'),rateLabel('手机号','Phone','Telefon'),rateLabel('邮箱','Email','E-mel'),rateLabel('国家/地区','Country','Negara'),rateLabel('房型','Room type','Jenis'),rateLabel('房间号','Room','Bilik'),rateLabel('入住','Arrival','Masuk'),rateLabel('离店','Departure','Keluar'),rateLabel('状态','Status','Status'),rateLabel('订单金额','Charge','Caj'),rateLabel('已付金额','Paid','Dibayar'),rateLabel('还需付款','Due','Baki')];
  const rows=list.map(o=>{const f=folio(o);return [o.id,o.channelOrderId||'',t(o.source||'direct'),o.guest,o.phone||'',o.email||'',o.country||'',type(o),unit(o)?.label||'',o.start,departureDate(o),t(o.status),(f.charge/100).toFixed(2),(f.paid/100).toFixed(2),(f.due/100).toFixed(2)];});
  const cell=v=>{const x=String(v??'');return /^[=+\-@]/.test(x)?`"'${x.replace(/"/g,'""')}"`:/[",\n]/.test(x)?`"${x.replace(/"/g,'""')}"`:x;};
  const csv='﻿'+[head,...rows].map(r=>r.map(cell).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=`orders-${businessDate()}.csv`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},0);
}
function cancelRoomPicker(o){
  const siblings=o.reservationId?state.orders.filter(x=>x.propertyId===propertyId&&x.reservationId===o.reservationId&&x.status==='confirmed'&&!x.folioClosed):[];
  if(siblings.length<2)return '';
  const room=x=>state.resources.find(r=>r.id===x.resourceId)?.name||t('unassigned');
  return `<fieldset class="cancel-rooms"><legend><label><input type="checkbox" data-cancel-all> ${escape(t('cancelSelectAll'))}</label><span class="muted">${escape(t('cancelPicked'))} <b data-cancel-count>1</b> / ${siblings.length}</span></legend>${siblings.map(x=>`<label class="cancel-room"><input type="checkbox" name="cancelRoom" value="${escape(x.id)}" data-charge="${folio(x).charge}" ${x.id===o.id?'checked':''}><span><b>${escape(room(x))}</b><small>${escape(x.start)} → ${escape(x.end)}</small></span><em>${currency(folio(x).charge)}</em></label>`).join('')}<p class="cancel-total">${escape(t('cancelTotal'))}：<b data-cancel-total></b></p></fieldset>`;
}
function queueDepartureCleaning(command,result){
  if(!hkWritable()||!(command.type==='checkin'||command.type==='create_reservation'&&command.mode==='checkin'))return;
  const pid=propertyId,id=command.type==='checkin'?command.orderId:result?.id;
  if(!id)return;
  const departures=state.orders.filter(o=>o.propertyId===pid&&o.status==='checked_in'&&o.resourceId&&!o.hourly&&
    (o.id===id||o.reservationId===id)).map(o=>o.id);
  if(!departures.length)return;
  setTimeout(async()=>{
    for(const orderId of departures){
      if(propertyId!==pid||!hkWritable())break;
      const o=state.orders.find(x=>x.propertyId===pid&&x.id===orderId&&x.status==='checked_in');
      if(!o?.resourceId)continue;
      const j=housekeepingSchedule(state,pid,o.end).find(t=>t.taskType==='checkout'&&t.resourceId===o.resourceId);
      if(!j)continue;
      try{await commit({type:'housekeeping_task',...j,date:o.end,status:'open',note:'',assignee:''});}
      catch(err){
        if(propertyId===pid){
          clearFlash();
          $('#message').textContent=rateLabel('退房清洁任务未确认，请到任务列表核对。','Check the task list to verify departure cleaning.','Semak senarai tugas untuk mengesahkan pembersihan keluar.')+' '+errorText(err);
        }
        break;
      }
    }
  },0);
}
function openCheckout(orderId,{thenSettle=false}={}){
 const o=state.orders.find(o=>o.id===orderId);if(!o)return;
 const date=businessDate(),early=!o.hourly&&date<o.end;
 const late=lateCheckoutMinutes(state,propertyId,o,new Date().toISOString(),date);
 openUtility('checkout',`<form id="checkout-review"><p>${escape(o.guest)} · ${o.start} → ${o.end}</p>${late?`<p class="warning" data-late-checkout>${rateLabel('延迟退房','Late check-out','Daftar keluar lewat')}：${rateLabel(`超过默认退房时间 ${late} 分钟，将记在订单上；如需收取延迟退房费，请在账单里另加一笔消费。`,`${late} minutes past the default check-out time. It will be recorded on the booking; add a charge to the bill if a late fee applies.`,`${late} minit lewat.`)}</p>`:''}<label>实际退房日期 / Checkout date<input name="date" type="date" value="${date}" required></label><label>提前退房房费 / Early departure pricing<select name="earlyChoice"><option value="keep">保留已约定房费 / Keep agreed total</option><option value="recompute">不收取 · 仅收已住晚数 / No fee</option><option value="half">收半日房费 / Half-day fee</option><option value="day">收全日房费 / Full-day fee</option></select></label><p>提前退房按最少一晚计费；当天离店保留一晚账期并立即释放房间。保留总价时剩余房费归入最后住宿晚；半日 / 全日房费按第一晚释放房价的一半 / 全额计入最后住宿晚。选择减少房费，请先退还预计超收款。押金须独立退清。不会自动收退款。</p><label><input type="checkbox" required name="confirmed">确认日期、价格及余额 / Confirm date, price and balance</label><button>确认退房</button></form>`);
 const form=$('#checkout-review');form.onsubmit=async event=>{event.preventDefault();const b=form.querySelector('button');b.disabled=true;try{await commit({type:'checkout',orderId,date:form.elements.date.value,earlyChoice:form.elements.earlyChoice.value,confirmed:true,checkoutReviewed:true});$('#utility-dialog').close();if(thenSettle){detailTab='bill';openDetail(orderId);$('#settle-form,#payment-form')?.scrollIntoView({block:'nearest'});}else if($('#detail-dialog').open)openDetail(orderId);}catch(error){$('#utility-error').textContent=errorText(error);}finally{b.disabled=false;}};
}

function can(action){
  return !(limitedDesk()&&wholeDeskAction(action))&&hasGrant(action);
}
function hasGrant(action){
  if(!backend.shared)return true;
  if(deskReadFailed)return false;
  const scoped=backend.user?.allowedActionsByProperty?.[propertyId];
  return (scoped||backend.user?.allowedActions||[]).includes(action);
}
function button(action, id, label) { return `<button ${action!=='details'&&!can(action==='release-unit'?'bulk_unblock':action)?'disabled':''} data-action="${action}" data-id="${escape(id)}">${escape(t(label||action))}</button>`; }
function needsHistory(){return backend.shared&&state.auditTruncated===true;}
function historyMessage(){return '<div data-history-status role="status" aria-live="polite"></div>';}
function loadHistory(target,query,show,{manual=false}={}){
  // Discard late replies after a property, session, revision or page change.
  const pid=propertyId,revision=state.revisions[pid],account=backend.user,locale=lang;
  const marker=Symbol();target.historyRequest=marker;
  const current=()=>target.isConnected&&target.historyRequest===marker&&pid===propertyId&&account===backend.user&&
    lang===locale&&state.revisions?.[pid]===revision&&(!target.closest('dialog')||target.closest('dialog').open);
  let cursor='',items=[];
  const request=async()=>{
    target.setAttribute('aria-busy','true');
    target.textContent=rateLabel('正在查询历史记录…','Loading history…','Memuatkan sejarah…');
    try{
      do{
        const page=await backend.auditHistory({...query,propertyId:pid,revision,...(cursor?{cursor}:{})});
        if(!current())return;
        if(page.propertyId!==pid||page.kind!==query.kind||page.revision!==revision||!Array.isArray(page.items)||
           page.items.some(item=>item.propertyId!==pid)||page.nextCursor&&page.nextCursor===cursor)throw Error('stale_revision');
        items=items.concat(page.items);
        cursor=page.nextCursor;
      }while(cursor&&!manual);
      target.removeAttribute('aria-busy');
      target.innerHTML=cursor?`<span>${escape(rateLabel('仅显示已加载的记录','Showing loaded entries only','Hanya rekod dimuatkan dipaparkan'))} · ${items.length}</span>
        <button type="button" data-history-next>${rateLabel('加载更早记录','Load earlier entries','Muat rekod terdahulu')}</button>`:'';
      if(cursor)target.querySelector('button').onclick=request;
      show(items,!!cursor);
    }catch(err){
      if(!current())return;
      target.removeAttribute('aria-busy');
      const stale=err.message==='stale_revision'||[401,403,404,409].includes(err.status);
      target.innerHTML=`<span role="alert">${stale?
        rateLabel('数据或权限已变化，请刷新页面后重查。','Data or access changed. Refresh the page to query again.','Data atau akses berubah. Muat semula halaman untuk menyemak.'):
        rateLabel('未能读取完整历史。','Could not load the full history.','Gagal memuatkan sejarah penuh.')}</span>`+
        (stale?'':` <button type="button" data-history-retry>${rateLabel('重试','Retry','Cuba lagi')}</button>`);
      const retry=target.querySelector('button');
      if(retry)retry.onclick=request;
    }
  };
  request();
}
function showPropertyAudit(){
  const target=$('#content');
  target.innerHTML=`<section class="panel" data-property-audit><h2>${t('audit')}</h2><div class="table-wrap"><table><thead><tr><th>${t('time')}</th><th>${t('action')}</th><th>ID</th></tr></thead><tbody></tbody></table></div>${historyMessage()}<p class="muted">${t('footer')}</p></section>`;
  const time=new Intl.DateTimeFormat(lang==='zh'?'zh-CN':lang==='ms'?'ms-MY':'en-GB',{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Kuala_Lumpur'});
  const draw=events=>{
    target.querySelector('tbody').innerHTML=events.map(a=>`<tr><td>${escape(time.format(new Date(a.at)))}</td><td>${escape(t(a.type==='clean'?'cleanAction':a.type==='block'?'blockAction':a.type))}</td><td>${escape((a.orderId||a.resourceId||a.id).slice(0,20))}<small>${escape(a.actor||'')}</small></td></tr>`).join('');
  };
  if(needsHistory())loadHistory(target.querySelector('[data-history-status]'),{kind:'property'},draw,{manual:true});
  else draw(state.audit.filter(a=>a.propertyId===propertyId));
}
function associatedEvents(ids,parent){
  return state.audit.filter(a=>a.propertyId===propertyId&&(
    parent&&a.reservationId===parent||ids.has(a.orderId)||ids.has(a.fromId)||ids.has(a.toId)||
    a.stayIds?.some(id=>ids.has(id))||a.settledStayIds?.some(id=>ids.has(id))||
    a.allocations?.some(item=>ids.has(item.orderId))||a.handledAuditOrders?.some(item=>ids.has(item.orderId))));
}
function stayAuditRows(logs){
  return logs.map(a=>`<tr><td>${escape(a.at)}</td><td>${escape(t(a.type))}</td><td>${escape(a.actor||'local')}</td></tr>`).join('');
}
function reservationAuditRows(logs){
  return logs.map(a=>`<tr><td>${escape(a.at)}</td><td>${escape(a.actor||'')}</td><td>${escape(t(a.type))}</td><td>${escape(a.orderId||'')}</td></tr>`).join('');
}
function showFinanceView(kind){
  const target=$('#content');
  const {from,to}=financeFilters.get(propertyId+'|'+kind)||{from:businessDate(),to:businessDate()};
  const movement=kind==='roomMovement'&&isDate(from)&&isDate(to)&&from<=to;
  if(!needsHistory()||!movement&&kind!=='commission'){
    target.innerHTML=financialSummary(kind);return;
  }
  target.innerHTML='<section class="panel" data-history-report>'+historyMessage()+'</section>';
  const shell=target.querySelector('[data-history-report]');
  loadHistory(shell.firstElementChild,movement?{kind:'movement',from,to}:{kind:'commission'},items=>{
    shell.outerHTML=financialSummary(kind,{...state,audit:items});
  });
}

function render() {
  if(deskReadFailed){showReadFailure();return;}
  if(view==='calendar'||view==='dailyStays')loadCalendarDisplay();
  const channelToolsOpen = view==='channels' && $('.channel-tools')?.open;
  state=upgradeCatalog(state);
  $('#session-label').textContent=backend.shared ? (backend.user ? backend.user.username+' · '+backend.user.role : t('login')) : t('local');
  $('#new').disabled=!can('create_reservation');
  $('#guest-messages').disabled=!can('guest_read');
  $('#self-checkin').disabled=!can('sc_read');
  calendarInteractions?.reset();
  document.body.dataset.view=view;
  $('#logout').hidden=!backend.user;
  $('#refresh').hidden=!backend.user;$('#refresh').title=t('refresh');$('#refresh').setAttribute('aria-label',t('refresh'));
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  $('#title').textContent = view==='roomBoard'?t('navOverview'):view==='dailyStays'?t('singleDay'):t(view);
  const currentRole=backend.user?.propertyRoles?.[propertyId]||backend.user?.role||'demo';
  const roleName=state.roles?.find(r=>r.propertyId===propertyId&&r.id===currentRole)?.name||currentRole;
  let context=$('#staff-context');if(!context){context=document.createElement('p');context.id='staff-context';$('#title').after(context);}context.textContent=propertyId+' · '+rateLabel('测试操作日期：','Test operation date: ','Tarikh operasi ujian: ')+businessDate()+' · '+rateLabel('营业日：','Business date: ','Hari perniagaan: ')+(state.businessDates?.[propertyId]||state.businessDate||'—')+' · '+rateLabel('马来西亚今日：','Malaysia today: ','Hari Malaysia: ')+new Date(Date.now()+8*3600000).toISOString().slice(0,10)+' · '+roleName;context.title=context.textContent;
  const menu=navigation(view==='dailyStays'?'calendar':view,t,backend.user?.role==='admin'&&backend.user.propertyIds.includes(propertyId));$('#nav').innerHTML=menu.side;$('#global-nav').innerHTML=menu.main;
  if(window.innerWidth<=760){
    const rail=$('#nav'),active=rail.querySelector('[aria-current="page"]');
    if(active)rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
    else rail.scrollLeft=0;
  }
  document.body.classList.toggle('navigation-collapsed',navigationCollapsed);
  $('#collapse-navigation').setAttribute('aria-expanded',String(!navigationCollapsed));
  $('#collapse-navigation [data-t]').textContent=t(navigationCollapsed?'expandNavigation':'collapseNavigation');
  document.querySelectorAll('[data-ui-icon]').forEach(node=>{if(!node.querySelector('svg'))node.insertAdjacentHTML('afterbegin',icon(node.dataset.uiIcon));if(node.tagName==='BUTTON'){node.title=node.textContent.trim();node.setAttribute('aria-label',node.title);}});
  $('#new').title=t('new');$('#new').setAttribute('aria-label',t('new'));
  $('#property').innerHTML = state.properties.map(p=>`<option value="${p.id}" ${p.id===propertyId?'selected':''}>${p.name}</option>`).join('');
  $('#product').innerHTML = opts(['room','bed','suite'], $('#product').value);
  $('#gender').innerHTML = opts(['any','female','male'], $('#gender').value);
  updateOrderTypes();
  const source=$('#order-form [name=source]');if(source)source.innerHTML=opts(channelChoices(),source.value);
  const date = businessDate();
  // A freshly created property has nothing to plan for, and an administrator with no
  // property at all has no scope to plan in. Both must render, not throw: the empty
  // property is exactly the page where the operator types their own rooms.
  const noScope = !propertyId || !state.properties.some(p=>p.id===propertyId);
  const resources = noScope ? [] : saleResources(state,propertyId).sort((a,b)=>a.sortOrder-b.sortOrder||a.label.localeCompare(b.label,undefined,{numeric:true}));
  const orders = state.orders.filter(o=>o.propertyId===propertyId);
  const plan = noScope ? [] : preview(state,propertyId);
  const active = plan.filter(p=>p.start<=date && p.end>date);
  const blocked = state.blocks.filter(b=>b.propertyId===propertyId && b.start<=date && b.end>date);
  const available = resources.filter(r=>!active.some(p=>p.atoms.some(a=>r.atoms.includes(a))) && !blocked.some(b=>b.atoms.some(a=>r.atoms.includes(a)))).length;
  const stat = (label,n,sub) => `<div class="stat"><span>${t(label)}</span><strong>${n}</strong><small>${escape(sub)}</small></div>`;
  const stats = `<div class="stats">${stat('total',resources.length,t('salesAlternatives'))}${stat('booked',active.filter(p=>p.demandId).length,date)}${stat('available',available,t('salesAlternatives'))}${stat('unassigned',orders.filter(o=>o.status==='confirmed'&&!isBoxed(o)&&!o.resourceId).length,t('allocation'))}</div>`;
  if(view==='home') { const scoped=nightAuditState();$('#content').innerHTML=(!scoped.businessDate&&can('business_date_init')?`<section class=panel data-business-date-prompt><p>开始营业前，请确认本店首个营业日（Asia/Kuala_Lumpur）；不会自动夜审。</p><input id=business-date-init type=date value="${localDay(new Date().toISOString())}"><button id=business-date-save>启用今日营业日</button></section>`:'')+dashboardPage(state,propertyId,date,lang,t,currency,hasGrant,{items:homeShortcuts(),memoText:memoDrafts.get(propertyId),businessDate:scoped.businessDate,lastAudit:(scoped.nightAudits||[]).slice().sort((a,b)=>b.at.localeCompare(a.at))[0]||null}); }
  else if(['dataCenter','business','cashflow','comparison','managerDaily','guestLedger','roomCharge','roomBusiness','roomMovement','extraCharge','cancellation','occupants','registration','commission','arLedger','arReports'].includes(view)) { showFinanceView(view); }
  else if(['nightAudit','nightAuditSettings'].includes(view)) { $('#content').innerHTML=nightAuditPage(nightAuditState(),propertyId,{t,escape,currency,can,lang,settings:view==='nightAuditSettings'}); }
  else if(view==='parityWorkspace') { $('#content').innerHTML=parityWorkspacePage({state,propertyId,lang,date,escape}); decorateReportFavorites(); }
  else if(view==='customers') { $('#content').innerHTML=customersPage(state,propertyId,t,escape,customerQuery); }
  else if(view==='channels') { $('#content').innerHTML=channelMarkup(); }
  else if(view==='integration') { $('#content').innerHTML=integrationPage();bindIntegration(); }
  else if(view==='resourcesSettings') { $('#content').innerHTML=catalogPage(state,propertyId,lang,t,can); }
  else if(view==='rateHistory') { renderRateHistory(); }
  else if(view==='cashNoteSettings') { renderCashNoteSettings(); }
  else if(view==='cashNotes') { renderCashNotes(); }
  else if(view==='enterprises') { renderEnterprises(); }
  else if(view==='promoCodes') { renderPromoCodes(); }
  else if(view==='bundles') { renderBundles(); }
  else if(view==='cashierRates') { renderCashierRates(); }
  else if(view==='mealDesk')renderMealDesk();
  else if(view==='hkCalendar') { renderHkCalendar(); }
  else if(view==='hkList') { renderHkList(); }
  else if(view==='consumables') { renderConsumables(); }
  else if(view==='taxSettings') { renderTaxSettings(); }
  else if(view==='printSettings') { renderPrintSettings(); }
  else if(view==='invoiceSettings') { renderInvoiceSettings(); }
  else if(view==='importCenter') { renderImportCenter(); }
  else if(view==='nobedsSync') { renderNobedsSync(); }
  else if(view==='smartorderSync') { renderSmartOrderSync(); }
  else if(view==='paymentMethods') { renderPaymentMethods(); }
  else if(view==='ratePlans') { const plans=(state.ratePlans||[]).filter(p=>p.propertyId===propertyId);const types=(state.roomTypes||[]).filter(r=>r.propertyId===propertyId);const typeLabel=id=>{const r=types.find(x=>x.id===id);return r?typeName(r,lang,t(r.productId)):id;};$('#content').innerHTML=`<section class="panel rate-plan-settings"><div class="panel-head"><h2>${t('ratePlanSettings')}</h2><button class="primary" data-rates-open ${can('rate_plan_save')?'':'disabled'}>${rateLabel('新增 / 编辑价格计划','Add / edit rate plans','Tambah / ubah pelan kadar')}</button></div><p class="muted">${rateLabel('价格计划在这里统一查看；逐日价格和可售量在 房态 → 房价&房量 里改。','All rate plans in one list; daily prices and availability are edited under Room state → Rates & availability.','Semua pelan kadar di sini; harga harian diubah di Status bilik → Kadar & ketersediaan.')}</p><div class="table-wrap"><table><thead><tr><th>${rateLabel('代码','Code','Kod')}</th><th>${rateLabel('名称','Name','Nama')}</th><th>${rateLabel('适用房型','Room types','Jenis bilik')}</th><th>${rateLabel('类型','Type','Jenis')}</th><th>${t('defaultPrice')}</th><th>${rateLabel('取消政策','Cancellation','Pembatalan')}</th><th>${rateLabel('含餐','Meals','Makanan')}</th><th></th></tr></thead><tbody>${plans.map(p=>`<tr><td>${escape(p.code)}</td><td>${escape(p.name||'—')}</td><td>${escape((p.roomTypeIds||[]).map(typeLabel).join('，')||'—')}</td><td>${escape(p.kind==='derived'?rateLabel('派生','Derived','Terbitan'):rateLabel('独立','Independent','Bebas'))}</td><td>${Number.isSafeInteger(p.defaultAmount)?escape(currency(p.defaultAmount)):'—'}</td><td>${escape(({manual:rateLabel('人工核定','Manual','Manual'),free:rateLabel('免费取消','Free','Percuma'),nonrefundable:rateLabel('不可退款','Non-refundable','Tidak boleh dikembalikan'),partial:rateLabel('部分收费','Partial','Separa'),flexible:rateLabel(`入住前 ${p.cancellationPolicy?.days} 天前免费，之后 ${(p.cancellationPolicy?.percent||0)/100}%`,`Free until ${p.cancellationPolicy?.days} days before, then ${(p.cancellationPolicy?.percent||0)/100}%`,'')})[p.cancellationPolicy?.kind||'manual'])}</td><td>${escape((p.inclusions||[]).map(i=>(directoryEntries(state,propertyId,'meal').find(m=>m.entryId===i.mealId)?.name||'')+'×'+i.quantity+(i.per==='guest'?rateLabel('/人','/guest','/tetamu'):rateLabel('/间','/room','/bilik'))).join('、')||'—')}</td><td>${p.archived?'':`<button type="button" data-plan-edit="${escape(p.code)}" ${can('rate_plan_update')&&!p.partialScope?'':'disabled'}>${rateLabel('编辑','Edit','Ubah')}</button>`}</td></tr>`).join('')}</tbody></table></div>${plans.length?'':`<p class="empty">${rateLabel('还没有价格计划。新增房型时填写默认房价会自动建一个。','No rate plans yet. Entering a default rate when adding a room type creates one.','Tiada pelan kadar lagi.')}</p>`}</section>`; $('#content').querySelectorAll('[data-plan-edit]').forEach(b=>b.onclick=()=>openRatePlanEdit(b.dataset.planEdit)); }
  else if(view==='propertyNew') { $('#content').innerHTML=catalogPage(state,propertyId,lang,t,can,'create'); }
  else if(view==='teamAccess') { $('#content').innerHTML=teamAccessPage({members:state.members||[],memberAudit:state.memberAudit||[],properties:state.properties,propertyId,user:backend.user,can,t,escape,roles:state.roles||[],roomTypes:(state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>({id:r.id,label:typeName(r,lang,t(r.productId)+' · '+t(r.gender))})),lang,effectiveActions:backend.user?.allowedActionsByProperty?.[propertyId]||backend.user?.allowedActions||[]}); }
  else if(['operationsDisplay','roomGroupSettings','sortSettings'].includes(view)) { showOperationsDisplay(); }
  else if(['hourlySettings','mealSettings','itemSettings'].includes(view)) {
    $('#content').innerHTML=directorySettingPage({view,state,propertyId,lang,admin:!backend.shared||backend.user?.role==='admin',escape,t});
  }
  else if(distributionViews.includes(view)) { renderDistribution(); }
  else if(view==='propertySite') { $('#content').innerHTML=propertySitePage({sites:state.sites||[],siteAudit:state.siteAudit||[],roomTypes:state.roomTypes,ratePlans:state.ratePlans,propertyId,can,t,escape}); }
   else if(view==='notifications') { $('#content').innerHTML=notificationsPage({notifications:(state.notifications||[]).map(n=>reminderForAccount(state,n,backend.user?.username||'local')),noticeSettings:state.noticeSettings||[],noticeSettingsAudit:state.noticeSettingsAudit||[],noticeRules:state.noticeRules||[],noticeRulesAudit:state.noticeRulesAudit||[],properties:state.properties,propertyId,can,t,escape}); }
 else if(view==='bookingRequests') { $('#content').innerHTML=bookingRequestsPage({requests:state.bookingRequests||[],events:state.bookingRequestEvents||[],roomTypes:state.roomTypes,propertyId,can,t,escape,currency}); }
 else if(view==='dataCleanup') { $('#content').innerHTML=dataMaintenancePage({orders:state.orders,reservations:state.reservations||[],propertyId,can,t,escape}); }
  else if(view==='rates'){const from=ratePageDates.get(propertyId)||businessDate();$('#content').innerHTML='<section class="panel"><p>'+rateLabel('可售量按每日及房型独立计算，整套与床位不能相加；跨日连续库存以提交校验为准。','Availability is per day and type; suites and beds cannot be added together. Continuous stays are validated on submission.','Ketersediaan mengikut hari dan jenis; suite dan katil tidak boleh dijumlah. Penginapan berterusan disemak semasa hantar.')+'</p><div class="panel-head"><h2>'+t('rateInventory')+'</h2><div class="actions"><button data-rates-open>'+rateLabel('计划管理','Manage plans','Urus pelan')+'</button><button class="primary" data-rate-batch-open '+(can('rates_bulk_update')?'':'disabled')+'>'+rateLabel('批量更新','Bulk update','Kemas kini pukal')+'</button></div></div><label>'+rateLabel('日历开始日期','Calendar start','Tarikh mula kalendar')+'<input id="rate-page-date" type="date" value="'+escape(from)+'" required></label>'+rateCalendar(state,{propertyId,lang,start:from,currency,t,availability:(id,day)=>rateAvailability(state,propertyId,id,day,businessDate())})+'</section>';}
  else if(view==='roomBoard')renderRoomBoard(plan);
  else if(view==='dailyStays') { $('#content').innerHTML=dailyStayPage({dailyGroup,showOccupant,state,propertyId,date:dailyDate||businessDate(),plan,t,lang,escape}); }
  else if(view==='calendar') { $('#content').innerHTML = calendar(resources,orders,plan,calendarDate); } else if(view==='overview' || view==='tasks') {
    $('#content').innerHTML = (view==='overview'?stats+roomTypeSummary({state,propertyId,date,plan,lang,t,escape}):'') + ['room','bed','suite'].map(product=>`<section class="panel"><div class="panel-head"><h2>${t(product==='room'?'rooms':product==='bed'?'beds':'suite')}</h2><span class="muted">${resources.filter(r=>r.productId===product).length} ${t(product)}</span></div><div class="grid">${resources.filter(r=>r.productId===product).map(r=>{
      const b = blocked.find(b=>b.atoms.some(a=>r.atoms.includes(a)));
      const busy = active.some(p=>p.atoms.some(a=>r.atoms.includes(a))); 
      const status = b?'blocked':r.cleaning==='dirty'?'dirty':busy?'busy':'free';
      const control = view==='tasks' ? (r.cleaning==='dirty'?button('clean',r.id,'finish'):'') + (b?button('release-unit',r.id,'unblock'):button('block',r.id,'block')) : '';
      return `<div class="resource ${status}"><strong>${escape(r.label)}</strong><small>${t(r.gender)}</small><span class="badge ${status==='dirty'?'warn':''}">${t(status)}</span><div>${control}</div></div>`;
    }).join('')}</div></section>`).join('');
  } else if(view==='orders') {
    $('#content').innerHTML=reservationList();
  } else {
    showPropertyAudit();
  }
  if(view==='channels')$('#content').insertAdjacentHTML('beforeend',`<details class="channel-tools"${channelToolsOpen?' open':''}><summary>${t('channelTools')}</summary><div data-channel-tools></div></details>`);
  const operationsTarget=view==='channels'?$('[data-channel-tools]'):$('#content');
  operationsTarget.insertAdjacentHTML('beforeend',internalOperationsPanel({state,propertyId,lang,username:backend.user?.username||'local',admin:backend.shared?backend.user?.role==='admin':true,view,escape}));
  if(view==='parityWorkspace')runParityQuery();
  if(['home','nightAudit','nightAuditSettings'].includes(view))$('#content').insertAdjacentHTML('beforeend',auditReadPanel({state:nightAuditState(),propertyId,lang,escape,compact:view==='home'}));
  if(view==='channels')operationsTarget.insertAdjacentHTML('beforeend',bookingPreparationPanel({state,propertyId,from:businessDate(),to:businessDate(),lang,escape}));
  if(['channels','resourcesSettings'].includes(view))operationsTarget.insertAdjacentHTML('beforeend',internalSourcePanel({state,propertyId,lang,admin:!backend.shared||backend.user?.role==='admin'&&can('display_preferences_save')&&can('room_type_save'),sources:sourceValues,escape}));
  if(['home','channels'].includes(view))operationsTarget.insertAdjacentHTML('beforeend',deskPanel({state,propertyId,lang,admin:backend.shared?backend.user?.role==='admin':true,escape,compact:view==='home'}));
  if(['customers','resourcesSettings','parityWorkspace'].includes(view)){const admin=backend.shared?backend.user?.role==='admin':true;$('#content').insertAdjacentHTML('beforeend',directoryPanel({state,propertyId,lang,admin,escape})+operationsPanel({state,propertyId,lang,admin,escape})+completionPanel({state,propertyId,lang,admin,escape})+deskPanel({state,propertyId,lang,admin,escape}));updateInspectionItems();}
  loadInternalContent(document.querySelector('[data-internal-command="booking_content_save"]'));
  updateBell();
}
const extraFields = document.createElement('div');
extraFields.innerHTML = `<div class="form-row"><label><span data-t="nightly"></span><input name="nightly" type="number" min="0" max="1000000" step="0.01" value="0" required></label><label><span data-t="source"></span><select name="source">${opts(sourceValues)}</select></label></div><div class="form-row"><label><span data-t="email"></span><input name="email" type="email" maxlength="254"></label><label><span data-t="phone"></span><input name="phone" maxlength="40"></label></div><label><span data-t="notes"></span><textarea name="notes" maxlength="2048"></textarea></label>`;
$('#order-form .muted').before(extraFields);
const roomTypeField=document.createElement('label');
roomTypeField.innerHTML='<span data-t="selectType"></span><select name="roomTypeId" id="order-room-type" required></select>';
$('#order-form .form-row').after(roomTypeField);
function updateOrderTypes(selected){
  const picker=$('#order-room-type');if(!picker)return;
  const current=selected??picker.value;
  picker.innerHTML=state.roomTypes.filter(type=>type.propertyId===propertyId&&type.productId===$('#product').value&&saleResources(state,propertyId).some(r=>r.roomTypeId===type.id)).map(type=>`<option value="${escape(type.id)}" ${type.id===current?'selected':''}>${escape(typeName(type,lang,t(type.productId)+' · '+t(type.gender)))}</option>`).join('');
  const type=state.roomTypes.find(type=>type.id===picker.value);
  if(type?.gender!=='any'&&type)$('#gender').value=type.gender;
}
$('#product').onchange=()=>{delete $('#order-form').dataset.resourceId;updateOrderTypes();};
$('#order-room-type').onchange=()=>{const resource=state.resources.find(r=>r.id===$('#order-form').dataset.resourceId);if(resource&&resource.roomTypeId!==$('#order-room-type').value)delete $('#order-form').dataset.resourceId;updateOrderTypes();};
$('.header-brand').onclick=e=>{e.preventDefault();goView('home');};
function goView(next){
  if(!leaveDialogs())return;
  clearFlash();
  view=next;
  if(next==='channels')channelView={ propertyId };
  if(next==='bookingEngineSetup')Object.assign(distributionScreen,{property:false,tab:'',site:'',preview:false});
  render();
  if(next==='channels')loadChannelStatus();
}
$('#global-nav').onclick=e=>{const b=e.target.closest('[data-view]');if(b)goView(b.dataset.view);};
$('#nav').onclick=e=>{
  const b=e.target.closest('[data-view]');
  if(b?.dataset.view==='selfCheckinSettings'){if(leaveDialogs())selfCheckinUI?.open();return;}
  if(b)goView(b.dataset.view);
};
$('#collapse-navigation').onclick=()=>{navigationCollapsed=!navigationCollapsed;render();};
function channelMarkup(){
  const current=channelView.propertyId===propertyId?channelView:{};
  return channelsPage({
    t, esc:escape, ...current,
    canConfigure:backend.user?.role==='admin'&&backend.user.propertyIds.includes(propertyId),
    canRefresh:backend.shared, canReadMessages:backend.shared&&can('guest_read'),
  });
}

function redrawChannels(focusSelector){
  $('.channels-workspace').outerHTML=channelMarkup();
  if(focusSelector)$(focusSelector)?.focus();
}

async function loadChannelStatus(){
  const current=channelView;
  if(!backend.shared||current.loading)return;
  current.loading=true;
  try{
    current.provider=await backend.request('/api/nobeds/channel-status?'+new URLSearchParams({propertyId:current.propertyId}));
  }catch{
    current.provider={state:'channelReadError'};
  }finally{
    current.loading=false;
  }
  if(view!=='channels'||propertyId!==current.propertyId||channelView!==current||!$('.channels-workspace'))return;
  const active=document.activeElement;
  const selector=active.id?'#'+CSS.escape(active.id):
    [...active.attributes].filter(attr=>['data-channel-open','data-channel-detail','data-channel-settings','data-rates-open'].includes(attr.name))
      .map(attr=>`[${attr.name}="${CSS.escape(attr.value)}"]`)[0];
  redrawChannels($('.channels-workspace').contains(active)?selector:undefined);
}
$('#content').addEventListener('click',async e=>{
  if(e.target.closest('[data-new-order]')){composer.open();return;}
  if(e.target.closest('#new-property-save')){
    const name=($('#new-property-name')?.value||'').trim();
    const code=($('#new-property-id')?.value||'').trim();
    // The code becomes an internal identifier and part of the public web address, so it
    // is checked here before it is sent and can never be edited afterwards.
    if(!name||!/^[A-Za-z0-9_-]{2,40}$/.test(code)){$('#message').textContent=t('property_input');return;}
    try{
      await backend.execute({type:'property_create',propertyId:code,newPropertyId:code,name},0,crypto.randomUUID());
      propertyId=code;view='resourcesSettings';
      await refreshShared();
      $('#message').textContent=t('saved');
    }catch(error){$('#message').textContent=errorText(error);}
    return;
  }
  if(e.target.closest('[data-night-audit-settings-link]')){goView('nightAuditSettings');return;}
  if(e.target.closest('#business-date-save')){
    const value=$('#business-date-init')?.value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value||'')){$('#message').textContent=t('dateError');return;}
    try{await commit({type:'business_date_init',date:value});}catch(error){$('#message').textContent=errorText(error);}return;
  }
  if(e.target.closest('#handover-mode-save')){
    try{await commit({type:'shift_mode_save',mode:$('#handover-mode').value});}catch(error){$('#message').textContent=errorText(error);}return;
  }
  if(e.target.closest('#night-audit-handle-all')){
    try{await commit({type:'night_audit_handle_all'});}catch(error){$('#message').textContent=errorText(error);}return;
  }
  if(e.target.closest('#night-audit-undo')){
    const reason=$('#audit-undo-reason')?.value.trim()||'';if(!reason){$('#message').textContent=rateLabel('请填写撤销原因','Enter a reason','Isi sebab');return;}
    if(!confirm(rateLabel('确认撤销最近一次夜审？','Undo the latest night audit?','Batal audit malam terakhir?')))return;
    try{await commit({type:'night_audit_undo',reason});}catch(error){$('#message').textContent=errorText(error);}return;
  }
  if(e.target.closest('#night-audit-batch')){
    const through=$('#audit-batch-through')?.value||'',force=$('#audit-batch-force')?.checked||false,reason=$('#audit-batch-reason')?.value||'';
    if(!through){$('#message').textContent=rateLabel('请选择夜审到哪一天','Choose the last day to audit','Pilih tarikh');return;}
    try{await commit({type:'night_audit_batch',through,force,reason});}catch(error){$('#message').textContent=errorText(error);}return;
  }
  if(e.target.closest('#night-audit-run')){
    // The reason box is only rendered while required exceptions remain, so it decides the forced flag.
    const forced=Boolean($('#audit-reason')),reason=$('#audit-reason')?.value||'';
    try{await commit({type:'night_audit',force:forced,reason});}catch(error){$('#message').textContent=errorText(error);}return;
  }
  if(e.target.closest('#shift-save')){
    const name=$('#shift-name')?.value.trim()||'';
    if(!name){$('#message').textContent=t('guestError');return;}
    try{await commit({type:'shift_save',name,start:$('#shift-start').value,end:$('#shift-end').value});}
    catch(error){$('#message').textContent=errorText(error);}return;
  }
  const cashApprove=e.target.closest('[data-cash-approve]');
  if(cashApprove){
    const id=cashApprove.dataset.cashApprove;
    if(!window.confirm(t('cashApproveConfirm')))return;
    try{await commit({type:'cash_variance_approve',handoverId:id,reason:$('#cash-reason-'+id)?.value||''});}
    catch(error){$('#message').textContent=errorText(error);}return;
  }
  const drop=e.target.closest('[data-night-audit="shift-delete"]');
  if(drop){try{await commit({type:'shift_delete',shiftId:drop.dataset.shift});}catch(error){$('#message').textContent=errorText(error);}return;}
  if(e.target.closest('#handover-run')){
    const shiftId=$('#handover-shift')?.value,current=nightAuditState(),shift=current.shiftTypes.find(s=>s.id===shiftId);
    if(!shift||!current.businessDate){$('#message').textContent=t('shift_window');return;}
    const {from,to}=handoverWindow(current.businessDate,shift);
    const cashRaw=String($('#handover-cash')?.value??'').trim();
    const command={type:'shift_handover',shiftTypeId:shiftId,from,to,note:$('#handover-note')?.value||''};
    if(cashRaw!==''){
      if(!/^\d+(\.\d{1,2})?$/.test(cashRaw)){$('#message').textContent=t('cash_count');return;}
      command.countedCash=toMinor(cashRaw);
    }
    try{await commit(command);}
    catch(error){$('#message').textContent=errorText(error);}return;
  }
});
$('#content').addEventListener('click',e=>{
  if(view!=='channels')return;
  const control=e.target.closest('button');
  if(!control?.closest('.channels-workspace'))return;
  if(control.id==='channel-refresh')loadChannelStatus();
  if(control.id==='channel-messages')$('#guest-messages').click();
  if(control.hasAttribute('data-channel-settings'))goView('nobedsSync');
  if(control.hasAttribute('data-channel-open')){
    const previous=channelView.selected;
    channelView.selected=control.dataset.channelOpen;
    channelView.detail=undefined;
    redrawChannels(channelView.selected?'#channel-detail-title':`[data-channel-open="${CSS.escape(previous)}"]`);
  }
  if(control.hasAttribute('data-channel-detail')){
    channelView.detail=control.dataset.channelDetail;
    redrawChannels(`[data-channel-detail="${CSS.escape(channelView.detail)}"]`);
  }
});
$('#content').addEventListener('change',e=>{if(e.target.id==='customer-query'){customerQuery=e.target.value;render();}});
$('#language').onchange=e=>{if(!leaveDialogs()){e.target.value=lang;$('#message').textContent=t('busy');return;}lang=e.target.value;$('#message').textContent='';render();};
function switchProperty(id,next='home'){
  // Choosing a property in the picker is a plain choice, not a save: the picker is
  // closing on its own, so nothing in it can be lost by switching.
  $('#property-dialog').close();
  if(!leaveDialogs()){$('#message').textContent=t('busy');return false;}
  if(composer.isOpen()){$('#message').textContent=t('draftOpen');return false;}
  if(writing||pendingMutation){$('#message').textContent=t('uncertain');return false;}
  if(!state.properties.some(p=>p.id===id))return false;
  Object.assign(distributionScreen,{property:next==='bookingEngineSetup',site:'',tab:'',preview:false,device:'desktop',calendar:'importCal'});
  if(id!==propertyId)rateHistoryFilter={};
  boardQuery=null;boardPage=0;resetHk();resetMealDesk();
  propertyId=id;view=next;dailyDate=null;calendarQuery='';calendarProduct='all';calendarGender='all';calendarRoomType='all';calendarRoomGroup='all';calendarStatus='all';calendarSource='all';
  $('#utility-dialog').close();$('#order-dialog').close();$('#detail-dialog').close();$('#message').textContent='';render();return true;
}
// The select itself is re-rendered on every render, so the listener has to survive it:
// without that the property chosen in the switch never reaches switchProperty().
document.addEventListener('change',e=>{if(e.target.id==='property')if(!switchProperty(e.target.value))render();});
$('#choose-property').onclick=()=>showPropertyPicker();
function showPropertyPicker(){
  if(writing||pendingMutation){$('#message').textContent=t('uncertain');return;}
  const labels={zh:['选择酒店','选择本次要管理的酒店','进入后台'],en:['Choose hotel','Select a hotel to manage','Open dashboard'],ms:['Pilih hotel','Pilih hotel untuk diurus','Buka papan pemuka']}[lang];
  $('#property-picker-title').textContent=labels[0];$('#property-picker-note').textContent=labels[1];
  $('#property-cards').innerHTML=state.properties.map(p=>`<button data-property="${escape(p.id)}"><strong>${escape(p.name)}</strong><small>${escape(p.id)}</small><span>${labels[2]} →</span></button>`).join('');
  if(!$('#property-dialog').open)$('#property-dialog').showModal();
}
$('#property-dialog').addEventListener('cancel',e=>e.preventDefault());
$('#property-cards').onclick=e=>{const card=e.target.closest('[data-property]');if(card&&switchProperty(card.dataset.property))$('#property-dialog').close();};
$('#date').onchange=()=>{boardQuery=null;boardPage=0;resetHk();resetMealDesk();if(!$('#date').value)$('#date').value=localDay(new Date().toISOString());calendarDate=calendarStartFor(businessDate());render();};
$('#new').onclick=()=>composer.open();
$('#close').onclick=()=>$('#order-dialog').close();
$('#order-form').onsubmit=async e=>{e.preventDefault();try{await commit({type:'create',...Object.fromEntries(new FormData(e.target)),nightly:toMinor(e.target.elements.nightly.value),resourceId:e.target.dataset.resourceId||null});$('#order-dialog').close();}catch(error){$('#form-error').textContent=errorText(error);}};
$('#content').onclick=async e=>{
  const b=e.target.closest('[data-action]');if(!b||b.disabled||writing)return;
  const {action:type,id}=b.dataset;if(type==='details'){openDetail(id);return;}if(['release-unit','block'].includes(type)){try{calendarInteractions[type==='block'?'block':'release']({resourceId:id,start:businessDate(),end:nextDay(businessDate())});}catch(error){$('#message').textContent=errorText(error);}return;}let command={type};
  if(['assign','checkin','checkout'].includes(type))command.orderId=id;
  if(type==='assign')command.resourceId=document.querySelector(`[data-target="${id}"]`).value;
  if(type==='clean'||type==='block')command.resourceId=id;
  if(type==='block'){command.start=businessDate();command.end=nextDay(businessDate());}
  if(type==='unblock')command.blockId=id;
  try{await commit(command);}catch(error){$('#message').textContent=errorText(error);}
};

function currency(value) { return new Intl.NumberFormat(lang==='zh'?'zh-MY':lang==='ms'?'ms-MY':'en-MY',{style:'currency',currency:'MYR'}).format(value/100); }
function toMinor(value) {
  if(!/^\d+(\.\d{1,2})?$/.test(String(value)))throw new Error('amountError');
  const [whole,decimal='']=String(value).split('.');
  const result=Number(whole)*100+Number(decimal.padEnd(2,'0'));
  if(!Number.isSafeInteger(result)||result>100000000)throw new Error('amountError');
  return result;
}
function calendar(resources,orders,plan,date) {
  const auditedThrough=(state.nightAudits||[]).filter(a=>!a.propertyId||a.propertyId===propertyId).at(-1)?.businessDate;
  const days=Array.from({length:calendarSpan},(_,i)=>new Date(Date.parse(date+'T00:00:00Z')+i*86400000).toISOString().slice(0,10));
  const labelFor=o=>stayDisplayName(o,showOccupant);
  const statusColor=key=>'status-'+(calendarColors[key]||'default');
  const matches=o=>(calendarStatus==='all'||o.status===calendarStatus)&&(calendarSource==='all'||o.source===calendarSource)&&(!calendarQuery||[o.guest,labelFor(o),o.id,o.email,o.phone,o.notes,o.channelOrderId].join(' ').toLowerCase().includes(calendarQuery.toLowerCase()));

  const preferences=state.properties?.find(p=>p.id===propertyId)?.displayPreferences||{};
  const groups=preferences.groups||[];
  const chosenGroup=typeof calendarRoomGroup==='string'?calendarRoomGroup:'all';
  const membership=new Map(groups.flatMap(group=>group.roomIds.map(id=>[id,group])));
  const roomOf=r=>r.roomId||r.id;
  const memberOf=r=>membership.get(roomOf(r));
  const rank=(order,id)=>{const index=order?.indexOf(id)??-1;return index<0?Number.MAX_SAFE_INTEGER:index;};
  const compareRows=roomDisplayOrder(state,propertyId,calendarGroup);
  const matchingType=id=>calendarRoomType==='all'||(Array.isArray(calendarRoomType)?calendarRoomType.includes(id):id===calendarRoomType);
  const eligible=resources.filter(r=>(chosenGroup==='all'||(memberOf(r)?.id||'ungrouped')===chosenGroup)&&(calendarProduct==='all'||r.productId===calendarProduct)&&(calendarGender==='all'||r.gender===calendarGender)&&matchingType(r.roomTypeId));
  const groupOf=r=>calendarGroup==='group'?(memberOf(r)?.id||'ungrouped'):calendarGroup==='room'?(r.roomId||r.id):(r.roomTypeId||r.productId+'-'+r.gender);
  const labelOf=r=>calendarGroup==='group'?(memberOf(r)?.name||t('ungrouped')):calendarGroup==='room'?(state.physicalRooms?.find(room=>room.propertyId===propertyId&&room.id===r.roomId)?.label||r.label):typeName(state.roomTypes?.find(type=>type.propertyId===propertyId&&type.id===r.roomTypeId),lang,r.roomTypeName||t(r.productId)+' · '+t(r.gender));
  const visible=eligible.filter(r=>!calendarQuery&&calendarStatus==='all'&&calendarSource==='all'||orders.some(o=>matches(o)&&plan.some(p=>p.demandId===o.id&&p.resourceId===r.id))||calendarStatus==='all'&&calendarSource==='all'&&r.label.toLowerCase().includes(calendarQuery.toLowerCase())).sort(compareRows);
  // Legacy unassigned stays may have a planned resource but no stored roomTypeId.
  const typeByUnit=new Map(resources.map(r=>[r.id,r.roomTypeId]));
  const plannedType=new Map(plan.map(p=>[p.demandId,typeByUnit.get(p.resourceId)]));
  const queue=orders.filter(o=>o.status==='confirmed'&&!isBoxed(o)&&!o.resourceId&&matches(o)&&(calendarProduct==='all'||o.productId===calendarProduct)&&(calendarGender==='all'||o.gender===calendarGender)&&matchingType(o.roomTypeId||plannedType.get(o.id)));
  const select=(id,title,values,current)=>`<label class="compact-label">${t(title)}<select id="${id}">${values.map(v=>`<option value="${v}" ${v===current?'selected':''}>${t(v)}</option>`).join('')}</select></label>`;
  const bulkLabels={
    dirty:['批量置脏','Mark dirty','Tanda kotor'],clean:['批量置净','Mark clean','Tanda bersih'],
    block:['批量关房','Block rooms','Tutup bilik'],unblock:['批量开房','Open rooms','Buka bilik']
  };
  const bulkMenu=(title,modes)=>`<details class="calendar-bulk" name="calendar-bulk"><summary>${t(title)}</summary><div>${modes.map(mode=>{
    const permission=['block','unblock'].includes(mode)?'bulk_'+mode:'bulk_clean';
    return `<button type="button" data-cal-tool="bulk" data-bulk-mode="${mode}" ${can(permission)?'':'disabled'}>${bulkLabels[mode][{zh:0,en:1,ms:2}[lang]??1]}</button>`;
  }).join('')}</div></details>`;
  const collapsed=typeof calendarGroupsCollapsed==='boolean'&&calendarGroupsCollapsed;
  const groupCounts=new Map();visible.forEach(r=>groupCounts.set(groupOf(r),(groupCounts.get(groupOf(r))||0)+1));
  let lastGroup=null;
  const rows=visible.map(r=>{
    const group=groupOf(r), heading=lastGroup!==group?`<th class="type-cell" rowspan="${groupCounts.get(group)}" scope="rowgroup">${escape(labelOf(r))}</th>`:'';lastGroup=group;
    if(collapsed)return heading?`<tr class="collapsed-calendar-group">${heading.replace(/rowspan="[0-9]+"/,'rowspan="1"')}<th class="unit-cell">${groupCounts.get(group)}</th><td colspan="${days.length}"><button data-collapse-rooms>${t('openGroups')}</button></td></tr>`:'';
    let cells='';
    for(let i=0;i<days.length;){
      const d=days[i],reservation=plan.find(p=>p.resourceId===r.id&&p.start<=d&&p.end>d);
      const order=orders.find(o=>o.id===reservation?.demandId);
      const block=state.blocks.find(b=>b.propertyId===propertyId&&b.start<=d&&b.end>d&&b.atoms.some(a=>r.atoms.includes(a)));
      // A sibling resource can share atoms with this row (whole dorm vs a bed).
      const shared=!order&&plan.some(p=>p.start<=d&&p.end>d&&p.atoms.some(a=>r.atoms.includes(a)));
      const hourlyOrders=plan.filter(p=>p.resourceId===r.id&&p.start<=d&&p.end>d).map(p=>orders.find(o=>o.id===p.demandId)).filter(o=>o?.hourly);
      if(hourlyOrders.length){cells+=`<td class="hour-slot-cell">${hourlyOrders.sort((a,b)=>a.hourly.startTime.localeCompare(b.hourly.startTime)).map(o=>`<button class="hour-slot ${statusColor(o.status)} ${o.status} src-${escape(o.source||'direct')}" style="margin-left:${Number(o.hourly.startTime.slice(0,2))/24*100}%;width:${Math.max(o.hourly.hours/24*100,15)}%" data-action="details" data-id="${escape(o.id)}" title="${escape(labelFor(o))} ${o.hourly.startTime}–${o.hourly.endTime}">${o.hourly.startTime}–${o.hourly.endTime}<small>${escape(labelFor(o))}</small></button>`).join('')}</td>`;i++;}
      else if(order){
        let span=1;while(i+span<days.length&&days[i+span]<reservation.end)span++;
        cells+=`<td colspan="${span}"><button class="calendar-booking ${statusColor(order.status)} ${order.resourceId?'':'provisional'} ${order.status} color-${escape(order.color||'default')} src-${escape(order.source||'direct')}" data-action="details" data-id="${escape(order.id)}" ${can('assign')&&order.resourceId&&!order.locked&&!(order.roomSegments?.length>1)&&(!auditedThrough||order.start>auditedThrough)?'draggable="true" data-stay-drag':''} title="${escape(labelFor(order)+' · '+order.start+' → '+order.end+' · '+t(order.status))}"><strong>${reservation.start<date?'◀ ':''}${escape(labelFor(order))} ${order.locked?'🔒':''}</strong><small>${displaySource?escape(t(order.source||'direct')):''}${reservation.end>nextDay(days.at(-1))?' ▶':''}</small>${displayBalance&&folio(order).due>0?`<span class="booking-balance" title="${escape(t('due')+': '+currency(folio(order).due))}">●<span class="sr-only">${currency(folio(order).due)}</span></span>`:''}</button></td>`;i+=span;
      }else if(block||shared){cells+=block?`<td class="calendar-block"><button class="calendar-block-button ${statusColor(blockType(block))} block-${blockType(block)}" data-block-cell="${escape(r.id)}" data-day="${d}" title="${escape(block.summary||block.reason||t(blockType(block)))}"><span aria-hidden="true">⊖</span>${t(blockType(block))}${block.summary?' · '+escape(block.summary):''}</button></td>`:`<td class="calendar-block">${t('sharedOccupied')}</td>`;i++;}
      else{cells+=`<td><button class="calendar-empty" ${can('create_reservation')||can('bulk_block')?'':'disabled'} data-cell="${escape(r.id)}" data-day="${d}" aria-label="${escape(r.label+' '+d+' '+t('emptyCell'))}">＋${(typeof displayPrice!=='undefined'&&displayPrice)?(()=>{const type=(state.roomTypes||[]).find(x=>x.propertyId===propertyId&&x.id===r.roomTypeId),code=type?.defaultRatePlanCode;if(!code)return '';const cell=(state.rateCells||[]).find(c=>c.propertyId===propertyId&&c.planCode===code&&c.roomTypeId===type.id&&c.date===d),plan=(state.ratePlans||[]).find(p=>p.propertyId===propertyId&&p.code===code),amount=cell?.amount??planDefaultAmount(plan,d);return cell?.sale==='closed'?`<span class="cell-price closed">${t('closedSale')}</span>`:Number.isSafeInteger(amount)?`<span class="cell-price">${escape((amount/100).toLocaleString('en-MY',{maximumFractionDigits:2}))}</span>`:'';})():''}</button></td>`;i++;}
    }
    return `<tr>${heading}<th class="unit-cell ${r.cleaning==='dirty'?'unit-dirty':''}" scope="row"><strong>${escape(r.label)}</strong><small title="${t(r.cleaning)}">${r.cleaning==='dirty'?'✦':''}<span class="sr-only">${t(r.cleaning)}</span></small></th>${cells}</tr>`;
  }).join('');
  const counts=(product,d)=>eligible.filter(r=>r.productId===product&&!plan.some(p=>p.start<=d&&p.end>d&&p.atoms.some(a=>r.atoms.includes(a)))&&!state.blocks.some(b=>b.propertyId===propertyId&&b.start<=d&&b.end>d&&b.atoms.some(a=>r.atoms.includes(a)))).length;
  const weekday=d=>new Intl.DateTimeFormat(lang==='zh'?'zh-CN':lang==='ms'?'ms-MY':'en-GB',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
  return `<section class="panel calendar-panel"><div class="calendar-controls"><div class="calendar-mode"><button data-cal-view="calendar" class="selected">${t('navCalendar')}</button><button data-cal-view="dailyStays">${t('singleDay')}</button></div><input id="calendar-search" value="${escape(calendarQuery)}" placeholder="${t('calendarSearch')}" aria-label="${t('calendarSearch')}">${bulkMenu('batchCleaning',['dirty','clean'])}${bulkMenu('batchRoomState',['block','unblock'])}</div><div class="calendar-toolbox"><button type="button" class="calendar-toolbox-toggle" data-toolbox-toggle aria-expanded="false" aria-controls="calendar-tool-grid"><span aria-hidden="true" class="toolbox-glyph">▦</span><span>${t('calendarTools')}</span></button><div class="calendar-actions" id="calendar-tool-grid" hidden><button data-new-order ${can('create_reservation')?'':'disabled'}>${t('new')}</button><button data-cal-view="overview">${t('overview')}</button><button data-cal-tool="quick">${t('quickOrder')}</button><button data-cal-tool="today-overview">${typeof rateLabel==='function'?rateLabel('今日概览','Today','Hari ini'):'今日概览'}</button><button data-cal-tool="share">${typeof rateLabel==='function'?rateLabel('房态分享','Share availability','Kongsi'):'房态分享'}</button><button data-cal-tool="bundle">${typeof rateLabel==='function'?rateLabel('包栋','Bundle','Pakej'):'包栋'}</button><button data-cal-tool="queue">${t('unassignedQueue')} (${queue.length})</button><button data-cal-tool="box">${t('boxTitle')} (${orders.filter(isBoxed).filter(o=>o.status==='confirmed').length})</button><button data-range-toggle aria-pressed="false">${t('selectRange')}</button><button data-cal-tool="display">${t('displaySettings')}</button><button data-cal-view="audit">${t('audit')}</button><button data-cal-tool="legend">${t('legend')}</button><button data-cal-tool="room-logs">${t('roomLogs')}</button><button data-cal-tool="smart-lock">${t('smartLockList')}</button><button data-cal-tool="batch-print">${t('batchPrint')}</button><button id="export">${t('export')}</button><details class="calendar-guide"><summary>${t('viewInstructions')}</summary><p>${t('rangeHint')}</p><p>${t('roomDragHint')}</p><p>${t('holdExplanation')}</p></details></div></div><details class="calendar-filters" ${calendarQuery||calendarProduct!=='all'||calendarGender!=='all'||calendarRoomType!=='all'||chosenGroup!=='all'||calendarStatus!=='all'||calendarSource!=='all'?'open':''}><summary>${t('filters')}</summary><div class="calendar-toolbar"><button type="button" data-filter-toggle aria-haspopup="dialog">${t('roomTypes')}…</button>${select('calendar-product','product',['all','room','bed','suite'],calendarProduct)}<label class="compact-label">${t('roomTypes')}<select id="calendar-room-type">${Array.isArray(calendarRoomType)?`<option disabled selected>${t('roomTypes')} (${calendarRoomType.length})</option>`:''}<option value="all">${t('all')}</option>${(state.roomTypes||[]).filter(type=>type.propertyId===propertyId).sort((a,b)=>a.sortOrder-b.sortOrder).map(type=>`<option value="${escape(type.id)}" ${type.id===calendarRoomType?'selected':''}>${escape(typeName(type,lang,t(type.productId)+' · '+t(type.gender)))}</option>`).join('')}</select></label><label class="compact-label">${t('roomGroups')}<select id="calendar-room-group"><option value="all">${t('all')}</option><option value="ungrouped" ${chosenGroup==='ungrouped'?'selected':''}>${t('ungrouped')}</option>${groups.slice().sort((a,b)=>rank(preferences.groupOrder,a.id)-rank(preferences.groupOrder,b.id)).map(group=>`<option value="${escape(group.id)}" ${group.id===chosenGroup?'selected':''}>${escape(group.name)}</option>`).join('')}</select></label>${select('calendar-gender','gender',['all','female','male','any'],calendarGender)}${select('calendar-status','status',['all','confirmed','checked_in'],calendarStatus)}${select('calendar-source','source',['all',...sourceValues],calendarSource)}<button data-cal-tool="reset">${t('resetFilters')}</button></div></details><div class="calendar-wrap"><table class="calendar tone-${calendarTone} ${compactRows?'compact':''} scheme-${typeof calendarScheme==='string'?calendarScheme:'status'}" data-span="${calendarSpan}"><colgroup><col class="type-column"><col class="resource-column">${days.map(()=>'<col class="day-column">').join('')}</colgroup><thead><tr><th colspan="2" class="calendar-date-cell"><div><input id="calendar-date" type="date" value="${date}" aria-label="${t('viewStart')}" required><button data-cal-tool="today" title="${t('backToBusiness')}">${t('todayShort')}</button></div><div class="calendar-date-navigation"><button data-calendar-step="-1" aria-label="${t('previous')}">‹</button><span>${date.slice(5)} - ${days.at(-1).slice(5)}</span><button data-calendar-step="1" aria-label="${t('next')}">›</button></div></th>${days.map(d=>`<th class="date-heading ${d===businessDate()?'business-day':d<businessDate()?'past-day':''} ${[5,6].includes(new Date(d+'T00:00:00Z').getUTCDay())?'weekend':''}"><span class="unassigned-count" title="${t('unassignedQueue')}">${queue.filter(o=>o.start<=d&&o.end>d).length}</span><span>${d===businessDate()?t('today'):d.slice(5).replace('-','/')+'('+weekday(d)+')'}</span></th>`).join('')}</tr>${displayAvailability?`<tr class="availability"><th class="type-cell"><button data-filter-toggle aria-haspopup="dialog">${t('filters')}${calendarRoomType==='all'?'':' ('+(Array.isArray(calendarRoomType)?calendarRoomType.length:1)+')'} ▽</button></th><th class="unit-cell"><button data-collapse-rooms aria-expanded="${!collapsed}">${t(collapsed?'openGroups':'closeGroups')} ${collapsed?'⌄':'⌃'}</button></th>${days.map(d=>{const full=`${t('available')}: ${t('room')} ${counts('room',d)} / ${t('bed')} ${counts('bed',d)} / ${t('suite')} ${counts('suite',d)}`;const kinds=['room','bed','suite'].filter(k=>visible.some(r=>r.productId===k));const shown=kinds.length===1?String(counts(kinds[0],d)):kinds.map(k=>t(k)+' '+counts(k,d)).join(' · ');return `<th class="availability-count" title="${escape(full)}" aria-label="${escape(full)}">${shown||'0'}</th>`;}).join('')}</tr>`:''}</thead><tbody>${rows}</tbody></table></div>${visible.length?'':`<p>${t('noMatchingResources')}</p>`}<details id="calendar-queue"><summary>${t('unassignedQueue')} (${queue.length})</summary><p class="muted">${t('holdExplanation')}</p><div class="calendar-queue">${queue.map(o=>`<button data-action="details" data-id="${escape(o.id)}">${escape(labelFor(o))} · ${o.start} → ${o.end} · ${t(o.productId)}</button>`).join('')||t('empty')}</div></details></section>`;
}

$('#content').addEventListener('change',e=>{
  if(e.target.id==='calendar-span')calendarSpan=Number(e.target.value);
  else if(e.target.id==='calendar-product')calendarProduct=e.target.value;
  else if(e.target.id==='calendar-room-group')calendarRoomGroup=e.target.value;
  else if(e.target.id==='calendar-room-type')calendarRoomType=e.target.value;
  else if(e.target.id==='calendar-gender')calendarGender=e.target.value;
  else if(e.target.id==='calendar-group')calendarGroup=e.target.value;
  else if(e.target.id==='calendar-search')calendarQuery=e.target.value;
  else if(e.target.id==='calendar-status')calendarStatus=e.target.value;
  else if(e.target.id==='calendar-source')calendarSource=e.target.value;
  else if(e.target.id==='calendar-date'){if(!e.target.value)return;calendarDate=e.target.value;}
  else return;
  render();
});
$('#content').addEventListener('click',e=>{
  const control=e.target.closest('[data-calendar-step]');if(!control)return;
  calendarDate=new Date(Date.parse(calendarDate+'T00:00:00Z')+Number(control.dataset.calendarStep)*calendarSpan*86400000).toISOString().slice(0,10);render();
});

Object.assign(words.zh,{handoverMethod:"交班方式",handoverByShift:"按班次",handoverByPerson:"按班次加人员",excludedFromAudit:"排除在夜审外",handleAuditAll:"处理全部",handleAuditNote:"仅更新住宿状态，无法分房的订单会跳过。",auditArrivalActions:"办理入住、取消或改到夜审日之后",auditDepartureActions:"办理退房或续住",nightAuditSettings:'夜审设置'});
Object.assign(words.en,{handoverMethod:"Handover method",handoverByShift:"By Shift",handoverByPerson:"By Shift + Person",excludedFromAudit:"Excluded from Audit",handleAuditAll:"Handle All",handleAuditNote:"Updates stay status only. Stays without a viable allocation are skipped.",auditArrivalActions:"Check in, cancel or move arrival after the audit day",auditDepartureActions:"Check out or extend the stay",nightAuditSettings:'Night audit settings'});
Object.assign(words.ms,{handoverMethod:"Kaedah serahan",handoverByShift:"Mengikut syif",handoverByPerson:"Mengikut syif dan orang",excludedFromAudit:"Dikecualikan daripada audit",handleAuditAll:"Kendalikan semua",handleAuditNote:"Kemas kini status sahaja. Langkau penginapan tanpa peruntukan yang tersedia.",auditArrivalActions:"Daftar masuk, batal atau pindah ketibaan selepas tarikh audit",auditDepartureActions:"Daftar keluar atau lanjutkan penginapan",nightAuditSettings:'Tetapan audit malam'});
let detailTab='details', detailId=null, settlePending=null;
function openDetail(id) {
  clearFlash();
  const o=state.orders.find(o=>o.id===id&&o.propertyId===propertyId);if(!o)return;
  if(detailId!==id){detailId=id;detailTab='details';}
  const f=folio(o),settlementBalance=isBoxed(o)&&o.status==='confirmed'?folio({...o,inventoryStatus:'reserved'}):f,finished=['checked_out','cancelled'].includes(o.status),resource=state.resources.find(r=>r.id===o.resourceId);
  const fields=()=>['email','phone','country','guestLanguage','channelOrderId'].map(name=>{const directory=name==='country'?countryOptions(lang):name==='guestLanguage'?languageOptions(lang):null;const listId='edit-'+name+'-directory';return `<label>${t(name)}<input name="${name}" value="${escape(o[name]||'')}" maxlength="${name==='email'?254:name==='channelOrderId'?100:name==='country'?80:40}" ${directory?'list="'+listId+'"':''}>${directory?'<datalist id="'+listId+'">'+directory.map(item=>'<option value="'+escape(item.value)+'" label="'+escape(item.label+' · '+item.english)+'"></option>').join('')+'</datalist>':''}</label>`;}).join('');
  const editForm=`<details class="edit-section"><summary>${t('edit')}</summary>${`<p class="muted" data-amend-pricing>${t('snapshotEdit')}</p>`}<form id="edit-form"><label>${t('guest')}<input name="guest" value="${escape(o.guest)}" maxlength="100" required></label><div class="form-row"><label>${t('arrival')}<input name="start" type="date" value="${o.start}" required></label><label>${t('departure')}<input name="end" type="date" value="${o.end}" required></label></div><div class="form-row"><label>${t('nightly')}<input name="nightly" type="number" step="0.01" min="0" max="1000000" value="${(o.nightly||0)/100}" required></label><label>${t('source')}<select name="source">${opts(channelChoices(o.source||'direct'),o.source||'direct')}</select></label></div><div class="guest-fields">${fields()}${(o.occupants||[]).map((p,i)=>`<label>${t('occupantName')} ${i+1}<input name="occupant_${i}" value="${escape(p.name)}" maxlength="100"></label>`).join('')}</div><label>${t('notes')}<textarea name="notes" maxlength="2048">${escape(o.notes||'')}</textarea></label><label>${t('channelNotes')}<textarea name="channelNotes" maxlength="2000">${escape(o.channelNotes||'')}</textarea></label><label>${t('specialColor')}<select name="color">${opts(['','peach','blue','green','violet'],o.color||'')}</select></label><button class="primary" ${!finished&&!o.folioClosed&&can('edit')?'':'disabled'}>${t('apply')}</button></form></details>`;
  const allocation=!finished&&!isBoxed(o)?roomAllocation(o):'';
  const basic=`<section><div class="panel-head"><h2>${escape(o.guest)}</h2><span class="badge">${t(o.source||'direct')} · ${t(o.status)} · ${t(inventoryState(o))}</span></div><dl class="guest-info">${['email','phone','country','guestLanguage'].map(name=>`<div><dt>${t(name)}</dt><dd>${escape(o[name]||'—')}</dd></div>`).join('')}<div><dt>${t('collection')}</dt><dd>${escape(t('collect_'+(o.collection||'hotel')))}</dd></div></dl>${tourismTaxLine(o)}<div class="folio-grid">${[['charge',f.charge],['paid',f.paid],['due',f.due],...(f.transferred?[['ar_post',f.transferred]]:[]),...(f.folioCredit?[['transfer_folio_credit',f.folioCredit]]:[]),['deposit',f.deposit]].map(([k,v])=>`<div><span>${t(k)}</span><strong>${currency(v)}</strong></div>`).join('')}</div><section class="stay-card"><h3>${t('stayInfo')}</h3><strong>${escape(resource?.label||t('unassigned'))}</strong><p>${o.start} → ${o.end} · ${o.hourly?o.hourly.hours+' h':f.nights+' '+t('nights')}</p><p>${o.hourly?'钟点房费（MYR）':t('nightly')}: ${currency(o.hourly?f.charge:o.nightly||0)} · ${t(o.status)}</p></section>${o.roomSegments?'<ul data-room-segments>'+o.roomSegments.map(p=>'<li>'+p.start+' → '+p.end+' · '+escape(state.resources.find(r=>r.id===p.resourceId)?.label||'—')+'</li>').join('')+'</ul>':''}${allocation}<h3>${t('channelNotes')}</h3><p class="text-block">${escape(o.channelNotes||'—')}</p><h3>${t('notes')}</h3><p class="text-block">${escape(o.notes||'—')}</p>${o.reservationId?`<button id="back-reservation">${t('backReservation')}</button><h3>${t('occupants')}</h3><p>${(o.occupants||[]).map(p=>escape(p.name||'—')+' · '+t(p.gender)).join(' / ')}</p><details><summary>${t('dailyRates')}</summary><div class="table-wrap"><table><tbody>${(o.nightlyRates||[]).map(r=>`<tr><td>${r.date}</td><td>${currency(r.amount)}</td></tr>`).join('')}</tbody></table></div></details><h3>${t('extraCharge')}</h3>${(o.extraCharges||[]).map(r=>`<p>${escape(r.name)} · ${r.quantity} × ${currency(r.unitAmount)} ${r.kind==='discount'?'−':'+'}</p>`).join('')}`:''}${editForm}<dl class="order-meta"><dt>ID</dt><dd>${escape(staffReportValue('orderId',o.id,state,lang))}</dd><dt>${t('createdAt')}</dt><dd>${escape(o.createdAt||'—')}</dd><dt>${t('createdBy')}</dt><dd>${escape(o.createdBy||'—')}</dd></dl></section>`;
  const closing='<section><h3>'+t(o.folioClosed?'folioClosed':f.due===0&&f.deposit===0?'folioReadyToClose':'folioOpen')+'</h3>'+ (o.folioClosed?'<form id="reopen-folio-form"><label>'+t('folioReopenReason')+'<input name="reason" required maxlength="500"></label><label><input name="confirmed" type="checkbox" required>'+t('reopenConfirm')+'</label><button '+(can('reopen_folio')?'':'disabled')+'>'+t('reopenFolio')+'</button></form>':'<form id="settle-form"><p>'+t('settleNote')+'</p><label><input name="confirmed" type="checkbox" required>'+t('settleConfirm')+'</label><button '+(can('settle')&&settlementBalance.due===0&&settlementBalance.deposit===0?'':'disabled')+'>'+t('settle')+'</button></form>')+'</section>';
  const bill=`${can('ar_post')&&can('ar_report_view')?arPostForm(state,o,{t,currency,totals:f}):''}${o.splitBills||(!o.folioClosed&&!o.folioTransfers?.length&&!isBoxed(o)&&can("settle_split"))?splitBillPanel(o,f):""}${o.splitBills?"":closing}<div class="folio-grid">${[['charge',f.charge],['paid',f.paid],['due',f.due],...(f.transferred?[['ar_post',f.transferred]]:[]),...(f.folioCredit?[['transfer_folio_credit',f.folioCredit]]:[]),['deposit',f.deposit]].map(([k,v])=>`<div><span>${t(k)}</span><strong>${currency(v)}</strong></div>`).join('')}</div><p class="muted">${t('billExplanation')}</p><form id="payment-form">${o.splitBills?`<label>${t("splitBill")}<select name="billId"><option value="">—</option>${o.splitBills.filter(b=>!b.closedBy).map(b=>`<option value="${escape(b.id)}">${escape(b.label)}</option>`).join("")}</select></label>`:""}<h3>${t('transactions')}</h3><p class="muted">${t('financialNote')}</p><div class="pay-lines"><div class="form-row pay-line"><label>${t('kind')}<select name="kind">${opts(['payment','refund','deposit_in','deposit_out'])}</select></label>${currencySelectFor()}<label>${t('amount')}<input name="amount" type="number" min="0.01" max="1000000" step="0.01" required><small class="fx-hint"></small></label><label>${t('method')}<select name="method" required>${paymentOptions()}${corporateOptionsFor()}</select></label><button type="button" class="pay-remove" data-pay-remove hidden aria-label="${escape(t('cancel'))}">×</button></div></div><button type="button" class="pay-add" data-pay-add ${can('payment')&&!o.folioClosed?'':'disabled'}>＋ ${escape({zh:'再加一笔',en:'Add another line',ms:'Tambah baris'}[lang]||'Add another line')}</button>${corporateSelectFor()}<label>${t('notes')}<input name="note" maxlength="500"></label><label>${t('reference')}<input name="reference" maxlength="100"></label><button class="primary" ${can('payment')&&!o.folioClosed?'':'disabled'}>${t('record')}</button></form><div class="table-wrap"><table><thead><tr>${['time','kind','amount','method','notes'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${(o.transactions||[]).map(p=>`<tr><td>${escape(p.at.slice(0,16))} UTC</td><td>${t(p.kind)}</td><td>${currency(p.amount)}${p.currency?`<small class="muted"> (${escape(p.currency)} ${(p.foreignAmount/100).toFixed(2)})</small>`:''}</td><td>${p.methodName?escape(p.methodName)+' <small class="muted">('+t(p.method)+')</small>':t(p.method)}</td><td>${escape(p.note||'')}<small>${escape(p.reference||'')}</small></td></tr>`).join('')}</tbody></table></div>`;
  const logs=needsHistory()?[]:associatedEvents(new Set([id]));
  const audit=`${renderFolioHistory(o,{t,currency})}<p class="muted">${t('auditLimit')}</p>${historyMessage()}<div class="table-wrap"><table><thead><tr><th>${t('time')}</th><th>${t('action')}</th><th>${t('createdBy')}</th></tr></thead><tbody data-stay-audit>${stayAuditRows(logs)}</tbody></table></div><h3>${t('inventoryHistory')}</h3><ul>${(o.inventoryHistory||[]).map(h=>`<li>${escape(h.at)} · ${t(h.action==='boxed'?'boxed':'reserved')} · ${escape(h.actor)} · ${escape(h.reason)}</li>`).join('')}</ul><h3>${t('assign')}</h3><ul>${(o.history||[]).map(h=>`<li>${escape(h.from||'—')} → ${escape(h.to)} · ${escape(h.at||'')}</li>`).join('')}</ul>`;
  const channel=`<h3>${t('channelInfo')}</h3><dl class="order-meta"><dt>${t('source')}</dt><dd>${escape(t(o.source||'direct'))}</dd><dt>${t('channelOrderId')}</dt><dd>${escape(o.channelOrderId||'—')}</dd></dl><p class="muted">${t('channelNotConnected')}</p><h3>${t('channelNotes')}</h3><p class="text-block">${escape(o.channelNotes||'—')}</p>`;
  let policyPreview='';try{const preview=previewCancellation(o,new Date().toISOString());policyPreview='<p>'+escape(rateLabel('订单政策快照','Booked policy snapshot','Polisi tempahan'))+': '+escape(o.cancellationPolicy?.kind||'manual')+' · '+(preview.fee===null?escape(rateLabel('人工核定费用','Manually confirm fee','Sahkan caj manual')):escape(currency(preview.fee)))+(preview.deadline?' · '+escape(preview.deadline):'')+'</p><p class="muted">'+escape(rateLabel('仅房费政策预览；附加消费需另核定，不会自动取消、收款或退款。','Room-fee policy preview only; confirm extras separately. No automatic cancellation, charge or refund.','Pratonton polisi caj bilik sahaja; semak caj tambahan berasingan. Tiada pembatalan atau bayaran automatik.'))+'</p>';}catch{policyPreview='<p>'+escape(rateLabel('政策预览不可用，请人工核定。','Policy preview unavailable; confirm manually.','Pratonton polisi tiada; sahkan manual.'))+'</p>';}
  const cancellation=o.status==='confirmed'&&!o.folioClosed?`<details><summary>${t('cancel')}</summary><form id="cancel-form">${policyPreview}<p class="muted">${t('cancelNote')}</p>${cancelRoomPicker(o)}<label>${t('reason')}<input name="reason" required maxlength="500"></label><label>${t('finalCharge')}<input name="finalCharge" type="number" min="0" max="1000000" step="0.01" required></label><button ${can('cancel')?'':'disabled'}>${t('cancel')}</button></form></details>`:'';
  const undo={checked_in:['undo_checkin','checkin'],checked_out:['undo_checkout','checkout'],cancelled:['restore_cancel','cancel']}[o.status];
  $('#detail-body').innerHTML=`<div class="detail-head"><div role="tablist" aria-label="${t('details')}">${[['details','details'],['bill','billInfo'],['audit','audit'],['channel','channelInfo']].map(([key,label])=>`<button role="tab" id="detail-tab-${key}" aria-selected="${key===detailTab}" aria-controls="detail-panel" data-detail-tab="${key}" tabindex="${key===detailTab?0:-1}">${t(label)}</button>`).join('')}</div><button id="detail-close" aria-label="${t('close')}">×</button></div><div id="detail-error" role="alert"></div><div class="detail-scroll" id="detail-panel" role="tabpanel" aria-labelledby="detail-tab-${detailTab}">${o.external?`<p class="external-mirror" data-external-mirror>${escape(rateLabel('来自 SmartOrder · 订单号 ','From SmartOrder · order ','Dari SmartOrder · pesanan ')+o.external.orderNum+(o.external.channel?' · '+o.external.channel:'')+' · '+(o.external.released?rateLabel('已转为 JOVIAN 本地订单','converted to a JOVIAN stay','kini tempahan JOVIAN'):rateLabel('改期、改价、取消请在 SmartOrder 操作；入住、退房、收款、同房型换房在这里办理','change dates, price or cancel in SmartOrder; check-in, check-out, payments and same-type room moves are done here','tukar tarikh/harga/batal di SmartOrder; daftar masuk, keluar dan bayaran di sini')))}${o.external.conflict?`<br><strong class="external-conflict">${escape(rateLabel('⚠ SmartOrder 显示这张单已取消，但客人已在 JOVIAN 办理入住，请核对后在 SmartOrder 处理','⚠ SmartOrder shows this cancelled, but the guest is checked in here. Check and fix it in SmartOrder','⚠ SmartOrder menunjukkan batal tetapi tetamu sudah daftar masuk'))}</strong>`:''}</p>`:''}${o.hourly?'<p data-hourly-stay>'+escape(o.hourly.usageDate+' '+o.hourly.startTime+' → '+o.hourly.endTime+' · '+o.hourly.hours+'h · ')+rateLabel('按小时段占库存和计费；不可在普通改期中重报价。','Whole day inventory protection, hourly pricing; no repricing in the ordinary date editor.','Perlindungan inventori sehari, harga jam; tiada harga semula dalam editor tarikh biasa.')+'</p>':''}${{details:basic,bill,audit,channel}[detailTab]}${detailTab==='details'?cancellation:''}</div><div class="detail-footer"><div class="detail-footer-secondary"><details class="detail-more"><summary>${t('moreActions')} ⌃</summary><div class="detail-more-menu">${undo?`<button data-stay-reversal="${undo[0]}" ${can(undo[1])?'':'disabled'}>${t(undo[0])}</button>`:''}${o.status==='confirmed'?`<button id="detail-box" ${can(isBoxed(o)?'restore_stays':'box_stays')&&!o.locked&&(isBoxed(o)||!o.folioClosed&&!o.splitBills&&!o.arMoves?.length&&!o.folioTransfers?.length)?'':'disabled'}>${t(isBoxed(o)?'restore_stays':'box_stays')}</button>`:''}<button data-internal-invoice="${escape(id)}">${parityLabel('invoice',lang)}</button><button data-issue-invoice="${escape(id)}">${rateLabel('开具发票','Issue invoice','Keluarkan invois')}</button><button data-reservation-history="${escape(id)}">${rateLabel('整单住宿与日志','Reservation stays and history','Penginapan dan sejarah tempahan')}</button><button data-stay-preview="scheduled">${t('scheduled')}</button><button id="print-order" data-stay-preview="print">${t('printCenter')}</button><button data-stay-smart-lock ${can('smart_lock_passcodes')?'':'disabled'}>${t('smartLockList')}</button><button data-stay-preview="self-checkin">${t('selfCheckinPreview')}</button></div></details><button data-detail-go="details">${t('editOrder')}</button></div><div class="detail-footer-primary">${o.status==='checked_in'?`<button data-detail-go="details">${t('extendStay')}</button>${button('checkout',id)}<button data-detail-go="bill">${t('cashier')}</button><button class="primary" data-settle-flow="${escape(id)}" ${can('checkout')?'':'disabled'}>${t('settleOrder')}</button>`:`<button data-detail-go="bill">${t(o.status==='checked_out'&&!o.folioClosed?'cashier':'billInfo')}</button>${!finished&&!isBoxed(o)?button(o.status==='confirmed'?'checkin':'checkout',id):''}${o.status==='checked_out'&&!o.folioClosed?`<button class="primary" data-settle-flow="${escape(id)}">${t('settleOrder')}</button>`:''}`}</div></div>`;
  $('#detail-close').onclick=()=>$('#detail-dialog').close();
  if(detailTab==='audit'&&needsHistory()){
    const target=$('#detail-panel [data-stay-audit]');
    loadHistory($('#detail-panel [data-history-status]'),{kind:'stay',orderId:id},items=>{target.innerHTML=stayAuditRows(items);});
  }
  const act=async command=>{try{await commit({...command,orderId:id});openDetail(id);autoPrintAfter(command.type,id);}catch(e){$('#detail-error').textContent=errorText(e);}};
  $('#detail-body').onclick=e=>{
    const tab=e.target.closest('[data-detail-tab]'),go=e.target.closest('[data-detail-go]'),action=e.target.closest('[data-action]');
    if(tab||go){detailTab=(tab||go).dataset[tab?'detailTab':'detailGo'];openDetail(id);if(tab)$(`#detail-tab-${detailTab}`).focus();else if(detailTab==='details')$('#edit-form')?.closest('details')?.setAttribute('open','');}
    const ttx=e.target.closest('[data-ttx]');if(ttx){const o=state.orders.find(x=>x.id===id);if(ttx.dataset.ttx==='exempt'){const box=ttx.closest('.ttx-line');if(!box.querySelector('form')){box.insertAdjacentHTML('beforeend',`<form class="ttx-form"><input name="reason" required maxlength="200" placeholder="${escape(rateLabel('豁免原因，例如 MyPR 持有人','Reason, e.g. MyPR holder','Sebab'))}"><button>${rateLabel('确认','Confirm','Sahkan')}</button></form>`);const tf=box.querySelector('form');tf.elements.reason.focus();tf.onsubmit=ev=>{ev.preventDefault();act({type:'tourism_tax_set',orderId:o.id,exempt:true,reason:tf.elements.reason.value});};}}else act({type:'tourism_tax_set',orderId:o.id,exempt:false});return;}
    const settleFlow=e.target.closest('[data-settle-flow]');if(settleFlow){const order=state.orders.find(x=>x.id===settleFlow.dataset.settleFlow),f=order&&folio(order);if(order?.status==='checked_in'&&f.due===0&&f.deposit===0)openCheckout(order.id,{thenSettle:true});else{settlePending=order?.status==='checked_in'?order.id:null;detailTab='bill';openDetail(id);$('#detail-error').textContent=order?.status==='checked_in'?t('settleCollectFirst'):'';$('#settle-form,#payment-form')?.scrollIntoView({block:'nearest'});}return;}
    if(action)act({type:action.dataset.action});
    const undoButton=e.target.closest('[data-stay-reversal]');
    if(undoButton&&!undoButton.disabled&&window.confirm(t(undoButton.dataset.stayReversal)+' — '+t('stayStateOnly')))act({type:undoButton.dataset.stayReversal});
    if(e.target.closest('[data-stay-smart-lock]')&&!e.target.closest('button').disabled)showStayLocks(id);
    const previewButton=e.target.closest('[data-stay-preview]');
    if(previewButton)showStayPreview(previewButton.dataset.stayPreview,'general',id);
  };
  $('#detail-panel').insertAdjacentHTML('beforeend',stayMorePanel({order:o,resource:state.resources.find(r=>r.propertyId===propertyId&&r.id===o.resourceId),lastClosed:nightAuditState().nightAudits.map(a=>a.businessDate).sort().at(-1),lang,escape,currency}));
  $('#detail-body').onkeydown=e=>{const tab=e.target.closest('[data-detail-tab]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const tabs=['details','bill','audit','channel'];detailTab=e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):tabs[(tabs.indexOf(detailTab)+(e.key==='ArrowRight'?1:3))%4];openDetail(id);$(`#detail-tab-${detailTab}`).focus();};
  if($('#detail-box'))$('#detail-box').onclick=()=>openBoxAction([id],isBoxed(o)?'restore_stays':'box_stays',()=>openDetail(id));
  if($('#back-reservation'))$('#back-reservation').onclick=()=>openReservation(o.reservationId);
  if($('#detail-assign'))bindRoomAllocation(o,act);
  if($('#edit-form'))$('#edit-form').onsubmit=e=>{e.preventDefault();try{const values=Object.fromEntries(new FormData(e.target));act({type:'edit',...values,nightly:toMinor(values.nightly),...(o.occupants?{occupants:o.occupants.map((p,i)=>({...p,name:values['occupant_'+i]}))}:{})});}catch(e){$('#detail-error').textContent=errorText(e);}};
  if($('#payment-form')){const pf=$('#payment-form'),lines=pf.querySelector('.pay-lines');pf.querySelector('[data-pay-add]').onclick=()=>{const first=lines.querySelector('.pay-line'),row=first.cloneNode(true);row.querySelector('[name=amount]').value='';row.querySelector('[data-pay-remove]').hidden=false;lines.append(row);row.querySelector('[name=amount]').focus();};lines.onclick=ev=>{const rm=ev.target.closest('[data-pay-remove]');if(rm&&lines.children.length>1)rm.closest('.pay-line').remove();syncCorp();};const syncFx=()=>pf.querySelectorAll('.pay-line').forEach(r=>{const cur=r.querySelector('[name=currency]')?.value||'MYR',hint=r.querySelector('.fx-hint'),fx=cur!=='MYR'?directoryEntries(state,propertyId,'cashierCurrency').find(c=>c.name===cur):null;if(!hint)return;const v=Number(r.querySelector('[name=amount]').value);hint.textContent=fx&&v>0?`≈ ${currency(convertToMyr(Math.round(v*100),fx.rateMicro))} · 1 ${cur} = ${(fx.rateMicro/1e6).toFixed(6).replace(/0+$/,'').replace(/\.$/,'')} MYR`:'';});pf.addEventListener('input',syncFx);pf.addEventListener('change',syncFx);const syncCorp=()=>{const pick=pf.querySelector('.corp-pick');if(pick)pick.hidden=![...pf.querySelectorAll('.pay-line [name=method]')].some(m=>m.value==='corporate');};pf.addEventListener('change',syncCorp);}
  // Reference cashier: several payment lines (e.g. part cash, part card) are recorded in one save, one ledger entry each.
  if($('#payment-form'))$('#payment-form').onsubmit=e=>{e.preventDefault();try{const form=e.target,common={note:form.elements.note.value,reference:form.elements.reference.value,...(form.elements.billId?{billId:form.elements.billId.value}:{})};const corpId=form.elements.corporateId?.value;const rows=[...form.querySelectorAll('.pay-line')].map(r=>{const picked=paymentMethodValue(r.querySelector('[name=method]').value),method=picked.method,cur=r.querySelector('[name=currency]')?.value||'MYR',typed=toMinor(r.querySelector('[name=amount]').value),fx=cur!=='MYR'?directoryEntries(state,propertyId,'cashierCurrency').find(c=>c.name===cur):null;return {kind:r.querySelector('[name=kind]').value,method,...(picked.methodId?{methodId:picked.methodId}:{}),amount:fx?convertToMyr(typed,fx.rateMicro):typed,...(fx?{currency:cur,foreignAmount:typed}:{}),...(method==='corporate'?{corporateId:corpId}:{})};});form.querySelector('button.primary').disabled=true;(async()=>{try{for(const row of rows)await commit({type:'payment',...common,...row,orderId:id});}catch(err){openDetail(id);$('#detail-error').textContent=errorText(err);return;}openDetail(id);})().then(()=>{if(settlePending!==id)return;const o2=state.orders.find(x=>x.id===id),f2=o2&&folio(o2);if(o2?.status==='checked_in'&&f2.due===0&&f2.deposit===0){settlePending=null;openCheckout(id,{thenSettle:true});}});}catch(e){$('#detail-error').textContent=errorText(e);}};
  if($('#toggle-lock'))$('#toggle-lock').onchange=async e=>{const input=e.target;input.disabled=true;await act({type:'lock',locked:input.checked});if(input.isConnected){input.checked=o.locked;input.disabled=false;}};
  if ($('#split-form')) {
    const form = $('#split-form');
    $('#split-add').onclick = () => {
      if (form.querySelectorAll('[data-split-row]').length < 20) $('#split-rows').insertAdjacentHTML('beforeend', splitBillRow());
    };
    form.onsubmit = e => {
      e.preventDefault();
      try {
        const bills = [...form.querySelectorAll('[data-split-row]')].map(row => ({
          label:row.querySelector('[name="label"]').value,
          charge:toMinor(row.querySelector('[name="charge"]').value),
          paid:toMinor(row.querySelector('[name="paid"]').value)
        }));
        act({type:'settle_split',bills});
      } catch (error) { $('#detail-error').textContent=errorText(error); }
    };
  }
  if ($('#split-lines-form')) {
    const form=$('#split-lines-form');
    const rows=$('#split-line-bills');
    const assignments=[...form.querySelectorAll('[data-split-line]')];
    const update=()=>{
      const bills=[...rows.children];
      for (const select of assignments) {
        const previous=select.value;
        select.innerHTML='<option value="">—</option>'+bills.map((row,index)=>
          '<option value="'+index+'">'+escape(row.querySelector('[name="label"]').value.trim()||t('splitBill')+' '+(index+1))+'</option>').join('');
        select.value=previous;
      }
      for (const [index,row] of bills.entries()) {
        const charge=assignments.filter(select=>select.value===String(index)).reduce((sum,select)=>sum+Number(select.dataset.amount),0);
        row.querySelector('output').textContent=currency(charge);
      }
    };
    rows.addEventListener('input',update);
    assignments.forEach(select=>select.onchange=update);
    $('#split-line-add').onclick=()=>{
      if(rows.children.length>=Math.min(20,assignments.length))return;
      rows.insertAdjacentHTML('beforeend',splitLineBillRow());
      update();
    };
    form.onsubmit=e=>{
      e.preventDefault();
      try {
        if (assignments.some(select=>select.value==='')) throw new Error('bill_total');
        const bills=[...rows.children].map((row,index)=>({
          label:row.querySelector('[name="label"]').value,
          paid:toMinor(row.querySelector('[name="paid"]').value),
          lineKeys:assignments.filter(select=>select.value===String(index)).map(select=>select.dataset.splitLine)
        }));
        act({type:'settle_split',mode:'lines',bills});
      } catch(error){$('#detail-error').textContent=errorText(error);}
    };
    update();
  }
  $('#detail-body').querySelectorAll('[data-split-command]').forEach(form => {
    form.onsubmit = e => {
      e.preventDefault();
      act({type:form.dataset.splitCommand,billId:form.dataset.billId,reason:new FormData(form).get('reason')});
    };
  });
  if ($('#ar-post-form')) $('#ar-post-form').onsubmit=e=>{
    e.preventDefault();
    act({type:'ar_post',...Object.fromEntries(new FormData(e.target))});
  };
  if($('#settle-form'))$('#settle-form').onsubmit=e=>{e.preventDefault();act({type:'settle'});};
  if($('#reopen-folio-form'))$('#reopen-folio-form').onsubmit=e=>{e.preventDefault();act({type:'reopen_folio',reason:new FormData(e.target).get('reason')});};
  if($('#cancel-form')){const cf=$('#cancel-form'),sum=cf.querySelector('[data-cancel-total]');const refresh=()=>{if(!sum)return;const picked=[...cf.querySelectorAll('[name=cancelRoom]:checked')];sum.textContent=currency(picked.reduce((n,x)=>n+Number(x.dataset.charge||0),0));cf.querySelector('[data-cancel-count]').textContent=String(picked.length);cf.querySelectorAll('.cancel-room').forEach(r=>r.classList.toggle('picked',r.querySelector('input').checked));};cf.addEventListener('change',ev=>{if(ev.target.matches('[data-cancel-all]'))cf.querySelectorAll('[name=cancelRoom]').forEach(x=>x.checked=ev.target.checked);refresh();});refresh();}
  // Reference behaviour: tick the rooms of one reservation to cancel together; the penalty is posted once, on the first ticked room.
  if($('#cancel-form'))$('#cancel-form').onsubmit=e=>{e.preventDefault();const form=e.target;const picked=[...form.querySelectorAll('[name=cancelRoom]:checked')].map(x=>x.value);const ids=form.querySelector('[name=cancelRoom]')?picked:[id];if(!ids.length){$('#detail-error').textContent=t('cancelPickRoom');return;}let penalty;try{penalty=toMinor(form.elements.finalCharge.value);}catch(err){$('#detail-error').textContent=errorText(err);return;}const reason=form.elements.reason.value;form.querySelector('button').disabled=true;(async()=>{try{for(const [i,orderId] of ids.entries())await commit({type:'cancel',orderId,reason,finalCharge:i===0?penalty:0});}catch(err){openDetail(id);$('#detail-error').textContent=errorText(err);return;}openDetail(id);})();};
  if(!$('#detail-dialog').open)$('#detail-dialog').showModal();
}
function renderRoomBoard(plan){
  const filters=boardQuery?.propertyId===propertyId?boardQuery:{from:businessDate(),to:businessDate()};
  const report=roomBoardReport({...filters,state,propertyId,plan,lang,t});
  const draw=(page=0)=>{
    boardPage=page;
    $('#content').innerHTML=roomBoardPage(report,filters,page,escape,t);
    const pane=$('[data-room-board]'),form=pane.querySelector('[data-board-query]');
    const more=pane.querySelector('[data-board-more]');
    more.onclick=()=>more.setAttribute('aria-expanded',String(more.getAttribute('aria-expanded')!=='true'));
    form.onsubmit=event=>{
      event.preventDefault();
      boardQuery={...Object.fromEntries(new FormData(form)),propertyId};
      boardPage=0;
      renderRoomBoard(plan);
    };
    form.oninput=form.onchange=()=>{
      pane.querySelector('[data-board-pending]').hidden=false;
      for(const button of pane.querySelectorAll('[data-board-csv],[data-board-preview],[data-board-prev],[data-board-next]'))button.disabled=true;
    };
    pane.querySelector('[data-board-reset]').onclick=()=>{boardQuery=null;boardPage=0;renderRoomBoard(plan);};
    const prev=pane.querySelector('[data-board-prev]'),next=pane.querySelector('[data-board-next]');
    if(prev)prev.onclick=()=>draw(page-1);
    if(next)next.onclick=()=>draw(page+1);
    pane.querySelector('[data-board-csv]').onclick=()=>parityDownload(roomBoardCsv(report),
      'jovian-room-status-'+report.from+'-'+report.to+'.csv','text/csv;charset=utf-8');
    pane.querySelector('[data-board-preview]').onclick=()=>openUtility('navOverview',
      roomBoardPreview(report,state.properties.find(p=>p.id===propertyId)?.name||propertyId,escape));
  };
  draw(Math.min(boardPage,Math.max(0,Math.ceil(report.rows.length/boardPageSize)-1)));
}

function openUtility(title,html){clearFlash();if(communications?.isBusy()||selfCheckinUI?.isBusy())throw Error('busy');delete $('#utility-dialog').dataset.communication;$('#utility-title').textContent=t(title);$('#utility-body').innerHTML=html;$('#utility-error').textContent='';if(!$('#utility-dialog').open)$('#utility-dialog').showModal();}
$('#utility-close').onclick=()=>{if($('#utility-dialog').dataset.communication){if(!leaveDialogs())$('#utility-error').textContent=t('busy');}else $('#utility-dialog').close();};
$('#utility-dialog').addEventListener('cancel',event=>{if($('#utility-dialog').dataset.communication){event.preventDefault();if(!leaveDialogs())$('#utility-error').textContent=t('busy');}});
$('#utility-dialog').addEventListener('close',()=>calendarInteractions?.reset());
$('#utility-dialog').addEventListener('close',()=>{if(!$('#utility-dialog').open)$('#utility-body [data-board-print]')?.remove();});
function openCalendarTypes(){
  const types=(state.roomTypes||[]).filter(r=>r.propertyId===propertyId&&!r.archived)
    .sort((a,b)=>a.sortOrder-b.sortOrder);
  const chosen=new Set([calendarRoomType].flat());
  openUtility(rateLabel('房型筛选','Filter room types','Tapis jenis bilik'),`
    <form data-calendar-types>
      <label class="check-label"><input type="checkbox" data-type-all>${t('selectAll')}</label>
      <div class="type-options">${types.map(r=>`<label class="check-label"><input type="checkbox" data-type-choice value="${escape(r.id)}"
        ${chosen.has('all')||chosen.has(r.id)?'checked':''}>${escape(typeName(r,lang,t(r.productId)+' · '+t(r.gender)))}</label>`).join('')||t('empty')}</div>
      <div class="actions"><button type="button" data-type-reset>${rateLabel('重置','Reset','Tetapkan semula')}</button>
      <button type="button" data-type-cancel>${t('cancel')}</button>
      <button type="submit" class="primary" data-type-apply>${rateLabel('确定','Apply','Gunakan')}</button></div>
    </form>`);
  const form=$('[data-calendar-types]'),all=form.querySelector('[data-type-all]');
  const items=[...form.querySelectorAll('[data-type-choice]')];
  const selected=()=>items.filter(item=>item.checked).map(item=>item.value);
  const sync=()=>{
    const count=selected().length;
    all.disabled=items.length===0;
    all.checked=count>0&&count===items.length;
    all.indeterminate=count>0&&count<items.length;
    form.querySelector('[data-type-apply]').disabled=count===0;
  };
  const toggle=value=>{items.forEach(item=>item.checked=value);sync();};
  form.onchange=event=>event.target===all?toggle(all.checked):sync();
  form.querySelector('[data-type-reset]').onclick=()=>toggle(true);
  form.querySelector('[data-type-cancel]').onclick=()=>$('#utility-dialog').close();
  form.onsubmit=event=>{
    event.preventDefault();
    const ids=selected();
    if(!ids.length)return;
    calendarRoomType=ids.length===items.length?'all':ids.length===1?ids[0]:ids;
    $('#utility-dialog').close();
    render();
  };
  sync();
}
document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.calendar-bulk[open]')){
    if(!menu.contains(event.target)||event.target.closest('button'))menu.open=false;
  }
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const menu=event.target.closest?.('.calendar-bulk[open]');
  if(menu){menu.open=false;menu.querySelector('summary').focus();}
});
$('#content').addEventListener('click',e=>{
  const toolbox=e.target.closest('[data-toolbox-toggle]');if(toolbox){const grid=$('#calendar-tool-grid'),open=grid.hidden;grid.hidden=!open;toolbox.setAttribute('aria-expanded',String(open));return;}
  if(e.target.closest('#calendar-tool-grid button')){const grid=$('#calendar-tool-grid');grid.hidden=true;$('[data-toolbox-toggle]')?.setAttribute('aria-expanded','false');}
  if(e.target.closest('[data-filter-toggle]')){openCalendarTypes();return;}
  if(e.target.closest('[data-collapse-rooms]')){calendarGroupsCollapsed=!calendarGroupsCollapsed;render();return;}
  const target=e.target.closest('[data-cal-tool]'),nav=e.target.closest('[data-cal-view]');
  if(nav){view=nav.dataset.calView;render();return;}
  if(!target)return;const tool=target.dataset.calTool;
  if(tool==='bundle'){openBundleBooking();return;}
  if(tool==='today-overview'){openTodayOverview();return;}
  if(tool==='share'){openAvailabilityShare();return;}
  if(tool==='box'){showOrderBox();return;}
  if(tool==='room-logs'){showRoomLogs();return;}
  if(tool==='smart-lock'){showSmartLock();return;}
  if(tool==='batch-print'){showBatchPrint();return;}
  if(tool==='quick'){$('#new').click();return;}
  if(tool==='queue'){$('#calendar-queue').open=true;$('#calendar-queue').scrollIntoView({block:'nearest'});return;}
  if(tool==='today'){calendarDate=calendarStartFor(businessDate());render();return;}
  if(tool==='reset'){calendarProduct='all';calendarGender='all';calendarRoomType='all';calendarRoomGroup='all';calendarQuery='';calendarStatus='all';calendarSource='all';render();return;}
  if(tool==='legend'){
    openUtility('legend',`<p>${t('legendExplanation')}</p><ul class="legend-list"><li><span class="legend-swatch confirmed"></span>${t('confirmed')}</li><li><span class="legend-swatch checked_in"></span>${t('checked_in')}</li><li><span class="legend-swatch provisional"></span>${t('provisional')}</li><li><span class="legend-swatch blocked"></span>${t('blocked')}</li><li>🔒 ${t('lockedLabel')}</li></ul><p>${t('holdExplanation')}</p><p>${t('colorExplanation')}</p>`);return;
  }
  if(tool==='display'){openCalendarDisplay();return;}
  if(tool==='bulk'){
    const op=target.dataset.bulkMode,scope=propertyId;
    const commands={dirty:'bulk_clean',clean:'bulk_clean',block:'bulk_block',unblock:'bulk_unblock'};
    if(!Object.hasOwn(commands,op))return;
    const type=commands[op],allowed=()=>scope===propertyId&&can(type);
    if(!allowed())return;
    const cleaning=type==='bulk_clean',resources=saleResources(state,scope);
    const requiredReason=op==='block'||(cleaning&&frontDeskRules(state,scope).cleaningNote);
    const period=cleaning?'':`<div class="form-row">
      <label>${rateLabel('开始日期','Start date','Tarikh mula')}<input type="date" name="start" value="${businessDate()}" required></label>
      <label>${rateLabel('结束日期','End date','Tarikh akhir')}<input type="date" name="end" value="${nextDay(businessDate())}" required></label>
    </div><p class="muted">${t('bulkDateExplanation')}</p>`;
    const blocking=op==='block'?`<label>${t('blockType')}<select name="blockType">${['out_of_service','maintenance','hold'].map(k=>`<option value="${k}">${t(k)}</option>`).join('')}</select></label><p class="muted">${t('blockPolicy')}</p>`:'';
    openUtility('batchOperations',`<form id="bulk-form" data-bulk-action="${op}">
      <div data-bulk-selection>
        <h3>${rateLabel('房间选择','Select rooms','Pilih bilik')}</h3>
        <label class="check-label"><input id="bulk-all" type="checkbox" ${resources.length?'':'disabled'}>${t('all')} <span data-bulk-count></span></label>
        <div class="bulk-resources">${resources.map(r=>`<label class="check-label"><input type="checkbox" name="resource" value="${escape(r.id)}">${escape(r.label)} · ${t(r.productId)} · ${t(r.cleaning)}</label>`).join('')}</div>
        ${resources.length?'':'<p class="muted">'+t('noMatchingResources')+'</p>'}
      </div>
      <p role="status" data-bulk-selected></p>
      <fieldset data-bulk-review hidden disabled>
        <legend>${t('confirmBulk')}</legend>
        <p data-bulk-summary></p>
        <p class="muted">${t('bulkExplanation')}</p>
        ${period}${blocking}
        <label>${t(cleaning?'notes':'reason')}${requiredReason?' *':''}<input name="reason" maxlength="200" ${requiredReason?'required pattern=".*\\S.*"':''}></label>
        <label class="check-label"><input type="checkbox" name="confirmed" required>${t('confirmBulk')}</label>
      </fieldset>
      <button type="button" data-bulk-cancel>${rateLabel('取消','Cancel','Batal')}</button>
      <button type="button" data-bulk-back hidden>${rateLabel('上一步','Back','Kembali')}</button>
      <button type="button" class="primary" data-bulk-next disabled>${rateLabel('下一步','Next','Seterusnya')}</button>
      <button type="submit" class="primary" data-bulk-apply hidden disabled>${t('apply')}</button>
    </form>`);
    $('#utility-title').textContent=target.textContent.trim();
    const form=$('#bulk-form'),all=$('#bulk-all'),checks=[...form.querySelectorAll('[name=resource]')];
    const review=form.querySelector('[data-bulk-review]'),selection=form.querySelector('[data-bulk-selection]');
    const back=form.querySelector('[data-bulk-back]'),next=form.querySelector('[data-bulk-next]'),apply=form.querySelector('[data-bulk-apply]');
    const cancel=form.querySelector('[data-bulk-cancel]'),confirmed=form.elements.confirmed;
    let submitting=false;
    const selected=()=>checks.filter(c=>c.checked);
    function update(){
      const count=selected().length,valid=count>0&&count<=100&&allowed()&&!submitting;
      all.checked=count>0&&count===checks.length;
      all.indeterminate=count>0&&!all.checked;
      form.querySelector('[data-bulk-count]').textContent=count+'/'+checks.length;
      form.querySelector('[data-bulk-selected]').textContent=rateLabel('已选'+count+'间房',count+' rooms selected',count+' bilik dipilih');
      $('#utility-error').textContent=count>100?rateLabel('每次最多选择 100 个房间或床位。','Select up to 100 units.','Pilih sehingga 100 unit.'):'';
      next.disabled=!valid;
      apply.disabled=!valid||review.hidden||!confirmed.checked;
    }
    function step(second){
      review.hidden=review.disabled=!second;
      back.hidden=apply.hidden=!second;
      selection.hidden=next.hidden=second;
      confirmed.checked=false;
      form.querySelector('[data-bulk-summary]').textContent=selected().map(c=>c.closest('label').textContent.trim()).join(' · ');
      update();
      (second?review.querySelector('input'):all).focus();
    }
    cancel.onclick=()=>$('#utility-dialog').close();
    next.onclick=()=>step(true);
    back.onclick=()=>step(false);
    form.onchange=event=>{
      if(event.target===all)checks.forEach(c=>{c.checked=all.checked;});
      if(event.target!==confirmed)confirmed.checked=false;
      update();
    };
    form.oninput=event=>{
      if(event.target!==confirmed&&review.contains(event.target)){confirmed.checked=false;update();}
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      if(submitting||review.hidden||!allowed()||!confirmed.checked||!form.reportValidity())return;
      const resourceIds=selected().map(c=>c.value);
      if(!resourceIds.length||resourceIds.length>100)return;
      const data=new FormData(form),reason=data.get('reason');
      const command=cleaning?{type,resourceIds,cleaning:op,note:reason}:
        {type,resourceIds,start:data.get('start'),end:data.get('end'),reason,...(op==='block'?{blockType:data.get('blockType')}:{})};
      submitting=review.disabled=true;
      apply.disabled=back.disabled=cancel.disabled=true;
      try{
        await commit(command);
        if(form.isConnected)$('#utility-dialog').close();
      }catch(err){
        submitting=review.disabled=false;
        back.disabled=cancel.disabled=confirmed.checked=false;
        if(form.isConnected){update();$('#utility-error').textContent=errorText(err);}
      }
    };
    update();
  }
});

// Calendar actions are delegated so changing dates does not discard bindings.
$('#content').addEventListener('click',e=>{
 if(e.target.closest('#export')){
   const rows=[['ID','Guest','Source','Arrival','Departure','Status','Resource','Charge_MYR','NetPaid_MYR','Due_MYR','Deposit_MYR'],...state.orders.filter(o=>o.propertyId===propertyId).map(o=>{const f=folio(o);return[o.id,o.guest,o.source||'direct',o.start,o.end,o.status,o.resourceId||'',f.charge/100,f.paid/100,f.due/100,f.deposit/100];})];
   const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=`JOVIAN-TEST-${propertyId}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
});

for(const [language,values] of Object.entries({
zh:{future_room_move:'在住客请在换房当日办理；未来换房请保留备注，到当日再确认清洁与实际搬房。',segmented_stay:'分段换房住宿暂不支持改期；请保留原日期，或在未夜审范围内先改为全程同房。',early_checkout:'提前退房请确认保留总房费或仅收已住晚数；至少保留一晚。',login:'登录 JOVIAN',username:'账号',password:'密码',loginButton:'登录',logout:'退出登录',refresh:'刷新共享数据',shared:'共享开发模式',sharedFooter:'测试数据库保存 · 未连接生产渠道或门锁',credentials:'账号或密码不正确。',forbidden:'没有此门店或操作的权限。',login_required:'会话已过期，请重新登录。',stale_revision:'其他操作员已更新数据，已刷新，请核对后重新操作。',inventory_conflict:'库存冲突：无法满足分区、同房或连续住宿要求。',rate_limited:'登录尝试过多，请15分钟后重试。',csrf:'会话校验失败，请重新登录。',connection:'服务连接失败，请检查服务后重试。',busy:'正在保存，请稍候。',emptyAccess:'账号未分配门店，请联系管理员。',signupDone:'注册成功，请登录试用账号：',signupDoneStore:'注册成功，请登录；你的门店代码是：',uncertain:'上次保存结果待确认，请保持原内容重试或核对记录，勿重复录入收付款。',date_range:'住宿或停用日期需有效，且每次不超过366晚。'},
en:{login:'Sign in to JOVIAN',username:'Username',password:'Password',loginButton:'Sign in',logout:'Sign out',refresh:'Refresh shared data',shared:'Shared development mode',sharedFooter:'Test database · No live channels or locks',credentials:'Invalid username or password.',forbidden:'Property or action not permitted.',login_required:'Session expired. Sign in again.',stale_revision:'Another operator updated this property. Refreshed; review and retry.',inventory_conflict:'Inventory constraints cannot be satisfied.',rate_limited:'Too many attempts. Retry in 15 minutes.',csrf:'Session check failed. Sign in again.',connection:'Connection failed. Check the server and retry.',busy:'Saving. Please wait.',emptyAccess:'No assigned property. Contact the administrator.',signupDone:'Signed up. Sign in with your trial account:',signupDoneStore:'Signed up. Sign in; your store code is:',uncertain:'Previous save is uncertain. Retry unchanged or verify records before recording another payment.',date_range:'Use valid dates, up to 366 nights per operation.'},
ms:{login:'Log masuk JOVIAN',username:'Nama pengguna',password:'Kata laluan',loginButton:'Log masuk',logout:'Log keluar',refresh:'Muat semula data kongsi',shared:'Mod pembangunan berkongsi',sharedFooter:'Pangkalan data ujian · Tiada saluran atau kunci sebenar',credentials:'Nama pengguna atau kata laluan salah.',forbidden:'Hartanah atau tindakan tidak dibenarkan.',login_required:'Sesi tamat. Log masuk semula.',stale_revision:'Data dikemas kini oleh staf lain. Semak dan cuba semula.',inventory_conflict:'Syarat inventori tidak dapat dipenuhi.',rate_limited:'Terlalu banyak cubaan. Cuba selepas 15 minit.',csrf:'Semakan sesi gagal. Log masuk semula.',connection:'Sambungan gagal. Semak pelayan dan cuba semula.',busy:'Sedang menyimpan. Sila tunggu.',emptyAccess:'Tiada hartanah ditetapkan. Hubungi pentadbir.',signupDone:'Berjaya daftar. Log masuk dengan akaun percubaan anda:',signupDoneStore:'Berjaya daftar. Log masuk; kod kedai anda:',uncertain:'Simpanan belum pasti. Cuba semula tanpa ubah atau semak rekod sebelum bayaran lain.',date_range:'Gunakan tarikh sah sehingga 366 malam setiap tindakan.'}
}))Object.assign(words[language],values);
Object.assign(words.zh,{oneTimeCode:'一次性验证码',mfa_required:'请输入验证器中的 6 位验证码。',mfa_invalid:'验证码无效，请输入最新的 6 位验证码。',mfa_unavailable:'暂时无法进行两步验证，请联系系统管理员。'});
Object.assign(words.en,{oneTimeCode:'One-time code',mfa_required:'Enter the 6-digit code from your authenticator app.',mfa_invalid:'Invalid code. Enter the latest 6-digit code.',mfa_unavailable:'Two-step verification is unavailable. Contact your system administrator.'});
Object.assign(words.ms,{oneTimeCode:'Kod sekali guna',mfa_required:'Masukkan kod 6 digit daripada aplikasi pengesah anda.',mfa_invalid:'Kod tidak sah. Masukkan kod 6 digit terkini.',mfa_unavailable:'Pengesahan dua langkah tidak tersedia. Hubungi pentadbir sistem anda.'});
const loginFields=$('#login-form').elements;
let challengedUsername=null;
function setLoginChallenge(username=null){
  challengedUsername=username;
  loginFields.otp.value='';
  loginFields.otp.disabled=$('#login-mfa').hidden=username===null;
  loginFields.otp.required=username!==null;
  delete $('#login-error').dataset.t;
  $('#login-error').textContent='';
}
function checkLoginAccount(){
  if(challengedUsername!==null&&loginFields.username.value!==challengedUsername)setLoginChallenge();
}
loginFields.username.addEventListener('input',checkLoginAccount);
loginFields.username.addEventListener('change',checkLoginAccount);
function showLogin(){
  document.body.classList.add('auth-pending');
  for(const el of $('#login-dialog').querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
  if(!$('#login-dialog').open)$('#login-dialog').showModal();
}
$('#login-language').onchange=e=>{lang=e.target.value;$('#language').value=lang;showLogin();};
$('#login-dialog').addEventListener('cancel',e=>e.preventDefault());
$('#login-form').onsubmit=async e=>{
  e.preventDefault();
  const button=$('#login-form button');
  if(button.disabled)return;
  checkLoginAccount();
  const {username,password,otp}=loginFields;
  if(!otp.disabled&&!otp.reportValidity())return;
  button.disabled=true;
  username.readOnly=password.readOnly=true;
  try{
    const request=backend.login(username.value,password.value,otp.disabled?undefined:otp.value);
    otp.value='';
    await request;
    setLoginChallenge();
    password.value='';
    await refreshShared();$('#login-dialog').close();document.body.classList.remove('auth-pending');$('#login-error').textContent='';showPropertyPicker();
  }catch(error){
    const challenge=error.status===401&&['mfa_required','mfa_invalid'].includes(error.message);
    setLoginChallenge(challenge?username.value:null);
    const key=Object.hasOwn(words[lang],error.message)?error.message:'connection';
    $('#login-error').dataset.t=key;
    $('#login-error').textContent=t(key);
    if(challenge)otp.focus();
  }finally{button.disabled=false;username.readOnly=password.readOnly=false;}
};
$('#refresh').onclick=async()=>{
  if(writing||!backend.user)return;
  try{if(await refreshShared())clearFlash();}
  catch(e){
    deskReadFailed=true;
    clearDeskOverlays();
    showReadFailure();
    $('#message').textContent=t('connection');
    if(e.status===401){backend.user=null;showLogin();}
  }
};
$('#logout').onclick=async()=>{if(!leaveDialogs()){$('#message').textContent=t('busy');return;}try{deskRead++;await backend.logout();setLoginChallenge();loginFields.password.value='';deskReadFailed=false;boardQuery=null;boardPage=0;resetHk();resetMealDesk();state=seed();memoDrafts.clear();composer.close();$('#detail-dialog').close();$('#order-dialog').close();$('#property-dialog').close();$('#utility-dialog').close();showLogin();}catch(e){$('#message').textContent=errorText(e);}};
for(const [language,values] of Object.entries({
 zh:{'':'使用默认色',all:'全部',tripcom:'Trip.com',previous:'上一段',next:'下一段',singleDay:'单日房态',quickOrder:'快速下单',orderBox:'待分房预订',displaySettings:'显示设置',legend:'图例说明',batchOperations:'批量清洁／开关房',viewStart:'日历开始日期',backToBusiness:'回到营业日期',calendarSearch:'姓名、邮箱、手机、订单号、备注',filters:'筛选',resetFilters:'重置筛选',salesGroup:'销售分组',dailyAvailable:'独立可售（房／床／整套）',sharedOccupied:'共用空间已占',noMatchingResources:'没有符合筛选的房间或床位。',holdExplanation:'未人工分配的订单已占用内部预留容量，以虚线显示；不是额外可售库存。',stayInfo:'住宿信息',nights:'晚',email:'邮箱',phone:'手机号码',country:'国家／地区',guestLanguage:'客人语言',channelOrderId:'渠道订单号（手工参考）',channelNotes:'渠道备注（手工记录）',specialColor:'订单特殊色',peach:'浅橙',blue:'玫瑰粉',green:'浅绿',violet:'浅紫',createdAt:'创建时间',createdBy:'操作员',lockRoom:'锁定房间',unlockRoom:'解锁房间',billInfo:'账单信息',channelInfo:'渠道信息',print:'打印当前标签',billExplanation:'住宿费用、净实收和押金分别核算。这里是测试收付记录，未连接银行或会计总账；取消不自动退款。',auditLimit:'本店此住宿项的可见操作，换房记录不代表按日期分段库存。',channelNotConnected:'尚未接通渠道。来源、渠道号和备注均为本系统记录，不表示已同步或收到OTA款项。',legendExplanation:'以下为JOVIAN当前图例；SmartOrder完整图例尚未验证。订单状态以文字和边框标识，底色可另行指定。',colorExplanation:'订单特殊色只用于标记，不改变入住、付款或库存状态。',windowDays:'显示天数',groupBy:'分组方式',physicalRoom:'物理房间',compactRows:'紧凑行高',bulkExplanation:'仅修改勾选的测试房床，整批成功或整批回退。存在在住客人时拒绝清洁变更及关房，不会挤掉已分配预订。',bulkDateExplanation:'日期区间只用于开关房；结束日期不包含在内。置脏净修改的是当前清洁状态。',markDirty:'置脏',closeRooms:'停用房床',openRooms:'开放所选日期',selectAll:'选择本店全部房床',confirmBulk:'确认执行所选测试操作',bulk_clean:'批量置脏净',bulk_block:'批量停用',bulk_unblock:'批量开放'},
 en:{'':'Default color',all:'All',tripcom:'Trip.com',previous:'Previous',next:'Next',singleDay:'Single day',quickOrder:'Quick reservation',orderBox:'Unassigned reservations',displaySettings:'Display settings',legend:'Legend',batchOperations:'Bulk cleaning / blocks',viewStart:'Calendar starts',backToBusiness:'Business date',calendarSearch:'Name, email, phone, reference or notes',filters:'Filters',resetFilters:'Reset filters',salesGroup:'Sales group',dailyAvailable:'Available individually (rooms / beds / suites)',sharedOccupied:'Shared space occupied',noMatchingResources:'No matching rooms or beds.',holdExplanation:'Unassigned reservations already consume internal capacity. Dashed holds are not extra availability.',stayInfo:'Accommodation',nights:'nights',email:'Email',phone:'Phone',country:'Country / region',guestLanguage:'Guest language',channelOrderId:'Channel reference (manual)',channelNotes:'Channel notes (manual)',specialColor:'Reservation color',peach:'Peach',blue:'Rose',green:'Green',violet:'Violet',createdAt:'Created',createdBy:'Operator',lockRoom:'Lock room',unlockRoom:'Unlock room',billInfo:'Billing',channelInfo:'Channel information',print:'Print current tab',billExplanation:'Accommodation, net payments and deposits are separate. Test records only; no banking or general ledger connection. Cancellation does not refund automatically.',auditLimit:'Visible operations for this stay at this property. Move logs do not represent dated allocation segments.',channelNotConnected:'No channel connection. Source, reference and notes are local records, not proof of synchronization or OTA settlement.',legendExplanation:'Current JOVIAN legend. SmartOrder’s full legend is unverified. Text and borders indicate state; the fill may be customized.',colorExplanation:'Custom color does not change occupancy, payment or inventory state.',windowDays:'Visible days',groupBy:'Group by',physicalRoom:'Physical room',compactRows:'Compact rows',bulkExplanation:'Selected test units only. All changes commit or roll back together. In-house units reject cleaning changes and blocks; fixed reservations are never displaced.',bulkDateExplanation:'Dates apply only to blocks / releases, excluding the end date. Cleaning changes the current state.',markDirty:'Mark dirty',closeRooms:'Block units',openRooms:'Release selected dates',selectAll:'Select all property units',confirmBulk:'Confirm selected test action',bulk_clean:'Bulk cleaning',bulk_block:'Bulk block',bulk_unblock:'Bulk release'},
 ms:{'':'Warna lalai',all:'Semua',tripcom:'Trip.com',previous:'Sebelumnya',next:'Seterusnya',singleDay:'Satu hari',quickOrder:'Tempahan pantas',orderBox:'Tempahan belum ditetapkan',displaySettings:'Tetapan paparan',legend:'Petunjuk',batchOperations:'Pembersihan / sekatan pukal',viewStart:'Mula kalendar',backToBusiness:'Tarikh operasi',calendarSearch:'Nama, e-mel, telefon, rujukan atau nota',filters:'Penapis',resetFilters:'Tetap semula penapis',salesGroup:'Kumpulan jualan',dailyAvailable:'Tersedia sendiri (bilik / katil / suite)',sharedOccupied:'Ruang kongsi diduduki',noMatchingResources:'Tiada bilik atau katil sepadan.',holdExplanation:'Tempahan belum ditetapkan telah menggunakan kapasiti dalaman. Pegangan putus bukan kapasiti tambahan.',stayInfo:'Maklumat penginapan',nights:'malam',email:'E-mel',phone:'Telefon',country:'Negara / wilayah',guestLanguage:'Bahasa tetamu',channelOrderId:'Rujukan saluran (manual)',channelNotes:'Nota saluran (manual)',specialColor:'Warna tempahan',peach:'Pic',blue:'Ros',green:'Hijau',violet:'Ungu',createdAt:'Dicipta',createdBy:'Pengendali',lockRoom:'Kunci bilik',unlockRoom:'Buka kunci bilik',billInfo:'Maklumat bil',channelInfo:'Maklumat saluran',print:'Cetak tab semasa',billExplanation:'Caj, bayaran bersih dan deposit diasingkan. Rekod ujian sahaja; tiada sambungan bank atau lejar am. Pembatalan tidak memulangkan wang secara automatik.',auditLimit:'Aktiviti penginapan ini yang boleh dilihat di premis ini. Log pindah bukan segmen penetapan bertarikh.',channelNotConnected:'Tiada sambungan saluran. Sumber, rujukan dan nota ialah rekod setempat, bukan bukti penyegerakan atau penyelesaian OTA.',legendExplanation:'Petunjuk JOVIAN semasa. Petunjuk penuh SmartOrder belum disahkan. Teks dan sempadan menunjukkan status; warna latar boleh diubah.',colorExplanation:'Warna khas tidak mengubah status penginapan, bayaran atau inventori.',windowDays:'Bilangan hari',groupBy:'Kumpul mengikut',physicalRoom:'Bilik fizikal',compactRows:'Baris padat',bulkExplanation:'Unit ujian dipilih sahaja. Semua perubahan berjaya atau dibatalkan bersama. Unit yang diduduki menolak perubahan pembersihan dan sekatan; tempahan tetap tidak dipindah.',bulkDateExplanation:'Tarikh hanya untuk sekatan / pelepasan, tidak termasuk tarikh akhir. Pembersihan mengubah keadaan semasa.',markDirty:'Tanda kotor',closeRooms:'Sekat unit',openRooms:'Buka tarikh dipilih',selectAll:'Pilih semua unit hartanah',confirmBulk:'Sahkan tindakan ujian dipilih',bulk_clean:'Pembersihan pukal',bulk_block:'Sekatan pukal',bulk_unblock:'Pelepasan pukal'}
}))Object.assign(words[language],values);
for(const language of Object.keys(words))Object.assign(words[language],catalogWords[language],calendarActionWords[language],communicationWords[language],checkinWords[language],nightAuditWords[language]);
Object.assign(words.zh,{salesAlternatives:'独立销售选项，整套与子房不可相加'});
Object.assign(words.en,{salesAlternatives:'Sales alternatives; suites share component capacity'});
Object.assign(words.ms,{salesAlternatives:'Pilihan jualan; suite berkongsi kapasiti komponen'});
bindCatalog({root:$('#content'),getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>lang,t,can,openUtility,commit,closeUtility:()=>$('#utility-dialog').close(),errorText,getUtility:()=>$('#utility-dialog')});
for(const language of Object.keys(words))Object.assign(words[language],{expedia:'Expedia',traveloka:'Traveloka',tiket:'Tiket.com',bookingengine:'Booking Engine',chinesesite:'Chinese Site',rednote:'RedNote',neppan:'NEPPAN',hostelworld:'HostelWorld',tujia:'TuJia',vrbo:'Vrbo',xiaozhu:'XiaoZhu',temairazu:'Temairazu',rakuten:'Rakuten Travel',klook:'Klook'},dashboardWords[language],reservationWords[language],{business:dashboardWords[language].businessSummary,cashflow:dashboardWords[language].cashflowSummary});
Object.assign(words.zh,{openBalances:'尚待分别结清的住宿项（房费和押金不能互抵）',reference:'交易参考号（手工）'});Object.assign(words.en,{openBalances:'Stays with unsettled balances; deposits do not offset room charges',reference:'Transaction reference (manual)'});Object.assign(words.ms,{openBalances:'Penginapan berbaki; deposit tidak menolak caj bilik',reference:'Rujukan transaksi (manual)'});
Object.assign(words.zh,{new:'＋ 新增订单',snapshotEdit:'保留日期沿用逐夜价，新增日期用表单每晚价。修改每晚价会重算未夜审的日期，已夜审房费、原收款和押金保留。'});Object.assign(words.en,{new:'+ New reservation',snapshotEdit:'Retained dates keep their rates and new dates use the form rate. Changing the rate reprices unaudited dates. Audited charges, receipts and deposits are retained.'});Object.assign(words.ms,{new:'+ Tempahan baharu',snapshotEdit:'Tarikh yang dikekalkan menggunakan kadar asal. Tarikh baharu menggunakan kadar borang. Perubahan kadar hanya mengira semula malam belum diaudit. Caj diaudit, terimaan dan deposit dikekalkan.'});
function openBoxAction(ids,action,onDone=showOrderBox) {
  const stays=ids.map(id=>state.orders.find(o=>o.id===id&&o.propertyId===propertyId));
  if(!ids.length||stays.some(o=>!o)){ $('#message').textContent=t('scope');return; }
  $('#detail-dialog').close();
  openUtility(action,`<form id="box-action-form"><p>${t('boxGuidance')}</p>${action==='box_stays'?`<p>${t('boxEntryRule')}</p>`:''}<div class="table-wrap"><table><thead><tr>${['guest','allocation','arrival','departure','charge','deposit'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${stays.map(o=>`<tr><td>${escape(o.guest)}</td><td>${escape(state.resources.find(r=>r.id===o.resourceId)?.label||t(isBoxed(o)?'boxed':'unassigned'))}</td><td>${o.start}</td><td>${o.end}</td><td>${currency(folio(o).charge)}</td><td>${currency(folio(o).deposit)}</td></tr>`).join('')}</tbody></table></div><label>${t('reason')}<textarea name="reason" required maxlength="200"></textarea></label>${action==='restore_stays'?`<label class="check-label"><input type="checkbox" name="autoAssign">${t('restoreAssign')}</label>`:''}<label class="check-label"><input type="checkbox" name="confirmed" required>${t('boxConfirm')}</label><button class="primary" ${can(action)?'':'disabled'}>${t(action)}</button></form>`);
  $('#box-action-form').onsubmit=async event=>{event.preventDefault();const form=event.target,controls=[...form.querySelectorAll('input,button,textarea')].map(node=>[node,node.disabled]);const command={type:action,orderIds:ids,reason:form.elements.reason.value,autoAssign:form.elements.autoAssign?.checked||false};controls.forEach(([node])=>node.disabled=true);try{await commit(command);$('#utility-dialog').close();onDone();}catch(error){$('#utility-error').textContent=errorText(error);}finally{controls.forEach(([node,disabled])=>node.disabled=disabled);}};
}

const stayWords={
 zh:{boxCurrent:'当前预订',boxHistory:'历史预订',boxMovedAt:'移入时间',boxOperator:'操作人',boxGuidance:'暂存箱中的预订实际未排房，不占库存，不计入营业统计和订单总额；已记录的收付款仍计入交易统计。可临时存放冲突、测试或预留订单，请同时维护房态。离店日前后都请在「当前预订」里核对。',boxEntryRule:'暂存后释放库存；已结账、已拆账、有应收或转移流水的住宿项不能移入。',lockStay:'锁房（限制换房）',undo_checkin:'撤销入住',undo_checkout:'撤销退房',restore_cancel:'恢复取消',stayStateOnly:'只变更住宿状态，不执行收退款或结账。',moveStay:'确认换房',roomDragHint:'点击预订查看详情。将已分房订单拖到另一房间的同一入住日可换房。'},
 en:{boxCurrent:'Current Reservations',boxHistory:'Historical Reservations',boxMovedAt:'Moved in at',boxOperator:'Operator',boxGuidance:'Reservations in the box are unassigned, do not use inventory, and are excluded from revenue and order totals. Recorded payments and refunds are still counted. Use the box for temporary conflicts, test or held reservations, and maintain the calendar. Check Current Reservations both before and after departure.',boxEntryRule:'Boxing releases inventory. Closed, split, receivable or credit-transfer stays cannot be moved in.',lockStay:'Lock room assignment',undo_checkin:'Undo check-in',undo_checkout:'Undo check-out',restore_cancel:'Restore cancellation',stayStateOnly:'Changes the stay status only. No payments, refunds or settlement.',moveStay:'Confirm room move',roomDragHint:'Click a booking for details. To change rooms, drag an assigned stay to its arrival date in another room.'},
 ms:{boxCurrent:'Tempahan semasa',boxHistory:'Sejarah tempahan',boxMovedAt:'Masa dimasukkan',boxOperator:'Petugas',boxGuidance:'Tempahan dalam kotak tidak diperuntukkan bilik, tidak menggunakan inventori dan tidak dikira dalam hasil atau jumlah tempahan. Bayaran dan bayaran balik yang direkodkan tetap dikira. Gunakan kotak untuk konflik sementara, ujian atau tempahan ditahan dan kemas kini kalendar. Semak tempahan semasa sebelum dan selepas berlepas.',boxEntryRule:'Memasukkan tempahan melepaskan inventori. Bil ditutup, bil berpecah, akaun belum terima atau pindahan kredit tidak dibenarkan.',lockStay:'Kunci peruntukan bilik',undo_checkin:'Batal daftar masuk',undo_checkout:'Batal daftar keluar',restore_cancel:'Pulihkan tempahan dibatalkan',stayStateOnly:'Hanya status penginapan berubah. Tiada bayaran, bayaran balik atau penyelesaian.',moveStay:'Sahkan pertukaran bilik',roomDragHint:'Klik tempahan untuk butiran. Seret tempahan yang diperuntukkan ke tarikh ketibaan di bilik lain untuk menukar bilik.'}
};
for(const [locale,labels] of Object.entries(stayWords))Object.assign(words[locale],labels);
function showOrderBox(tab='current',filters={}) {
  const field=(name,label,type)=>`<label>${t(label)}<input name="${name}" type="${type}" value="${escape(filters[name]||'')}"></label>`;
  const types=state.roomTypes.filter(r=>r.propertyId===propertyId);
  openUtility('boxTitle',`<section data-reservation-box><p>${t('boxGuidance')}</p><div role="tablist">${['current','history'].map(key=>`<button type="button" role="tab" data-box-tab="${key}" aria-selected="${key===tab}">${t(key==='current'?'boxCurrent':'boxHistory')}</button>`).join('')}</div><div id="box-filters" class="order-filters">${field('query','search','search')}${field('start','arrival','date')}${field('end','departure','date')}<label>${t('roomType')}<select name="roomType"><option value="">${t('all')}</option>${types.map(r=>`<option value="${escape(r.id)}" ${r.id===filters.roomType?'selected':''}>${escape(typeName(r,lang,r.id))}</option>`).join('')}</select></label><label>${t('source')}<select name="source">${opts(['all',...sourceValues],filters.source||'all')}</select></label></div><form id="box-selection-form"></form></section>`);
  const form=$('#box-selection-form');
  const renderRows=()=>{
    const query=(filters.query||'').trim().toLowerCase();
    const rows=state.orders.flatMap(o=>{
      if(o.propertyId!==propertyId)return [];
      const current=o.status==='confirmed'&&isBoxed(o);
      const h=(o.inventoryHistory||[]).findLast(row=>row.action==='boxed');
      if(tab==='current'?!current:current||!h&&!isBoxed(o))return [];
      if(filters.start&&o.start!==filters.start||filters.end&&o.end!==filters.end||filters.roomType&&o.roomTypeId!==filters.roomType||filters.source&&filters.source!=='all'&&(o.source||'direct')!==filters.source)return [];
      const parent=state.reservations?.find(r=>r.id===o.reservationId&&r.propertyId===propertyId);
      if(query&&![o.guest,o.phone,o.id,o.reservationId,parent?.guest,parent?.phone].some(value=>String(value||'').toLowerCase().includes(query)))return [];
      const no=escape(o.reservationId||o.id),id=escape(o.id);
      return [`<article class="stay-card" data-box-stay="${id}"><strong>${escape(o.guest)}</strong><p>${t('reservationNo')}: ${no} · ${t(o.status)}</p><p>${o.start} → ${o.end} · ${escape(typeName(types.find(r=>r.id===o.roomTypeId),lang,t(o.productId)))} · ${t(o.source||'direct')}</p><p>${t('boxMovedAt')}: ${escape(h?.at||'—')} · ${t('boxOperator')}: ${escape(h?.actor||'—')}</p><div class="actions"><button type="button" data-open-stay="${id}">${t('details')}</button>${current?`<label class="check-label"><input name="orderId" type="checkbox" value="${id}" aria-label="${escape(o.guest+' '+o.start)}" ${can('restore_stays')?'':'disabled'}>${t('selection')}</label><button type="button" data-box-restore="${id}" ${can('restore_stays')?'':'disabled'}>${t('restore_stays')}</button><button type="button" data-box-cancel="${id}" ${can('cancel')&&!o.folioClosed?'':'disabled'}>${t('cancel')}</button>`:''}</div></article>`];
    });
    form.innerHTML=rows.join('')+(rows.length&&tab==='current'?`<button class="primary" ${can('restore_stays')?'':'disabled'}>${t('restore_stays')}</button>`:!rows.length?`<p>${t('boxEmpty')}</p>`:'');
  };
  renderRows();
  const filter=e=>{if(e.target.name){filters[e.target.name]=e.target.value;renderRows();}};
  $('#box-filters').oninput=filter;$('#box-filters').onchange=filter;
  document.querySelectorAll('[data-box-tab]').forEach(b=>b.onclick=()=>showOrderBox(b.dataset.boxTab,filters));
  const restore=ids=>openBoxAction(ids,'restore_stays',()=>showOrderBox(tab,filters));
  form.onsubmit=event=>{event.preventDefault();const ids=new FormData(form).getAll('orderId');if(!ids.length){$('#utility-error').textContent=t('input');return;}restore(ids);};
  form.onclick=e=>{
    const move=e.target.closest('[data-box-restore]'),cancel=e.target.closest('[data-box-cancel]');
    if(move)restore([move.dataset.boxRestore]);
    if(cancel){$('#utility-dialog').close();detailTab='details';openDetail(cancel.dataset.boxCancel);$('#cancel-form')?.closest('details')?.setAttribute('open','');}
  };
}

let draggedStay=null;
$('#content').addEventListener('dragstart',e=>{
  const source=e.target.closest('[data-stay-drag]');
  if(!source||!e.dataTransfer)return;
  draggedStay=source.dataset.id;e.dataTransfer.setData('text/plain',draggedStay);e.dataTransfer.effectAllowed='move';
});
$('#content').addEventListener('dragend',()=>{draggedStay=null;});
function roomDrop(e){
  const cell=e.target.closest('[data-cell]');
  const stay=state.orders.find(o=>o.id===draggedStay&&o.propertyId===propertyId);
  if(!cell||!stay||stay.roomSegments?.length>1||stay.locked||!can('assign')||stay.start!==cell.dataset.day||stay.resourceId===cell.dataset.cell)return null;
  const room=saleResources(state,propertyId).find(r=>r.id===cell.dataset.cell&&r.productId===stay.productId&&(!stay.roomTypeId||r.roomTypeId===stay.roomTypeId));
  return room?{stay,room,date:cell.dataset.day}:null;
}
$('#content').addEventListener('dragover',e=>{if(roomDrop(e)){e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move';}});
$('#content').addEventListener('drop',e=>{
  const target=roomDrop(e);draggedStay=null;if(!target)return;
  e.preventDefault();
  const {stay,room,date}=target;
  const command={type:'assign',orderId:stay.id,resourceId:room.id,dragDate:date};
  const heading=`<p>${escape(stayDisplayName(stay,showOccupant))} · ${escape(room.label)} · ${escape(date)} → ${escape(stay.end)}</p>`;
  // Validate the full range without retaining the preview state. Commit rechecks
  // permissions, audit boundary, occupancy and shared revision on the server.
  const scope=propertyId;
  try{
    apply(state,{...command,propertyId,id:'room-drag-preview',date:businessDate(),at:new Date().toISOString()});
  }catch(error){
    openUtility('moveStay',heading);
    $('#utility-error').textContent=errorText(error);
    return;
  }
  openUtility('moveStay',heading+`<button class="primary" id="confirm-room-drag">${t('moveStay')}</button>`);
  $('#confirm-room-drag').onclick=async e=>{
    if(scope!==propertyId)return $('#utility-dialog').close();
    const button=e.target;button.disabled=true;
    try{await commit(command);$('#utility-dialog').close();}
    catch(error){$('#utility-error').textContent=errorText(error);button.disabled=false;}
  };
});

const referenceTools={
 zh:{referenceNoData:'暂无数据',roomLogs:'房态日志',smartLockList:'智能锁列表',privateDoor:'客房锁',commonDoor:'公共门',lockSearch:'搜索房型、房号、锁名或锁 ID',lockSetup:'使用前需在设置中配置锁信息。此门店尚未开通智能锁。',batchPrint:'批量打印',dateKind:'日期类型',registrationCount:'可打印内部登记卡数量',scheduled:'计划任务',scheduledTask:'计划任务',printCenter:'打印中心',printGeneral:'常规',registrationCard:'登记卡',printSetup:'请先完成基础设置。',setup:'设置',selfCheckinPreview:'自助入住',generateCode:'生成代码',confirmPreview:'确认',previewOnly:'仅预览',roomNo:'房号',roomTypeName:'房型名称',operationTime:'操作时间',startTime:'开始时间',endTime:'结束时间',operation:'操作内容',logDate:'操作日期',roomLogLimit:'显示当前可见的门店操作记录。未记录的历史字段显示为空。',log_blocked:'关房',log_open:'开房',log_clean:'置净',log_dirty:'置脏',log_out_of_service:'停用'},
 en:{referenceNoData:'No Data',roomLogs:'Room Status Logs',smartLockList:'Smart Lock',privateDoor:'Private Door',commonDoor:'Common Door',lockSearch:'Search room type, room number, lock name or lock ID',lockSetup:'Configure lock information in Settings before use. Smart locks are unavailable for this property.',batchPrint:'Batch Print',dateKind:'Date type',registrationCount:'Printable internal registration cards',scheduled:'Scheduled',scheduledTask:'Scheduled Task',printCenter:'Print Center',printGeneral:'General',registrationCard:'Registration Card',printSetup:'Complete the basic setup first.',setup:'Set up',selfCheckinPreview:'Self Check-in',generateCode:'Generate Code',confirmPreview:'Confirm',previewOnly:'Preview only',roomNo:'Room number',roomTypeName:'Room type name',operationTime:'Operation time',startTime:'Start time',endTime:'End time',operation:'Operation',logDate:'Operation date',roomLogLimit:'Shows visible property activity. Unrecorded historical fields are blank.',log_blocked:'Blocked',log_open:'Open Room',log_clean:'Clean Room',log_dirty:'Dirty Room',log_out_of_service:'Out of Service'},
 ms:{referenceNoData:'Tiada Data',roomLogs:'Log Status Bilik',smartLockList:'Kunci Pintar',privateDoor:'Pintu Bilik',commonDoor:'Pintu Bersama',lockSearch:'Cari jenis bilik, nombor bilik, nama kunci atau ID kunci',lockSetup:'Tetapkan maklumat kunci dalam Tetapan sebelum digunakan. Kunci pintar belum tersedia di hartanah ini.',batchPrint:'Cetak Pukal',dateKind:'Jenis tarikh',registrationCount:'Bilangan kad pendaftaran dalaman untuk dicetak',scheduled:'Berjadual',scheduledTask:'Tugas Berjadual',printCenter:'Pusat Cetakan',printGeneral:'Umum',registrationCard:'Kad Pendaftaran',printSetup:'Lengkapkan persediaan asas dahulu.',setup:'Sediakan',selfCheckinPreview:'Daftar Masuk Kendiri',generateCode:'Jana Kod',confirmPreview:'Sahkan',previewOnly:'Pratonton sahaja',roomNo:'Nombor bilik',roomTypeName:'Nama jenis bilik',operationTime:'Masa operasi',startTime:'Masa mula',endTime:'Masa tamat',operation:'Tindakan',logDate:'Tarikh tindakan',roomLogLimit:'Menunjukkan aktiviti hartanah yang boleh dilihat. Medan sejarah yang tidak direkodkan kosong.',log_blocked:'Disekat',log_open:'Buka Bilik',log_clean:'Bilik Bersih',log_dirty:'Bilik Kotor',log_out_of_service:'Tidak Beroperasi'}
};
for(const [locale,labels] of Object.entries(referenceTools))Object.assign(words[locale],labels);

function roomStatusRows(events){
  const resources=state.resources.filter(r=>r.propertyId===propertyId);
  return events.filter(event=>event.propertyId===propertyId).flatMap(event=>{
    let rows=event.roomStatusRows;
    if(!rows){
      const type=event.type;
      const cleaning=type==='clean'?'clean':type==='bulk_clean'?event.cleaning:null;
      const opening=type==='unblock'||type==='bulk_unblock';
      const blocks=opening?event.blockChange?.before:event.blockChange?.after;
      const ids=event.resourceIds||(event.resourceId?[event.resourceId]:[]);
      if(['clean','dirty'].includes(cleaning))rows=ids.map(resourceId=>({resourceId,action:cleaning}));
      else if(['block','bulk_block','unblock','bulk_unblock'].includes(type)){
        if(blocks?.length)rows=blocks.flatMap(block=>{
          const matched=resources.filter(r=>(!ids.length||ids.includes(r.id))&&r.atoms.some(a=>block.atoms.includes(a)));
          const start=opening&&event.start?[event.start,block.start].sort().at(-1):block.start;
          const end=opening&&event.end?[event.end,block.end].sort()[0]:block.end;
          if(start&&end&&start>=end)return [];
          const fields={action:opening?'open':blockType(block)==='out_of_service'?'out_of_service':'blocked',start,end,note:opening?null:block.reason};
          return matched.length?matched.map(r=>({...fields,resourceId:r.id})):[fields];
        });
        else rows=(ids.length?ids:[null]).map(resourceId=>({resourceId,action:opening?'open':'blocked',start:event.start,end:event.end}));
      }else return [];
    }
    return rows.map(row=>{
      const resource=resources.find(r=>r.id===row.resourceId);
      const roomType=state.roomTypes.find(r=>r.propertyId===propertyId&&r.id===(row.roomTypeId||resource?.roomTypeId));
      return {...row,roomLabel:row.roomLabel||resource?.label,roomTypeName:row.roomTypeNames?.[lang]||typeName(roomType,lang,'—'),actor:event.actor,at:event.at};
    });
  });
}

function showRoomLogs(){
  const filters=[['room','roomNo'],['action','operation'],['operator','createdBy']];
  const actions=['blocked','open','clean','dirty','out_of_service'];
  const headings=['roomTypeName','roomNo','operation','startTime','endTime','notes','createdBy','operationTime'];
  openUtility('roomLogs',`<section data-room-status-logs><p>${t('roomLogLimit')}</p><div class="order-filters"><label>${t('logDate')}<input name="date" type="date"></label>${filters.map(([name,label])=>`<label>${t(label)}<select name="${name}"></select></label>`).join('')}</div><div class="table-wrap"><table><thead><tr>${headings.map(key=>`<th>${t(key)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>${historyMessage()}</section>`);
  const panel=$('[data-room-status-logs]');
  const field=name=>panel.querySelector('[name="'+name+'"]');
  const dateFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur'});
  const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const clock=at=>at&&Number.isFinite(Date.parse(at))?dateFormatter.format(new Date(at))+' '+stamp.format(new Date(at)):'—';
  let rows=[],key=null;
  const draw=()=>{
    const date=field('date').value;
    const visible=rows.filter(row=>!filters.some(([name])=>field(name).value&&field(name).value!==row[{room:'roomLabel',operator:'actor',action:'action'}[name]])&&
      (!date||clock(row.at).slice(0,10)===date));
    panel.querySelector('tbody').innerHTML=visible.map(row=>`<tr>${[row.roomTypeName,row.roomLabel,t('log_'+row.action),row.start,row.end,row.note,row.actor,clock(row.at)].map(value=>`<td>${escape(value||'—')}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="8">${t('empty')}</td></tr>`;
  };
  const show=events=>{
    rows=roomStatusRows(events);
    const values={room:rows.map(r=>r.roomLabel),operator:rows.map(r=>r.actor),action:actions};
    for(const [name] of filters){
      const select=field(name),picked=select.value;
      const available=[...new Set([...values[name],picked].filter(Boolean))];
      if(name!=='action')available.sort();
      select.innerHTML=`<option value="">${t('all')}</option>`+available.map(value=>`<option value="${escape(value)}">${escape(name==='action'?t('log_'+value):value)}</option>`).join('');
      select.value=picked;
    }
    draw();
  };
  const update=()=>{
    const date=field('date').value;
    const manual=!date&&!filters.some(([name])=>field(name).value);
    const next=date|| (manual?'recent':'filtered');
    if(!needsHistory()||next===key){draw();return;}
    key=next;
    panel.querySelector('tbody').innerHTML='';
    loadHistory(panel.querySelector('[data-history-status]'),{kind:'roomStatus',...(date?{from:date,to:date}:{})},show,{manual});
  };
  panel.oninput=panel.onchange=update;
  show(needsHistory()?[]:state.audit);
  if(needsHistory())update();
}

const lockWords={
 zh:{integration:'集成',accounts:'账户',locks:'锁具',setting:'设置',keyCard:'房卡',test:'合成测试：锁未到货，不会下发到真锁；测试密码未发送至实体门锁。',pending:'等待官方 API 或测试账户；不能连接或存储厂商密码。',connect:'建立 TTLock 测试连接（无需厂商密码）',connected:'仅本地测试连接',add:'添加合成锁',editLock:'编辑合成锁',kind:'门锁类型',name:'锁名',linked:'关联房间 / 房型',brand:'品牌',id:'测试锁 ID',gateway:'合成网关 / Wi-Fi',status:'合成状态',online:'测试在线',offline:'测试离线',actions:'操作',edit:'编辑',remove:'删除绑定',save:'保存',cancel:'取消',auto:'自动生成测试密码',before:'入住前（小时）',after:'退房后（小时）',lead:'提前生成（天，0–3）',length:'TTLock 密码长度（4–9 位）',automatic:'自动（6 位）',generate:'生成 / 添加测试密码',remote:'远程开锁',revoke:'撤销测试密码',code:'测试密码（仅屏幕展示）',valid:'有效时间（马来西亚）',warning:'接入真实厂商后，手动修改前须确认网关与锁在线；本页没有核验硬件。',noUnlock:'测试模式拒绝远程开锁；不会打开实体门。',cardHelp:'仅房卡设置结构与帮助。未连接本地发卡器或 Room Key Assistant，不能发卡、读卡或注销卡。提前发房卡规则是独立业务设置，不是智能锁密码；锁房仅锁定分配。',shared:'密码需共享服务及加密密钥；静态演示不生成密码。',unavailable:'住宿不可生成测试密码（需已分房、未暂存且尚未离店）。'},
 en:{integration:'Integration',accounts:'Accounts',locks:'Locks',setting:'Setting',keyCard:'Key Card',test:'Synthetic test: hardware has not arrived. Test passcodes are not sent to a physical lock.',pending:'Waiting for an official API or test account. Vendor passwords cannot be accepted or stored.',connect:'Create TTLock test connection (no vendor password)',connected:'Local test connection only',add:'Add synthetic lock',editLock:'Edit synthetic lock',kind:'Door type',name:'Lock name',linked:'Linked rooms / room types',brand:'Brand',id:'Test lock ID',gateway:'Synthetic gateway / Wi-Fi',status:'Synthetic status',online:'Test online',offline:'Test offline',actions:'Actions',edit:'Edit',remove:'Remove binding',save:'Save',cancel:'Cancel',auto:'Automatically generate test passcodes',before:'Hours before check-in',after:'Hours after check-out',lead:'Pre-generation days (0–3)',length:'TTLock passcode length (4–9 digits)',automatic:'Auto (6 digits)',generate:'Generate / add test passcodes',remote:'Remote Unlock',revoke:'Revoke test passcode',code:'Test passcode (screen only)',valid:'Validity (Malaysia)',warning:'A future live vendor needs gateway and lock online before manual changes. Hardware has not been checked here.',noUnlock:'Test mode refuses remote unlock. No physical door will open.',cardHelp:'Key card page structure and help only. No local encoder or Room Key Assistant is connected. No issue, read or cancel card operations. Advance key card issuance is a separate business rule, not a smart lock passcode; Lock Room only protects allocation.',shared:'Passcodes require the shared service and encryption key. Static demo does not generate codes.',unavailable:'Stay unavailable for test passcodes (must be assigned, unboxed and not departed).'},
 ms:{integration:'Integrasi',accounts:'Akaun',locks:'Kunci',setting:'Tetapan',keyCard:'Kad Kunci',test:'Ujian sintetik: perkakasan belum tiba. Kod ujian tidak dihantar ke kunci fizikal.',pending:'Menunggu API rasmi atau akaun ujian. Kata laluan vendor tidak diterima atau disimpan.',connect:'Cipta sambungan ujian TTLock (tanpa kata laluan vendor)',connected:'Sambungan ujian setempat sahaja',add:'Tambah kunci sintetik',editLock:'Edit kunci sintetik',kind:'Jenis pintu',name:'Nama kunci',linked:'Bilik / jenis bilik dipautkan',brand:'Jenama',id:'ID kunci ujian',gateway:'Get laluan / Wi-Fi sintetik',status:'Status sintetik',online:'Ujian dalam talian',offline:'Ujian luar talian',actions:'Tindakan',edit:'Edit',remove:'Padam pautan',save:'Simpan',cancel:'Batal',auto:'Jana kod ujian secara automatik',before:'Jam sebelum daftar masuk',after:'Jam selepas daftar keluar',lead:'Hari penjanaan awal (0–3)',length:'Panjang kod TTLock (4–9 digit)',automatic:'Auto (6 digit)',generate:'Jana / tambah kod ujian',remote:'Buka Kunci Jarak Jauh',revoke:'Batalkan kod ujian',code:'Kod ujian (paparan sahaja)',valid:'Tempoh sah (Malaysia)',warning:'Vendor sebenar kelak memerlukan get laluan dan kunci dalam talian sebelum perubahan manual. Perkakasan belum diperiksa di sini.',noUnlock:'Mod ujian menolak buka kunci jauh. Tiada pintu fizikal dibuka.',cardHelp:'Struktur halaman dan bantuan kad sahaja. Tiada pengekod setempat atau Room Key Assistant disambung. Tiada pengeluaran, bacaan atau pembatalan kad. Peraturan pengeluaran kad awal berasingan daripada kod kunci; Kunci Bilik hanya melindungi peruntukan.',shared:'Kod memerlukan perkhidmatan kongsi dan kunci penyulitan. Demo statik tidak menjana kod.',unavailable:'Penginapan tidak layak (perlu bilik ditetapkan, tidak dikotak dan belum berlepas).'}
};
const sl=k=>lockWords[lang][k]||k;
const canManageLocks=()=>can('smart_lock_bind')&&(!backend.shared||(backend.user?.propertyRoles?.[propertyId]||backend.user?.role)==='admin');
for(const language of ['zh','en','ms'])Object.assign(words[language],{integration:lockWords[language].integration,act_smart_lock_connect:lockWords[language].connect,act_smart_lock_bind:lockWords[language].add,act_smart_lock_remove:lockWords[language].remove,act_smart_lock_settings:lockWords[language].setting,act_smart_lock_passcodes:lockWords[language].generate,smart_lock_vendor_pending:lockWords[language].pending,smart_lock_test_no_unlock:lockWords[language].noUnlock,smart_lock_stay_unavailable:lockWords[language].unavailable,checkin_lock_offline:words[language].lockSetup,checkin_key_missing:lockWords[language].shared});
let integrationTab='accounts';
function lockTable(locks){
 const room=id=>state.resources.find(r=>r.id===id&&r.propertyId===propertyId)?.label||id;
 const type=id=>typeName(state.roomTypes.find(r=>r.id===id&&r.propertyId===propertyId),lang,id);
 return `<table><thead><tr>${['name','linked','brand','id','gateway','status','actions'].map(k=>`<th>${sl(k)}</th>`).join('')}</tr></thead><tbody>${locks.map(l=>`<tr data-lock-row="${escape(l.id)}">${[smartLockName(l.name),l.kind==='private'?room(l.resourceId):l.roomTypeIds.map(type).join(', '),l.brand,l.id,l.gateway?sl('online'):sl('offline'),l.online?sl('online'):sl('offline')].map(v=>`<td>${escape(v)}</td>`).join('')}<td>${view==='integration'&&canManageLocks()?`<button data-lock-edit="${escape(l.id)}">${sl('edit')}</button><button data-lock-remove="${escape(l.id)}">${sl('remove')}</button>`:''}</td></tr>`).join('')||`<tr><td colspan="7">${t('referenceNoData')}</td></tr>`}</tbody></table>`;
}
function filteredLocks(locks,query){return locks.filter(l=>{
 const room=l.kind==='private'?state.resources.find(r=>r.propertyId===propertyId&&r.id===l.resourceId):null;
 const types=l.kind==='private'?[room?.roomTypeId]:l.roomTypeIds;
 return [l.name,l.id,l.brand,room?.label,...state.roomTypes.filter(r=>r.propertyId===propertyId&&types.includes(r.id)).map(r=>typeName(r,lang,r.id))].join(' ').toLowerCase().includes(query.toLowerCase());
});}
function integrationPage(){
 const c=smartLockConfig(state,propertyId),s=c.settings,admin=canManageLocks();
 const tabs=`<div><button data-integration-tab="accounts">${t('smartLockList')}</button><button data-integration-tab="keyCard">${sl('keyCard')}</button></div><div role="tablist">${(integrationTab==='keyCard'?[]:['accounts','locks','setting']).map(k=>`<button data-integration-tab="${k}" role="tab" aria-selected="${integrationTab===k}">${sl(k)}</button>`).join('')}</div>`;
 let body='';
 if(integrationTab==='accounts')body=`<p>${c.connected?sl('connected'):t('lockSetup')}</p><label>${sl('brand')}<select id="lock-brand">${smartLockBrands.map(b=>`<option ${c.connected&&b===ttLockBrand?'selected':''}>${escape(b)}</option>`).join('')}</select></label><p id="lock-account-help">${sl('pending')}</p><button id="lock-connect" ${admin?'':'disabled'}>${sl('connect')}</button>`;
 if(integrationTab==='locks')body=`<button id="lock-add" ${admin&&c.connected?'':'disabled'}>${sl('add')}</button><label>${t('lockSearch')}<input id="lock-filter" type="search"></label><div id="lock-table">${lockTable(c.locks)}</div>${c.connected?'':`<p>${t('lockSetup')}</p>`}`;
 if(integrationTab==='setting')body=`<form id="lock-setting-form"><fieldset ${admin?'':'disabled'}><label class="check-label"><input name="autoGenerate" type="checkbox" ${s.autoGenerate?'checked':''}>${sl('auto')}</label>${['private','common'].map(k=>`<fieldset><legend>${t(k==='private'?'privateDoor':'commonDoor')}</legend>${['Before','After'].map(part=>`<label>${sl(part.toLowerCase())}<input name="${k+part}" type="number" min="0" max="72" step="1" required value="${s[k+part]}"></label>`).join('')}</fieldset>`).join('')}<label>${sl('lead')}<input name="leadDays" type="number" min="0" max="3" step="1" required value="${s.leadDays}"></label><label>${sl('length')}<select name="length">${['auto',4,5,6,7,8,9].map(v=>`<option value="${v}" ${s.length===v?'selected':''}>${v==='auto'?sl('automatic'):v}</option>`).join('')}</select></label><button type="submit">${sl('save')}</button><button type="button" id="lock-settings-cancel">${sl('cancel')}</button></fieldset></form>`;
 if(integrationTab==='keyCard')body=`<section data-key-card><h3>${sl('keyCard')}</h3><p>${sl('cardHelp')}</p><dl><dt>${t('roomNo')}</dt><dd>—</dd><dt>${sl('brand')}</dt><dd>—</dd></dl></section>`;
 return `<section class="panel" data-integration><h2>${sl('integration')} · ${t('smartLockList')} / ${sl('keyCard')}</h2><p>${sl('test')}</p>${tabs}<p role="alert" id="lock-settings-error"></p>${body}</section>`;
}
function bindIntegration(){
 document.querySelectorAll('[data-integration-tab]').forEach(b=>b.onclick=()=>{clearFlash();integrationTab=b.dataset.integrationTab;render();});
 const save=async command=>{try{await commit(command);}catch(e){$('#lock-settings-error').textContent=errorText(e);}};
 if($('#lock-brand')){
  const update=()=>{$('#lock-account-help').textContent=$('#lock-brand').value===ttLockBrand?sl('test'):sl('pending');$('#lock-connect').textContent=$('#lock-brand').value===ttLockBrand?(smartLockConfig(state,propertyId).connected?sl('connected'):sl('connect')):sl('pending');$('#lock-connect').disabled=!canManageLocks()||($('#lock-brand').value===ttLockBrand&&smartLockConfig(state,propertyId).connected);};
  $('#lock-brand').onchange=update;update();
  $('#lock-connect').onclick=()=>{$('#lock-brand').value===ttLockBrand?save({type:'smart_lock_connect',brand:ttLockBrand}):$('#lock-settings-error').textContent=sl('pending');};
 }
 if($('#lock-add'))$('#lock-add').onclick=()=>editSyntheticLock();
 if($('#lock-filter'))$('#lock-filter').oninput=()=>{$('#lock-table').innerHTML=lockTable(filteredLocks(smartLockConfig(state,propertyId).locks,$('#lock-filter').value));};
 if($('#lock-table'))$('#lock-table').onclick=e=>{const edit=e.target.closest('[data-lock-edit]'),remove=e.target.closest('[data-lock-remove]');if(edit)editSyntheticLock(edit.dataset.lockEdit);if(remove)save({type:'smart_lock_remove',lockId:remove.dataset.lockRemove});};
 if($('#lock-setting-form'))$('#lock-setting-form').onsubmit=e=>{e.preventDefault();const f=e.target.elements;save({type:'smart_lock_settings',settings:{autoGenerate:f.autoGenerate.checked,...Object.fromEntries(['privateBefore','privateAfter','commonBefore','commonAfter','leadDays'].map(k=>[k,Number(f[k].value)])),length:f.namedItem('length').value==='auto'?'auto':Number(f.namedItem('length').value)}});};
 if($('#lock-settings-cancel'))$('#lock-settings-cancel').onclick=()=>render();
}
function editSyntheticLock(id){
 const existing=smartLockConfig(state,propertyId).locks.find(l=>l.id===id);
 openUtility('smartLockList',`<p>${sl('test')}</p><form id="lock-binding-form"><label>${sl('name')}<input name="name" maxlength="80" required value="${escape(existing?.name||'')}"></label><label>${sl('kind')}<select name="kind">${['private','common'].map(k=>`<option value="${k}" ${existing?.kind===k?'selected':''}>${t(k==='private'?'privateDoor':'commonDoor')}</option>`).join('')}</select></label><label data-private-binding>${t('roomNo')}<select name="resourceId">${state.resources.filter(r=>r.propertyId===propertyId&&r.productId==='room'&&!r.archived).map(r=>`<option value="${escape(r.id)}" ${existing?.resourceId===r.id?'selected':''}>${escape(r.label)}</option>`).join('')}</select></label><fieldset data-common-binding><legend>${t('roomTypeName')}</legend>${state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>`<label class="check-label"><input type="checkbox" name="roomTypeIds" value="${escape(r.id)}" ${existing?.roomTypeIds.includes(r.id)?'checked':''}>${escape(typeName(r,lang,r.id))}</label>`).join('')}</fieldset><label class="check-label"><input name="online" type="checkbox" ${!existing||existing.online?'checked':''}>${sl('online')}</label><label class="check-label"><input name="gateway" type="checkbox" ${!existing||existing.gateway?'checked':''}>${sl('gateway')}</label><button type="submit">${sl('save')}</button><button type="button" data-lock-cancel>${sl('cancel')}</button></form>`);
 $('#utility-title').textContent=sl(existing?'editLock':'add');
 const form=$('#lock-binding-form'),pid=propertyId,update=()=>{form.querySelector('[data-private-binding]').hidden=form.elements.kind.value!=='private';form.querySelector('[data-common-binding]').hidden=form.elements.kind.value!=='common';};form.elements.kind.onchange=update;update();
 form.querySelector('[data-lock-cancel]').onclick=()=>$('#utility-dialog').close();
 form.onsubmit=async e=>{e.preventDefault();if(pid!==propertyId)return;const f=form.elements;try{const c={type:'smart_lock_bind',name:f.name.value,kind:f.kind.value,online:f.online.checked,gateway:f.gateway.checked,...(id?{lockId:id}:{}),...(f.kind.value==='private'?{resourceId:f.resourceId.value}:{roomTypeIds:[...form.querySelectorAll('[name=roomTypeIds]:checked')].map(x=>x.value)})};await commit(c);$('#utility-dialog').close();}catch(error){$('#utility-error').textContent=errorText(error);}};
}
async function showStayLocks(orderId){
 const pid=propertyId;
 openUtility('smartLockList',`<section data-stay-lock><p>${sl('test')}</p><p>${sl('warning')}</p><div data-stay-lock-results></div><button data-generate-lock ${can('smart_lock_passcodes')?'':'disabled'}>${sl('generate')}</button><button data-remote-unlock ${can('smart_lock_passcodes')?'':'disabled'}>${sl('remote')}</button></section>`);
 const panel=$('[data-stay-lock]');
 $('#utility-dialog').addEventListener('close',()=>{panel.replaceChildren();},{once:true});
 const display=data=>{if(pid!==propertyId||!panel.isConnected)return;panel.querySelector('[data-stay-lock-results]').innerHTML=`<table><thead><tr>${['name','code','valid','actions'].map(k=>`<th>${sl(k)}</th>`).join('')}</tr></thead><tbody>${data.rows.map(r=>`<tr><td>${escape(smartLockName(r.lock.name))}</td><td><output>${escape(r.pin||'—')}</output></td><td>${escape(new Date(r.from).toLocaleString(lang==='zh'?'zh-CN':lang==='ms'?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur'}))} → ${escape(new Date(r.until).toLocaleString(lang==='zh'?'zh-CN':lang==='ms'?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur'}))}</td><td>${r.accessId?`<button data-revoke-lock="${escape(r.accessId)}">${sl('revoke')}</button>`:''}</td></tr>`).join('')||`<tr><td colspan="4">${t('lockSetup')}</td></tr>`}</tbody></table>`;};
 const action=async(action,accessId)=>{if(pid!==propertyId)return;try{if(!backend.shared)throw Error('lock_shared');display(await backend.communicate('smart-lock',{propertyId:pid,orderId,action,...(accessId?{accessId}:{})}));}catch(e){if(panel.isConnected)$('#utility-error').textContent=e.message==='lock_shared'?sl('shared'):errorText(e);}};
 panel.querySelector('[data-generate-lock]').onclick=()=>action('generate');panel.querySelector('[data-remote-unlock]').onclick=()=>action('remote_unlock');panel.onclick=e=>{const b=e.target.closest('[data-revoke-lock]');if(b)action('revoke',b.dataset.revokeLock);};
 try{if(!backend.shared)throw Error('lock_shared');display(smartLockConfig(state,pid).settings.autoGenerate?await backend.communicate('smart-lock',{propertyId:pid,orderId,action:'auto_generate'}):await backend.communications('smart-lock',pid,{orderId}));}catch(e){if(panel.isConnected)$('#utility-error').textContent=e.message==='lock_shared'?sl('shared'):errorText(e);}
}

function showSmartLock(tab='private',query=''){
 const c=smartLockConfig(state,propertyId),locks=c.locks.filter(l=>l.kind===tab);
 openUtility('smartLockList',`<section data-smart-lock><p>${c.connected?sl('test'):t('lockSetup')}</p><div role="tablist">${[['private','privateDoor'],['common','commonDoor']].map(([key,label])=>`<button type="button" role="tab" data-lock-tab="${key}" aria-selected="${tab===key}">${t(label)}</button>`).join('')}</div><label>${t('lockSearch')}<input type="search" value="${escape(query)}"></label><div data-calendar-lock-table role="status">${lockTable(filteredLocks(locks,query))}</div></section>`);
 const panel=$('[data-smart-lock]');
 panel.querySelectorAll('[data-lock-tab]').forEach(button=>button.onclick=()=>showSmartLock(button.dataset.lockTab,panel.querySelector('input').value));
 panel.querySelector('input').oninput=()=>{panel.querySelector('[data-calendar-lock-table]').innerHTML=lockTable(filteredLocks(locks,panel.querySelector('input').value));};
}

function stayPrintCard(order,tab='registration'){
 const settings=deskSettings(state,propertyId),resource=state.resources.find(r=>r.id===order.resourceId),f=folio(order),ps=printSettings(state,propertyId);
 const copies=ps.documents[tab==='general'?'bill':'registration'].copies;
 return Array.from({length:copies},(_,i)=>`<article data-stay-print-card class="print-copy" data-copy="${i+1}">${ps.header?`<p class="print-header">${escape(ps.header)}</p>`:''}<h2>${escape(settings.print?.values.heading||t(tab==='general'?'printGeneral':'registrationCard'))}</h2><p>${escape(settings.property?.values.displayName||propertyId)}</p><dl>${[[t('guest'),order.guest],[t('roomNo'),resource?.label||'—'],[t('arrival'),order.start],[t('departure'),order.end],[t('status'),t(order.status)],...(tab==='general'?[[t('charge'),currency(f.charge)],[t('due'),currency(f.due)]]:[])].map(([k,v])=>`<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`).join('')}</dl><p>${rateLabel('内部文件；非税务发票，不提交身份资料。','Internal document; not a tax invoice, no identity submission.','Dokumen dalaman; bukan invois cukai, tiada penyerahan identiti.')}</p>${ps.showSignature?`<p class="print-signature">${rateLabel('客人签名','Guest signature','Tandatangan tetamu')}：________________　${rateLabel('经办人','Staff','Staf')}：________________</p>`:''}<p>${escape(ps.footer||settings.print?.values.footer||'')}</p></article>`).join('');
}

function showBatchPrint(){
  const resources=saleResources(state,propertyId);
  openUtility('batchPrint',`<section data-batch-print><div class="order-filters"><label>${t('dateKind')}<select name="dateKind"><option value="arrival">${t('arrival')}</option></select></label><label>${t('date')}<input type="date" name="date" value="${escape(businessDate())}"></label><label>${t('roomNo')}<select name="room"><option value="">${t('all')}</option>${resources.map(r=>`<option value="${escape(r.id)}">${escape(r.label)}</option>`).join('')}</select></label><label>${t('status')}<select name="status">${opts(['all','confirmed','checked_in','checked_out'],'all')}</select></label></div><p>${t('registrationCount')} <output data-registration-count aria-live="polite"></output></p><div data-batch-print-cards></div><button data-stay-print>${rateLabel('打印筛选结果','Print filtered cards','Cetak kad ditapis')}</button></section>`);
  const panel=$('[data-batch-print]');
  const update=()=>{
    const value=name=>panel.querySelector('[name="'+name+'"]').value;
    const [date,room,status]=['date','room','status'].map(value);
    const filtered=state.orders.filter(o=>o.propertyId===propertyId&&o.start===date&&!isBoxed(o)&&o.status!=='cancelled'&&(!room||o.resourceId===room)&&(status==='all'||o.status===status));panel.querySelector('output').textContent=filtered.length;panel.querySelector('[data-batch-print-cards]').innerHTML=filtered.map(o=>stayPrintCard(o)).join('');
  };
  panel.oninput=update;panel.onchange=update;update();
}

function showStayPreview(kind,tab='general',orderId){
  const order=state.orders.find(o=>o.id===orderId&&o.propertyId===propertyId);if(!order)return;
  if(kind==='scheduled'){
    const tasks=deskTasks(state,propertyId).filter(r=>r.orderId===order.id);
    openUtility('scheduledTask',`<section data-scheduled-task><p>${rateLabel('人工到期跟进；不自动执行或发送。','Manual due-date follow-up; no automatic execution or sending.','Susulan tarikh akhir manual; tiada pelaksanaan atau penghantaran automatik.')}</p><ul>${tasks.map(r=>`<li>${escape(r.dueDate)} · ${escape(r.title)} · ${escape(r.status)}</li>`).join('')}</ul><button data-open-desk>${rateLabel('前往前台工作台维护','Maintain in front desk workspace','Urus dalam ruang meja hadapan')}</button></section>`);
    $('[data-open-desk]').onclick=()=>{$('#utility-dialog').close();$('#detail-dialog').close();view='parityWorkspace';render();const form=$('[data-desk-command="desk_task_save"]');form.closest('details').open=true;form.elements.orderId.value=order.id;};
  }else if(kind==='print'){
    openUtility('printCenter',`<section data-print-center><div role="tablist">${[['general','printGeneral'],['registration','registrationCard']].map(([key,label])=>`<button type="button" role="tab" aria-selected="${tab===key}" data-print-tab="${key}">${t(label)}</button>`).join('')}</div>${stayPrintCard(order,tab)}<button data-stay-print>${rateLabel('打印内部文件','Print internal document','Cetak dokumen dalaman')}</button></section>`);
    $('[data-print-center]').querySelectorAll('[data-print-tab]').forEach(button=>button.onclick=()=>showStayPreview('print',button.dataset.printTab,order.id));
  }else if(kind==='self-checkin'){
    openUtility('selfCheckinPreview',`<section data-self-checkin-preview><p>${t('previewOnly')}</p><div class="actions"><button type="button" disabled>${t('generateCode')}</button><button type="button" data-close-checkin-preview>${t('cancel')}</button><button type="button" disabled>${t('confirmPreview')}</button></div></section>`);
    $('[data-close-checkin-preview]').onclick=()=>$('#utility-dialog').close();
  }
}

const memoDrafts=new Map();
// List filters are scoped to the selected property below.
function shortcutKey(){return `jovian-shortcuts-${backend.user?.id||'local'}-${propertyId}`;}
function homeShortcuts(){
  try{const saved=JSON.parse(localStorage.getItem(shortcutKey()));if(Array.isArray(saved)&&saved.length&&new Set(saved).size===saved.length&&saved.every(id=>shortcuts.some(r=>r[0]===id)))return saved;}catch{}
  return shortcuts.filter(r=>r[3]!==false).map(r=>r[0]);
}
function groupPaymentHistory(stays,partialScope=false){
  const groups=new Map();
  const reversed=new Set(stays.flatMap(stay=>(stay.transactions||[]).map(row=>row.reversesBatchId).filter(Boolean)));
  for(const stay of stays){
    for(const entry of stay.transactions||[]){
      if(entry.kind!=='payment'||!entry.batchId)continue;
      if(!groups.has(entry.batchId))groups.set(entry.batchId,{entry,amount:0,rows:[]});
      const group=groups.get(entry.batchId);
      group.amount+=entry.amount;
      group.rows.push({stay,amount:entry.amount});
    }
  }
  if(!groups.size)return '';
  const groupsByDate=[...groups.values()].sort((a,b)=>b.entry.at.localeCompare(a.entry.at));
  return '<section id="reservation-payment-history"><h3>'+t('groupPaymentHistory')+'</h3>'+
    groupsByDate.map(({entry,amount,rows})=>'<details><summary>'+escape(entry.at.slice(0,16))+' UTC · '+
      currency(amount)+' · '+t(entry.method)+(entry.reference?' · '+escape(entry.reference):'')+'</summary>'+
      '<p>'+escape(entry.batchId)+(reversed.has(entry.batchId)?' · '+t('groupPaymentReversed'):'')+'</p><ul>'+rows.map(({stay,amount})=>{
        const label=state.resources.find(r=>r.propertyId===propertyId&&r.id===stay.resourceId)?.label||t('unassigned');
        return '<li>'+escape(label)+' · '+escape(stay.start)+' → '+escape(stay.end)+' · '+currency(amount)+
          ' <button type="button" data-open-stay="'+escape(stay.id)+'">'+t('details')+'</button></li>';
      }).join('')+'</ul>'+(!partialScope&&!reversed.has(entry.batchId)&&can('undo_reservation_payment')&&rows.every(({stay})=>!stay.folioClosed&&!stay.splitBills)?
        '<form data-undo-group-payment="'+escape(entry.batchId)+'"><label>'+t('folioReopenReason')+'<input name="reason" required maxlength="500"></label><button>'+t('undo_reservation_payment')+'</button></form>':'')+'</details>').join('')+'<p role="alert" id="group-payment-history-error"></p></section>';
}
function folioCreditPanel(stays){
  const eligible=stays.filter(o=>!o.folioClosed&&!o.splitBills&&!o.arMoves?.length);
  const from=eligible.filter(o=>folio(o).due<0),to=eligible.filter(o=>folio(o).due>0);
  const label=o=>state.resources.find(r=>r.propertyId===propertyId&&r.id===o.resourceId)?.label||t('unassigned');
  const options=orders=>orders.map(o=>'<option value="'+escape(o.id)+'">'+escape(label(o))+
    ' · '+escape(o.start)+' · '+escape(o.id.slice(0,8))+' · '+currency(Math.abs(folio(o).due))+'</option>').join('');
  const reversed=new Set(stays.flatMap(o=>(o.folioTransfers||[]).map(row=>row.reverses).filter(Boolean)));
  const latest=o=>(o?.folioTransfers||[]).findLast(row=>!row.reverses&&!reversed.has(row.id));
  const entries=stays.flatMap(o=>(o.folioTransfers||[]).filter(row=>row.amount>0&&!row.reverses));
  const history=entries.length?'<h3>'+t('transfer_folio_credit')+'</h3><ul>'+entries.map(row=>{
    const source=stays.find(o=>o.id===row.fromId), target=stays.find(o=>o.id===row.toId);
    const other=rateLabel('其他授权范围','Outside your room types','Di luar jenis bilik anda');
    return '<li>'+escape(row.businessDate)+' · '+escape(source?label(source):row.partialScope?other:row.fromId)+' → '+
      escape(target?label(target):row.toId)+' · '+currency(row.amount)+' · '+escape(row.reason||'')+
      (reversed.has(row.id)?' · '+t('groupPaymentReversed'):'')+
      (can('transfer_folio_credit')&&eligible.includes(source)&&eligible.includes(target)&&latest(source)?.id===row.id&&latest(target)?.id===row.id?
        '<form data-credit-reverse="'+escape(row.id)+'" data-from="'+escape(row.fromId)+'" data-to="'+escape(row.toId)+'"><label>'+t('folioReopenReason')+'<input name="reason" maxlength="500" required></label><button>'+t('reverseFolioCredit')+'</button></form>':'')+'</li>';
  }).join('')+'</ul><p id="folio-credit-reverse-error" role="alert"></p>':'';
  if(!can('transfer_folio_credit')||!from.length||!to.length)return history;
  return history+'<details><summary>'+t('transfer_folio_credit')+'</summary><form id="folio-credit-transfer">'+
    '<label>'+t('creditFrom')+'<select name="fromId">'+options(from)+'</select></label>'+
    '<label>'+t('creditTo')+'<select name="toId">'+options(to)+'</select></label>'+
    '<label>'+t('amount')+'<input name="amount" type="number" min=".01" max="1000000" step=".01" required></label>'+
    '<label>'+t('folioReopenReason')+'<input name="reason" maxlength="500" required></label>'+
    '<button>'+t('transfer_folio_credit')+'</button><p id="folio-credit-error" role="alert"></p></form></details>';
}
function groupPaymentForm(stays){
  const eligible=stays.filter(stay=>!stay.folioClosed&&!stay.splitBills&&folio(stay).due>0);
  if(!can('payment_reservation')||eligible.length<2)return '';
  const allocations=eligible.map((stay,index)=>{
    const label=state.resources.find(r=>r.propertyId===propertyId&&r.id===stay.resourceId)?.label||t('unassigned');
    const due=folio(stay).due;
    return '<label>'+escape(label)+' · '+(index+1)+' · '+stay.start+' → '+stay.end+' · '+currency(due)+
      '<input type="number" step=".01" min="0" max="'+(due/100)+'" value="0" required data-payment-stay="'+escape(stay.id)+'"></label>';
  }).join('');
  return '<details><summary>'+t('payment_reservation')+'</summary><form id="reservation-payment">'+
    '<label>'+t('amount')+'<input name="amount" type="number" min=".01" max="1000000" step=".01" required></label>'+
    '<label>'+t('method')+'<select name="method" required>'+paymentOptions(['cash','bank','card'])+'</select></label>'+
    '<label>'+t('reference')+'<input name="reference" maxlength="100"></label>'+
    allocations+'<button>'+t('record')+'</button><p role="alert" id="reservation-payment-error"></p></form></details>';
}
function openReservation(id){
  const parent=state.reservations.find(r=>r.id===id&&r.propertyId===propertyId);if(!parent)return;
  const summary=reservationSummary(state,parent,folio);$('#detail-dialog').close();
  const pending=summary.stays.filter(stay=>!stay.folioClosed);
  const scopeNotice=parent.partialScope?`<p role="status" class="badge" data-limited-reservation>${rateLabel(
    '仅显示获授权的住宿项和小计。整单结账与合并收款冲销需查看完整订单。',
    'Only permitted stays and subtotals are shown. Settling the reservation or reversing a group receipt requires access to the full booking.',
    'Hanya penginapan dan jumlah kecil yang dibenarkan dipaparkan. Akses kepada seluruh tempahan diperlukan untuk penyelesaian penuh atau pembalikan terimaan berkumpulan.'
  )}</p>`:'';
  const canBatch=!parent.partialScope&&summary.stays.length>1&&can('settle_reservation');
  const ready=pending.length>0&&pending.every(stay=>{
    const totals=folio(stay);
    return !stay.splitBills&&totals.due===0&&totals.deposit===0;
  });
  const batch=canBatch&&pending.length?'<p>'+t('batchSettlementNote')+'</p><button id="settle-reservation" '+(ready?'':'disabled')+'>'+t('settle_reservation')+'</button><p role="alert" id="batch-settle-error"></p>':'';
  openUtility('reservationDetails',`<h3>${escape(parent.guest)}</h3>${scopeNotice}<p>${t(parent.bookingKind)} ${escape(parent.companyName||'')}</p><p>${t('reservationNo')}: ${escape(parent.id)}</p><div class="folio-grid">${Object.entries(summary.totals).map(([key,value])=>`<div><span>${t(key)}</span><strong>${currency(value)}</strong></div>`).join('')}</div><div class="actions">${['box_stays','restore_stays'].map(action=>`<button data-parent-box="${action}" ${can(action)&&summary.stays.some(o=>o.status==='confirmed'&&!o.locked&&isBoxed(o)===(action==='restore_stays'))?'':'disabled'}>${t(action)}</button>`).join('')}</div>${groupPaymentForm(summary.stays)}${groupPaymentHistory(summary.stays,parent.partialScope)}${folioCreditPanel(summary.stays)}${batch}<h3>${t('partialState')}</h3><p>${t('openBalances')}: ${summary.unsettledStays}</p><p>${Object.entries(summary.counts).map(([key,value])=>`${t(key)}: ${value}`).join(' · ')}</p>${summary.stays.map(stay=>`<section class="stay-card"><div class="panel-head"><strong>${escape(state.resources.find(r=>r.propertyId===propertyId&&r.id===stay.resourceId)?.label||t('unassigned'))}</strong><button data-open-stay="${escape(stay.id)}">${t('details')}</button></div><p>${stay.start} ${escape(stay.arrivalTime||'15:00')} → ${stay.end} ${escape(stay.departureTime||'12:00')} · ${t(stay.status)} · ${t(inventoryState(stay))}</p><p>${t('guestCount')}: ${(stay.adults||1)+(stay.children||0)+(stay.infants||0)} · ${t('charge')}: ${currency(folio(stay).charge)} · ${t('due')}: ${currency(folio(stay).due)}</p></section>`).join('')}<h3>${t('reminders')}</h3><p class="muted">${t('reminderNote')}</p>${parent.reminders.map(r=>`<p>${escape(r.when)} · ${escape(r.text)}</p>`).join('')}`);
  $('#utility-body').querySelectorAll('[data-undo-group-payment]').forEach(form=>form.onsubmit=async event=>{
    event.preventDefault();
    try{
      await commit({type:'undo_reservation_payment',reservationId:id,batchId:form.dataset.undoGroupPayment,reason:form.elements.reason.value});
      openReservation(id);
    }catch(error){
      const alert=$('#group-payment-history-error');
      if(alert)alert.textContent=errorText(error);
    }
  });
  $('#utility-body').querySelectorAll('[data-credit-reverse]').forEach(form=>form.onsubmit=async event=>{
    event.preventDefault();
    try{
      await commit({type:'transfer_folio_credit',reservationId:id,fromId:form.dataset.from,toId:form.dataset.to,
        reverses:form.dataset.creditReverse,reason:form.elements.reason.value});
      openReservation(id);
    }catch(error){
      const alert=$('#folio-credit-reverse-error');
      if(alert)alert.textContent=errorText(error);
    }
  });
  if($('#folio-credit-transfer'))$('#folio-credit-transfer').onsubmit=async event=>{
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    try{
      await commit({type:'transfer_folio_credit',reservationId:id,fromId:fields.get('fromId'),
        toId:fields.get('toId'),amount:toMinor(fields.get('amount')),reason:fields.get('reason')});
      openReservation(id);
    }catch(error){
      const alert=$('#folio-credit-error');
      if(alert)alert.textContent=errorText(error);
    }
  };
  if($('#reservation-payment'))$('#reservation-payment').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    try{
      const fields=new FormData(form);
      const allocations=[...form.querySelectorAll('[data-payment-stay]')].map(input=>({
        orderId:input.dataset.paymentStay,amount:toMinor(input.value)
      })).filter(row=>row.amount>0);
      await commit({
        type:'payment_reservation',reservationId:id,amount:toMinor(fields.get('amount')),
        method:fields.get('method'),reference:fields.get('reference'),allocations
      });
      openReservation(id);
    }catch(error){
      const alert=$('#reservation-payment-error');
      if(alert)alert.textContent=errorText(error);
    }
  };
  if($('#settle-reservation'))$('#settle-reservation').onclick=async()=>{
    if(!window.confirm(t('batchSettlementNote')))return;
    try{
      await commit({type:'settle_reservation',reservationId:id});
      openReservation(id);
    }catch(error){
      const alert=$('#batch-settle-error');
      if(alert)alert.textContent=errorText(error);
    }
  };
  $('#utility-body').querySelectorAll('[data-parent-box]').forEach(button=>button.onclick=()=>{const action=button.dataset.parentBox;const ids=summary.stays.filter(o=>o.status==='confirmed'&&!o.locked&&isBoxed(o)===(action==='restore_stays')).map(o=>o.id);openBoxAction(ids,action,()=>openReservation(id));});
}
function defaultListFilters(tab='all'){
  return {tab,query:'',status:'all',source:'all',inventory:'all',settlement:'all',from:'',to:'',dateType:'created',
    stayType:'all',bundle:'all',cash:'all',creator:'all',resourceId:'all',roomType:'all',exception:'all'};
}
let orderFilters=defaultListFilters(),orderPage=1,orderScope;
function resetListFilters(tab){
  orderFilters=defaultListFilters(tab);
  orderPage=1;
  orderScope=propertyId;
}
function matchingReservations(){
  if(orderScope!==propertyId)resetListFilters('all');
  const stays=state.orders.filter(o=>o.propertyId===propertyId),byId=new Map(stays.map(o=>[o.id,o]));
  const matches=filterOrders(state,propertyId,businessDate(),orderFilters);
  const matched=new Set(matches.map(o=>o.id));
  const groups=[],allowed=new Set();
  function include(group){
    if(!group.stays.some(o=>matched.has(o.id)))return;
    if(orderFilters.settlement!=='all'&&settlementStatus(group)!==orderFilters.settlement)return;
    // Preserve the entire parent when viewing totals. Export only matching stay details.
    groups.push(group);
    for(const o of group.stays)allowed.add(o.id);
  }
  for(const r of state.reservations){
    if(r.propertyId===propertyId)include({id:r.id,parent:true,partialScope:r.partialScope,guest:r.guest,stays:r.stayIds.map(id=>byId.get(id)).filter(Boolean)});
  }
  for(const o of stays)if(!o.reservationId)include({id:o.id,parent:false,guest:o.guest,stays:[o]});
  return {groups,details:matches.filter(o=>allowed.has(o.id))};
}
function reservationFilters(){
  const f=orderFilters,L=rateLabel;
  const withoutDates=['arrivals','departures','created','boxed'].includes(f.tab);
  const available=items=>[['all',t('all')],...items];
  const select=(key,id,title,choices)=>`<label>${escape(title)}<select id="${id}" data-list-filter="${key}">${choices.map(([value,label])=>`<option value="${escape(value)}" ${value===f[key]?'selected':''}>${escape(label)}</option>`).join('')}</select></label>`;
  const basic=(key,label,values)=>select(key,'order-'+key,t(label),values.map(k=>[k,t(k)]));
  const creators=[...new Set(state.orders.filter(o=>o.propertyId===propertyId).map(o=>o.createdBy).filter(Boolean))];
  const roomSelector=f.tab==='deletedResource'?'':f.tab==='unassigned'?
    select('roomType','list-room-type',L('房型','Room type','Jenis bilik'),available(state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>[r.id,typeName(r,lang,r.id)]))):
    select('resourceId','list-room',L('房号 / 床号','Room / bed','Bilik / katil'),available(state.resources.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>[r.id,r.label])));
  const dateFields=`<label ${withoutDates?'hidden':''}>${L('日期类型','Date type','Jenis tarikh')}<select id="order-date-type" data-list-filter="dateType" ${withoutDates?'disabled':''}>${[['start','arrival'],['end','departure'],['created','createdAt'],['overlap','stayInfo']].map(([k,key])=>`<option value="${k}" ${f.dateType===k?'selected':''}>${t(key)}</option>`).join('')}</select></label>
    ${['from','to'].map(k=>`<label ${withoutDates?'hidden':''}>${k==='from'?L('起始日期','From','Dari'):L('截止日期','To','Hingga')}<input id="order-${k}" data-list-filter="${k}" ${withoutDates?'disabled':''} type="date" value="${escape(f[k])}"></label>`).join('')}`;
  return `<div class="order-filters" data-order-filters>
    <label>${L('搜索订单、房号或客人','Search orders, rooms or guests','Cari tempahan, bilik atau tetamu')}<input id="order-query" data-list-filter="query" value="${escape(f.query)}" maxlength="200"></label>
    ${basic('status','status',['all','confirmed','checked_in','checked_out','cancelled'])}
    ${basic('settlement','settlement',['all','folioOpen','folioPartial','folioClosed'])}
    ${select('cash','list-cash',L('收银状态','Payment status','Status bayaran'),available([['unpaid',L('未收齐','Outstanding','Belum dibayar penuh')],['paid',L('账目已平','Balanced','Seimbang')],['overpaid',L('超额支付','Overpaid','Terlebih bayar')]]))}
    ${basic('source','source',['all',...sourceValues])}
    ${select('stayType','list-type',L('入住类型','Stay type','Jenis penginapan'),available([['normal',L('正常入住','Regular','Biasa')],['hourly',L('钟点房','Hourly','Mengikut jam')]]))}
    ${select('bundle','list-bundle',L('是否包栋','Bundle','Pakej'),available([['yes',L('是','Yes','Ya')],['no',L('否','No','Tidak')]]))}
    ${roomSelector}
    ${basic('inventory','inventoryState',['all','reserved','boxed','released'])}
    ${dateFields}
    ${select('creator','list-creator',L('创建人','Created by','Dicipta oleh'),available(creators.map(id=>[id,id])))}
    ${f.tab==='exceptions'?select('exception','list-exception',L('异常原因','Exception reason','Sebab pengecualian'),available([['late-arrival',L('过期未入住','Overdue check-in','Daftar masuk tertunggak')],['late-departure',L('过期未退房','Overdue check-out','Daftar keluar tertunggak')]])):''}
  </div>`;
}
function reservationList(){
  const {groups}=matchingReservations(),L=rateLabel;
  const pageSize=50,pages=Math.max(1,Math.ceil(groups.length/pageSize));
  orderPage=Math.max(1,Math.min(orderPage,pages));
  const visible=groups.slice((orderPage-1)*pageSize,orderPage*pageSize);
  const selectedColumns=loadColumns(localStorage,backend.user?.id,propertyId);
  return `<section class="panel"><div class="panel-head"><h2>${t('orders')} · ${groups.length}</h2>
    <span class="head-actions"><button data-list-reset>${L('重置筛选','Reset filters','Tetapkan semula penapis')}</button><button data-order-columns>${t('columnSettings')}</button><button data-order-export>${L('导出明细','Export','Eksport')}</button></span></div>
    <div class="order-tabs" role="tablist">${orderTabs.map(id=>`<button role="tab" aria-selected="${orderFilters.tab===id}" data-order-tab="${id}">${t(id)}</button>`).join('')}</div>
    ${reservationFilters()}
    ${visible.some(g=>g.partialScope)?`<p data-scope-totals>${L('列表含部分可见的整单。金额和导出只含获授权的住宿项。','Some reservations are partially visible. Totals and exports include only permitted stays.','Sesetengah tempahan hanya dapat dilihat sebahagian. Jumlah dan eksport merangkumi penginapan yang dibenarkan sahaja.')}</p>`:''}
    ${renderOrderTable(visible,selectedColumns,{lang,folio,currency,t,propertyId,resources:state.resources,roomTypes:state.roomTypes,ratePlans:state.ratePlans,roomGroups:displayPreferences().groups||[]})}
    ${visible.length?'':`<p class="empty">${t('empty')}</p>`}
    ${pages>1?`<div class="head-actions"><button data-list-page="-1" ${orderPage===1?'disabled':''}>${L('上一页','Previous','Sebelumnya')}</button><span>${orderPage} / ${pages}</span><button data-list-page="1" ${orderPage===pages?'disabled':''}>${L('下一页','Next','Seterusnya')}</button></div>`:''}</section>`;
}
$('#content').addEventListener('change',event=>{
  const key=event.target.dataset.listFilter;
  if(!key||!Object.hasOwn(orderFilters,key))return;
  orderFilters[key]=event.target.value;
  orderPage=1;
  render();
});
$('#content').addEventListener('click',event=>{
  const tab=event.target.closest('[data-order-tab]'),page=event.target.closest('[data-list-page]');
  if(tab){
    const next=tab.dataset.orderTab;
    if(!orderTabs.includes(next))return;
    orderFilters.tab=next;
    if(next!=='exceptions')orderFilters.exception='all';
    if(next!=='unassigned')orderFilters.roomType='all';
    if(['unassigned','deletedResource'].includes(next))orderFilters.resourceId='all';
    orderPage=1;
  }else if(page)orderPage+=Number(page.dataset.listPage);
  else if(event.target.closest('[data-list-reset]'))resetListFilters(orderFilters.tab);
  else return;
  render();
});
const financeFilters=new Map();
const arSelection=new Map();
function financialSummary(kind,historyState=state){
 if(kind==='dataCenter'){
  const key=propertyId+'|'+kind;
  const today=businessDate();
  const filters=financeFilters.get(key)||{from:today,to:today,tab:'revenue',preset:'today',source:'all',query:'',creator:'all',breakdown:'method'};
  return dataCenterPage(state,{propertyId,from:filters.from,to:filters.to,tab:filters.tab||'revenue',preset:filters.preset,source:filters.source||'all',query:filters.query||'',creator:filters.creator||'all',breakdown:filters.breakdown||'method',sources:sourceValues,today,lang,t,currency});
 }
 if(kind==='arReports'){
  const date=state.businessDates?.[propertyId]||businessDate();
  return arReportsPage(state,{propertyId,from:date.slice(0,7)+'-01',to:date,...financeFilters.get(propertyId+'|'+kind),t,currency,can});
 }
 if(kind==='arLedger')return arLedgerPage(state,{propertyId,selected:arSelection.get(propertyId),t,currency,can});
 const key=propertyId+'|'+kind;
 if(kind==='managerDaily'||kind==='guestLedger'){
  const filters=financeFilters.get(key)||{date:businessDate(),source:'all'};
  const options={propertyId,date:filters.date,source:filters.source,sources:sourceValues,t,currency,lang};
  return kind==='managerDaily'?managerReportPage(state,options):guestLedgerPage(state,options);
 }
 if(['roomCharge','roomBusiness','roomMovement','extraCharge','cancellation','occupants','registration','commission'].includes(kind)){
  const filters=financeFilters.get(key)||{from:businessDate(),to:businessDate(),source:'all',dimension:'date',basis:'arrival'};
  const options={...filters,propertyId,from:filters.from,to:filters.to,source:filters.source,sources:sourceValues,t,currency,lang};
  if(kind==='roomCharge')return roomChargePage(state,options);
  if(kind==='roomBusiness')return roomBusinessPage(state,{...options,dimension:filters.dimension});
  if(kind==='roomMovement')return roomMovementPage(historyState,{...options,movement:filters.movement||'all'});
  if(kind==='extraCharge')return extraChargePage(state,options);
  if(kind==='cancellation')return cancellationPenaltyPage(state,options);
  if(kind==='occupants')return roomOccupantPage(state,{...options,basis:filters.basis||'arrival'});
  if(kind==='registration')return registrationRecordPage(state,{...options,basis:filters.basis||'arrival'});
  return commissionPeriodPanel(state,{...options,can})+commissionPage(historyState,{...options,can});
 }
 if(kind==='comparison'){
  if(!financeFilters.has(key)){const defaults=defaultComparisonPeriods(businessDate(),businessDate());financeFilters.set(key,{source:'all',...Object.fromEntries(Object.entries(defaults).flatMap(([period,dates])=>[[period+'From',dates.from],[period+'To',dates.to]]))});}
  const filters=financeFilters.get(key),periods=Object.fromEntries(['current','month','year'].map(period=>[period,{from:filters[period+'From'],to:filters[period+'To']}]));
  return comparisonPage(state,{propertyId,periods,source:filters.source,sources:sourceValues,t,currency});
 }
 const filters=financeFilters.get(key)||{from:businessDate(),to:businessDate(),source:'all'};
 return financialPage(state,{kind,propertyId,...filters,sources:sourceValues,lang,t,currency,can});
}
$('#content').addEventListener('change',event=>{const field=event.target.dataset.financeFilter;
if(!field||!['from','to','date','source','dimension','movement','beforeRoomType','afterRoomType','roomTypeId','actor','itemName','stayType','chargeType','basis','transactionKind','method','operator','arReport','currentFrom','currentTo','monthFrom','monthTo','yearFrom','yearTo','preset','query','creator'].includes(field))return;const key=propertyId+'|'+view;const date=view==='arReports'?(state.businessDates?.[propertyId]||businessDate()):businessDate();const filters=financeFilters.get(key)||{from:view==='arReports'?date.slice(0,7)+'-01':date,to:date,source:'all',tab:'revenue',preset:'today',query:'',creator:'all'};
 // Replacing a focused filter may synchronously fire a second change on blur.
 if(filters[field]===event.target.value)return;
 const next={...filters,[field]:event.target.value};
 if(view==='dataCenter'&&field==='preset'&&event.target.value&&event.target.value!=='custom'){
  try{const range=overviewPresetRange(event.target.value,date);next.from=range.from;next.to=range.to;}catch{}
 }
 if(view==='dataCenter'&&(field==='from'||field==='to')){
  try{next.preset=matchOverviewPreset(next.from,next.to,date);}catch{next.preset='custom';}
 }
 financeFilters.set(key,next);render();});

$('#content').addEventListener('click',event=>{
  if(event.target.closest('[data-report-reset]')){financeFilters.delete(propertyId+'|'+view);render();return;}
  if(view!=='dataCenter')return;
  const tab=event.target.closest('[data-overview-tab]');
  const mode=event.target.closest('[data-overview-breakdown]');
  if(!tab&&!mode)return;
  const key=propertyId+'|dataCenter';
  const date=businessDate();
  const filters=financeFilters.get(key)||{from:date,to:date,tab:'revenue',preset:'today',source:'all',query:'',creator:'all',breakdown:'method'};
  financeFilters.set(key,{...filters,...(tab?{tab:tab.dataset.overviewTab}:{}),...(mode?{breakdown:mode.dataset.overviewBreakdown}:{})});
  render();
});

// Team access. A new member and a change to an existing one go through the same
// audited server command, so nothing here can grant a role the server would refuse.
$('#content').addEventListener('submit',async event=>{
  if(event.target.id!=='member-new')return;
  event.preventDefault();
  const data=new FormData(event.target),propertyIds=[...new Set(data.getAll('properties').filter(Boolean))];
  try{await commit({type:'member_save',username:String(data.get('username')||'').trim(),password:String(data.get('password')||''),role:String(data.get('role')||''),propertyIds});render();}
  catch(error){$('#message').textContent=errorText(error);}
});
// Roles. A role is saved as the exact set of ticked actions, so the page and the
// server agree on what a role allows without either side keeping a second list.
$('#content').addEventListener('submit',async event=>{
  const form=event.target;
  if(form.id!=='role-new'&&!form.dataset.roleForm&&!form.dataset.permsForm)return;
  if(form.dataset.permsForm){
    if(!backend.shared){$('#message').textContent=t('teamSharedOnly');return;}
    event.preventDefault();
    const actions=[...new Set([...new FormData(form).getAll('actions').filter(Boolean)])];
    const button=form.querySelector('button.primary');
    if(button)button.disabled=true;
    try{
      await commit({type:'member_permission_save',username:form.dataset.permsForm,actions});
      render();
    }catch(error){$('#message').textContent=errorText(error);}
    finally{if(button)button.disabled=false;}
    return;
  }
  event.preventDefault();
  if(!backend.shared){$('#message').textContent=t('teamSharedOnly');return;}
  const data=new FormData(form),actions=[...new Set(data.getAll('actions').filter(Boolean))];
  const name=String(data.get('name')||'').trim();
  const button=form.querySelector('button.primary');
  if(button)button.disabled=true;
  try{
    await commit({type:'role_save',...(form.dataset.roleForm?{roleId:form.dataset.roleForm}:{}),name,actions,roomTypeIds:[...new Set(data.getAll('roomTypes').filter(Boolean))]});
    render();
  }catch(error){$('#message').textContent=errorText(error);}
  finally{if(button)button.disabled=false;}
});
$('#content').addEventListener('click',async event=>{
  const drop=event.target.closest('[data-role-delete]');
  if(!drop)return;
  event.preventDefault();
  if(!confirm(t('roleDeleteConfirm')))return;
  if(!backend.shared){$('#message').textContent=t('teamSharedOnly');return;}
  drop.disabled=true;
  try{ await commit({type:'role_delete',roleId:drop.dataset.roleDelete}); render(); }
  catch(error){$('#message').textContent=errorText(error);drop.disabled=false;}
});
$('#content').addEventListener('submit',async event=>{
  if(event.target.id!=='site-form')return;
  event.preventDefault();
  const form=event.target;
  // Three languages are collected per field, so a missing language is stored as an
  // empty string rather than silently reusing another language.
  const texts={};
  for(const input of form.querySelectorAll('[data-site-text]')){
    const name=input.dataset.siteText;
    (texts[name]??={})[input.dataset.siteLang]=input.value.trim();
  }
  try{
    await commit({type:'site_save',slug:form.elements.slug.value.trim()||null,enabled:form.elements.enabled.value==='true',
      ...texts,roomTypeIds:[...form.elements.roomTypes.selectedOptions].map(o=>o.value),
      planCodes:[...form.elements.plans.selectedOptions].map(o=>o.value)});
    render();
  }catch(error){$('#message').textContent=errorText(error);}
});
// A property's notice priorities are a setting rather than a business command. The
// form carries every known kind, and 'default' means follow the current system rule.
$('#content').addEventListener('submit',async event=>{
  if(event.target.id!=='notice-severity-form')return;
  event.preventDefault();
  const levels={};
  for(const select of event.target.querySelectorAll('[data-notice-level]'))levels[select.name]=select.value;
  try{await commit({type:'notice_severity_save',levels});render();}
  catch(error){$('#message').textContent=errorText(error);}
});
// A conditional rule is a setting too. The count is left empty to disable that kind;
// only a whole-number threshold and a known level are ever sent, and the shared
// backend validates them again so the desk cannot invent a rule of its own.
$('#content').addEventListener('submit',async event=>{
  if(event.target.id!=='notice-rule-form')return;
  event.preventDefault();
  const rules={};
  for(const input of event.target.querySelectorAll('[data-notice-rule-at-least]')){
    const kind=input.dataset.noticeRuleAtLeast;
    const raw=String(input.value||'').trim();
    if(!raw){rules[kind]='default';continue;}
    const level=event.target.querySelector(`[data-notice-rule-level="${kind}"]`)?.value||'urgent';
    rules[kind]={atLeast:Number(raw),level};
  }
  try{await commit({type:'notice_rule_save',rules});render();}
  catch(error){$('#message').textContent=errorText(error);}
});
// A channel commission is a real figure read off an invoice, never a calculated rate.
$('#content').addEventListener('submit',async event=>{
  if(event.target.matches('[data-commission-correct]')){
    event.preventDefault();
    const form=event.target;
    try{
      await commit({type:'commission_save',correction:true,settled:true,orderId:form.dataset.commissionCorrect,
        amount:toMinor(form.elements.amount.value),reference:form.elements.reference.value,note:form.elements.note.value});
    }catch(error){$('#message').textContent=errorText(error);}
    return;
  }
  if(event.target.id==='commission-close-form'){
    event.preventDefault();
    const month=new FormData(event.target).get('month');if(!window.confirm(rateLabel('确认冻结渠道佣金月份：','Confirm freezing channel commission month: ','Sahkan pembekuan bulan komisen saluran: ')+month))return;
    try{await commit({type:'commission_close_month',month});}
    catch(error){$('#message').textContent=errorText(error);}
    return;
  }
  if(event.target.id!=='commission-form')return;
  event.preventDefault();
  const form=event.target;
  try{
    await commit({type:'commission_save',orderId:form.elements.orderId.value,
      amount:toMinor(form.elements.amount.value),reference:form.elements.reference.value.trim(),
      note:form.elements.note.value.trim(),settled:form.elements.settled.checked});
    render();
  }catch(error){$('#message').textContent=errorText(error);}
});
$('#content').addEventListener('click',async event=>{
  // Clearing test bookings is destructive: the page asks before writing anything, and
  // only stays whose guest name starts with the prefix given are removed.
  const runButton=event.target.closest('[data-cleanup-run]');
  if(runButton){
    event.preventDefault();
    if(!confirm(t('cleanupConfirm')))return;
    const input=$('#content [data-cleanup-prefix]');
    runButton.disabled=true;
    try{ await commit({type:'purge_test_orders',prefix:(input?.value||'').trim()||'TEST'});render(); }
    catch(error){$('#message').textContent=errorText(error);runButton.disabled=false;}
    return;
  }
  const button=event.target.closest('[data-member-apply]');if(!button)return;
  const username=button.dataset.memberApply;
  const pick=(attr,key)=>[...document.querySelectorAll(`#content [data-member-${attr}]`)].find(node=>node.dataset[key]===username);
  const password=pick('password','memberPassword')?.value||'';
  const propertyRole=pick('property-role','memberPropertyRole')?.value||'';
  button.disabled=true;
  try{
    await commit({type:'member_save',username,role:pick('role','memberRole')?.value,active:pick('active','memberActive')?.value!=='false',
      propertyRoles:{[propertyId]:propertyRole||null},...(password?{password}:{})});
    render();
  }catch(error){$('#message').textContent=errorText(error);}
  finally{button.disabled=false;}
});
// Booking requests raised from the published site. Accepting one is what creates the
// booking, so it is confirmed first and then taken through the ordinary command path;
// declining only records why and never touches inventory.
$('#content').addEventListener('click',async event=>{
  const accept=event.target.closest('[data-request-accept]');
  if(accept){
    event.preventDefault();
    if(!confirm(t('requestConfirm')))return;
    accept.disabled=true;
    try{ await commit({type:'booking_request_decision',requestId:accept.dataset.requestAccept,decision:'accept'});render(); }
    catch(error){$('#message').textContent=errorText(error);accept.disabled=false;}
    return;
  }
  const decline=event.target.closest('[data-request-decline]');
  if(!decline)return;
  event.preventDefault();
  const reason=document.querySelector(`#content [data-request-reason="${decline.dataset.requestDecline}"]`);
  decline.disabled=true;
  try{ await commit({type:'booking_request_decision',requestId:decline.dataset.requestDecline,decision:'decline',reason:(reason?.value||'').trim()});render(); }
  catch(error){$('#message').textContent=errorText(error);decline.disabled=false;}
});

function showQueue(queue){
  if(['arrivals','departures','unassigned'].includes(queue)){openTodayOverview(queue,false);return;}
  if(queue==='created'){
    resetListFilters('created');
    goView('orders');
    return;
  }
  const orders=queueOrders(state,propertyId,businessDate(),queue),n=new Set(orders.map(o=>o.reservationId||o.id)).size;
  openUtility(queue,`<p>${t('orders')}: ${n} · ${t('stays')}: ${orders.length} · ${t('guestCount')}: ${orders.reduce((n,o)=>n+(o.adults||1)+(o.children||0)+(o.infants||0),0)}</p><div class="table-wrap"><table><thead><tr>${['guest','allocation','arrival','departure','status','due','action'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${orders.map(o=>`<tr><td>${escape(o.guest)}</td><td>${escape(state.resources.find(r=>r.propertyId===propertyId&&r.id===o.resourceId)?.label||t('unassigned'))}</td><td>${o.start}</td><td>${departureDate(o)}</td><td>${t(o.status)}</td><td>${currency(folio(o).due)}</td><td><button data-open-stay="${escape(o.id)}">${t('details')}</button></td></tr>`).join('')}</tbody></table></div>${orders.length?'':`<p>${t('queueEmpty')}</p>`}`);
}

// 备忘录自动保存: two seconds after typing stops, the memo saves itself; typing focus and caret are kept.
let memoTimer=null;
$('#content').addEventListener('input',event=>{if(event.target.id!=='home-memo')return;memoDrafts.set(propertyId,event.target.value);
 if(!can('memo_save'))return;clearTimeout(memoTimer);const pid=propertyId;$('#memo-status')&&($('#memo-status').textContent=rateLabel('编辑中…','Editing…','Menyunting…'));
 memoTimer=setTimeout(async()=>{if(pid!==propertyId)return;const box=$('#home-memo');if(!box)return;const text=box.value,focused=document.activeElement===box,caret=box.selectionStart;
  try{await commit({type:'memo_save',text});if(memoDrafts.get(pid)===text)memoDrafts.delete(pid);const again=$('#home-memo');if(again){if(memoDrafts.has(pid))again.value=memoDrafts.get(pid);if(focused){again.focus();again.setSelectionRange(caret,caret);}}$('#memo-status')&&($('#memo-status').textContent=rateLabel('已自动保存','Saved automatically','Disimpan automatik'));}
  catch(error){$('#memo-status')&&($('#memo-status').textContent=errorText(error));}},2000);});
function openLinkedRecord(event){const stay=event.target.closest('[data-open-stay]'),parent=event.target.closest('[data-open-reservation]');if(stay){$('#utility-dialog').close();openDetail(stay.dataset.openStay);}if(parent)openReservation(parent.dataset.openReservation);}
$('#content').addEventListener('click',openLinkedRecord);$('#utility-body').addEventListener('click',openLinkedRecord);
$('#content').addEventListener('click',async event=>{
  const target=event.target.closest('[data-home]'),queue=event.target.closest('[data-home-queue]');if(queue){showQueue(queue.dataset.homeQueue);return;}if(!target)return;
  const action=target.dataset.home;
  if(['calendar','overview','orders'].includes(action)){view=action==='overview'?'dailyStays':action;render();return;}
  if(action==='business'){
    const today=businessDate();
    financeFilters.set(propertyId+'|dataCenter',{from:today,to:today,tab:'revenue',preset:'today',source:'all'});
    goView('dataCenter');return;
  }
  if(action==='room-summary'){goView('overview');return;}
  if(['cashflow','nightAudit','cashNotes','rateHistory','hkList','enterprises','parityWorkspace'].includes(action)){view=action;render();return;}
  if(action==='save-memo'){const text=$('#home-memo').value;target.disabled=true;try{await commit({type:'memo_save',text});memoDrafts.delete(propertyId);render();}catch(error){$('#memo-status').textContent=errorText(error);target.disabled=!can('memo_save');}return;}
  if(action==='configure'){
    const scope=propertyId,key=shortcutKey();
    openUtility('commonFunctions','<form id="shortcut-form"></form>');
    const close=()=>$('#utility-dialog').close(),error=text=>$('#utility-error').textContent=text;
    bindShortcutEditor($('#shortcut-form'),homeShortcuts(),lang,t,items=>{
      if(scope!==propertyId||key!==shortcutKey())return close();
      try{localStorage.setItem(key,JSON.stringify(items));}catch{return error(t('storage'));}
      close();render();
    },close,error);
  }
});
calendarInteractions=bindCalendarActions({root:$('#content'),getState:()=>state,getProperty:()=>propertyId,getPlan:()=>preview(state,propertyId),businessDate,t,can,commit,openUtility,closeUtility:()=>$('#utility-dialog').close(),openComposer:options=>composer.open(options),errorText});
const composer=createComposer({getState:()=>state,getProperty:()=>propertyId,getLanguage:()=>lang,businessDate,t,can,commit,currency,onSaved:()=>{},sources:channelChoices});
communications=createCommunications({backend,getProperty:()=>propertyId,getState:()=>state,getLanguage:()=>lang,getContext:()=>view,can,t,openUtility,closeUtility:()=>$('#utility-dialog').close(),errorText});
selfCheckinUI=createCheckinAdmin({backend,getProperty:()=>propertyId,getState:()=>state,can,t,openUtility,closeUtility:()=>$('#utility-dialog').close(),errorText,toMinor});
$('#technical-support').onclick=()=>{if(!selfCheckinUI.leave())return;communications.openSupport();};$('#guest-messages').onclick=()=>{if(!selfCheckinUI.leave())return;communications.openMessages();};$('#help-center').onclick=()=>{if(!selfCheckinUI.leave())return;communications.openHelp();};$('#self-checkin').onclick=()=>{if(leaveDialogs())selfCheckinUI.open();};
for(const language of Object.keys(words))Object.assign(words[language],shellWords[language],channelWords[language],teamWords[language],siteWords[language],requestWords[language],noticeWords[language],cleanupWords[language]);
Object.assign(words.zh,{calendar:'日历',orders:'住宿订单',overview:'房情表',new:'新增订单',guest:'姓名',details:'详细信息',source:'渠道',guestLanguage:'偏好语言',channelOrderId:'渠道订单号',notes:'备注',propertySummary:'房情表',singleDay:'单日',businessSummary:'房费总览',memo:'备忘录',created:'今日新办',exceptions:'异常订单',pending:'待处理退款',print:'打印'});

function openOrderColumns(){
 const selected=loadColumns(localStorage,backend.user?.id,propertyId);
 const order=[...selected,...columns.map(c=>c.id).filter(id=>!selected.includes(id))];
 openUtility('columnSettings',`<form id="order-columns-form"><p>${t('columnsNote')}</p><div class="actions"><button type="button" data-columns-all>${t('allColumns')}</button><button type="button" data-columns-reset>${t('resetColumns')}</button></div><div class="order-column-options">${order.map(id=>`<label class="check-label"><input type="checkbox" name="column" value="${id}" ${selected.includes(id)?'checked':''}>${escape(columnLabel(id,lang))}</label>`).join('')}</div><button class="primary">${t('columnsApply')}</button></form>`);
 const form=$('#order-columns-form');
 form.onclick=event=>{if(event.target.closest('[data-columns-all]'))form.querySelectorAll('[name=column]').forEach(n=>n.checked=true);if(event.target.closest('[data-columns-reset]'))form.querySelectorAll('[name=column]').forEach(n=>n.checked=defaultColumns.includes(n.value));};
 form.onsubmit=event=>{event.preventDefault();const values=new FormData(form).getAll('column');if(!values.length){$('#utility-error').textContent=t('columnsMinimum');return;}try{saveColumns(localStorage,backend.user?.id,propertyId,values);$('#utility-dialog').close();render();}catch{$('#utility-error').textContent=t('storage');}};
}
$('#content').addEventListener('click',event=>{if(event.target.closest('[data-order-columns]'))openOrderColumns();if(event.target.closest('[data-order-export]'))exportOrders();});
for(const language of Object.keys(words))Object.assign(words[language],columnsWords[language]);

Object.assign(words.zh,{boxed:'订单盒子',deletedResource:'房型/房间已删除'});Object.assign(words.en,{boxed:'Order box',deletedResource:'Deleted room / type'});Object.assign(words.ms,{boxed:'Kotak tempahan',deletedResource:'Bilik / jenis dipadam'});

for(const language of Object.keys(words))Object.assign(words[language],financialWords[language]);
for(const language of Object.keys(words))Object.assign(words[language],{dataCenter:financialWords[language].dataCenter});
async function boot(){
  $('#date').value=localDay(new Date().toISOString());calendarDate=calendarStartFor($('#date').value);
  // A trial signup lands here after a redirect from the plain form: the account and its
  // empty store already exist, so the login dialog just needs to say so.
  const params=new URLSearchParams(window.location?.search||'');
  if(params.get('signup')){
    try{
      const key=params.get('store')?'signupDoneStore':'signupDone';
      $('#login-error').textContent=(words[lang]?.[key]||'')+' '+params.get('signup')+(params.get('store')?` (${params.get('store')})`:'');
    }catch{}
    window.history?.replaceState(null,'',window.location.pathname);
  }
  try{
    await backend.connect();
    if(backend.shared){
      for(const language of Object.keys(words)){words[language].local=words[language].shared;words[language].footer=words[language].sharedFooter;}
      if(!backend.user){showLogin();return;}
      await refreshShared();document.body.classList.remove('auth-pending');showPropertyPicker();
    }else{
      try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.version===1&&Array.isArray(saved.audit)){saved.properties.forEach(p=>preview(saved,p.id));state=upgradeCatalog(saved);}}catch{}
      render();document.body.classList.remove('auth-pending');showPropertyPicker();
    }
  }catch(e){$('#message').textContent=t('connection');document.body.classList.remove('auth-pending');}
}
await boot();


function rateLabel(zh,en,ms){return ({zh,en,ms})[lang]||en;}
function rateBatchForm(types,plans,standalone){
  const tr=rateLabel;
  const typeLabels=new Map(types.map(r=>[r.id,typeName(r,lang,[r.productId,r.gender].filter(Boolean).map(t).join(' · ')||r.id)]));
  const active=plans.filter(p=>!p.archived&&p.kind==='independent'&&p.roomTypeIds.some(id=>types.some(r=>r.id===id)));
  const targets=[];
  const tree=types.map(type=>{
    const name=typeLabels.get(type.id);
    const children=active.filter(p=>p.roomTypeIds.includes(type.id)).map(p=>{
      const index=targets.push({planCode:p.code,roomTypeId:type.id,name,planName:p.name})-1;
      return `<label class="rate-check" data-plan-choice><input data-rate-target type="checkbox" value="${index}"><span>${escape(p.name)} <small>${escape(p.code)}</small></span></label>`;
    });
    if(!children.length)return '';
    return `<div data-rate-branch><label class="rate-check"><input data-rate-group type="checkbox"><b>${escape(name)}</b></label>${children.join('')}</div>`;
  }).join('');
  const modes=[['fixed',tr('固定金额','Fixed rate','Harga tetap')],['delta',tr('当前价加减金额','Adjust by amount','Laras amaun')],['percent',tr('当前价加减百分比','Adjust by percentage','Laras peratus')]];
  const range=n=>`<div class="rate-date-pair"><label>${tr('开始日期','Start date','Tarikh mula')}<input name="${n?'extraFrom':'from'}" type="date" required></label><label>${tr('结束日期','End date','Tarikh akhir')}<input name="${n?'extraTo':'to'}" type="date" required></label>${n?`<button type="button" data-remove-rate-range>${tr('移除','Remove','Buang')}</button>`:''}</div>`;
  const unchanged=tr('不修改','Unchanged','Kekal');
  const options=(a,b)=>`<option value="">${unchanged}</option><option value="true">${a}</option><option value="false">${b}</option>`;
  const week=[1,2,3,4,5,6,7].map(n=>`<label class="rate-check"><input type="checkbox" name="weekday" value="${n}" checked>${escape(new Intl.DateTimeFormat(lang,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2027,0,3+n))))}</label>`).join('');
  const html=`<form id="rate-bulk-form" class="rate-batch">
    <h3>${tr('批量更新','Bulk update','Kemas kini pukal')}</h3>
    <fieldset><legend>${tr('本地房型和价格计划','Room types and rate plans','Jenis bilik dan pelan kadar')}</legend>
    <div class="rate-filter"><input type="search" data-rate-search aria-label="${tr('搜索房型或计划','Find type or plan','Cari bilik atau pelan')}" placeholder="${tr('房型、计划名或编码','Room type, plan or code','Jenis, pelan atau kod')}">
    <select name="planCode" aria-label="${tr('按计划筛选','Filter plans','Tapis pelan')}">${active.length>1?`<option value="">${tr('全部计划','All plans','Semua pelan')}</option>`:''}${active.map(p=>`<option value="${escape(p.code)}">${escape(p.name)} · ${escape(p.code)}</option>`).join('')}</select></div>
    <div class="panel-head"><label class="rate-check"><input type="checkbox" data-rate-all>${tr('全选筛选结果','Select all results','Pilih semua hasil')}</label><span data-rate-count></span></div>
    <div class="rate-tree">${tree||tr('暂无可更新的独立价格计划','No independent rates available','Tiada pelan bebas tersedia')}</div>
    <small>${tr('只可调整独立计划。关联的派生价会同步重算。','Only independent plans can be edited. Linked rates recalculate automatically.','Hanya pelan bebas boleh diubah. Kadar berkaitan dikira semula.')}</small></fieldset>
    <fieldset><legend>${tr('价格日期（含首尾）','Rate dates (inclusive)','Tarikh kadar (termasuk kedua-dua tarikh)')}</legend>
    ${range(0)}<div id="extra-rate-ranges"></div><button type="button" data-add-rate-range>＋ ${tr('添加日期区间','Add date range','Tambah julat tarikh')}</button>
    <div class="rate-week"><label class="rate-check"><input type="checkbox" data-all-weekdays checked>${tr('全部星期','Every day','Setiap hari')}</label>${week}</div></fieldset>
    <fieldset><legend>${tr('调整房价','Adjust rates','Laras kadar')}</legend>
    <div class="rate-filter"><label>${tr('调整模式','Adjustment','Pelarasan')}<select name="priceMode">${modes.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>
    <label><span data-quick-label></span><input name="amount" type="number" step="0.01" max="1000000"></label></div>
    <div data-rate-values></div></fieldset>
    <fieldset><legend>${tr('销售和入住限制','Sale and stay restrictions','Jualan dan sekatan penginapan')}</legend>
    <div class="rate-limits"><label>${tr('销售','Sales','Jualan')}<select name="sale"><option value="unchanged">${unchanged}</option><option value="open">${tr('允许','Open','Buka')}</option><option value="closed">${tr('停售','Closed','Tutup')}</option></select></label>
    <label>${tr('最短住宿','Minimum nights','Malam minimum')}<input name="minStay" type="number" min="0" max="366" step="1"></label>
    <label>${tr('最长住宿','Maximum nights','Malam maksimum')}<input name="maxStay" type="number" min="0" max="366" step="1"></label>
    ${['cta','ctd'].map(key=>`<label>${key==='cta'?tr('抵达限制','Arrival','Ketibaan'):tr('离店限制','Departure','Berlepas')}<select name="${key}">${options(tr('禁止','Prohibit','Larang'),tr('允许','Allow','Benarkan'))}</select></label>`).join('')}</div>
    <small>${tr('住宿晚数留空保留原值，填 0 清除限制。','Blank keeps existing stay limits. Enter 0 to clear.','Biarkan kosong untuk kekal. Masukkan 0 untuk padam.')}</small></fieldset>
    <div data-rate-preview aria-live="polite"></div>
    <div class="rate-final"><label class="rate-check"><input name="confirmed" type="checkbox" required disabled>${tr('已核对计划、日期、价格与限制','I checked the plans, dates, prices and limits','Saya telah menyemak pelan, tarikh, harga dan had')}</label>
    <button class="primary" data-apply-rates disabled>${t('apply')}</button></div></form>`;
  function bind(){
    const form=$('#rate-bulk-form'),q=sel=>form.querySelector(sel),all=sel=>[...form.querySelectorAll(sel)];
    const field=name=>form.elements.namedItem(name),confirm=field('confirmed'),submit=q('[data-apply-rates]');
    const checkboxes=all('[data-rate-target]'),visible=()=>checkboxes.filter(c=>!c.closest('[data-plan-choice]').hidden);
    const selected=()=>checkboxes.filter(c=>c.checked);
    const preview=q('[data-rate-preview]'),draft=new Map();
    const pid=propertyId,revision=state.revisions?.[pid];
    let sending=false,confirmedPayload=null;
    if(!standalone&&targets.length===1)checkboxes[0].checked=true;
    const checkGroup=(box,rows)=>{
      const count=rows.filter(r=>r.checked).length;
      box.disabled=!rows.length;box.checked=!!count&&count===rows.length;box.indeterminate=count>0&&count<rows.length;
    };
    function filter(){
      const query=q('[data-rate-search]').value.trim().toLowerCase(),code=field('planCode').value;
      for(const c of checkboxes){
        const r=targets[c.value];
        c.closest('[data-plan-choice]').hidden=!!((code&&code!==r.planCode)||![r.name,r.planName,r.planCode].join(' ').toLowerCase().includes(query));
      }
      for(const branch of all('[data-rate-branch]')){
        const rows=visible().filter(c=>branch.contains(c));
        branch.hidden=!rows.length;
        checkGroup(branch.querySelector('[data-rate-group]'),rows);
      }
      checkGroup(q('[data-rate-all]'),visible());
      q('[data-rate-count]').textContent=tr('已选','Selected','Dipilih')+' '+selected().length+' / '+targets.length;
    }
    const mode=()=>field('priceMode').value;
    const unit=()=>mode()==='percent'?'%':'MYR';
    const min=()=>mode()==='fixed'?0:mode()==='percent'?-100:-1000000;
    function populate(){
      filter();
      q('[data-quick-label]').textContent=tr('快速填写','Quick fill','Isi cepat')+' · '+unit()+(mode()==='fixed'?'':tr('（负数减少）',' (negative reduces)',' (negatif mengurangkan)'));
      field('amount').min=min();
      q('[data-rate-values]').innerHTML=selected().map(c=>{
        const r=targets[c.value],amount=draft.get(c.value)??field('amount').value;
        return `<label class="rate-value"><span>${escape(r.name)} · ${escape(r.planName)} (${escape(r.planCode)})</span><input data-rate-amount="${c.value}" value="${escape(amount)}" type="number" step="0.01" min="${min()}" max="1000000" required><span>${unit()}</span></label>`;
      }).join('');
    }
    const fail=msg=>{throw Error(msg);};
    function collect(){
      if(!can('rates_bulk_update')||pid!==propertyId)fail('forbidden');
      if(state.revisions?.[pid]!==revision)fail('stale_revision');
      if(!selected().length)fail('no_selection');
      const fd=new FormData(form),endings=fd.getAll('extraTo');
      const ranges=[{from:fd.get('from'),to:fd.get('to')},...fd.getAll('extraFrom').map((from,i)=>({from,to:endings[i]}))];
      const weekdays=fd.getAll('weekday').map(Number);
      const days=rateDates(ranges,weekdays);
      if(!days.length)fail('empty_days');
      const command={type:'rates_bulk_update',ranges,weekdays,priceMode:mode(),sale:fd.get('sale')};
      for(const key of ['minStay','maxStay'])if(fd.get(key)!=='')command[key]=Number(fd.get(key));
      for(const key of ['cta','ctd'])if(fd.get(key)!=='')command[key]=fd.get(key)==='true';
      if(command.minStay&&command.maxStay&&command.minStay>command.maxStay)fail('bad_limits');
      command.targets=all('[data-rate-amount]').map(input=>{
        const {roomTypeId,planCode}=targets[input.dataset.rateAmount],v=input.value;
        if(!v||!input.validity.valid)fail('amountError');
        return {planCode,roomTypeId,amount:(v.startsWith('-')?-1:1)*toMinor(v.replace(/^[-+]/,''))};
      });
      if(command.targets.length!==selected().length)fail('no_selection');
      return {command,days};
    }
    function message(err){
      const messages={
        no_selection:tr('请选择房型和独立计划。','Select room types and independent plans.','Pilih jenis bilik dan pelan bebas.'),
        rate_dates:tr('请填写有效的起止日期并选择星期。最多 20 段，合计最多 730 个价格日。','Check dates and weekdays. Up to 20 ranges and 730 rate dates.','Semak tarikh dan hari. Maksimum 20 julat dan 730 tarikh.'),
        empty_days:tr('所选区间没有符合星期条件的日期。','No dates match the weekdays.','Tiada tarikh sepadan dengan hari.'),
        rate_missing:tr('部分日期没有逐日价格。加减前请先设置这些日期的固定价。','Some dates lack an explicit rate. Set fixed rates before adjusting them.','Sesetengah tarikh tiada kadar harian. Tetapkan harga dahulu.'),
        rate_input:tr('请核对调整后的价格、派生价、住宿限制与更新范围。','Check adjusted rates, linked rates, stay limits and selection size.','Semak kadar, kadar berkaitan, had dan skop pilihan.'),
        bad_limits:tr('最短住宿不可超过最长住宿。','Minimum stay exceeds maximum stay.','Minimum melebihi maksimum.'),
        amountError:tr('请为每个选中的计划填写有效金额或百分比。','Enter a valid amount or percentage for each selected plan.','Masukkan amaun atau peratus bagi setiap pelan.'),
        stale_revision:tr('数据已更新，请重新打开并核对。','Data changed. Reopen and review.','Data berubah. Buka semula dan semak.')
      };
      return messages[err.message]||errorText(err);
    }
    function refresh(){
      confirm.checked=false;confirm.disabled=true;submit.disabled=true;confirmedPayload=null;
      delete preview.dataset.days;
      checkGroup(q('[data-all-weekdays]'),all('[name=weekday]'));
      q('[data-add-rate-range]').disabled=all('[name=extraFrom]').length>=19;
      try{
        const {command,days}=collect();
        const rows=previewRateBatch(state,{...command,propertyId:pid});
        const children=rows.filter(r=>r.priceMode==='derived').length;
        const label=(r)=>escape(typeLabels.get(r.roomTypeId)||r.roomTypeId)+' · '+escape(r.planCode);
        const summary=tr('价格日（去重）','Distinct dates','Tarikh unik')+' '+days.length+' · '+tr('直接更新','Direct','Langsung')+' '+(rows.length-children)+' · '+tr('派生','Linked','Terbitan')+' '+children;
        preview.dataset.days=String(days.length);
        const pageSize=50,pageCount=Math.ceil(rows.length/pageSize);
        const draw=page=>{
          preview.innerHTML=`<b>${summary}</b><div class="table-wrap"><table><thead><tr><th>${tr('计划 / 房型','Plan / type','Pelan / jenis')}</th><th>${tr('价格日期','Rate date','Tarikh kadar')}</th><th>${tr('当前价','Current','Semasa')}</th><th>${tr('新价格','New rate','Harga baru')}</th><th>${tr('销售与限制','Sales and limits','Jualan dan had')}</th></tr></thead><tbody>${rows.slice(page*pageSize,(page+1)*pageSize).map(({before,after:a,priceMode})=>{
          const p=active.find(p=>p.code===a.planCode),fallback=planDefaultAmount(p,a.date);
          const original=before?currency(before.amount):fallback!==null?currency(fallback)+' '+tr('默认','Default','Lalai'):'—';
          return `<tr><td>${label(a)}${priceMode==='derived'?' · '+tr('派生','Linked','Terbitan'):''}</td><td>${a.date}</td><td>${escape(original)}</td><td>${escape(currency(a.amount))}</td><td>${escape(t(a.sale))} · ${a.minStay||'—'}/${a.maxStay||'—'} · CTA ${a.cta?'×':'✓'} · CTD ${a.ctd?'×':'✓'}</td></tr>`;
        }).join('')}</tbody></table></div>`;
          if(pageCount<=1)return;
          const pages=document.createElement('div');
          pages.className='rate-pages';
          function button(step,text){
            const el=document.createElement('button');
            el.type='button';el.textContent=text;el.dataset.rateStep=step;
            el.disabled=page+step<0||page+step>=pageCount;
            el.onclick=()=>draw(page+step);
            return el;
          }
          pages.append(button(-1,t('previous')),' '+(page+1)+' / '+pageCount+' ',button(1,t('next')));
          preview.append(pages);
        };
        draw(0);
        confirm.disabled=false;
      }catch(err){preview.textContent=message(err);}
    }
    function changed(e){
      const el=e.target;
      if(el===confirm){
        submit.disabled=true;confirmedPayload=null;
        if(confirm.checked&&!confirm.disabled&&!sending){
          try{confirmedPayload=JSON.stringify(collect().command);submit.disabled=false;}catch{refresh();}
        }
        return;
      }
      if(el.matches('[data-rate-search],[name=planCode]')){filter();return;}
      if(el.matches('[data-all-weekdays]'))for(const box of all('[name=weekday]'))box.checked=el.checked;
      if(el.matches('[data-rate-group],[data-rate-all]')){
        const branch=el.closest('[data-rate-branch]');
        for(const box of visible())if(!branch||branch.contains(box))box.checked=el.checked;
      }
      if(el.matches('[data-rate-amount]'))draft.set(el.dataset.rateAmount,el.value);
      if(el.matches('[name=priceMode]')){draft.clear();field('amount').value='';}
      if(el.matches('[name=amount]')){draft.clear();for(const input of all('[data-rate-amount]'))input.value=el.value;}
      if(el.matches('[data-rate-target],[data-rate-group],[data-rate-all],[name=priceMode]'))populate();
      refresh();
    }
    form.oninput=changed;
    form.onchange=e=>{if(e.target.matches('select,input[type=checkbox],input[type=date]'))changed(e);};
    form.onclick=e=>{
      if(e.target.closest('[data-add-rate-range]')){
        if(all('[name=extraFrom]').length>=19)return;
        q('#extra-rate-ranges').insertAdjacentHTML('beforeend',range(1));refresh();
      }
      if(e.target.closest('[data-remove-rate-range]')){e.target.closest('.rate-date-pair').remove();refresh();}
    };
    form.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input'))e.preventDefault();};
    form.onsubmit=async e=>{
      e.preventDefault();if(sending||!confirm.checked||submit.disabled)return;
      try{
        const {command}=collect();
        if(JSON.stringify(command)!==confirmedPayload){refresh();return;}
        sending=true;submit.disabled=true;
        await commit(command);
        if($('#rate-bulk-form')===form){
          if(standalone)$('#utility-dialog').close();
          else openRates();
        }
      }catch(err){if(form.isConnected){refresh();preview.textContent=message(err);}}
      finally{sending=false;}
    };
    populate();refresh();
  }
  return {html,bind};
}
function openRateBatch(){
  if(!can('rates_bulk_update'))return;
  const batch=rateBatchForm(state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived),state.ratePlans.filter(p=>p.propertyId===propertyId),true);
  openUtility('rateManagement',batch.html);
  batch.bind();
}
function openRates(){
 const types=state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived),plans=(state.ratePlans||[]).filter(r=>r.propertyId===propertyId);
 const typeOptions=types.map(r=>'<option value="'+escape(r.id)+'">'+escape(typeName(r,lang,r.id))+'</option>').join('');
 const batch=rateBatchForm(types,plans,false);
 openUtility('rateManagement','<h3>'+rateLabel('价格计划列表','Rate plans','Senarai pelan')+'</h3><div class="table-wrap"><table><tbody>'+plans.map(p=>'<tr><td>'+escape(p.code)+'</td><td>'+escape(p.name)+'</td><td>'+escape(p.kind==='derived'?rateLabel('派生','Derived','Terbitan'):rateLabel('独立','Independent','Bebas'))+'</td><td>'+escape(p.parentCode||'—')+'</td><td>'+escape(p.archived?rateLabel('已归档','Archived','Diarkib'):rateLabel('启用','Active','Aktif'))+'</td></tr>').join('')+'</tbody></table></div><form id="rate-archive-form"><label>'+rateLabel('归档计划','Archive plan','Arkib pelan')+'<select name="planCode">'+plans.filter(p=>!p.archived&&!p.partialScope).map(p=>'<option value="'+escape(p.code)+'">'+escape(p.name)+'</option>').join('')+'</select></label><label><input name="confirmed" type="checkbox" required>'+rateLabel('确认归档；保留历史及已有订单','Confirm archive; history and booked orders remain','Sahkan arkib; sejarah dan tempahan dikekalkan')+'</label><button '+(can('rate_plan_archive')?'':'disabled')+'>'+rateLabel('归档','Archive','Arkib')+'</button></form><form id="rate-plan-form"><h3>'+rateLabel('新增价格计划','New rate plan','Pelan kadar baharu')+'</h3><label>'+rateLabel('编码（字母数字，最多8位）','Code (alphanumeric, max 8)','Kod (maksimum 8)')+'<input name="code" required pattern="[A-Za-z0-9]{1,8}" maxlength="8"></label><label>'+rateLabel('名称','Name','Nama')+'<input name="name" required maxlength="100"></label><label>'+rateLabel('房型','Room type','Jenis bilik')+'<select name="roomTypeId">'+typeOptions+'</select></label><label>'+rateLabel('独立父计划（空白为独立价）','Independent parent (blank creates independent plan)','Pelan induk (kosong untuk bebas)')+'<select name="parentCode"><option value="">—</option>'+plans.filter(p=>p.kind==="independent"&&!p.archived).map(p=>'<option value="'+escape(p.code)+'">'+escape(p.name)+'</option>').join('')+'</select></label><label>'+rateLabel('派生规则','Derivation rule','Peraturan terbitan')+'<select name="adjustmentMode"><option value="delta">MYR</option><option value="percent">%</option></select></label><label>'+rateLabel('加减值（负数减少）','Adjustment (negative reduces)','Pelarasan (negatif kurang)')+'<input name="adjustment" type="number" step="0.01" value="0" required></label><label>'+rateLabel('取消政策','Cancellation policy','Polisi pembatalan')+'<select name="policyKind"><option value="inherit">'+rateLabel('沿用父政策／人工核定','Inherit parent / manual','Ikut induk / manual')+'</option><option value="free">'+rateLabel('免费取消','Free cancellation','Pembatalan percuma')+'</option><option value="nonrefundable">'+rateLabel('不可退款','Non-refundable','Tidak boleh dipulangkan')+'</option><option value="partial">'+rateLabel('部分退款','Partially refundable','Sebahagian boleh dipulangkan')+'</option><option value="flexible">'+rateLabel('灵活取消','Flexible cancellation','Pembatalan fleksibel')+'</option></select></label><label>'+rateLabel('罚金百分比','Penalty percentage','Peratus penalti')+'<input name="policyPercent" type="number" min="0" max="100" step="0.01" value="0"></label><label>'+rateLabel('免费截止：入住前天数','Free deadline: days before arrival','Tarikh akhir percuma: hari sebelum tiba')+'<input name="policyDays" type="number" min="0" max="730" step="1" value="0"></label><label>'+rateLabel('截止时刻（马来西亚）','Deadline time (Malaysia)','Masa akhir (Malaysia)')+'<input name="policyTime" type="time" value="15:00"></label><label>'+rateLabel('灵活罚金基数','Flexible penalty basis','Asas penalti fleksibel')+'<select name="policyBasis"><option value="total">'+rateLabel('总房费','Total room fees','Jumlah caj bilik')+'</option><option value="firstNight">'+rateLabel('首晚房费','First night','Malam pertama')+'</option></select></label><button '+(can('rate_plan_save')?'':'disabled')+'>'+rateLabel('创建计划','Create plan','Cipta pelan')+'</button></form>'+batch.html);

 $('#utility-body').insertAdjacentHTML('beforeend','<h3>'+rateLabel('14天房价日历','14-day rate calendar','Kalendar kadar 14 hari')+'</h3><p>'+rateLabel('—表示未设价；0/0表示未设最短/最长限制；CTA/CTD的×表示禁止抵达/离店。停售不等于库存售罄。','— means no price; 0/0 means no min/max restriction; CTA/CTD × prohibits arrival/departure. Closed sales do not mean sold out.','— bermakna tiada harga; 0/0 tiada had min/maks; CTA/CTD × melarang tiba/berlepas. Tutup jualan bukan habis bilik.')+'</p>'+rateCalendar(state,{propertyId,lang,start:ratePageDates.get(propertyId)||businessDate(),currency,t,availability:(id,day)=>rateAvailability(state,propertyId,id,day,businessDate())}));
 const changes=(state.rateChanges||[]).filter(r=>r.propertyId===propertyId).slice(-100).reverse();
 $('#utility-body').insertAdjacentHTML('beforeend','<h3>'+rateLabel('最近100条价格变更','Latest 100 rate changes','100 perubahan kadar terkini')+'</h3><div class="table-wrap"><table><thead><tr>'+[rateLabel('价格日期','Rate date','Tarikh kadar'),rateLabel('计划 / 房型','Plan / room type','Pelan / jenis bilik'),rateLabel('原值','Before','Sebelum'),rateLabel('新值','After','Selepas'),rateLabel('操作人 / 时间 / 批次','Actor / time / batch','Pelaku / masa / kelompok')].map(h=>'<th>'+escape(h)+'</th>').join('')+'</tr></thead><tbody>'+changes.map(r=>'<tr><td>'+escape(r.after.date)+'</td><td>'+escape(r.after.planCode)+' / '+escape(typeName(types.find(t=>t.id===r.after.roomTypeId)||{},lang,r.after.roomTypeId))+'</td><td>'+rateHistoryValue(r.before)+'</td><td>'+rateHistoryValue(r.after)+'</td><td>'+escape(r.actor||'—')+'<small>'+escape(r.at||'—')+'</small><small>'+escape(r.batchId||'—')+'</small></td></tr>').join('')+'</tbody></table></div>');
 $('#rate-archive-form').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{await commit({type:'rate_plan_archive',planCode:v.planCode});openRates();}catch(err){$('#utility-error').textContent=errorText(err);}};
 $('#rate-plan-form').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{await commit({type:'rate_plan_save',code:v.code,name:v.name,roomTypeIds:[v.roomTypeId],...(v.policyKind!=='inherit'?{cancellationPolicy:{kind:v.policyKind,percent:toMinor(v.policyPercent||'0'),days:Number(v.policyDays),time:v.policyTime,basis:v.policyBasis}}:{}),...(v.parentCode?{parentCode:v.parentCode,adjustmentMode:v.adjustmentMode,adjustment:(v.adjustment.startsWith('-')?-1:1)*toMinor(v.adjustment.replace(/^[-+]/,''))}:{})});openRates();}catch(err){$('#utility-error').textContent=errorText(err);}};
 batch.bind();
}
$('#content').addEventListener('click',e=>{if(e.target.closest('[data-rate-batch-open]'))openRateBatch();else if(e.target.closest('[data-rates-open]'))openRates();});

Object.assign(words.zh,{rateManagement:'房价管理'});Object.assign(words.en,{rateManagement:'Rate management'});Object.assign(words.ms,{rateManagement:'Pengurusan kadar'});

function rateHistoryValue(row){if(!row)return '—';return escape(currency(row.amount))+' · '+escape(row.sale)+' · '+escape(rateLabel('最短/最长','Min/max','Min/maks'))+': '+escape(row.minStay||0)+'/'+escape(row.maxStay||0)+' · CTA: '+escape(row.cta?'×':'✓')+' · CTD: '+escape(row.ctd?'×':'✓');}

Object.assign(words.zh,{open:'允许销售',closed:'停售'});Object.assign(words.en,{open:'Open for sale',closed:'Closed to sale'});Object.assign(words.ms,{open:'Dibuka untuk jualan',closed:'Ditutup untuk jualan'});

const ratePageDates=new Map();
$('#content').addEventListener('change',e=>{if(e.target.id==='rate-page-date'&&e.target.validity.valid&&e.target.value){ratePageDates.set(propertyId,e.target.value);render();}});
Object.assign(words.zh,{rates:'房价&房量',rateInventory:'房价&房量',propertyNew:'新建门店'});Object.assign(words.en,{settleCollectFirst:'Settle: collect the balance (and deposit) below first; checkout review opens automatically once it is clear.',extendStay:'Extend stay',cashier:'Cashier',settleOrder:'Settle',collection:'Payment collected by',collect_hotel:'Hotel collects',collect_channel:'Channel collects',firstName:'First name',lastName:'Last name',showPrice:'Show rate in free cells',closedSale:'Closed',defaultPrice:'Default price',propertyNew:'New property',ratePlans:'Rate plans',colourScheme:'Colour scheme',scheme_status:'Status fill, channel edge',scheme_channel:'Channel fill, status edge',scheme_statusOnly:'Status only',scheme_channelOnly:'Channel only'});Object.assign(words.zh,{settleCollectFirst:'结账：先在下面收清还需付款（及押金），收清后会自动进入退房确认。',extendStay:'续住',cashier:'收银',settleOrder:'结账',collection:'收取方式',collect_hotel:'酒店收款',collect_channel:'渠道收款',firstName:'名字',lastName:'姓氏',showPrice:'空格显示房价',closedSale:'停售',defaultPrice:'默认价格',ratePlans:'价格计划',colourScheme:'配色',scheme_status:'状态主色（左边框为渠道）',scheme_channel:'渠道主色（左边框为状态）',scheme_statusOnly:'仅状态',scheme_channelOnly:'仅渠道'});Object.assign(words.ms,{settleCollectFirst:'Selesaikan bil: kutip baki (dan deposit) di bawah dahulu; semakan daftar keluar dibuka selepas itu.',extendStay:'Lanjut penginapan',cashier:'Juruwang',settleOrder:'Selesaikan bil',collection:'Kutipan bayaran',collect_hotel:'Hotel kutip',collect_channel:'Saluran kutip',firstName:'Nama pertama',lastName:'Nama keluarga',showPrice:'Tunjuk kadar di petak kosong',closedSale:'Ditutup',defaultPrice:'Harga lalai',propertyNew:'Hartanah baharu',ratePlans:'Pelan kadar',colourScheme:'Skema warna',scheme_status:'Warna status, tepi saluran',scheme_channel:'Warna saluran, tepi status',scheme_statusOnly:'Status sahaja',scheme_channelOnly:'Saluran sahaja'});Object.assign(words.en,{rates:'Rates and availability',rateInventory:'Rates and availability'});Object.assign(words.ms,{rates:'Kadar dan ketersediaan',rateInventory:'Kadar dan ketersediaan'});

Object.assign(words.zh,{folioReadyToClose:'款项已结清，账单待关闭',settlement:"结账状态",folioPartial:"部分结账",folioClosed:'已结账',folioOpen:'未结账',settle:'确认结账',settleNote:'房费和押金分别结清后才能结账；结账后修改账务需管理员重开。',settleConfirm:'确认该住宿项已核对结清',reopenFolio:'重开账单',reopenConfirm:'确认重开并保留审计记录',folio_closed:'账单已结账，需管理员重开后修改。'});Object.assign(words.en,{folioReadyToClose:'Balance cleared · folio open',settlement:"Settlement status",folioPartial:"Partially settled",folioClosed:'Settled',folioOpen:'Not settled',settle:'Settle folio',settleNote:'Room balance and deposits must both be cleared. Financial changes require administrator reopening.',settleConfirm:'Confirm this stay has been reconciled',reopenFolio:'Reopen folio',reopenConfirm:'Confirm reopening with audit history',folio_closed:'Folio is settled. Ask an administrator to reopen it.'});Object.assign(words.ms,{folioReadyToClose:'Baki telah dijelaskan · folio masih dibuka',settlement:"Status penyelesaian",folioPartial:"Sebahagian selesai",folioClosed:'Diselesaikan',folioOpen:'Belum diselesaikan',settle:'Selesaikan folio',settleNote:'Baki bilik dan deposit mesti selesai. Pentadbir perlu membuka semula untuk perubahan.',settleConfirm:'Sahkan penginapan telah disemak',reopenFolio:'Buka semula folio',reopenConfirm:'Sahkan buka semula dengan rekod audit',folio_closed:'Folio selesai. Pentadbir perlu buka semula.'});


Object.assign(words.zh,{"folioHistory":"结账与重开记录","folioHistoryEmpty":"尚无结账记录；旧账单不会自动标记为已结账。"});
Object.assign(words.en,{"folioHistory":"Settlement and reopening history","folioHistoryEmpty":"No settlement records. Legacy folios are not automatically closed."});
Object.assign(words.ms,{"folioHistory":"Sejarah penyelesaian dan pembukaan semula","folioHistoryEmpty":"Tiada rekod penyelesaian. Folio lama tidak ditutup secara automatik."});
Object.assign(words.zh,{"folioReopenReason":"重开原因","reopen_folio":"重开账单"});
Object.assign(words.en,{"folioReopenReason":"Reopening reason","reopen_folio":"Reopen folio"});
Object.assign(words.ms,{"folioReopenReason":"Sebab buka semula","reopen_folio":"Buka semula folio"});
$('#content').addEventListener('click',event=>{const button=event.target.closest('[data-compare-drill]');if(!button||view!=='comparison')return;const kind=button.dataset.compareDrill,period=button.dataset.period;if(!['business','cashflow'].includes(kind)||!['current','month','year'].includes(period))return;const filters=financeFilters.get(propertyId+'|comparison');if(!filters)return;financeFilters.set(propertyId+'|'+kind,{from:filters[period+'From'],to:filters[period+'To'],source:filters.source,dimension:'date',transactionKind:'all',method:'all',operator:'all'});goView(kind);});

// The notice bell. It only reports: the count is the number of notices still unread for
// this account across every property it is scoped to, and nothing is ever sent to anyone.
function updateBell(count){
  const bell=$('#notifications');if(!bell)return;
  const unread=count??(state.notifications||[]).filter(n=>!n.readAt).length;
  if(unread>0){bell.dataset.count=String(unread);bell.setAttribute('aria-label',t('notifications')+' · '+unread+' · '+t('noticeUnread'));}
  else{delete bell.dataset.count;bell.setAttribute('aria-label',t('notifications'));}
}
$('#notifications').onclick=()=>goView('notifications');
$('#content').addEventListener('click',async event=>{
  const one=event.target.closest('[data-notice-read]');
  if(one){one.disabled=true;try{await commit({type:'notification_read',notificationId:one.dataset.noticeRead});}catch(e){$('#message').textContent=errorText(e);one.disabled=false;}return;}
  const all=event.target.closest('[data-notice-all]');
  if(all){all.disabled=true;try{await commit({type:'notification_read',all:true});}catch(e){$('#message').textContent=errorText(e);all.disabled=false;}return;}
  const board=event.target.closest('[data-notice-view]');
  // The review page is a dialog rather than a view, so a notice about identity details
  // waiting on a person opens it the same way the header button does.
  if(board){if(board.dataset.noticeView==='checkin'){if(leaveDialogs())selfCheckinUI?.open();}else goView(board.dataset.noticeView);return;}
  const open=event.target.closest('[data-notice-open]');
  if(!open)return;
  // A notice points at the work rather than doing it, so it opens the page where the
  // request is decided and leaves the decision to a person.
  goView('bookingRequests');
});
// Something can arrive while the desk is working elsewhere. The whole state is not pulled
// for this: the count alone is checked, and it only reloads when the count changed, so an
// open page is not disturbed for nothing. A failed check is left silent on purpose.
let noticeCount=null;
const noticePoll=setInterval(async ()=>{
  // Never reload underneath someone mid-task: a dialog that is busy keeps its page.
  if(!backend.shared||!backend.user||writing||communications?.isBusy()||selfCheckinUI?.isBusy())return;
  try{
    const before=deskRead,account=backend.user;
    const feed=await backend.notifications();
    if(writing||before!==deskRead||backend.user!==account||deskReadFailed)return;
    // The first pass only learns the count, so a reload happens on a real change.
    if(noticeCount===null){noticeCount=feed.unread;return;}
    if(feed.unread===noticeCount)return;
    noticeCount=feed.unread;
    await refreshShared();
  }catch(e){}
},60000);
// Outside a browser this timer would keep the process alive; in a browser it is a plain
// number and this does nothing.
noticePoll?.unref?.();
// 顶部“客人消息”按钮显示 OTA 未读数（Booking.com / Airbnb 经 Nobeds 每分钟收件）。
async function updateGuestBadge(){
  const button=$('#guest-messages');if(!button||!backend.shared||!backend.user||!propertyId)return;
  try{const r=await backend.request('/api/guest-messages/unread?'+new URLSearchParams({propertyId}));
    if(r.unread>0){button.dataset.count=String(r.unread);button.title=rateLabel(`${r.unread} 条 OTA 客人消息未处理`,`${r.unread} unhandled OTA guest messages`,`${r.unread} mesej tetamu`);}
    else{delete button.dataset.count;button.removeAttribute('title');}
  }catch(e){}
}
const guestBadgePoll=setInterval(updateGuestBadge,60000);guestBadgePoll?.unref?.();
setTimeout(updateGuestBadge,3000);

function splitBillRow() {
  return '<div data-split-row class="form-row">'+
    '<label>'+t('splitBill')+'<input name="label" required maxlength="120"></label>'+
    '<label>'+t('charge')+'<input name="charge" type="number" step=".01" min="0" required></label>'+
    '<label>'+t('paid')+'<input name="paid" type="number" step=".01" min="0" value="0" required></label></div>';
}
function splitLineName(line) { return line.kind==='room'?t('room'):line.name; }
function splitLineBillRow() {
  return '<div class="form-row"><label>'+t('splitBill')+'<input name="label" required maxlength="120"></label>'+
    '<label>'+t('paid')+'<input name="paid" type="number" step=".01" min="0" value="0" required></label>'+
    '<div>'+t('charge')+' <output></output></div></div>';
}
function splitBillPanel(order, totals) {
  if (!order.splitBills) {
    const lines=folioSplitLines(order);
    const lineForm=lines.length?'<details><summary>'+t('splitByLines')+'</summary><form id="split-lines-form"><p>'+t('splitLineNote')+'</p>'+
      '<div id="split-line-bills">'+splitLineBillRow()+splitLineBillRow()+'</div><button id="split-line-add" type="button">+ '+t('splitBill')+'</button>'+
      lines.map(line=>'<label>'+escape(splitLineName(line))+' · '+currency(line.amount)+'<select required data-split-line="'+escape(line.key)+'" data-amount="'+line.amount+'"></select></label>').join('')+
      '<button>'+t('splitByLines')+'</button></form></details>':'';
    return '<details><summary>'+t('settle_split')+'</summary><form id="split-form"><p>'+t('splitNote')+'</p><div id="split-rows">'+splitBillRow()+splitBillRow()+'</div><button id="split-add" type="button">+ '+t('splitBill')+'</button> <button>'+t('settle_split')+'</button></form></details>'+lineForm;
  }
  const action = (type,billId,enabled,reason=false) => '<form data-split-command="'+type+'" data-bill-id="'+escape(billId||'')+'">'+
    (reason?'<label>'+t('folioReopenReason')+'<input name="reason" required maxlength="500"></label>':'')+
    '<button '+(enabled&&can(type)?'':'disabled')+'>'+t(type)+'</button></form>';
  const rows=order.splitBills.map(bill=>'<tr><td>'+escape(bill.label)+(bill.lines||[]).map(line=>'<small>'+escape(splitLineName(line))+' · '+currency(line.amount)+'</small>').join('')+'</td><td>'+currency(bill.charge)+'</td><td>'+currency(bill.paid)+(bill.arAmount?'<small>'+escape(t('ar_post'))+' · '+currency(bill.arAmount)+'</small>':'')+'</td><td>'+currency(bill.charge-bill.paid-(bill.arAmount||0))+'</td><td>'+t(bill.closedBy?'folioClosed':'folioOpen')+'</td><td>'+
    (bill.closedBy?action('settle_undo',bill.id,true,true):action('settle_bill',bill.id,bill.charge===bill.paid&&totals.deposit===0))+'</td></tr>').join('');
  return '<section><h3>'+t('splitBill')+'</h3><div class="table-wrap"><table><thead><tr>'+['splitBill','charge','paid','due','status','action'].map(key=>'<th>'+t(key)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>'+
    action('settle_unsplit',null,order.splitBills.every(b=>!b.closedBy),true)+'</section>';
}

Object.assign(words.zh,{"settle_split":"拆账","settle_bill":"子账单结账","settle_undo":"撤销子账单结账","settle_unsplit":"撤销拆账","splitBill":"子账单","splitNote":"各账单的费用和已收款分别加总为当前账页金额。押金仍单独核算。","bill_total":"分配金额与账页总额不符。","bill_state":"当前账单状态不允许此操作。"});
Object.assign(words.en,{"settle_split":"Split bills","settle_bill":"Settle bill","settle_undo":"Reverse bill settlement","settle_unsplit":"Undo split","splitBill":"Bill","splitNote":"Allocate the full charge and receipts across bills. Deposits remain separate.","bill_total":"Allocations must match the folio totals.","bill_state":"This bill state does not allow the action."});
Object.assign(words.ms,{"settle_split":"Pecah bil","settle_bill":"Selesaikan bil","settle_undo":"Balikkan penyelesaian bil","settle_unsplit":"Batal pecahan","splitBill":"Bil","splitNote":"Agihkan semua caj dan terimaan. Deposit kekal berasingan.","bill_total":"Agihan mesti sepadan dengan jumlah folio.","bill_state":"Status bil tidak membenarkan tindakan ini."});
Object.assign(words.zh,{reverseFolioCredit:'撤销多收款转移',transfer_folio_credit:'转移多收款',creditFrom:'转出账页',creditTo:'转入账页',undo_reservation_payment:'冲销合并收款',groupPaymentReversed:'已冲销',groupPaymentHistory:'合并收款记录',payment_reservation:'主订单合并收款',settle_reservation:'主订单批量结账',batchSettlementNote:'各住宿项须分别结清房费和押金。拆分的账单请到对应住宿项处理。'});
Object.assign(words.en,{reverseFolioCredit:'Reverse overpayment transfer',transfer_folio_credit:'Transfer overpayment',creditFrom:'From folio',creditTo:'To folio',undo_reservation_payment:'Reverse group payment',groupPaymentReversed:'Reversed',groupPaymentHistory:'Group payment history',payment_reservation:'Record group payment',settle_reservation:'Settle reservation folios',batchSettlementNote:'Each stay must clear its own balance and deposit. Settle split bills from the individual stay.'});
Object.assign(words.ms,{reverseFolioCredit:'Balikkan pindahan lebihan bayaran',transfer_folio_credit:'Pindahkan lebihan bayaran',creditFrom:'Folio sumber',creditTo:'Folio penerima',undo_reservation_payment:'Balikkan bayaran tempahan',groupPaymentReversed:'Dibalikkan',groupPaymentHistory:'Sejarah bayaran tempahan',payment_reservation:'Rekod bayaran tempahan',settle_reservation:'Selesaikan folio tempahan',batchSettlementNote:'Setiap penginapan mesti menjelaskan baki dan deposit sendiri. Selesaikan bil pecahan pada penginapan berkenaan.'});
Object.assign(words.zh,{splitByLines:'按消费明细拆账',splitLineNote:'为每项房费、消费或折扣选一张子账单。已收款需另行分配，押金独立核算。'});
Object.assign(words.en,{splitByLines:'Split by charge lines',splitLineNote:'Assign each room charge, extra or discount to a bill. Allocate existing receipts separately. Deposits remain separate.'});
Object.assign(words.ms,{splitByLines:'Pecah mengikut butiran caj',splitLineNote:'Pilih satu bil bagi setiap caj bilik, caj tambahan atau diskaun. Agihkan bayaran diterima secara berasingan. Deposit kekal berasingan.'});
$('#content').addEventListener('change',e=>{
  if (view==='arLedger' && e.target.id==='ar-select') {
    arSelection.set(propertyId,e.target.value);
    render();
  }
});
$('#content').addEventListener('submit',async e=>{
  const type=e.target.dataset.arCommand;
  if(!type || (view==='arReports'?type!=='ar_close_month':view!=='arLedger'))return;
  e.preventDefault();
  try {
    const data=new FormData(e.target);
    const command={type,...Object.fromEntries([...data].filter(([key])=>!key.startsWith('allocation:')&&key!=='manual'))};
    if(type==='ar_adjust'||type==='ar_close_month'&&data.has('periodId'))command.amount=toMinor(command.amount);
    if(type==='ar_write_off'){
      command.amount=toMinor(command.amount);
      if(data.has('manual'))command.allocations=[...data]
        .filter(([key,value])=>key.startsWith('allocation:')&&Number(value)>0)
        .map(([key,value])=>({itemId:key.slice(11),amount:toMinor(value)}));
    }
    await commit(command);
  }catch(error){$('#ar-error').textContent=errorText(error);}
});

function loadInternalContent(form){
 if(!form)return;const [kind,id]=form.elements.target.value.split(':');
 const row=(kind==='type'?state.roomTypes:kind==='room'?state.physicalRooms:state.listingDrafts||[]).find(r=>r.id===id&&r.propertyId===propertyId);
 if(!row)return;form.elements.title.value=row.title||'';form.elements.draftCapacity.value=row.capacity??'';form.elements.draftCapacity.disabled=kind!=='draft';form.elements.photos.value=(row.photos||[]).join('\n');form.elements.cover.value=row.cover||'';
 for(const l of ['zh','en','ms'])form.elements['description_'+l].value=row.descriptions?.[l]||'';
}
$('#content').addEventListener('change',event=>{if(event.target.name==='target'&&event.target.closest('[data-internal-command]'))loadInternalContent(event.target.form);});
$('#content').addEventListener('input',event=>{
 if(event.target.name==='noticeSearch'){const q=event.target.value.toLowerCase();for(const row of document.querySelectorAll('[data-history-row]'))row.hidden=!row.textContent.toLowerCase().includes(q);}
});
let internalReportRows=[];
$('#content').addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('[data-internal-command],[data-listing-preview],[data-internal-report]'))return;
 event.preventDefault();const data=Object.fromEntries(new FormData(form));const button=form.querySelector('button');button.disabled=true;
 try{
  if(form.hasAttribute('data-listing-preview')){
   if(!backend.shared)throw Error('shared_service_required');
   const result=await backend.request('/api/listing-preview',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':backend.csrf},body:JSON.stringify({propertyId,urls:data.urls.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)})});
   const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
   $('[data-listing-results]').innerHTML=result.rows.map((r,i)=>`<article><p>${escape(r.url)} · ${escape(r.status==='readable'?L('可读；请逐字段确认','Readable; verify each field','Boleh dibaca; semak setiap medan'):L('无法读取或无已验证字段；未导入','Unreadable or no verified fields; not imported','Tidak boleh dibaca atau tiada medan disahkan; tidak diimport'))}</p>${r.status==='readable'?`<p>${escape(r.title)} · ${escape(r.capacity??L('人数未记录','Capacity not recorded','Kapasiti tidak direkod'))}</p><p>${escape(r.description)}</p><p>${r.photos.map(escape).join('<br>')}</p>${backend.user?.role==='admin'?`<label><input type="checkbox" data-listing-check="${i}">${L('已核对标题、人数、照片链接、描述及目标门店','Checked title, capacity, photo URLs, description and target property','Tajuk, kapasiti, URL foto, huraian dan hartanah disemak')}</label><button type="button" data-listing-confirm="${i}">${L('确认保存草稿','Confirm draft','Sahkan draf')}</button>`:''}`:''}</article>`).join('');
   $('[data-listing-results]')._rows=result.rows;
  }else if(form.hasAttribute('data-internal-report')){
   if(data.to<data.from)throw Error('date');
   const reports=operationsReports(state,propertyId,data.from,data.to);internalReportRows=view==='commission'?reports.channelSummary:reports.reminders;
   const columns=view==='commission'?['from','to','source','bills','corrections','expected','actual','variance','unknownRates']:['businessDate','action','actor','recipient','text','noticeId','reason'];
   const headers={from:['营业日从','Business date from','Hari perniagaan dari'],to:['营业日至','Business date to','Hari perniagaan hingga'],bills:['账单数','Invoices','Invois'],corrections:['更正数','Corrections','Pembetulan'],unknownRates:['无费率账单数','Invoices without rate','Invois tanpa kadar'],businessDate:['营业日','Business date','Hari perniagaan'],source:['渠道','Channel','Saluran'],orderId:['住宿项','Stay','Penginapan'],reference:['账单号','Reference','Rujukan'],basis:['计费基数（MYR）','Basis (MYR)','Asas (MYR)'],rate:['费率 %','Rate %','Kadar %'],expected:['预期（MYR）','Expected (MYR)','Jangkaan (MYR)'],actual:['实际（MYR）','Actual (MYR)','Sebenar (MYR)'],variance:['差额（MYR）','Variance (MYR)','Beza (MYR)'],originalPeriod:['原账期','Original period','Tempoh asal'],action:['动作','Action','Tindakan'],actor:['操作人','Actor','Pelaku'],recipient:['接收人','Recipient','Penerima'],text:['内容','Message','Mesej'],noticeId:['原提醒','Original notice','Notis asal'],reason:['原因','Reason','Sebab']};
   internalReportRows=internalReportRows.map(row=>Object.fromEntries(columns.map(k=>[headers[k][lang==='zh'?0:lang==='ms'?2:1],staffReportValue(k,row[k],state,lang)])));
   const cols=columns.map(k=>headers[k][lang==='zh'?0:lang==='ms'?2:1]);
   $('[data-report-results]').innerHTML=`<p>${escape(({zh:'未分配营业日账单：',en:'Invoices without business date: ',ms:'Invois tanpa tarikh perniagaan: '}[lang])+reports.unallocated)} · ${escape(({zh:'缺营业日更正：',en:'Corrections without business date: ',ms:'Pembetulan tanpa hari perniagaan: '}[lang])+reports.unallocatedCorrections)}</p><table><thead><tr>${cols.map(c=>`<th>${escape(c)}</th>`).join('')}</tr></thead><tbody>${internalReportRows.map(r=>`<tr>${Object.values(r).map(v=>`<td>${escape(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }else{
   const command={...data,type:form.dataset.internalCommand};
   if(command.type==='commission_rate_save')command.percent=Number(command.percent);
   if(command.type==='booking_content_save'){
    const [kind,id]=command.target.split(':');command[kind==='type'?'roomTypeId':kind==='room'?'physicalRoomId':'draftId']=id;delete command.target;if(kind==='draft')command.capacity=command.draftCapacity?Number(command.draftCapacity):null;
    command.photos=command.photos.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);command.descriptions=Object.fromEntries(['zh','en','ms'].map(l=>[l,command['description_'+l]]));
   }
   await commit(command);render();
  }
 }catch(error){const output=form.querySelector('output')||$('#message');output.textContent=errorText(error);}
 finally{button.disabled=false;}
});
$('#content').addEventListener('click',async event=>{
 const confirm=event.target.closest('[data-listing-confirm]');
 if(confirm){const root=$('[data-listing-results]'),i=Number(confirm.dataset.listingConfirm);if(!root.querySelector(`[data-listing-check="${i}"]`)?.checked)return;
  confirm.disabled=true;try{await commit({...root._rows[i],type:'listing_draft_save',confirmed:true});render();}catch(error){$('#message').textContent=error.message;confirm.disabled=false;}return;}
 if(event.target.matches('[data-report-csv]')){
  if(!internalReportRows.length)return;
  const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';
  const csv=[Object.keys(internalReportRows[0]),...internalReportRows.map(Object.values)].map(r=>r.map(cell).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='jovian-'+view+'.csv';a.click();URL.revokeObjectURL(a.href);
 }
});

$('#detail-body').addEventListener('click',event=>{
 const button=event.target.closest('[data-reservation-history]');if(!button)return;
 const stay=state.orders.find(o=>o.id===button.dataset.reservationHistory&&o.propertyId===propertyId);if(!stay)return;
 const siblings=state.orders.filter(o=>o.propertyId===propertyId&&(stay.reservationId?o.reservationId===stay.reservationId:o.id===stay.id));
 const ids=new Set(siblings.map(o=>o.id));
 const scoped=reportScope(state,propertyId);
 openUtility(rateLabel('整单住宿与日志','Reservation stays and history','Penginapan dan sejarah tempahan'),`<section data-reservation-history-query><p>${siblings.map(o=>escape(staffReportValue('orderId',o.id,scoped,lang)+' · '+o.start+' → '+o.end+' · '+o.status+' · '+(staffReportValue('resourceId',o.resourceId,scoped,lang)||'—'))).join('<br>')}</p><table><tbody>${needsHistory()?'':reservationAuditRows(associatedEvents(ids,stay.reservationId))}</tbody></table>${historyMessage()}</section>`);
 if(needsHistory()){
   const root=$('[data-reservation-history-query]');
   loadHistory(root.querySelector('[data-history-status]'),{kind:'reservation',orderId:stay.id},items=>{
     root.querySelector('tbody').innerHTML=reservationAuditRows(items);
   });
 }
});

$('#content').addEventListener('click',event=>{
 if(!event.target.closest('[data-calendar-range-query]'))return;
 const end=new Date(Date.parse(calendarDate+'T00:00:00Z')+calendarSpan*86400000).toISOString().slice(0,10);
 const stays=state.orders.filter(o=>o.propertyId===propertyId&&o.start<end&&o.end>calendarDate);
 openUtility(rateLabel('日历区间住宿查询','Calendar range stay query','Carian penginapan julat kalendar'),`<section data-calendar-range-results><p>${escape(calendarDate+' → '+end)}</p><label>${t('search')}<input data-calendar-query-search></label><table><tbody>${stays.map(o=>`<tr data-calendar-query-row><td>${escape(staffReportValue('orderId',o.id,state,lang))}</td><td>${escape(o.guest)}</td><td>${escape(o.source)}</td><td>${escape(o.status)}</td><td>${escape(o.start+' → '+o.end)}</td><td>${escape(staffReportValue('resourceId',o.resourceId,state,lang)||'—')}</td></tr>`).join('')}</tbody></table></section>`);
 $('[data-calendar-query-search]').oninput=event=>{for(const row of document.querySelectorAll('[data-calendar-query-row]'))row.hidden=!row.textContent.toLowerCase().includes(event.target.value.toLowerCase());};
});

const receiptDrills=new WeakMap();
const receiptReports=new Set(['transactionDetail','transactionSummary']);
function syncReportControls(form){
 const f=form.elements,kind=f.kind.value,previous=form.dataset.lastKind;
 const receipt=receiptReports.has(kind),detail=kind==='transactionDetail';
 if(!detail)receiptDrills.delete(form);
 if(previous&&receiptReports.has(previous)!==receipt){
  f.lineKind.value='';f.dimension.value='';f.dimension2.value='';
 }
 if(detail&&previous!==kind&&!receiptDrills.has(form))f.dateType.value='start';
 form.dataset.lastKind=kind;
 const keys=['kind','from','to','search','source','roomTypeId','actor','method','lineKind'];
 if(!detail)keys.push('dimension','dimension2');
 for(const field of form.querySelectorAll('select,input')){
  const hide=field.name==='dateType'?!detail:receipt&&!keys.includes(field.name);
  field.disabled=hide;field.closest('label').hidden=hide;
 }
 for(const item of f.lineKind.options){
  item.disabled=item.hidden=receipt&&!['','payment','refund','deposit_in','deposit_out'].includes(item.value);
 }
 if(f.lineKind.selectedOptions[0]?.disabled)f.lineKind.value='';
 for(const b of document.querySelectorAll('[data-transaction-view]'))b.setAttribute('aria-pressed',String(b.dataset.transactionView===kind));
 $('[data-report-ical]').hidden=receipt;
 const data=Object.fromEntries(new FormData(form));
 const drill=receiptDrills.get(form),panel=$('[data-receipt-group]');
 panel.hidden=!drill;panel.replaceChildren();
 if(drill){
  Object.assign(data,drill.filter);
  const back=document.createElement('button');back.type='button';back.dataset.receiptBack='';
  back.textContent=rateLabel('返回原汇总','Back to summary','Kembali ke ringkasan');
  panel.append(back,document.createTextNode('  '+drill.title));
 }
 return data;
}
function drillReceipt(form,report,index){
 if(report?.kind!=='transactionSummary')return;
 const row=report.rows[index];if(!row)return;
 const f=form.elements,original=Object.fromEntries(new FormData(form));
 const filter={dimension:f.dimension.value||'method',groupKey:row.key??row.method};
 if(f.dimension2.value)Object.assign(filter,{dimension2:f.dimension2.value,groupKey2:row.key2});
 const scope=reportScope(state,propertyId);
 const describe=(k,v)=>parityLabel(k,lang)+' · '+(staffReportValue(k,v,scope,lang)||'—');
 let title=describe(filter.dimension,filter.groupKey);
 if(filter.dimension2)title+=' / '+describe(filter.dimension2,filter.groupKey2);
 receiptDrills.set(form,{original,filter,title});
 f.search.value='';f.dateType.value='transaction';
 if(filter.dimension==='method'&&Array.from(f.method.options).some(o=>o.value===filter.groupKey))f.method.value=filter.groupKey;
 f.kind.value='transactionDetail';f.kind.dispatchEvent(new window.Event('change',{bubbles:true}));
}
// Recompute CSV from the current property and controls, never a previous report.
const reportHistory=new WeakMap();
function runParityQuery({reuse=false}={}){
 const form=document.querySelector('[data-parity-query]');if(!form)return null;
 const output=form.querySelector('output'),csv=form.querySelector('[data-parity-csv]');
 try{const data=syncReportControls(form);
  if(limitedDesk()&&['corporateTopups','corporateDeductions'].includes(data.kind)){
    output.textContent='';csv.disabled=true;
    $('[data-parity-note]').textContent='';
    $('[data-parity-results]').innerHTML=deskFinanceNote();
    return null;
  }
  const purpose=data.kind==='financeChanges'?'finance':['managerBusiness','shiftAccrual'].includes(data.kind)?'reception':null;
  const {from,to}=data;
  let reportState=state;
  if(purpose&&needsHistory()&&isDate(from)&&isDate(to)&&from<=to){
    const revision=state.revisions[propertyId];
    const key=JSON.stringify([propertyId,revision,purpose,from,to]);
    const cached=reportHistory.get(form);
    if(reuse&&cached?.key===key)reportState={...state,audit:cached.items};
    else{
      // Until all matching pages arrive, never permit a partial financial export.
      reportHistory.delete(form);
      output.textContent='';csv.disabled=true;
      $('[data-parity-note]').textContent='';
      const box=$('[data-parity-results]');
      box.innerHTML=historyMessage();
      const status=box.firstElementChild;
      loadHistory(status,{kind:purpose,from,to},items=>{
        if(!form.isConnected||form.elements.kind.value!==data.kind||
           form.elements.from.value!==from||form.elements.to.value!==to)return;
        reportHistory.set(form,{key,items});
        runParityQuery({reuse:true});
      });
      return null;
    }
  }else reportHistory.delete(form);
  const report=parityReport(reportState,{...data,propertyId,businessDate:businessDate()});
  if(receiptReports.has(data.kind)){
   report.dimension=data.dimension||'method';report.dimension2=data.dimension2||'';
  }
  $('[data-parity-results]').innerHTML=parityReportTable(report,lang,escape,reportScope(state,propertyId));
  const note=receiptReports.has(data.kind)?rateLabel(
   '住宿收银按交易行统计，合并收款按分摊行列示。汇总按马来西亚交易日，明细可改按订单日期选单。退款和退押金从各自净额扣除，押金独立核算。内部转移不计流水。',
   'Stay transactions count allocated lines. Summary uses Malaysian transaction days. Details can also select by stay dates. Refunds reduce their respective net amounts. Deposits are separate. Internal transfers are excluded.',
   'Transaksi penginapan dikira mengikut baris agihan. Ringkasan mengikut hari transaksi Malaysia. Butiran boleh ditapis mengikut tarikh tempahan. Pulangan mengurangkan jumlah bersih masing-masing. Deposit diasingkan. Pindahan dalaman dikecualikan.'):
   ['shiftAccrual','managerBusiness','ledgerRecords','accrualOperating','guestBalances'].includes(data.kind)?rateLabel('本页只按已记录营业日选账，交易另列马来西亚自然日；旧交易缺营业日不倒填。权责经营的月累计截至所选结束日，押金独列负债。客账期末=期初+费用−净收款−AR−账单转入，缺日期时仅为已知账项余额。完整住宿账簿页为当前整单快照。班次仅筛选已交班窗口内有时间记录的操作，房晚不凭空分班；接待历史按营业日核对可见记录，同一事件只记一次。未接通实体发卡及外部储值。','This page selects only recorded business dates and separately displays Malaysia transaction days; missing legacy business dates are not inferred. Month-to-date ends on the selected end date; deposits are separate liabilities. Guest closing = opening + charges − net receipts − AR − folio credit, covering known dated items only. Full stay ledger is a current complete snapshot. Shift filters use completed handover windows for timestamped events; nights are not assigned to shifts. Visible reception events are counted once per event on the posted business day. Physical card issuance and external stored value are not connected.','Halaman ini memilih hari perniagaan direkod dan memaparkan hari transaksi Malaysia berasingan; tarikh lama tiada tidak diteka. Jumlah bulanan berakhir pada tarikh akhir dipilih; deposit ialah liabiliti berasingan. Baki akhir = awal + caj − terimaan bersih − AR − kredit folio untuk item bertarikh diketahui. Lejar penuh ialah petikan semasa. Syif menggunakan jendela serahan lengkap bagi rekod bermasa; malam tidak ditugaskan kepada syif. Setiap rekod penerimaan yang dibenarkan dikira sekali pada hari perniagaan direkod. Kad fizikal dan nilai tersimpan luar belum disambung.'):
   ['housekeepingCalendar','housekeepingList'].includes(data.kind)?rateLabel('保洁按任务日期统计，检查按马来西亚操作日统计。日历不推断历史脏净。房间检查不代表任务审批。','Tasks follow scheduled dates. Inspections use Malaysian operation dates. No historical cleaning status or task approval is inferred.','Tugas mengikut tarikh yang dijadualkan. Pemeriksaan mengikut tarikh operasi Malaysia. Status kebersihan lalu dan kelulusan tugas tidak diandaikan.'):
   data.kind==='rateHistory'?rateLabel('按受影响房价日筛选；操作时间另列，原快照保留。','Filtered by affected rate date; recorded time is separate and original snapshots remain.','Ditapis mengikut tarikh kadar terjejas; masa rekod berasingan dan petikan asal kekal.'):
   data.kind==='invoice'?rateLabel('完整住宿项费用快照，不按查询区间切割账项；仅内部核对，无税务提交。搜索住宿项编号可查看单项。','Full stay charges, not sliced by query dates; internal review only, no tax submission. Search a stay ID for one invoice.','Caj penuh penginapan, tidak dipotong mengikut julat; semakan dalaman sahaja, tiada penyerahan cukai. Cari ID penginapan untuk satu invois.'):
   data.kind==='salesSummary'?rateLabel('按已记录的预订类型和公司分组；没有业务员归属时不推断。','Groups recorded booking types and companies; salesperson attribution is not inferred.','Kumpulan jenis tempahan dan syarikat direkod; jurujual tidak disimpulkan.'):
   data.kind==='customerDetails'?rateLabel('每住宿项独立显示，不按同名合并客户；账页余额为当前完整快照。','One row per stay; matching names do not merge customers. Balances are current complete folios.','Satu baris setiap penginapan; nama sama tidak menggabungkan pelanggan. Baki ialah folio penuh semasa.'):
   data.kind==='quickNoteSummary'?rateLabel('仅本版本起保存的备注历史；旧备忘录无营业日，不倒填。','History begins with this version; legacy notes without a business date are not backdated.','Sejarah bermula versi ini; nota lama tanpa hari perniagaan tidak ditarikh semula.') : '';
  $('[data-parity-note]').textContent=note+' '+rateLabel('历史未注明日期账项数（当前门店及住宿筛选，非所选日期新增；旧记录不推测补日）：','Historical items without recorded dates (current store/stay filters, not additions in this date range; dates are never inferred): ','Item sejarah tanpa tarikh (penapis premis/penginapan, bukan tambahan julat ini; tarikh tidak diteka): ')+report.unallocated;
  output.textContent='';csv.disabled=false;return report;
 }catch{output.textContent=rateLabel('查询无效：请检查日期及范围。','Invalid query: check dates and range.','Pertanyaan tidak sah: semak tarikh dan julat.');$('[data-parity-results]').textContent='';$('[data-parity-note]').textContent='';csv.disabled=true;return null;}
}
function parityDownload(text,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href);}
$('#content').addEventListener('submit',event=>{
 if(event.target.matches('[data-parity-query]')){event.preventDefault();runParityQuery();}
 if(event.target.matches('[data-parity-ical]')){event.preventDefault();const form=event.target;try{const rows=previewIcal(form.elements.ics.value);form.querySelector('[data-ical-preview]').textContent=rows.map(r=>r.start+' → '+r.end+(r.summary?' · '+r.summary:'')).join('\n');form.querySelector('output').textContent=rateLabel('只读预览区间数：','Read-only preview intervals: ','Selang pratonton baca sahaja: ')+rows.length;}catch{form.querySelector('[data-ical-preview]').textContent='';form.querySelector('output').textContent=rateLabel('ICS格式不支持或无效；未导入。','Unsupported or invalid ICS; nothing imported.','ICS tidak disokong atau tidak sah; tiada import.');}}
});
$('#content').addEventListener('change',event=>{
 const form=event.target.closest('[data-parity-query]');if(!form)return;
 if(['dateType','method'].includes(event.target.name))receiptDrills.delete(form);
 runParityQuery();
});
$('#content').addEventListener('input',event=>{if(event.target.closest('[data-parity-query]')){$('[data-parity-csv]').disabled=true;}});
$('#content').addEventListener('click',event=>{
 const form=$('[data-parity-query]');
 if(!form)return;
 const target=event.target.closest('[data-transaction-view]');
 if(target){
  receiptDrills.delete(form);
  form.elements.kind.value=target.dataset.transactionView;form.elements.dateType.value='start';
  form.elements.kind.dispatchEvent(new window.Event('change',{bubbles:true}));return;
 }
 const drill=event.target.closest('[data-transaction-drill]');
 if(drill){drillReceipt(form,runParityQuery(),Number(drill.dataset.transactionDrill));return;}
 if(event.target.closest('[data-receipt-back]')){
  const previous=receiptDrills.get(form);if(!previous)return;
  receiptDrills.delete(form);
  for(const [k,v] of Object.entries(previous.original))form.elements[k].value=v;
  form.elements.kind.dispatchEvent(new window.Event('change',{bubbles:true}));return;
 }
 if(event.target.closest('[data-parity-csv]')){
  const report=runParityQuery({reuse:true});if(!report)return;
  const scope=reportScope(state,propertyId);
  const rows=report.rows.map(row=>Object.fromEntries(report.columns.map(k=>[k,reportCell(report,k,row[k],scope,lang)])));
  parityDownload(parityCsv({...report,rows},k=>parityLabel(reportColumn(report,k),lang)),'jovian-'+report.kind+'-'+report.from+'-'+report.to+'.csv','text/csv;charset=utf-8');
 }
 if(event.target.closest('[data-parity-ical-export]')){const form=$('[data-parity-query]');try{parityDownload(occupancyIcal(state,{propertyId,resourceId:$('[data-parity-ical] [name=resourceId]').value,from:form.elements.from.value,to:form.elements.to.value}),'jovian-occupancy.ics','text/calendar;charset=utf-8');}catch{$('[data-parity-ical] output').textContent=rateLabel('请检查日期、资源、未分房或逾期在住；有未确定区间时拒绝导出。','Check dates, resource, unassigned or overdue stays; unresolved intervals prevent export.','Semak tarikh, sumber, penginapan tanpa bilik atau lewat; selang belum pasti menghalang eksport.');}}
});

$('#content').addEventListener('change',event=>{
 const form=event.target.closest('[data-directory-save]');if(!form||event.target.name!=='entryId')return;
 const row=directoryEntries(state,propertyId).find(r=>r.entryId===event.target.value);
 for(const input of form.elements)if(input.name&&input.name!=='entryId')input.value=['unitAmount','baseAmount'].includes(input.name)&&row?.[input.name]!=null?(row[input.name]/100).toFixed(2):row?.[input.name]??'';
});
$('#content').addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('[data-directory-save],[data-customer-tag]'))return;
 event.preventDefault();const data=Object.fromEntries(new FormData(form)),button=form.querySelector('button');button.disabled=true;
 try{if(form.matches('[data-directory-save]')){for(const k of ['unitAmount','baseAmount','minHours','unitHours','maxHours'])if(k in data)data[k]=['unitAmount','baseAmount'].includes(k)?toMinor(data[k]):Number(data[k]);if('active' in data)data.active=data.active==='true';await commit({type:'directory_entry_save',kind:form.dataset.directorySave,...data});}
 else await commit({type:'customer_tag_set',...data,active:data.active==='true'});render();}
 catch(error){form.querySelector('output').textContent=errorText(error);button.disabled=false;}
});

$('#detail-body').addEventListener('click',event=>{const b=event.target.closest('[data-issue-invoice]');if(b)showIssueInvoice(b.dataset.issueInvoice);});
$('#detail-body').addEventListener('click',event=>{
 const button=event.target.closest('[data-internal-invoice]');if(!button)return;
 const o=state.orders.find(o=>o.propertyId===propertyId&&o.id===button.dataset.internalInvoice);if(!o)return;
 const report=parityReport(state,{propertyId,from:o.start,to:o.start,kind:'invoice',search:o.id});report.rows=report.rows.filter(r=>r.orderId===o.id);
 openUtility(parityLabel('invoice',lang),'<section data-internal-invoice-view><button type="button" data-invoice-print>'+rateLabel('打印内部账单','Print internal invoice','Cetak invois dalaman')+'</button><p>'+rateLabel('内部费用核对，无税务提交。金额为MYR；押金单独列示。','Internal charge review, no tax submission. Amounts are MYR; deposits are separate.','Semakan caj dalaman, tiada penyerahan cukai. Amaun dalam MYR; deposit berasingan.')+'</p>'+parityReportTable(report,lang,escape,state)+'</section>');
});

$('#content').addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('[data-operations-command]'))return;event.preventDefault();const data=Object.fromEntries(new FormData(form)),type=form.dataset.operationsCommand;
 if('quantity'in data)data.quantity=Number(data.quantity);
 if(type==='inspection_record'){data.results=[...form.querySelectorAll('[data-inspection-item]')].filter(i=>!i.dataset.roomType||i.dataset.roomType===state.resources.find(r=>r.id===data.resourceId)?.roomTypeId).map(i=>({itemId:i.dataset.inspectionItem,passed:i.checked}));for(const k of Object.keys(data))if(k.startsWith('inspection:'))delete data[k];}
 const button=form.querySelector('button');button.disabled=true;
 try{await commit({type,...data});render();}catch(error){form.querySelector('output').textContent=errorText(error);button.disabled=false;}
});

$('#content').addEventListener('change',event=>{
 if(event.target.name!=='taskId'||!event.target.closest('[data-operations-command="housekeeping_task"]'))return;
 const form=event.target.form,row=(state.operationsHistory||[]).filter(r=>r.propertyId===propertyId&&r.taskId===event.target.value).at(-1);if(!row)return;
 for(const key of ['resourceId','date','assignee','status','note'])form.elements[key].value=row[key]||'';
});

function updateInspectionItems(){
 const form=document.querySelector('[data-operations-command="inspection_record"]');if(!form)return;
 const roomTypeId=state.resources.find(r=>r.id===form.elements.resourceId.value&&r.propertyId===propertyId)?.roomTypeId;
 for(const input of form.querySelectorAll('[data-inspection-item]')){const applies=!input.dataset.roomType||input.dataset.roomType===roomTypeId;input.disabled=!applies;input.closest('label').hidden=!applies;}
}
$('#content').addEventListener('change',event=>{if(event.target.matches('[data-operations-command="inspection_record"] [name=resourceId]'))updateInspectionItems();});

$('#content').addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('[data-completion-command]'))return;event.preventDefault();const data=Object.fromEntries(new FormData(form));for(const key of ['amount','quantity','hours'])if(key in data)data[key]=key==='amount'?toMinor(data[key]):Number(data[key]);const button=form.querySelector('button');button.disabled=true;
 try{await commit({type:form.dataset.completionCommand,...data});render();}catch(error){form.querySelector('output').textContent=errorText(error);button.disabled=false;}
});

$('#utility-body')?.addEventListener('click',event=>{if(event.target.closest('[data-invoice-print]')){printWithPaper('invoice-print');}});

$('#content').addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('[data-desk-command]'))return;event.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{const data=Object.fromEntries(new FormData(form));if('active' in data)data.active=data.active==='true';await commit({type:form.dataset.deskCommand,...data});render();}catch(error){form.querySelector('output').textContent=errorText(error);button.disabled=false;}
});
$('#content').addEventListener('click',event=>{if(event.target.closest('[data-desk-print]')){document.body.classList.add('desk-print');try{window.print();}finally{document.body.classList.remove('desk-print');}}});

$('#content').addEventListener('click',async event=>{if(event.target.closest('[data-desk-copy]')){const section=event.target.closest('[data-desk-section]'),value=event.target.closest('[data-desk-copy]').dataset.copyText;try{await navigator.clipboard.writeText(value);section.querySelector('[data-desk-copy-status]').textContent=rateLabel('已复制','Copied','Disalin');}catch{section.querySelector('[data-desk-copy-status]').textContent=rateLabel('请手动选择正文复制','Select text to copy manually','Pilih teks untuk salin manual');}}});

$('#content').addEventListener('submit',event=>{const form=event.target;if(!form.matches('[data-hour-grid]'))return;event.preventDefault();try{const rows=hourlyInventory(state,propertyId,form.elements.usageDate.value,form.elements.resourceId.value);form.querySelector('[data-hour-grid-result]').innerHTML='<table><tbody>'+rows.map(r=>'<tr><th>'+r.startTime+'–'+r.endTime+'</th><td>'+({available:rateLabel('可预订','Available','Tersedia'),reserved:rateLabel('已预订','Reserved','Ditempah'),blocked:rateLabel('关房','Blocked','Disekat'),occupied:rateLabel('在住未释放','In-house, unreleased','Dihuni, belum dilepaskan')}[r.status])+'</td><td>'+escape(r.cleaning)+'</td></tr>').join('')+'</tbody></table>';form.querySelector('output').textContent='';}catch(error){form.querySelector('[data-hour-grid-result]').textContent='';form.querySelector('output').textContent=errorText(error);}});

$('#utility-body').addEventListener('click',event=>{if(event.target.closest('[data-stay-print]')){printWithPaper('stay-print');}});

$('#content').addEventListener('change',event=>{if(event.target.matches('[data-desk-section="quickReply"] [name=entryId]')){const row=deskReplies(state,propertyId).find(r=>(r.entryId||r.id)===event.target.value),form=event.target.form;for(const k of ['name','text'])form.elements[k].value=row?.values[k]||'';form.elements.active.value=String(row?.active!==false);}});

$('#content').addEventListener('click',event=>{const button=event.target.closest('[data-desk-summary] [data-view]');if(button)goView(button.dataset.view);});

$('#content').addEventListener('submit',async event=>{
 const form=event.target;
 if(form.matches('[data-daily-query]')){event.preventDefault();const data=Object.fromEntries(new FormData(form));if(!isDate(data.date))return;dailyDate=data.date;$('#content').innerHTML=dailyStayPage({dailyGroup,showOccupant,state,propertyId,date:dailyDate,query:data.query,status:data.status,roomType:data.roomType,roomGroup:data.roomGroup,source:data.source,roomState:data.roomState,queue:event.submitter?.dataset.dailyQueue??data.queue,t,lang,escape});return;}
 if(!form.matches('[data-source-command]'))return;
 event.preventDefault();const data=Object.fromEntries(new FormData(form));if(data.active!==undefined)data.active=data.active==='true';
 const output=form.querySelector('output');try{await commit({type:form.dataset.sourceCommand,...data});}catch(error){output.textContent=errorText(error);}
});
$('#content').addEventListener('change',event=>{
 const form=event.target.closest('[data-source-command]');if(!form)return;
 const key=event.target.name;let row;
 if(key==='sourceId')row=channelSources(state,propertyId).find(r=>r.sourceId===event.target.value);
 if(key==='draftId')row=messageDrafts(state,propertyId).find(r=>r.draftId===event.target.value);
 if(!row)return;for(const [k,v] of Object.entries(row))if(form.elements[k]&&!['sourceId','draftId','reason'].includes(k))form.elements[k].value=String(v);
});

$('#content').addEventListener('submit',event=>{
 if(!event.target.matches('[data-request-query]'))return;event.preventDefault();const data=Object.fromEntries(new FormData(event.target));let count=0;
 for(const row of document.querySelectorAll('[data-request-row]')){row.hidden=!!((data.status&&row.dataset.requestState!==data.status)||(data.query&&!row.textContent.toLowerCase().includes(data.query.toLowerCase())));if(!row.hidden)count++;}event.target.querySelector('output').textContent=String(count);
});

Object.assign(words.zh,{source_disabled:'此人工来源已停用；请选择启用来源。'});Object.assign(words.en,{source_disabled:'This manual source is disabled; choose an enabled source.'});Object.assign(words.ms,{source_disabled:'Sumber manual ini tidak aktif; pilih sumber aktif.'});

$('#content').addEventListener('submit',event=>{
 if(!event.target.matches('[data-audit-read-query]'))return;event.preventDefault();const data=Object.fromEntries(new FormData(event.target));let count=0;
 for(const row of document.querySelectorAll('[data-audit-read-row]')){row.hidden=!!((data.from&&row.dataset.date<data.from)||(data.to&&row.dataset.date>data.to)||(data.query&&!row.textContent.toLowerCase().includes(data.query.toLowerCase())));if(!row.hidden)count++;}event.target.querySelector('output').textContent=String(count);
});

$('#content').addEventListener('click',event=>{const button=event.target.closest('[data-audit-read] [data-view]');if(button)goView(button.dataset.view);});

$('#content').addEventListener('click',event=>{const button=event.target.closest('[data-preparation-step]');if(button)goView(button.dataset.preparationStep);});
$('#content').addEventListener('submit',event=>{
 if(!event.target.matches('[data-preparation-query]'))return;event.preventDefault();const form=event.target,data=Object.fromEntries(new FormData(form));
 try{const html=bookingPreparationPanel({state,propertyId,...data,lang,escape});form.closest('[data-booking-preparation]').outerHTML=html;}catch{form.querySelector('output').textContent=rateLabel('日期范围无效，最多31日。','Invalid dates; at most 31 days.','Tarikh tidak sah; maksimum 31 hari.');}
});
// 快速填充: typing one default price fills all seven weekdays.
document.addEventListener('input',event=>{const fill=event.target.closest?.('[data-fill-week]');if(!fill)return;const form=fill.form;for(let i=0;i<7;i++){const f=form?.elements['wk'+i];if(f)f.value=fill.value;}});
