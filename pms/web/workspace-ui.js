import {testOrderCleanup,folio,deskReplies,deskSettings,deskTasks,deskSettingFields} from '../src/demo-store.js';
import {parityKinds,parityReport,parityCsv,shortReceiptId} from '../src/financial-reports.js';
import {mealEntitlements,housekeepingTasks} from '../src/demo-store.js';
import { nightAuditExceptions, nextDay, noticeKinds, noticeLevels, noticeDefaults, noticeRuleKinds, severityOf } from '../src/demo-store.js';
import { isBoxed, blockType } from '../src/inventory-actions.js';
import {calendarInventory,inventoryAt,inventoryBusinessDate,overdueOn} from '../src/rate-availability.js';
// Visual shell shared by every workspace page. Business actions stay in app.js.
const paths={home:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',calendar:'M4 5h16v16H4ZM7 2v6m10-6v6M4 10h16m-12 4h2m4 0h2m-8 4h2',channels:'M4 4h6v6H4Zm10 10h6v6h-6ZM7 10v7h7m3-3V7h-7',orders:'M7 4H4v18h16V4h-3M8 2h8v5H8Zm0 10h8m-8 5h8',customers:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m14-17a4 4 0 0 1 0 8m6 9v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',stats:'M4 21V3m0 18h18M8 17v-5m5 5V6m5 11V9',settings:'m9 3-1 3-3 1 1 3-3 2 3 2-1 3 3 1 1 3h4l1-3 3-1-1-3 3-2-3-2 1-3-3-1-1-3Zm6 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',clean:'m4 20 10-10m-3-4 4-4 7 7-4 4Zm-1 8 4 4m-8-1 4 4',audit:'M12 8v5l4 2M3 11a9 9 0 1 1 3 8M3 4v7h7',cash:'M3 6h18v14H3Zm0 4h18m-7 4h7v3h-7Z',message:'M3 3h18v14H9l-5 4v-4H3Zm4 5h10m-10 4h6',headset:'M3 14v-2a9 9 0 0 1 18 0v2M3 12h4v8H3Zm14 0h4v8h-4m2 0v2h-6',help:'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',lock:'M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4Zm8 4v4',globe:'M2 12h20M12 2a19 19 0 0 1 0 20 19 19 0 0 1 0-20m10 10a10 10 0 1 1-20 0 10 10 0 0 1 20 0',bell:'M12 3a6 6 0 0 1 6 6c0 5 2 6 2 6H4s2-1 2-6a6 6 0 0 1 6-6Zm-2 14a2 2 0 0 0 4 0',grid:'M3 3h4v4H3Zm7 0h4v4h-4Zm7 0h4v4h-4ZM3 10h4v4H3Zm7 0h4v4h-4Zm7 0h4v4h-4ZM3 17h4v4H3Zm7 0h4v4h-4Zm7 0h4v4h-4ZM17 17h4v4h-4Z',collapse:'m14 5-7 7 7 7m7-14-7 7 7 7',refresh:'M20 7a9 9 0 1 0 1 8m-1-13v6h-6',logout:'M9 3H3v18h6m6-15 6 6-6 6m-9-6h15',pig:'M19 7h3v9h-3l-2 4h-3v-3H9v3H6l-2-5H2V9l3-4h10l4 2Zm-9-5h4m2 7h.01',single:'M3 10 12 3l9 7M5 9v12h14V9m-10 5 2 2 4-5',summary:'M5 3h14v18H5Zm3 5h8m-8 4h8m-8 4h8',moon:'M15 3a8 8 0 1 0 6 14 9 9 0 0 1-6-14'};
export const icon=name=>`<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.summary}"/></svg>`;
export const shellWords={zh:{channels:'渠道',customers:'客户',mainOrders:'订单',navCalendar:'日历',navSummary:'房情表',navOverview:'房态表',collapseNavigation:'收起导航',expandNavigation:'展开导航',batchCleaning:'批量置脏/净',batchRoomState:'批量开/关房',today:'今天',todayShort:'今',customerDirectory:'住客资料',customerDirectoryNote:'来自本店现有订单的联系人记录；尚无独立CRM合并和去重审核。',relatedOrders:'关联订单',notConnected:'未连接',readConnection:'刷新连接状态',connectionUnknown:'连接状态尚未读取',openMessages:'打开OTA客人聊天',filterCustomers:'搜索姓名、邮箱、手机号、订单号',noCustomers:'本店暂无住客联系人',customerCount:'联系人记录',closeGroups:'收起',openGroups:'展开',viewInstructions:'查看说明',nightAuditLabel:'夜审',nightAuditUnavailable:'未启用',collapseGroupNote:'点击展开可恢复房型下的全部房号。',settingsGroupStay:'住宿设置',enterpriseCustomers:'企业客户',bundleSettings:'包栋设置',cashierRates:'收银汇率',mealDesk:'餐食',hkOverview:'任务概览',hkTaskList:'任务列表',settingsGroupHousekeeping:'保洁设置',consumables:'易耗品',taxSettings:'税费设置',printSettings:'打印设置',importCenter:'导入中心',smartorderSync:'SmartOrder 同步',nobedsSync:'Nobeds 同步',paymentMethods:'收款方式设置',invoiceSettings:'发票设置',promoCodes:'促销码',settingsGroupFinance:'财务设置',cashNoteSettings:'记一笔设置',cashNotes:'记一笔',settingsGroupAccounts:'账号管理',settingsGroupStore:'门店设置',settingsGroupGeneral:'通用设置',settingsGroupIntegrations:'第三方集成',roomSettings:'房间设置',rateHistory:'改价记录',ratePlanSettings:'价格计划',frontDeskSettings:'前台设置',calendarTools:'工具',moreActions:'更多操作',editOrder:'修改订单'},en:{channels:'Channels',customers:'Guests',mainOrders:'Orders',navCalendar:'Calendar',navSummary:'Room summary',navOverview:'Room status',collapseNavigation:'Collapse navigation',expandNavigation:'Expand navigation',batchCleaning:'Bulk dirty / clean',batchRoomState:'Bulk open / close',today:'Today',todayShort:'Now',customerDirectory:'Guest contacts',customerDirectoryNote:'Contacts from existing property bookings; independent CRM merge and deduplication review are not implemented.',relatedOrders:'Related bookings',notConnected:'Not connected',readConnection:'Refresh connection',connectionUnknown:'Connection not read yet',openMessages:'Open OTA guest inbox',filterCustomers:'Search name, email, phone or booking',noCustomers:'No guest contacts in this property',customerCount:'Contact records',closeGroups:'Collapse',openGroups:'Expand',viewInstructions:'View notes',nightAuditLabel:'Night audit',nightAuditUnavailable:'Not enabled',collapseGroupNote:'Expand to restore all unit rows.',settingsGroupStay:'Accommodation',enterpriseCustomers:'Corporate clients',bundleSettings:'Whole-property bundles',cashierRates:'Cashier currencies',mealDesk:'Meals',hkOverview:'Task overview',hkTaskList:'Task list',settingsGroupHousekeeping:'Housekeeping',consumables:'Consumables',taxSettings:'Taxes',printSettings:'Printing',importCenter:'Import centre',smartorderSync:'SmartOrder sync',nobedsSync:'Nobeds sync',paymentMethods:'Payment methods',invoiceSettings:'Invoices',promoCodes:'Promo codes',settingsGroupFinance:'Finance',cashNoteSettings:'Bookkeeping items',cashNotes:'Bookkeeping',settingsGroupAccounts:'Accounts',settingsGroupStore:'Property',settingsGroupGeneral:'General',settingsGroupIntegrations:'Integrations',roomSettings:'Rooms',rateHistory:'Rate change log',ratePlanSettings:'Rate plans',frontDeskSettings:'Front desk settings',calendarTools:'Tools',moreActions:'More actions',editOrder:'Edit booking'},ms:{channels:'Saluran',customers:'Tetamu',mainOrders:'Pesanan',navCalendar:'Kalendar',navSummary:'Ringkasan bilik',navOverview:'Status bilik',collapseNavigation:'Tutup navigasi',expandNavigation:'Buka navigasi',batchCleaning:'Kotor / bersih pukal',batchRoomState:'Buka / tutup pukal',today:'Hari ini',todayShort:'Kini',customerDirectory:'Kenalan tetamu',customerDirectoryNote:'Kenalan daripada tempahan hartanah. Penggabungan CRM dan semakan pendua belum tersedia.',relatedOrders:'Tempahan berkaitan',notConnected:'Belum disambung',readConnection:'Muat semula sambungan',connectionUnknown:'Status belum dibaca',openMessages:'Buka peti masuk OTA',filterCustomers:'Cari nama, e-mel, telefon atau tempahan',noCustomers:'Tiada kenalan tetamu',customerCount:'Rekod kenalan',closeGroups:'Tutup',openGroups:'Buka',viewInstructions:'Lihat nota',nightAuditLabel:'Audit malam',nightAuditUnavailable:'Belum aktif',collapseGroupNote:'Buka untuk lihat semua unit.',settingsGroupStay:'Tetapan penginapan',enterpriseCustomers:'Pelanggan korporat',bundleSettings:'Pakej seluruh unit',cashierRates:'Mata wang juruwang',mealDesk:'Hidangan',hkOverview:'Gambaran tugas',hkTaskList:'Senarai tugas',settingsGroupHousekeeping:'Pengemasan',consumables:'Bahan guna habis',taxSettings:'Cukai',printSettings:'Tetapan cetak',importCenter:'Pusat import',smartorderSync:'Segerak SmartOrder',nobedsSync:'Segerak Nobeds',paymentMethods:'Kaedah bayaran',invoiceSettings:'Tetapan invois',promoCodes:'Kod promosi',settingsGroupFinance:'Kewangan',cashNoteSettings:'Item catatan',cashNotes:'Catatan kewangan',settingsGroupAccounts:'Akaun',settingsGroupStore:'Hartanah',settingsGroupGeneral:'Umum',settingsGroupIntegrations:'Integrasi',roomSettings:'Bilik',rateHistory:'Log perubahan kadar',ratePlanSettings:'Pelan kadar',frontDeskSettings:'Tetapan kaunter',calendarTools:'Alat',moreActions:'Lagi tindakan',editOrder:'Ubah tempahan'}};
const staySettingsWords={
  hourlySettings:['钟点房设置','Hourly room settings','Tetapan bilik mengikut jam'],
  mealSettings:['餐食设置','Meal settings','Tetapan hidangan'],
  itemSettings:['消费项设置','Charge items','Tetapan item caj'],
  roomGroupSettings:['房间分组设置','Room groups','Tetapan kumpulan bilik'],
  sortSettings:['排序设置','Display order','Tetapan susunan'],
  settingsGroupCheckin:['自助入住','Self check-in','Daftar masuk sendiri'],
  selfCheckinSettings:['自助入住管理','Manage self check-in','Urus daftar masuk sendiri'],
  deskSwitches:['功能开关','Feature switches','Suis fungsi'],
  stayDefaults:['住宿默认规则','Stay defaults','Tetapan lalai penginapan'],
  deskAutomation:['前台自动化','Front desk automation','Automasi kaunter'],
  deskDirect:['直连订单规则','Direct connection rules','Peraturan tempahan sambungan terus'],
  deskShifts:['班次设置','Shift settings','Tetapan syif'],
  deskAutomationNote:['暂不支持在此设置自动排房、自动入住或自动退房。','Automatic room assignment, check-in and check-out cannot be configured here yet.','Penempatan bilik, daftar masuk dan daftar keluar automatik belum boleh ditetapkan di sini.'],
  deskDirectNote:['渠道订单自动排房和多天订单交叉排房暂不可配置。','Automatic assignment of channel bookings and room changes across nights cannot be configured here yet.','Penempatan automatik tempahan saluran dan pertukaran bilik bagi penginapan beberapa malam belum boleh ditetapkan di sini.'],
  deskImmediate:['更改开关后立即保存。','Switch changes are saved immediately.','Perubahan suis disimpan serta-merta.'],
  deskNoHandover:['每天 00:00 自动交班尚未启用。','Automatic daily handover at 00:00 is unavailable.','Serahan automatik setiap hari pada 00:00 belum tersedia.']
};
for(const [key,labels] of Object.entries(staySettingsWords)){
  ['zh','en','ms'].forEach((lang,i)=>{shellWords[lang][key]=labels[i];});
}
const accommodationMenu=[
  ['resourcesSettings','roomSettings','settings'],['ratePlans','ratePlanSettings','cash'],
  ['hourlySettings','hourlySettings','audit'],['bundles','bundleSettings','home'],
  ['mealSettings','mealSettings','orders'],['itemSettings','itemSettings','cash'],
  ['roomGroupSettings','roomGroupSettings','grid'],['sortSettings','sortSettings','summary'],
  ['operationsDisplay','frontDeskSettings','settings'],['promoCodes','promoCodes','pig']
];
export function navigation(view,t,showNobeds=false,defaultRoomView='calendar'){
 const section=view=>['bookingEngineSetup','bookingPayments','icalWorkspace'].includes(view)?'channels':view==='enterprises'?'customers':view==='parityWorkspace'?'stats':['calendar','dailyStays','overview','roomBoard','mealDesk','tasks','rates','rateHistory','hkCalendar','hkList'].includes(view)?'rooms':['business','cashflow','comparison','audit','nightAudit','managerDaily','guestLedger','roomCharge','roomBusiness','roomMovement','extraCharge','cancellation','occupants','registration','commission','arLedger','arReports','cashNotes','dataCenter'].includes(view)?'stats':[...accommodationMenu.map(([id])=>id),'integration','nightAuditSettings','notifications','teamAccess','propertySite','propertyNew','cashNoteSettings','cashierRates','consumables','taxSettings','printSettings','invoiceSettings','importCenter','paymentMethods','bookingRequests','dataCleanup','smartorderSync','nobedsSync'].includes(view)?'settings':view;
 const roomHome=defaultRoomView==='dailyStays'?'dailyStays':'calendar';
 const mains=[['home','home','home'],[roomHome,'roomState','home'],['channels','channels','channels'],['orders','mainOrders','orders'],['customers','customers','customers'],['dataCenter','operationalReports','stats'],['resourcesSettings','settings','settings']];
 const group=section(view);
 const side={rooms:[['calendar','navCalendar','home'],['rates','rateInventory','cash'],['rateHistory','rateHistory','audit'],['overview','navSummary','summary'],['roomBoard','navOverview','summary'],['mealDesk','mealDesk','summary'],['tasks','tasks','clean'],['hkCalendar','hkOverview','clean'],['hkList','hkTaskList','clean']],orders:[['orders','orders','orders'],['audit','audit','audit']],stats:[['#','dataCenterGroup'],['dataCenter','dataCenter','summary'],['roomBusiness','dataCenterStay','stats'],['cashNotes','cashNotes','cash'],['#','reportCenterGroup'],['parityWorkspace','parityWorkspace','summary'],['arReports','arReports','stats'],['arLedger','arLedger','cash'],['managerDaily','managerDailyReport','stats'],['guestLedger','guestLedger','cash'],['roomCharge','roomChargeDetail','stats'],['roomBusiness','roomBusinessSummary','stats'],['roomMovement','roomMovementLog','audit'],['extraCharge','otherChargeDetail','cash'],['cancellation','cancellationPenaltyDetail','pig'],['occupants','roomOccupantDetail','single'],['registration','registrationRecord','audit'],['commission','commissionDetail','cash'],['comparison','comparison','summary'],['business','businessSummary','stats'],['cashflow','cashflowSummary','cash']],settings:[['#','settingsGroupStay'],...accommodationMenu,['#','settingsGroupFinance'],['cashNoteSettings','cashNoteSettings','cash'],['cashierRates','cashierRates','cash'],['taxSettings','taxSettings','cash'],['paymentMethods','paymentMethods','cash'],['invoiceSettings','invoiceSettings','audit'],['#','settingsGroupAccounts'],['teamAccess','teamAccess','lock'],['#','settingsGroupStore'],['propertySite','propertySite','globe'],['propertyNew','newProperty','home'],['#','settingsGroupGeneral'],['notifications','notifications','bell'],['nightAuditSettings','nightAuditSettings','audit'],['printSettings','printSettings','settings'],['importCenter','importCenter','settings'],['bookingRequests','bookingRequests','message'],['dataCleanup','dataMaintenance','refresh'],['#','settingsGroupHousekeeping'],['consumables','consumables','clean'],['#','settingsGroupCheckin'],['selfCheckinSettings','selfCheckinSettings','single'],['#','settingsGroupIntegrations'],['integration','integration','lock'],['smartorderSync','smartorderSync','refresh'],...(showNobeds?[['nobedsSync','nobedsSync','refresh']]:[]),['bookingEngineSetup','bookingEngineSetup','globe']],channels:[['channels','channels','channels'],['bookingEngineSetup','bookingEngineSetup','globe'],['bookingPayments','bookingPayments','cash'],['icalWorkspace','icalWorkspace','audit'],['parityWorkspace','parityWorkspace','summary']],customers:[['parityWorkspace','parityWorkspace','summary'],['customers','customerDirectory','customers'],['enterprises','enterpriseCustomers','customers']]}[group]||[];
 const buttons=items=>{
   // Single day is a tab of Calendar in the side rail, even when it is the top-level shortcut.
   const current=items===side&&view==='dailyStays'?'calendar':view;
   return items.map(([id,key,name])=>id==='#'?`<div class="side-group" role="presentation">${t(key)}</div>`:`<button data-view="${id}" class="${section(id)===group&&items===mains||id===current?'active':''}" ${id===current?'aria-current="page"':''}>${items===mains?'':icon(name)}<span>${t(key)}</span></button>`).join('');
 };
 return {main:buttons(mains),side:buttons(side)};
}
export function customersPage(state,pid,t,esc,query=''){
 const orders=state.orders.filter(o=>o.propertyId===pid),seen=new Map();
 for(const o of orders){const key=JSON.stringify([o.guest,o.email||'',o.phone||'']);if(!seen.has(key))seen.set(key,{guest:o.guest,email:o.email,phone:o.phone,country:o.country,guestLanguage:o.guestLanguage,orders:[]});seen.get(key).orders.push(o);}
 const rows=[...seen.values()].filter(g=>[g.guest,g.email,g.phone,...g.orders.map(o=>o.id)].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 return `<section class="panel directory-panel"><div class="panel-head"><h2>${t('customerDirectory')}</h2><span>${t('customerCount')}: ${rows.length}</span></div><input id="customer-query" class="directory-search" value="${esc(query)}" placeholder="${t('filterCustomers')}" aria-label="${t('filterCustomers')}"><p class="muted">${t('customerDirectoryNote')}</p><div class="table-wrap"><table><thead><tr>${['guest','phone','email','country','guestLanguage','relatedOrders'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(g=>`<tr><td><strong>${esc(g.guest)}</strong></td><td>${esc(g.phone||'—')}</td><td>${esc(g.email||'—')}</td><td>${esc(g.country||'—')}</td><td>${esc(g.guestLanguage||'—')}</td><td>${g.orders.map(o=>`<button data-open-stay="${esc(o.id)}">${esc(o.start)} · ${t(o.status)}</button>`).join(' ')}</td></tr>`).join('')}</tbody></table></div>${rows.length?'':`<p class="empty">${t('noCustomers')}</p>`}</section>`;
}
const channelCards = [
  { id: 'tripcom', name: 'Trip.com' },
  { id: 'agoda', name: 'Agoda' },
  { id: 'airbnb', name: 'Airbnb' },
  { id: 'booking', name: 'Booking.com' },
  { id: 'google', name: 'Google Hotels/Maps' },
  { id: 'hostelworld', name: 'Hostelworld', bedsOnly: true },
];
const channelManager = { id: 'nobeds', name: 'Nobeds' };

const channelStrings = {
  channelConfigure: ['配置', 'Configure', 'Konfigurasi'],
  channelSettings: ['渠道设置', 'channel settings', 'tetapan saluran'],
  channelNotSetUp: ['未配置', 'Not set up', 'Belum dikonfigurasi'],
  channelRoomsBeds: ['客房及床位', 'Rooms and beds', 'Bilik dan katil'],
  channelBeds: ['仅床位', 'Beds only', 'Katil sahaja'],
  channelManagerType: ['付费渠道管理器', 'Paid channel manager', 'Pengurus saluran berbayar'],
  channelTrialPending: ['已保存配置 · 待试运行', 'Configuration saved · trial pending', 'Konfigurasi disimpan · menunggu semakan'],
  channelTrialIncomplete: ['试运行未通过', 'Read check incomplete', 'Semakan bacaan belum lengkap'],
  channelInactive: ['Nobeds 账号未启用', 'Nobeds account inactive', 'Akaun Nobeds tidak aktif'],
  channelReadVerified: ['上次只读检查通过', 'Last read check passed', 'Semakan bacaan terakhir berjaya'],
  channelReadError: ['无法读取连接状态', 'Unable to read connection status', 'Status sambungan gagal dibaca'],
  channelAccounts: ['酒店 / 账号', 'Hotels / accounts', 'Hotel / akaun'],
  channelMapping: ['房型与价格计划映射', 'Room and rate-plan mapping', 'Pemetaan bilik dan pelan kadar'],
  channelHistory: ['连接历史', 'Connection history', 'Sejarah sambungan'],
  channelLastCheck: ['最近一次试运行', 'Latest trial run', 'Semakan terakhir'],
  channelHelp: [
    '完成 Nobeds 连接及映射后，可通过 Nobeds 获取 OTA 预订，并同步库存、房价及销售限制。正式写入同步尚未启用。',
    'Connecting and mapping through Nobeds enables OTA reservation retrieval and synchronization of inventory, rates and restrictions. Live write sync is currently disabled.',
    'Sambungan dan pemetaan melalui Nobeds membolehkan pengambilan tempahan OTA serta penyegerakan inventori, kadar dan sekatan. Penyegerakan tulis langsung belum diaktifkan.',
  ],
  channelNoDataNote: [
    '本门店暂无已验证的 OTA 连接数据。请在 Nobeds 同步中查看配置及只读试运行。',
    'This property has no verified OTA connection data. Open Nobeds Sync for configuration and the read-only trial.',
    'Tiada data sambungan OTA yang disahkan untuk premis ini. Buka Segerak Nobeds untuk konfigurasi dan semakan baca sahaja.',
  ],
  channelAskAdmin: [
    '请联系本门店管理员，在设置 → 第三方集成 → Nobeds 同步查看配置及试运行。',
    'Ask your property administrator to open Settings → Integrations → Nobeds Sync for configuration and the trial.',
    'Minta pentadbir premis membuka Tetapan → Integrasi → Segerak Nobeds untuk konfigurasi dan semakan.',
  ],
  channelConnected: ['已连接', 'Connected', 'Disambungkan'],
  channelMixed: ['房源连接状态不一致', 'Mixed room connection states', 'Status sambungan bilik bercampur'],
  channelReported: ['Nobeds 已返回状态', 'Status reported by Nobeds', 'Status dilaporkan oleh Nobeds'],
  channelUnknown: ['只读报告未提供连接状态', 'No connection status in saved report', 'Tiada status sambungan dalam laporan'],
  channelAbsent: ['只读接口未提供 Google Hotels 数据', 'Google Hotels data is absent from the read-check payload', 'Data Google Hotels tiada dalam respons semakan'],
  channelMapped: ['已有映射编号', 'Mapping IDs present', 'ID pemetaan tersedia'],
  channelUnmapped: ['未映射', 'Unmapped', 'Belum dipetakan'],
  channelMappingUnknown: ['报告无映射数据', 'No mapping data in saved report', 'Tiada data pemetaan dalam laporan'],
  channelRoom: ['Nobeds 房源', 'Nobeds room', 'Bilik Nobeds'],
  channelHotelId: ['酒店编号', 'Hotel ID', 'ID hotel'],
  channelListingId: ['房源编号', 'Listing ID', 'ID penyenaraian'],
  channelUserId: ['账号编号', 'Account ID', 'ID akaun'],
  channelRoomId: ['OTA 房型编号', 'OTA room ID', 'ID bilik OTA'],
  channelRateId: ['价格计划编号', 'Rate plan ID', 'ID pelan kadar'],
  channelChecked: ['最近检查', 'Last check', 'Semakan terakhir'],
  channelSent: ['最近发送', 'Last send', 'Penghantaran terakhir'],
  channelError: ['最近错误', 'Last error', 'Ralat terakhir'],
  channelRedacted: ['已隐藏敏感内容', 'Sensitive details withheld', 'Butiran sensitif disembunyikan'],
  channelEmpty: ['暂无数据', 'No data', 'Tiada data'],
  channelTools: ['运营工具', 'Operations tools', 'Alat operasi'],
};
export const channelWords = Object.fromEntries(['zh', 'en', 'ms'].map((lang, index) => [
  lang, Object.fromEntries(Object.entries(channelStrings).map(([key, labels]) => [key, labels[index]])),
]));

export function channelManagerStatus(t, provider) {
  const state = provider?.state || 'connectionUnknown';
  const tone = state === 'channelReadVerified' ? 'positive' : state === 'notConnected' ? 'negative' : 'neutral';
  return `<span class="channel-status ${tone}">${t(state)}</span>`;
}

export function channelsPage({ t, esc, provider, selected, detail, canConfigure, canRefresh, canReadMessages }) {
  const channel = [...channelCards, channelManager].find(card => card.id === selected);
  const mark = card => `<img class="channel-mark" src="/web/channel-logos/${card.id}.png" alt="" width="52" height="48">`;
  const scope = card => t(card === channelManager ? 'channelManagerType' : card.bedsOnly ? 'channelBeds' : 'channelRoomsBeds');
  const configure = card => `<button type="button" class="primary" data-channel-open="${card.id}"
    aria-label="${esc(t('channelConfigure') + ' ' + card.name)}">${t('channelConfigure')}</button>`;
  const status = `<span data-channel-manager-status role="status">${channelManagerStatus(t, provider)}</span>`;
  const refresh = canRefresh ? `<button type="button" id="channel-refresh">${t('readConnection')}</button>` : '';
  const otaFor = entry => provider?.ota?.[entry.id === 'tripcom' ? 'trip' : entry.id];
  const mappingLabel = { mapped: 'channelMapped', unmapped: 'channelUnmapped', unknown: 'channelMappingUnknown' };
  const otaStatus = (ota, fallback) => {
    const key = ({
      connected: 'channelConnected', disconnected: 'notConnected', mixed: 'channelMixed',
      reported: 'channelReported', unknown: 'channelUnknown', notInPayload: 'channelAbsent',
    })[ota?.connection] ?? fallback;
    return `<span class="channel-status neutral">${t(key)}</span>`;
  };
  const card = entry => {
    const ota = otaFor(entry);
    return `<article class="channel-card">
      <div class="channel-card-head"><div><h3>${entry.name}</h3>
      ${entry === channelManager ? status : otaStatus(ota, 'channelNotSetUp')}
      </div>${mark(entry)}</div>
      <p>${scope(entry)}${ota && ota.connection !== 'notInPayload' ? ` · ${t(mappingLabel[ota.mapping])}` : ''}</p>
      ${configure(entry)}
    </article>`;
  };
  if (!channel) return `<section class="channels-workspace" aria-labelledby="channels-title">
    <div class="channel-heading"><h2 id="channels-title">${t('channels')}</h2>${refresh}</div>
    <section aria-labelledby="ota-channel-title"><h3 id="ota-channel-title">OTA Channel</h3>
      <div class="channel-grid">${channelCards.map(card).join('')}</div>
    </section>
    <section aria-labelledby="cm-title"><h3 id="cm-title">CM</h3>
      <div class="channel-grid">${card(channelManager)}</div>
    </section>
    <div class="channel-actions">
      ${canReadMessages ? `<button type="button" id="channel-messages">${t('openMessages')}</button>` : ''}
      <button type="button" data-rates-open>${t('rateInventory')}</button>
    </div>
  </section>`;

  const isManager = channel === channelManager;
  const sections = isManager ? ['channelHistory'] : ['channelAccounts', 'channelMapping', 'channelHistory'];
  const active = sections.includes(detail) ? detail : sections[0];
  const ota = otaFor(channel);
  const columns = isManager ? ['time', 'status'] : ['channelRoom', active, 'status'];
  const values = (room, fields) => fields.flatMap(([field, label]) => {
    const value = room[field];
    if (value == null) return [];
    return [`<div>${t(label)} <strong>${value === '[redacted]' ? t('channelRedacted') : esc(String(value))}</strong></div>`];
  }).join('');
  const accountFields = [['hotel_id', 'channelHotelId'], ['listing_id', 'channelListingId'], ['user_id', 'channelUserId']];
  const mappingFields = [...accountFields, ['room_id', 'channelRoomId'], ['rate_id', 'channelRateId'], ['lasterror', 'channelError']];
  const historyFields = [['lastcheck', 'channelChecked'], ['lastsend', 'channelSent'], ['lasterror', 'channelError']];
  const trialRow = isManager && provider?.checkedAt
    ? `<tr><td>${esc(provider.checkedAt)}<small>${t('channelLastCheck')}</small></td><td>${channelManagerStatus(t, provider)}</td></tr>`
    : '';
  const fields = { channelAccounts: accountFields, channelMapping: mappingFields, channelHistory: historyFields }[active];
  const detailRows = ota?.rooms.map(room => {
    const roomStatus = room.integration
      ? room.integration === '[redacted]' ? t('channelRedacted') : esc(room.integration)
      : t('channelUnknown');
    return `<tr><th scope="row">${esc(room.title ?? '—')} <small>${esc(String(room.roomId ?? '—'))}</small></th>
      <td>${values(room, fields) || '—'}</td>
      <td>${active === 'channelMapping' ? t(mappingLabel[room.mapping]) : roomStatus}</td></tr>`;
  }).join('');
  const emptyDetail = ota?.connection === 'notInPayload' ? 'channelAbsent'
    : ota ? mappingLabel[ota.mapping] : 'channelEmpty';
  return `<section class="channels-workspace" aria-labelledby="channel-detail-title">
    <nav class="channel-breadcrumb" aria-label="${t('channels')}">
      <button type="button" data-channel-open="">${t('channelConfigure')}</button>
      <span aria-hidden="true">›</span><span aria-current="page">${channel.name} ${t('channelSettings')}</span>
    </nav>
    <header class="channel-detail-header">
      ${mark(channel)}
      <div><h2 id="channel-detail-title" tabindex="-1">${channel.name} ${t('channelSettings')}</h2>
      <p>${scope(channel)} · ${isManager ? status : otaStatus(ota, 'notConnected')}</p>
      <p>${t('channelHelp')}</p></div>
    </header>
    <div class="channel-detail">
      <div class="channel-actions">
        ${canConfigure ? `<button type="button" class="primary" data-channel-settings>${t('nobedsSync')}</button>` : ''}
        ${refresh}
      </div>
      ${ota && ota.connection !== 'notInPayload' ? `<p class="channel-detail-note">${t(mappingLabel[ota.mapping])}
        · ${t('channelLastCheck')} ${esc(provider.checkedAt)}</p>` : ''}
      ${!ota && (!isManager || !canConfigure) ? `<p class="channel-detail-note">${t(canConfigure ? 'channelNoDataNote' : 'channelAskAdmin')}</p>` : ''}
      ${!isManager ? `<div class="channel-actions channel-sections" role="group" aria-label="${t('channelSettings')}">
        ${sections.map(key => `<button type="button" data-channel-detail="${key}" aria-pressed="${active === key}">${t(key)}</button>`).join('')}
      </div>` : `<h3>${t('channelHistory')}</h3>`}
      <div class="table-wrap"><table class="channel-table" aria-label="${t(active)}">
        <thead><tr>${columns.map(key => `<th scope="col">${t(key)}</th>`).join('')}</tr></thead>
        <tbody>${trialRow || detailRows || `<tr><td class="channel-empty" colspan="${columns.length}">${t(emptyDetail)}</td></tr>`}</tbody>
      </table></div>
    </div>
  </section>`;
}


// Night audit, business day and shift handover. Kept in an existing shell module
// because the deployed release install only refreshes files that already exist.
export const nightAuditWords = {
  zh: {
    nightAudit: '夜审', businessDay: '营业日', businessDateUnset: '尚未设定营业日', businessDateUnsetNote: '营业日只能由管理员设定一次，之后仅能通过夜审推进；不能当作可随意修改的日期。',
    setBusinessDate: '设定起始营业日', lastAudit: '上次夜审', neverAudited: '从未执行夜审', auditMode: '模式', manual: '手动', auto: '自动',
    auditExceptions: '待处理异常', required: '必须处理', advisory: '建议处理', noExceptions: '当前营业日没有待处理异常',
    no_show: '应入住未入住', overdue_checkout: '应离店未退房', box_expiring: '订单盒子到期', unsettled_history: '历史未结清',
    runNightAudit: '执行夜审并推进营业日', forceAudit: '仍有必须处理项，需强制并填写原因', auditReason: '强制原因', auditBlocked: '存在必须处理项，请先处理或填写强制原因',
    auditForced: '强制通过', auditHistory: '夜审记录', closedDate: '已审营业日', nextDate: '推进至', blocking: '遗留必须项', exceptions: '异常数',
    shifts: '班次设置', shiftName: '班次名称', shiftStart: '开始', shiftEnd: '结束', addShift: '新增班次', shiftNameHint: '名称唯一且不超过20字符，时间不可重叠',
    shiftOvernight: '跨午夜', deleteShift: '删除', handover: '交接班', handoverShift: '班次', runHandover: '确认交班', handoverNote: '备注',
    handoverHistory: '交班记录', handedBy: '交班人', window: '时段', receipts: '收款笔数', netReceived: '净收款', deposits: '押金净额', noShifts: '尚未配置班次',
    handoverDone: '交班已记录', businessDateNote: '营业日由夜审推进，交班记录归属当前营业日',
    cashStatus: '现金盘点', cashCount: '实点现金（MYR）', cashCountNote: '只核对本班收款减退款的净现金；押金是负债，单独列示、不计入抽屉现金。留空表示本班不盘点，系统不会替你填 0。',
    cashExpected: '期望净现金', cashVariance: '差异', cashNotCounted: '未盘点', cashBalanced: '已平', cashPending: '待管理员审批', cashApproved: '已审批',
    cashApprove: '审批差异', cashApproveReason: '审批原因／处理说明', cashApproveConfirm: '确认审批这笔现金差异？审批后不可撤销，实点与期望金额仍会原样保留。', cashApprovedBy: '审批人',
    cash_count: '请填写有效的实点金额（非负、最多两位小数）。', cash_variance_decided: '这笔差异已经处理，不能重复审批。',
    order: '订单', exceptionDate: '发生日期',
    audited: '该日期已被夜审关闭，需要管理员授权后才能修改', business_date: '尚未设定营业日',
    night_audit_exceptions: '存在必须处理的异常，不能直接夜审', shift_name: '班次名称重复',
    shift_overlap: '班次时间与其他班次重叠', shift_window: '交班时间区间无效', shift_in_use: '该班次已有交班记录，不能删除'
  },
  en: {
    nightAudit: 'Night audit', businessDay: 'Business date', businessDateUnset: 'Business date not set', businessDateUnsetNote: 'An administrator sets the business date once; afterwards only a night audit advances it. It is never a freely editable date.',
    setBusinessDate: 'Set opening business date', lastAudit: 'Last audit', neverAudited: 'No audit has run', auditMode: 'Mode', manual: 'Manual', auto: 'Automatic',
    auditExceptions: 'Open exceptions', required: 'Must resolve', advisory: 'Advisory', noExceptions: 'No open exceptions for the current business date',
    no_show: 'Arrival never checked in', overdue_checkout: 'Departure never checked out', box_expiring: 'Order box expiring', unsettled_history: 'History unsettled',
    runNightAudit: 'Run night audit and advance', forceAudit: 'Required items remain; a forced close needs a reason', auditReason: 'Reason', auditBlocked: 'Required items remain: resolve them or record a reason',
    auditForced: 'Forced', auditHistory: 'Audit history', closedDate: 'Date closed', nextDate: 'Advanced to', blocking: 'Required left', exceptions: 'Exceptions',
    shifts: 'Shifts', shiftName: 'Shift name', shiftStart: 'Start', shiftEnd: 'End', addShift: 'Add shift', shiftNameHint: 'Names are unique up to 20 characters and ranges cannot overlap',
    shiftOvernight: 'Overnight', deleteShift: 'Delete', handover: 'Shift handover', handoverShift: 'Shift', runHandover: 'Confirm handover', handoverNote: 'Note',
    handoverHistory: 'Handover records', handedBy: 'Handed over by', window: 'Window', receipts: 'Transactions', netReceived: 'Net received', deposits: 'Deposit net', noShifts: 'No shifts configured yet',
    handoverDone: 'Handover recorded', businessDateNote: 'The business date advances by night audit; handovers belong to the current business date',
    cashStatus: 'Cash count', cashCount: 'Cash counted (MYR)', cashCountNote: 'Reconcile the shift net cash only: payments less refunds. Deposits are a liability shown separately, never till cash. Leave blank to skip the count; the system never fills in a zero for you.',
    cashExpected: 'Expected net cash', cashVariance: 'Variance', cashNotCounted: 'Not counted', cashBalanced: 'Balanced', cashPending: 'Awaiting administrator approval', cashApproved: 'Approved',
    cashApprove: 'Approve variance', cashApproveReason: 'Reason / how it was handled', cashApproveConfirm: 'Approve this cash variance? This cannot be undone; the counted and expected amounts stay on the record.', cashApprovedBy: 'Approved by',
    cash_count: 'Enter a valid counted amount (non-negative, at most two decimals).', cash_variance_decided: 'This variance has already been decided and cannot be approved again.',
    order: 'Booking', exceptionDate: 'Date',
    audited: 'That date is closed by a night audit; only an administrator can change it', business_date: 'No business date has been set',
    night_audit_exceptions: 'Required exceptions remain, so the audit cannot close the day', shift_name: 'That shift name already exists',
    shift_overlap: 'That shift overlaps another shift', shift_window: 'The handover window is invalid', shift_in_use: 'That shift has handover records and cannot be deleted'
  },
  ms: {
    nightAudit: 'Audit malam', businessDay: 'Hari perniagaan', businessDateUnset: 'Hari perniagaan belum ditetapkan', businessDateUnsetNote: 'Pentadbir menetapkan hari perniagaan sekali sahaja; selepas itu hanya audit malam memajukannya. Ia bukan tarikh yang boleh diubah bebas.',
    setBusinessDate: 'Tetapkan hari perniagaan pembukaan', lastAudit: 'Audit terakhir', neverAudited: 'Audit belum pernah dijalankan', auditMode: 'Mod', manual: 'Manual', auto: 'Automatik',
    auditExceptions: 'Pengecualian terbuka', required: 'Wajib diselesaikan', advisory: 'Nasihat', noExceptions: 'Tiada pengecualian untuk hari perniagaan semasa',
    no_show: 'Ketibaan belum daftar masuk', overdue_checkout: 'Keluar belum didaftar', box_expiring: 'Kotak pesanan tamat tempoh', unsettled_history: 'Sejarah belum dijelaskan',
    runNightAudit: 'Jalankan audit malam dan majukan', forceAudit: 'Item wajib masih ada; paksaan perlu sebab', auditReason: 'Sebab', auditBlocked: 'Item wajib masih ada: selesaikan atau catat sebab',
    auditForced: 'Dipaksa', auditHistory: 'Sejarah audit', closedDate: 'Tarikh ditutup', nextDate: 'Dimajukan ke', blocking: 'Wajib tertinggal', exceptions: 'Pengecualian',
    shifts: 'Syif', shiftName: 'Nama syif', shiftStart: 'Mula', shiftEnd: 'Tamat', addShift: 'Tambah syif', shiftNameHint: 'Nama unik sehingga 20 aksara dan masa tidak bertindih',
    shiftOvernight: 'Lepas tengah malam', deleteShift: 'Padam', handover: 'Serahan syif', handoverShift: 'Syif', runHandover: 'Sahkan serahan', handoverNote: 'Catatan',
    handoverHistory: 'Rekod serahan', handedBy: 'Diserahkan oleh', window: 'Tempoh', receipts: 'Transaksi', netReceived: 'Bersih diterima', deposits: 'Bersih deposit', noShifts: 'Syif belum dikonfigurasi',
    handoverDone: 'Serahan direkod', businessDateNote: 'Hari perniagaan dimajukan oleh audit malam; serahan milik hari perniagaan semasa',
    cashStatus: 'Kiraan tunai', cashCount: 'Tunai dikira (MYR)', cashCountNote: 'Semak tunai bersih syif sahaja: kutipan tolak bayaran balik. Deposit adalah liabiliti yang disenaraikan berasingan, bukan wang dalam laci. Kosongkan untuk tidak mengira; sistem tidak akan mengisi sifar bagi anda.',
    cashExpected: 'Tunai bersih dijangka', cashVariance: 'Perbezaan', cashNotCounted: 'Belum dikira', cashBalanced: 'Seimbang', cashPending: 'Menunggu kelulusan pentadbir', cashApproved: 'Diluluskan',
    cashApprove: 'Lulus perbezaan', cashApproveReason: 'Sebab / cara dikendalikan', cashApproveConfirm: 'Lulus perbezaan tunai ini? Tindakan ini tidak boleh dibatalkan; jumlah dikira dan dijangka kekal pada rekod.', cashApprovedBy: 'Diluluskan oleh',
    cash_count: 'Masukkan jumlah dikira yang sah (bukan negatif, maksud dua perpuluhan).', cash_variance_decided: 'Perbezaan ini sudah diputuskan dan tidak boleh diluluskan semula.',
    order: 'Tempahan', exceptionDate: 'Tarikh',
    audited: 'Tarikh ini telah ditutup oleh audit malam; hanya pentadbir boleh mengubahnya', business_date: 'Hari perniagaan belum ditetapkan',
    night_audit_exceptions: 'Pengecualian wajib masih ada; audit tidak boleh dijalankan', shift_name: 'Nama syif sudah wujud',
    shift_overlap: 'Masa syif bertindih dengan syif lain', shift_window: 'Tempoh serahan tidak sah', shift_in_use: 'Syif ini mempunyai rekod serahan, tidak boleh dipadam'
  }
};

const rows = (list, t, escape) => list.length ? list.map(entry => `<tr><td>${escape(entry.date)}</td><td>${escape(entry.guest || '—')}</td><td>${escape(t(entry.kind))}${entry.severity==='required'?`<small>${escape(t(entry.kind==='no_show'?'auditArrivalActions':'auditDepartureActions'))}</small>`:''}</td><td><button data-action="details" data-id="${escape(entry.orderId)}">${escape(entry.guest||t('order'))}</button></td></tr>`).join('')
  : `<tr><td colspan="4">${escape(t('noExceptions'))}</td></tr>`;

// The business date is authoritative state, not a browser field: it can only move forward through an audit.
// Reference night-audit explainer: which exceptions block the audit and what is locked afterwards.
function auditRulesNote(lang,escape){
  const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
  const rows=[
    [L('应入住未入住','Arrival never checked in','Ketibaan belum daftar masuk'),true,L('入住日期在夜审日期当天或之前，但未办理入住','Arrival is on or before the audit date but the guest was not checked in','Tarikh ketibaan pada atau sebelum tarikh audit tetapi belum daftar masuk'),L('办理入住 / 取消预订 / 修改入住日期到夜审日期之后','Check in, cancel, or move arrival after the audit date','Daftar masuk, batal, atau alih ketibaan selepas tarikh audit')],
    [L('应离店未退房','Departure never checked out','Keluar belum didaftar'),true,L('离店日期在夜审日期当天或之前，但未办理退房','Departure is on or before the audit date but the guest was not checked out','Tarikh keluar pada atau sebelum tarikh audit tetapi belum daftar keluar'),L('办理退房 / 续住','Check out or extend','Daftar keluar atau lanjut')],
    [L('订单盒子到期','Order box expiring','Kotak pesanan tamat'),false,L('订单在订单盒子中，且入住日期在夜审日期当天或之前','Booking is in the order box and arrives on or before the audit date','Tempahan dalam kotak pesanan dan tiba pada atau sebelum tarikh audit'),L('可不处理，建议确认订单情况','Optional; confirm the booking','Pilihan; sahkan tempahan')],
    [L('历史未结清','Unsettled history','Belum selesai'),false,L('已退房的订单尚未结清','Checked-out booking is not settled','Tempahan yang telah keluar belum diselesaikan'),L('可不处理，建议确认账务','Optional; review the bill','Pilihan; semak bil')]];
  const after=[L('最后一个已审营业日及之前的房费不能修改。','Room charges on or before the last audited date cannot be changed.','Caj bilik pada atau sebelum tarikh audit terakhir tidak boleh diubah.'),
    L('入住日期早于等于最后已审日期的订单，不能撤销入住、拖动换房到已审日期。','Stays that arrived on or before the last audited date cannot undo check-in or be dragged into audited dates.','Penginapan yang tiba pada atau sebelum tarikh audit terakhir tidak boleh batal daftar masuk atau diseret ke tarikh yang diaudit.'),
    L('退房日期早于等于最后已审日期的订单，不能撤销退房；取消时间在已审日期之前的订单不能恢复。','Checkouts and cancellations dated on or before the last audited date cannot be reversed.','Daftar keluar dan pembatalan pada atau sebelum tarikh audit terakhir tidak boleh diterbalikkan.')];
  return `<details class="audit-rules"><summary>${escape(L('夜审规则说明','Night audit rules','Peraturan audit malam'))}</summary><div class="table-wrap"><table><thead><tr><th>${escape(L('异常类型','Exception','Pengecualian'))}</th><th>${escape(L('必须处理','Required','Wajib'))}</th><th>${escape(L('原因','Reason','Sebab'))}</th><th>${escape(L('建议处理方式','Suggested action','Tindakan dicadangkan'))}</th></tr></thead><tbody>${rows.map(([k,req,why,fix])=>`<tr><td>${escape(k)}</td><td>${req?`<b class="danger">${escape(L('是','Yes','Ya'))}</b>`:escape(L('否','No','Tidak'))}</td><td>${escape(why)}</td><td>${escape(fix)}</td></tr>`).join('')}</tbody></table></div><p class="muted">${escape(L('夜审后以下操作受限：','After the audit:','Selepas audit:'))}</p><ol class="muted">${after.map(x=>`<li>${escape(x)}</li>`).join('')}</ol></details>`;
}
const NA=(lang,zh,en,ms)=>lang==='zh'?zh:lang==='ms'?ms:en;
// 夜审一键操作: undo the latest audit; audit several past days in one batch.
function nightAuditTools(audits,businessDate,{escape,can,lang}){
 const last=audits.filter(a=>!a.undone).sort((x,y)=>x.businessDate<y.businessDate?1:-1)[0],undoable=last&&last.nextDate===businessDate;
 return `<section class="panel" data-night-audit-tools><div class="panel-head"><h2>${escape(NA(lang,'夜审一键操作','Night audit tools','Alat audit malam'))}</h2></div>
  <h3>${escape(NA(lang,'撤销最近一次夜审','Undo the latest audit','Batal audit terakhir'))}</h3>
  ${undoable?`<p>${escape(NA(lang,`撤销后营业日回到 ${last.businessDate}，可以继续修改这一天的订单，然后重新夜审。夜审时已置脏的连住房不会恢复。`,`The business date goes back to ${last.businessDate} so that day can be corrected and audited again. Rooms already turned dirty stay dirty.`,`Tarikh perniagaan kembali ke ${last.businessDate}.`))}</p>
  <label>${escape(NA(lang,'撤销原因','Reason','Sebab'))}<input id="audit-undo-reason" maxlength="500"></label><button id="night-audit-undo" ${can('night_audit_undo')||can('business_date_init')?'':'disabled'}>${escape(NA(lang,'撤销夜审','Undo audit','Batal audit'))}</button>`
   :`<p class="muted">${escape(NA(lang,'没有可撤销的夜审。','No audit to undo.','Tiada audit untuk dibatalkan.'))}</p>`}
  <h3>${escape(NA(lang,'历史批量夜审','Audit several past days','Audit beberapa hari lalu'))}</h3>
  <p class="muted">${escape(NA(lang,'营业日落后好几天时，从当前营业日开始逐天夜审到所选日期（最多 31 天）。任何一天有必须处理的异常就整批不执行；勾选“强制”并填写原因可跳过。','When the business date is several days behind, audit each day from the current business date through the chosen date (up to 31 days). Any day with required exceptions stops the whole batch unless you force it with a reason.','Audit setiap hari hingga tarikh dipilih (maksimum 31 hari).'))}</p>
  <div class="form-row"><label>${escape(NA(lang,'夜审到（含）','Audit through (inclusive)','Hingga'))}<input id="audit-batch-through" type="date" min="${escape(businessDate||'')}"></label>
  <label><input id="audit-batch-force" type="checkbox"> ${escape(NA(lang,'强制（有异常也执行）','Force (even with exceptions)','Paksa'))}</label>
  <label>${escape(NA(lang,'强制原因','Reason to force','Sebab'))}<input id="audit-batch-reason" maxlength="500"></label></div>
  <button id="night-audit-batch" ${can('night_audit')?'':'disabled'}>${escape(NA(lang,'批量夜审','Run batch audit','Jalankan audit pukal'))}</button>
 </section>`;
}
function shiftEditor(shifts,{t,escape,can}){
  return `<section class="panel"><div class="panel-head"><h2>${escape(t('shifts'))}</h2></div>
    <p class="muted">${escape(t('shiftNameHint'))}</p>
    <div class="table-wrap"><table><thead><tr><th>${escape(t('shiftName'))}</th><th>${escape(t('shiftStart'))}</th><th>${escape(t('shiftEnd'))}</th><th>${escape(t('action'))}</th></tr></thead><tbody>${
      shifts.length ? shifts.map(s => `<tr><td>${escape(s.name)}</td><td>${escape(s.start)}</td><td>${escape(s.end)}${s.end <= s.start ? ' · ' + escape(t('shiftOvernight')) : ''}</td><td>${can('shift_delete') ? `<button data-night-audit="shift-delete" data-shift="${escape(s.id)}">${escape(t('deleteShift'))}</button>` : ''}</td></tr>`).join('')
      : `<tr><td colspan="4">${escape(t('noShifts'))}</td></tr>`}</tbody></table></div>
    ${can('shift_save') ? `<div class="form-row"><label>${escape(t('shiftName'))}<input id="shift-name" maxlength="20"></label><label>${escape(t('shiftStart'))}<input id="shift-start" type="time" value="07:00" required></label><label>${escape(t('shiftEnd'))}<input id="shift-end" type="time" value="15:00" required></label></div><button id="shift-save" class="primary">${escape(t('addShift'))}</button>` : ''}
  </section>`;
}
function handoverSelector(handoverMode,{t,escape,can}){
  return `    <label>${escape(t('handoverMethod'))}<select id="handover-mode" ${can('shift_mode_save')?'':'disabled'}>
      ${['shift','shift_person'].map(mode=>`<option value="${mode}" ${mode===handoverMode?'selected':''}>${escape(t(mode==='shift'?'handoverByShift':'handoverByPerson'))}</option>`).join('')}
    </select></label>${can('shift_mode_save')?`<button id="handover-mode-save">${escape(t('apply'))}</button>`:''}`;
}
export function nightAuditPage(state, propertyId, { t, escape, currency, can, lang, settings=false }) {
  const limited=state.roomScopeLimited?.includes(propertyId);
  if(limited)can=()=>false;
  const businessDate = state.businessDate ?? null;
  const handoverMode=state.properties?.find(row=>row.id===propertyId)?.handoverMode||'shift';
  const audits = (state.nightAudits || []).slice().sort((a, b) => b.at.localeCompare(a.at));
  const shifts = state.shiftTypes || [];
  const handovers = (state.handovers || []).slice().sort((a, b) => b.at.localeCompare(a.at));
  const exceptions = businessDate ? nightAuditExceptions(state, businessDate, isBoxed) : [];
  const required = exceptions.filter(e => e.severity === 'required');
  const advisory = exceptions.filter(e => e.severity === 'advisory');
  const latest = audits[0] || null;
  const date = (value) => escape(new Date(value).toLocaleString(lang === 'zh' ? 'zh-CN' : lang === 'ms' ? 'ms-MY' : 'en-GB', { timeZone: 'Asia/Kuala_Lumpur' }));
  const head = `<section class="panel" ${settings?'data-night-audit-settings':'data-night-audit-workbench'}><div class="panel-head"><h2>${escape(t(settings?'nightAuditSettings':'nightAudit'))}</h2><span class="badge">${escape(businessDate || t('businessDateUnset'))}</span></div>
    ${limited?`<p role="status" data-desk-scope>${escape(t('deskScopeShift'))}</p>`:''}
    <p class="muted">${escape(t('businessDateNote'))}</p><p data-manual-audit-policy>${escape({zh:'人工逐日夜审：先检查异常，确认后仅推进一天。可以撤销最近一次夜审，也可以一次补做多天的历史夜审。自动调度、00:00交班、跨午夜截账均未启用。营业日不跟随马来西亚自然日自动改变。',en:'Manual one-day audit: review exceptions, then explicitly advance one day. The latest audit can be undone, and several past days can be audited in one batch. No scheduler, midnight handover or cross-midnight cutoff. The business date never follows the Malaysia calendar automatically.',ms:'Audit manual sehari: semak pengecualian, kemudian sahkan maju sehari. Tiada penjadual, serahan tengah malam, potongan rentas malam, susulan tertinggal, pemadaman atau kelompok sejarah. Hari perniagaan tidak mengikut kalendar Malaysia secara automatik.'}[lang]||'')}</p>
    ${businessDate ? `<div class="stats"><div class="stat"><span>${escape(t('businessDay'))}</span><strong>${escape(businessDate)}</strong><small>${escape(t('lastAudit'))}: ${latest ? escape(latest.actor) + ' · ' + date(latest.at) : escape(t('neverAudited'))}</small></div>
      ${latest ? `<div class="stat"><span>${escape(t('auditMode'))}</span><strong>${escape(t(latest.mode))}</strong><small>${latest.forced ? escape(t('auditForced')) : escape(t('exceptions') + ': ' + latest.exceptions.length)}</small></div>` : ''}</div>`
    : `<p>${escape(t('businessDateUnsetNote'))}</p>
      ${settings&&can('business_date_init') ? `<label>${escape(t('setBusinessDate'))}<input id="business-date-init" type="date" required></label><button id="business-date-save" class="primary">${escape(t('setBusinessDate'))}</button>` : ''}`}
  </section>`;
  const exceptionPanel = businessDate ? `<section class="panel"><div class="panel-head"><h2>${escape(t('auditExceptions'))}</h2><span>${escape(t('required'))}: ${required.length} · ${escape(t('advisory'))}: ${advisory.length}</span></div>${auditRulesNote(lang,escape)}
    <h3>${escape(t('required'))}</h3>
    <div class="table-wrap"><table><thead><tr><th>${escape(t('exceptionDate'))}</th><th>${escape(t('guest'))}</th><th>${escape(t('action'))}</th><th>${escape(t('order'))}</th></tr></thead><tbody>${rows(required, t, escape)}</tbody></table></div>
    <h3>${escape(t('excludedFromAudit'))}</h3>
    <div class="table-wrap"><table><thead><tr><th>${escape(t('exceptionDate'))}</th><th>${escape(t('guest'))}</th><th>${escape(t('action'))}</th><th>${escape(t('order'))}</th></tr></thead><tbody>${rows(advisory, t, escape)}</tbody></table></div>
  </section>
  <section class="panel"><div class="panel-head"><h2>${escape(t('runNightAudit'))}</h2></div>
    ${!limited&&required.length ? `<p class="muted">${escape(t('forceAudit'))}</p><label>${escape(t('auditReason'))}<input id="audit-reason" maxlength="500" placeholder="${escape(t('auditReason'))}"></label>` : ''}
    ${required.length&&can('night_audit_handle_all')?`<button id="night-audit-handle-all">${escape(t('handleAuditAll'))}</button><p>${escape(t('handleAuditNote'))}</p>`:''}
    <button id="night-audit-run" class="primary" ${can('night_audit') ? '' : 'disabled'}>${escape(t('runNightAudit'))}</button>
    <p id="audit-message" role="status"></p>
  </section>
  ${limited?'':nightAuditTools(audits,businessDate,{escape,can,lang})}
  <section class="panel"><div class="panel-head"><h2>${escape(t('auditHistory'))}</h2></div>
    <div class="table-wrap"><table><thead><tr><th>${escape(t('closedDate'))}</th><th>${escape(t('nextDate'))}</th><th>${escape(t('time'))}</th><th>${escape(t('actor'))}</th><th>${escape(t('auditMode'))}</th><th>${escape(t('exceptions'))}</th></tr></thead><tbody>${
      audits.length ? audits.map(a => `<tr><td>${escape(a.businessDate)}</td><td>${escape(a.nextDate)}</td><td>${date(a.at)}</td><td>${escape(a.actor)}</td><td>${escape(t(a.mode))}${a.forced ? ' · ' + escape(t('auditForced')) : ''}${a.batchId ? ' · ' + escape(NA(lang,'批量','Batch','Pukal')) : ''}${a.undone ? ' · <strong>' + escape(NA(lang,'已撤销','Undone','Dibatalkan')) + '</strong> ' + escape(a.undone.actor + (a.undone.reason?'：'+a.undone.reason:'')) : ''}</td><td>${a.exceptions.length}${a.reason ? ` — ${escape(a.reason)}` : ''}</td></tr>`).join('')
      : `<tr><td colspan="6">${escape(t('neverAudited'))}</td></tr>`}</tbody></table></div>
  </section>` : '';
  const shiftPanel = businessDate&&!limited ? `${shiftEditor(shifts,{t,escape,can})}
  <section class="panel"><div class="panel-head"><h2>${escape(t('handover'))}</h2></div>
    <div class="form-row"><label>${escape(t('handoverShift'))}<select id="handover-shift">${shifts.map(s => `<option value="${escape(s.id)}">${escape(s.name)} (${escape(s.start)}–${escape(s.end)})</option>`).join('')}</select></label>
    <label>${escape(t('handoverNote'))}<input id="handover-note" maxlength="500"></label>
    <label>${escape(t('cashCount'))}<input id="handover-cash" type="number" min="0" max="1000000" step="0.01" placeholder="${escape(t('cashNotCounted'))}"></label></div>
    <p class="muted">${escape(t('cashCountNote'))}</p>
    <button id="handover-run" class="primary" ${can('shift_handover') && shifts.length ? '' : 'disabled'}>${escape(t('runHandover'))}</button>
    <div class="table-wrap"><table><thead><tr><th>${escape(t('businessDay'))}</th><th>${escape(t('handoverShift'))}</th><th>${escape(t('window'))}</th><th>${escape(t('receipts'))}</th><th>${escape(t('netReceived'))}</th><th>${escape(t('deposits'))}</th><th>${escape(t('cashStatus'))}</th><th>${escape(t('handedBy'))}</th><th>${escape(t('action'))}</th></tr></thead><tbody>${
      handovers.length ? handovers.map(h => {
        const cash = h.cashCount;
        const status = cash ? t(cash.status === 'balanced' ? 'cashBalanced' : cash.status === 'pending' ? 'cashPending' : 'cashApproved') : t('cashNotCounted');
        const detail = cash ? `${escape(t('cashExpected'))}: ${escape(currency(cash.expected))} · ${escape(t('cashCount'))}: ${escape(currency(cash.counted))} · ${escape(t('cashVariance'))}: ${escape(currency(cash.variance))}<small>${escape(status)}</small>${cash.approval ? `<small>${escape(t('cashApprovedBy'))}: ${escape(cash.approval.actor)} · ${escape(cash.approval.reason)}</small>` : ''}` : `<span class="muted">${escape(t('cashNotCounted'))}</span>`;
        const approve = cash && cash.status === 'pending' && can('cash_variance_approve')
          ? `<input id="cash-reason-${escape(h.id)}" maxlength="500" placeholder="${escape(t('cashApproveReason'))}"><button data-cash-approve="${escape(h.id)}">${escape(t('cashApprove'))}</button>` : '';
        return `<tr><td>${escape(h.businessDate)}</td><td>${escape(h.shiftName)}</td><td>${date(h.from)} → ${date(h.to)}</td><td>${h.summary.count}</td><td>${escape(currency(h.summary.net))}${h.summary.arNet?'<small>'+escape(t('arLedger'))+' · '+escape(currency(h.summary.arNet))+'</small>':''}</td><td>${escape(currency(h.summary.depositNet))}</td><td>${detail}</td><td>${escape(h.actor)}</td><td>${approve}</td></tr>`;
      }).join('')
      : `<tr><td colspan="9">—</td></tr>`}</tbody></table></div>
  </section>` : '';
  const settingsPanel=`<section class="panel"><p>${escape(t('auditMode'))} · ${escape(t('manual'))}</p>
    ${handoverSelector(handoverMode,{t,escape,can})}</section>`;
  return settings ? head+settingsPanel : head+'<p><button data-night-audit-settings-link>'+escape(t('nightAuditSettings'))+'</button></p>'+exceptionPanel+shiftPanel;
}

// Windows use the property's fixed UTC+8 offset; Malaysia has no daylight saving.
export function handoverWindow(businessDate, shift) {
  const crossesMidnight = shift.end <= shift.start;
  return { from: `${businessDate}T${shift.start}:00+08:00`, to: `${crossesMidnight ? nextDay(businessDate) : businessDate}T${shift.end}:00+08:00` };
}

// Team access. Roles are shown as what they actually allow, and the page never
// claims more than the server enforces: a property override is displayed per
// property, and an account can never edit itself here.
// The same grouping the server uses for its own action list. The settings page draws
// one column of ticks per module; a DOM check compares this list with what the server
// enforces, so the page can never drift into offering an action nobody checks.
export const permissionModules = {
 reservations: ['create_reservation','create','edit','assign','lock','memo_save','cancel','box_stays','restore_stays','booking_request_decision'],
 frontDesk: ['smart_lock_passcodes','checkin','checkout'],
 housekeeping: ['clean','block','unblock','bulk_clean','bulk_block','bulk_unblock'],
 money: ['commission_close_month','ar_adjust','ar_undo_adjust','ar_close_month','ar_report_view','ar_account_save','ar_post','ar_write_off','ar_undo_write_off','ar_transfer','ar_undo_post','settle_split','settle_bill','settle_undo','settle_unsplit','transfer_folio_credit','undo_reservation_payment','payment_reservation','settle_reservation','settle','reopen_folio','payment','cash_variance_approve','commission_save'],
 catalog: ['smart_lock_connect','smart_lock_bind','smart_lock_remove','smart_lock_settings','display_preferences_save','room_type_save','physical_room_save','suite_save','resource_update','resource_archive','rate_plan_save','rate_plan_archive','rate_plan_update','rates_bulk_update'],
 operationsDay: ['business_date_init','night_audit','night_audit_handle_all','shift_save','shift_delete','shift_handover','shift_mode_save'],
 access: ['member_save','role_save','role_delete','member_permission_save'],
 site: ['site_save'],
 notice: ['notice_severity_save','notice_rule_save'],
 data: ['purge_test_orders'],
 guest: ['guest_read','guest_sync','guest_send','guest_note','guest_handled','guest_bind','guest_reconcile'],
 selfCheckin: ['sc_read','sc_invite','sc_revoke','sc_review','sc_document','sc_checkin','sc_policy_save','sc_purge_identity'],
 support: ['support_create','support_reply','support_status','support_contact_save']
};
export function teamAccessPage({members=[],memberAudit=[],properties=[],propertyId,user,can,t,escape,roles=[],effectiveActions=[],roomTypes=[],limitedTypes=false,lang='zh'}) {
 const esc=escape||(v=>String(v??''));
 const editable=can('member_save');
 const builtin=[['admin','role_admin'],['operations','role_operations'],['finance','role_finance'],['viewer','role_viewer']];
 // A role belongs to a property, so only this property's roles are offered here.
 const custom=roles.filter(r=>r.propertyId===propertyId);
 const roleName=id=>{
  const hit=builtin.find(([key])=>key===id);
  if(hit)return t(hit[1]);
  return custom.find(r=>r.id===id)?.name||String(id??'');
 };
 const roleOptions=[...builtin.map(([id,word])=>[id,t(word)]),...custom.map(r=>[r.id,r.name])];
 const canRoles=can('role_save'),canDeleteRole=can('role_delete');
 const propertyName=id=>properties.find(p=>p.id===id)?.name||id;
 const L=(zh,en,ms)=>lang==='zh'?zh:lang==='ms'?ms:en;
 const manageAccount=editable&&(!user?.role||user.role==='admin');
 const managed=properties.filter(p=>!user?.allowedActionsByProperty||user.allowedActionsByProperty[p.id]?.includes('member_save'));
 const scopeCell=(m,allow=false)=>{
  const current=m.propertyIds.map(id=>`${esc(propertyName(id))}${m.propertyRoles[id]?` <small>(${esc(propertyId===id?roleName(m.propertyRoles[id]):roles.find(r=>r.propertyId===id&&r.id===m.propertyRoles[id])?.name||roleName(m.propertyRoles[id]))})</small>`:''}`).join(' · ')||'—';
  if(!allow||!m.memberVersion||managed.length<2)return `<td>${current}</td>`;
  return `<td>${current}<details class="member-scope-panel"><summary>${L('调整门店','Edit properties','Ubah premis')}</summary>
   <form data-member-scope="${esc(m.username)}">
    <fieldset class="member-properties"><legend>${esc(m.username)}</legend>
    ${managed.map(p=>`<label><input type="checkbox" name="properties" value="${esc(p.id)}" ${m.propertyIds.includes(p.id)?'checked':''}>${esc(p.name||p.id)}</label>`).join('')}</fieldset>
    <small>${L('至少保留一家门店。移除前需确认，该店的角色与附加权限将同时移除。','Keep at least one property. Confirming removal also clears that property’s role and extra permissions.','Kekalkan sekurang-kurangnya satu premis. Pengesahan membuang peranan dan kebenaran tambahan untuk premis itu.')}</small>
    <button type="submit">${esc(L('保存门店权限','Save property access','Simpan akses premis'))}</button>
   </form></details></td>`;
 };
 const localMembers=members.filter(m=>m.propertyIds.includes(propertyId));
 const rows=localMembers.map(m=>{
  const self=user&&m.username===user.username;
  if(self||!editable)return `<tr><th>${esc(m.username)}</th><td>${esc(roleName(m.role))}</td>${scopeCell(m)}<td>${esc(roleName(m.propertyRoles[propertyId]||m.role))}</td><td>${esc(t(m.active?'memberEnabled':'memberDisabled'))}</td><td colspan="2" class="muted">${esc(t(self?'memberSelf':'roleReadOnly'))}</td></tr>`;
  const account=manageAccount&&m.accountEditable!==false;
  return `<tr><th>${esc(m.username)}</th>
   <td><select data-member-role="${esc(m.username)}" ${account?'':'disabled'}>${builtin.map(([id,word])=>`<option value="${esc(id)}" ${id===m.role?'selected':''}>${esc(t(word))}</option>`).join('')}</select></td>
   ${scopeCell(m,account)}
   <td><select data-member-property-role="${esc(m.username)}"><option value="" ${m.propertyRoles[propertyId]?'':'selected'}>${esc(t('role_account'))}</option>${roleOptions.map(([id,label])=>`<option value="${esc(id)}" ${m.propertyRoles[propertyId]===id?'selected':''}>${esc(label)}</option>`).join('')}</select></td>
   <td><select data-member-active="${esc(m.username)}" ${account?'':'disabled'}><option value="true" ${m.active?'selected':''}>${esc(t('memberEnabled'))}</option><option value="false" ${m.active?'':'selected'}>${esc(t('memberDisabled'))}</option></select></td>
   <td>${account?`<input type="password" data-member-password="${esc(m.username)}" autocomplete="new-password" minlength="10" placeholder="${esc(t('memberPasswordHint'))}">`:'—'}</td>
   <td><button data-member-apply="${esc(m.username)}">${esc(L('保存成员','Save member','Simpan ahli'))}</button></td></tr>`;
 }).join('');
 const newForm=manageAccount?`<h3>${esc(t('memberNew'))}</h3>
  <form id="member-new" class="order-filters">
   <label>${esc(t('memberUsername'))}<input name="username" required minlength="3" maxlength="64" autocomplete="off"></label>
   <label>${esc(t('memberNewPassword'))}<input name="password" type="password" required minlength="10" autocomplete="new-password"></label>
   <label>${esc(t('memberRole'))}<select name="role">${builtin.map(([id,word])=>`<option value="${esc(id)}">${esc(t(word))}</option>`).join('')}</select></label>
   <fieldset class="member-properties"><legend>${esc(t('memberProperties'))}</legend>${managed.map(p=>`<label><input type="checkbox" name="properties" value="${esc(p.id)}" ${p.id===propertyId?'checked':''}>${esc(p.name)}</label>`).join('')}</fieldset>
   <button class="primary">${esc(t('memberCreate'))}</button>
  </form>`:'';
 const table=`<div class="table-wrap"><table><thead><tr>${['memberUsername','memberRole','memberProperties','memberPropertyRole','memberState','memberPassword','actions'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="7">${esc(t('empty'))}</td></tr>`}</tbody></table></div>`;
 const audit=memberAudit.some(a=>(a.changedPropertyIds||a.propertyIds||[]).includes(propertyId))?`<h3>${esc(t('memberAuditTitle'))}</h3><div class="table-wrap"><table><thead><tr>${['time','createdBy','memberTarget','memberRole','memberProperties','memberState'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${memberAudit.filter(a=>(a.changedPropertyIds||a.propertyIds||[]).includes(propertyId)).map(a=>`<tr><td>${esc(a.at)}</td><td>${esc(a.actor)}</td><td>${esc(a.target)}</td><td>${esc(a.action==='role_save'||a.action==='role_delete'?t('memberRole'):roleName(a.role))}</td><td>${esc((a.propertyIds||[]).map(propertyName).join(' · ')||'—')}${a.removedPropertyIds?.length?` · ${L('已移除','Removed','Dikeluarkan')} ${esc(a.removedPropertyIds.map(propertyName).join(' · '))}`:''}</td><td>${a.active===undefined?'':esc(t(a.active?'memberEnabled':'memberDisabled'))}${a.passwordChanged?' · '+esc(t('memberPasswordChanged')):''}${a.created?' · '+esc(t('memberCreated')):''}${a.action==='role_save'||a.action==='role_delete'?' · '+esc(a.name||a.roleId||''):''}</td></tr>`).join('')}</tbody></table></div>`:'';
 // The matrix is the same list of actions the server enforces; a role is exactly what
 // is ticked here, so the page can never offer an action the server would refuse.
 const matrix=(selected,allowed=()=>canRoles)=>{
  const has=new Set(selected);
  return `<div class="perm-matrix">${Object.entries(permissionModules).map(([module,actions])=>`
   <fieldset class="perm-group"><legend>${esc(t('mod_'+module))}</legend>
    ${actions.map(action=>`<label class="perm-item"><input type="checkbox" name="actions" value="${esc(action)}" ${has.has(action)?'checked':''} ${allowed(action)?'':'disabled'}>
     <span>${esc(t('act_'+action))}</span></label>`).join('')}
   </fieldset>`).join('')}</div>`;
 };
 // 房型范围 (reference: 角色管理 → 房型): none ticked = every room type.
 const typeLabel=rt=>rt.label||rt.id;
 const typeScope=(selected=[],enabled=canRoles)=>`<fieldset class="role-room-types"><legend>${esc(L('房型范围','Room types','Jenis bilik'))}</legend>
   <p class="muted">${esc(limitedTypes?L('仅可选择你能管理的房型，至少选择一项。','Select at least one room type within your scope.','Pilih sekurang-kurangnya satu jenis bilik dalam skop anda.'):L('都不勾选 = 所有房型（包括以后新增的）。勾选后，这个角色只能看到并操作所选房型的房态、房间和订单；整店应收、企业储值、佣金月结、夜审和交班不可用。','Tick none = every room type (including ones added later). When ticked, this role only sees and works on the chosen room types; property receivables, corporate balances, commission closing, night audit and handover are unavailable.','Tanpa pilihan, semua jenis bilik termasuk jenis baharu dibenarkan. Jika dihadkan, hanya bilik dan tempahan terpilih dipaparkan. Akaun belum terima, baki syarikat, penutupan komisen, audit malam dan serahan syif tidak tersedia.'))}</p>
   ${roomTypes.map(rt=>`<label><input type="checkbox" name="roomTypes" value="${esc(rt.id)}" ${selected.includes(rt.id)?'checked':''} ${enabled?'':'disabled'}> ${esc(typeLabel(rt))}</label>`).join('')}</fieldset>`;
 const roleSummary=r=>{
  if(r.invalidRoomScope)return esc(L('房型范围无效，已限制访问。','Invalid room scope. Access restricted.','Skop bilik tidak sah. Akses dihadkan.'));
  const names=r.actions.map(a=>t('act_'+a));
  const scoped=(r.roomTypeIds||[]).length?` · ${esc(L('房型','Room types','Jenis bilik'))}：${esc((r.roomTypeIds||[]).map(id=>typeLabel(roomTypes.find(x=>x.id===id)||{id})).join('、'))}`:'';
  return `${r.actions.length} · ${esc(names.slice(0,4).join(' / '))}${names.length>4?' …':''}${scoped}`;
 };
 const fullRole=r=>!r.invalidRoomScope&&(!limitedTypes||!!r.roomTypeIds?.length)&&(r.roomTypeIds||[]).every(id=>roomTypes.some(rt=>rt.id===id));
 const roleTable=`<div class="table-wrap"><table><thead><tr>${['roleName','roleWhatItAllows','actions'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>
  ${builtin.map(([id,word])=>`<tr><th>${esc(t(word))}</th><td>${esc(t('roleDesc_'+id))}</td><td class="muted">${esc(t('roleBuiltin'))}</td></tr>`).join('')}
  ${custom.map(r=>`<tr><th>${esc(r.name)}</th><td>${roleSummary(r)}</td><td>${canDeleteRole&&fullRole(r)?`<button class="danger" data-role-delete="${esc(r.id)}">${esc(t('delete'))}</button>`:`<span class="muted">${esc(t('roleReadOnly'))}</span>`}</td></tr>`).join('')}
  ${custom.length?'':`<tr><td colspan="3" class="muted">${esc(t('roleNoneYet'))}</td></tr>`}
 </tbody></table></div>`;
 const newRole=canRoles?`<details class="role-editor"><summary>${esc(t('roleNew'))}</summary>
  <form id="role-new"><label>${esc(t('roleName'))}<input name="name" required maxlength="40" autocomplete="off" placeholder="${esc(t('roleNameHint'))}"></label>
  ${typeScope([])}${matrix([])}<button class="primary">${esc(t('roleCreate'))}</button></form></details>`:'';
 const editors=custom.map(r=>{
  if(r.invalidRoomScope)return '';
  // Missing types cannot be represented by an unchecked (all types) form.
  const complete=fullRole(r);
  const enabled=canRoles&&complete;
  return `<details class="role-editor"><summary>${esc(t('roleEdit'))} · ${esc(r.name)}</summary>
   <form data-role-form="${esc(r.id)}"><label>${esc(t('roleName'))}<input name="name" value="${esc(r.name)}" required maxlength="40" ${enabled?'':'disabled'}></label>
   ${complete?'':`<p role="status">${L('有房型未在此列表显示，为保留原范围，此角色仅可查看。','Some room types are not listed. This role is read-only to preserve its scope.','Sesetengah jenis bilik tidak tersenarai. Peranan ini hanya boleh dilihat untuk mengekalkan skopnya.')}</p>`}
   ${typeScope(r.roomTypeIds||[],enabled)}${matrix(r.actions,()=>enabled)}<button class="primary" ${enabled?'':'disabled'}>${esc(L('保存角色','Save role','Simpan peranan'))}</button></form></details>`;
 }).join('');
 const canPerms=can('member_permission_save');
 const grantEditors=canPerms?localMembers.map(m=>{
  const extra=m.extraPermissions?.[propertyId]||[];
  const grantable=action=>effectiveActions.includes(action);
  const complete=extra.every(grantable);
  return `<details class="role-editor"><summary>${esc(t('memberExtraTitle'))} · ${esc(m.username)}</summary>
   <form data-perms-form="${esc(m.username)}">
    ${complete?'':`<p role="status">${L('现有附加权限超出你的可授权范围，仅可查看。','Existing grants exceed your access. Read only.','Kebenaran sedia ada melebihi akses anda. Paparan sahaja.')}</p>`}
    ${matrix(extra,action=>complete&&grantable(action))}<button class="primary" ${complete?'':'disabled'}>${esc(L('保存附加权限','Save extra permissions','Simpan kebenaran tambahan'))}</button></form></details>`;
 }).join(''):'';
 return `<section class="panel"><div class="panel-head"><h2>${esc(t('teamAccess'))}</h2></div>
  <p class="muted">${esc(t('teamAccessNote'))}</p><p data-access-constraints>${esc(t('accessConstraints'))}</p>
  ${editable?'':`<p class="muted">${esc(t('teamReadOnly'))}</p>`}
  <h3>${esc(t('memberRolesTitle'))}</h3><p class="muted">${esc(t('roleSectionNote'))}</p>
  <details data-effective-permissions><summary>${esc(t('memberRolesTitle'))} · ${esc(user?.username||'demo')}</summary><p>${esc(propertyId)} · ${esc(roleName(user?.propertyRoles?.[propertyId]||user?.role||'viewer'))}</p><table><tbody>${Object.entries(permissionModules).flatMap(([module,actions])=>actions.map(action=>`<tr><th>${esc(t('mod_'+module))}</th><td>${esc(t('act_'+action))}</td><td>${effectiveActions.includes(action)?'✓':'—'}</td></tr>`)).join('')}</tbody></table></details>
  ${roleTable}${newRole}${editors}
  ${grantEditors?`<h3>${esc(t('memberExtraTitle'))}</h3><p class="muted">${esc(t('memberExtraNote'))}</p>${grantEditors}`:''}
  ${newForm}<h3>${esc(t('memberList'))}</h3>${table}${audit}</section>`;
}

export const teamWords={
 zh:{teamAccess:'团队与权限',teamAccessNote:'账号角色是该成员在所有门店的默认权限；门店角色只在该门店生效并覆盖账号角色。只有账号管理员可以修改成员，且只能管理与其共享门店的成员；不能修改自己，也不会停用最后一位管理员。',
  teamReadOnly:'只有账号管理员可以查看和修改团队权限。',
  memberList:'成员',memberNew:'新增成员',memberCreate:'创建成员',memberUsername:'账号',memberRole:'账号角色',
  memberNewPassword:'初始密码（至少10位）',memberPassword:'重置密码',memberPasswordHint:'留空表示不改密码',
  memberProperties:'门店范围',memberPropertyRole:'本店角色',memberState:'状态',memberEnabled:'启用',memberDisabled:'停用',
  memberSelf:'本人账号，不能在此修改',memberPasswordChanged:'已改密码',memberCreated:'新建',memberTarget:'对象',
  memberRolesTitle:'角色说明',memberAuditTitle:'最近权限变更',actions:'操作',
  role_admin:'管理员',role_operations:'运营',role_finance:'财务',role_viewer:'只读',role_account:'跟随账号角色',
  roleDesc_admin:'房价与资源设置、成员与权限、夜审、交班、以及全部日常操作。',
  roleDesc_operations:'房态、订单、分房、入住退房、收款、清洁与关房、夜审与交班；不含房价、资源和成员设置。',
  roleDesc_finance:'结账与收款记录；不含房态、房价和成员设置。',
  roleDesc_viewer:'仅查看，不能写入任何业务数据。',
  roleSectionNote:'角色就是一组动作：勾选这个角色能做什么，再把角色交给成员。角色只在所属门店生效；成员也可以在角色之外单独追加动作，但不能给出自己没有的动作。',
  roleName:'角色名称',roleWhatItAllows:'可执行的动作',roleBuiltin:'内置角色，不可修改',roleReadOnly:'无权修改',
  roleNoneYet:'还没有自定义角色。新建一个角色，勾选它能做的事。',roleNew:'新建角色',roleEdit:'编辑角色',roleCreate:'创建角色',
  roleNameHint:'例如：夜班前台',memberExtraTitle:'成员附加动作',memberExtraNote:'在角色之外单独给这位成员追加动作；保存会整体替换此前给他的附加动作，且不能给出你自己没有的动作。',teamSharedOnly:'角色与权限只在连接服务端时可用。',delete:'删除',roleDeleteConfirm:'删除这个角色？此操作不可撤销。',
  role_input:'请检查角色名称与勾选的动作。',role_name_taken:'这个门店已有同名角色。',role_in_use:'还有成员在使用这个角色，先改掉他们的角色再删除。',role_limit:'一个门店最多 50 个自定义角色。',
  mod_reservations:'预订',mod_frontDesk:'前台',mod_housekeeping:'房务',mod_money:'账务',mod_catalog:'房价与资源',
  mod_operationsDay:'营业日',mod_access:'权限',mod_site:'官网',mod_notice:'通知',mod_data:'数据维护',
  mod_guest:'客人消息',mod_selfCheckin:'自助入住',mod_support:'工单',
  act_ar_account_save:"保存应收账户",act_ar_post:"转应收",act_ar_write_off:"登记收款并核销",act_ar_undo_write_off:"撤销核销",act_ar_transfer:"转移应收",act_ar_undo_post:"撤销挂账",act_ar_adjust:"新增应收调账",act_ar_undo_adjust:"冲销应收调账",act_commission_close_month:"关闭佣金账期",act_ar_close_month:"关闭应收账期",act_ar_report_view:"查看应收账款",act_settle_split:"拆账",act_settle_bill:"子账单结账",act_settle_undo:"撤销子账单结账",act_settle_unsplit:"撤销拆账",act_transfer_folio_credit:'转移多收款',act_undo_reservation_payment:'冲销合并收款',act_payment_reservation:'主订单合并收款',act_settle_reservation:'主订单批量结账',act_settle:'结账',act_reopen_folio:'重开账单',act_rate_plan_save:'保存房价计划',act_rate_plan_update:'修改房价计划',act_rate_plan_archive:'归档房价计划',
  act_rates_bulk_update:'批量改价',act_box_stays:'移入待排房',act_restore_stays:'放回房态',act_create_reservation:'新建预订',
  act_memo_save:'保存备注',act_create:'建立订单',act_assign:'排房',act_edit:'修改订单',act_lock:'锁定订单',act_payment:'收款',
  act_cancel:'取消订单',act_checkin:'办理入住',act_checkout:'办理退房',act_clean:'完成清洁',act_block:'关房',act_unblock:'解除关房',
  act_bulk_clean:'批量清洁',act_bulk_block:'批量关房',act_bulk_unblock:'批量解除关房',act_room_type_save:'保存房型',
  act_physical_room_save:'保存房间',act_suite_save:'保存套房',act_resource_update:'修改资源',act_resource_archive:'归档资源',
  act_business_date_init:'启用营业日',act_night_audit_handle_all:'Handle All',act_night_audit:'夜审',act_shift_mode_save:'Handover method',act_shift_save:'保存班次',act_shift_delete:'删除班次',
  act_shift_handover:'交班',act_cash_variance_approve:'审批现金差异',act_member_save:'管理成员',act_role_save:'保存角色',
  act_role_delete:'删除角色',act_member_permission_save:'成员附加权限',act_site_save:'发布官网',act_notice_severity_save:'通知优先级',
  act_notice_rule_save:'通知规则',act_purge_test_orders:'清理测试订单',act_booking_request_decision:'处理预订申请',
  act_commission_save:'佣金设置',act_guest_read:'查看客人消息',act_guest_sync:'同步客人消息',act_guest_send:'发送客人消息',
  act_guest_note:'客人消息备注',act_guest_handled:'标记已处理',act_guest_bind:'绑定客人会话',act_guest_reconcile:'客人消息对账',
  act_sc_read:'查看自助入住',act_sc_invite:'发送自助入住邀请',act_sc_revoke:'撤销邀请',act_sc_review:'审核自助入住',
  act_sc_document:'查看证件',act_sc_checkin:'代办自助入住',act_sc_policy_save:'自助入住政策',act_sc_purge_identity:'清除证件数据',
  act_support_create:'新建工单',act_support_reply:'回复工单',act_support_status:'工单状态',act_support_contact_save:'工单联系方式',
  member_stale:'成员权限已变更。请核对最新资料再操作。',
  member_exists:'账号已存在。请在成员列表核对，原账号未更改。',member_input:'请检查账号、密码长度、角色与门店范围。',member_scope:'只能管理与你共享门店的成员，且门店必须在你的权限范围内。',
  member_self:'不能在此修改自己的权限。',member_last_admin:'至少保留一位启用的管理员。',password_length:'密码至少10位。'},
 en:{teamAccess:'Team & access',teamAccessNote:'The account role is the default everywhere; a property role applies to that property only and overrides it. Only account administrators can change members, only inside properties they share with them, never themselves, and never the last administrator.',
  teamReadOnly:'Only account administrators can view and change team access.',
  memberList:'Members',memberNew:'Add a member',memberCreate:'Create member',memberUsername:'Account',memberRole:'Account role',
  memberNewPassword:'Initial password (10 characters or more)',memberPassword:'Reset password',memberPasswordHint:'Leave blank to keep the password',
  memberProperties:'Properties',memberPropertyRole:'Role in this property',memberState:'State',memberEnabled:'Active',memberDisabled:'Disabled',
  memberSelf:'Your own account cannot be changed here',memberPasswordChanged:'password changed',memberCreated:'created',memberTarget:'Member',
  memberRolesTitle:'What each role allows',memberAuditTitle:'Recent access changes',actions:'Actions',
  role_admin:'Administrator',role_operations:'Operations',role_finance:'Finance',role_viewer:'Read only',role_account:'Use account role',
  roleDesc_admin:'Rates and resources, members and access, night audit, shift handovers, and every day-to-day operation.',
  roleDesc_operations:'Room state, bookings, assignment, check-in and check-out, receipts, cleaning and blocking, night audit and handovers. No rates, resources or member settings.',
  roleDesc_finance:'Settlement and receipt records only. No room state, rates or member settings.',
  roleDesc_viewer:'Read only. Cannot write any business data.',
  roleSectionNote:'A role is a set of actions: tick what it may do, then hand it to a member. A role applies to the property that owns it, and a member can also carry a few extra actions on top of its role - never an action the giver does not hold.',
  roleName:'Role name',roleWhatItAllows:'What it allows',roleBuiltin:'Built in, cannot be edited',roleReadOnly:'No permission to change',
  roleNoneYet:'No custom role yet. Create one and tick what it may do.',roleNew:'New role',roleEdit:'Edit role',roleCreate:'Create role',
  roleNameHint:'For example: Night front desk',memberExtraTitle:'Member extra actions',memberExtraNote:'Add single actions to a member on top of its role; saving replaces the whole set, and no action can be granted that the giver does not hold.',teamSharedOnly:'Roles and access are only available on the shared server.',delete:'Delete',roleDeleteConfirm:'Delete this role? This cannot be undone.',
  role_input:'Check the role name and the ticked actions.',role_name_taken:'This property already has a role with that name.',role_in_use:'Members still hold this role. Give them another role first.',role_limit:'A property can define at most 50 roles.',
  mod_reservations:'Reservations',mod_frontDesk:'Front desk',mod_housekeeping:'Housekeeping',mod_money:'Money',mod_catalog:'Rates & resources',
  mod_operationsDay:'Business day',mod_access:'Access',mod_site:'Website',mod_notice:'Notices',mod_data:'Data',
  mod_guest:'Guest messages',mod_selfCheckin:'Self check-in',mod_support:'Support desk',
  act_ar_account_save:"Save AR account",act_ar_post:"Post to AR",act_ar_write_off:"Record receipt and allocate",act_ar_undo_write_off:"Reverse allocation",act_ar_transfer:"Transfer receivable",act_ar_undo_post:"Reverse AR posting",act_ar_adjust:"Post AR adjustment",act_ar_undo_adjust:"Reverse AR adjustment",act_commission_close_month:"Close commission month",act_ar_close_month:"Close AR month",act_ar_report_view:"View receivables",act_settle_split:"Split bills",act_settle_bill:"Settle bill",act_settle_undo:"Reverse bill settlement",act_settle_unsplit:"Undo split",act_transfer_folio_credit:'Transfer overpayment',act_undo_reservation_payment:'Reverse group payment',act_payment_reservation:'Record group payment',act_settle_reservation:'Settle reservation folios',act_settle:'Settle',act_reopen_folio:'Reopen folio',act_rate_plan_save:'Save rate plan',act_rate_plan_update:'Edit rate plan',act_rate_plan_archive:'Archive rate plan',
  act_rates_bulk_update:'Bulk rate update',act_box_stays:'Move to unassigned',act_restore_stays:'Return to the grid',act_create_reservation:'Create reservation',
  act_memo_save:'Save note',act_create:'Create booking',act_assign:'Assign room',act_edit:'Edit booking',act_lock:'Lock booking',act_payment:'Take payment',
  act_cancel:'Cancel booking',act_checkin:'Check in',act_checkout:'Check out',act_clean:'Mark clean',act_block:'Block dates',act_unblock:'Unblock dates',
  act_bulk_clean:'Bulk clean',act_bulk_block:'Bulk block',act_bulk_unblock:'Bulk unblock',act_room_type_save:'Save room type',
  act_physical_room_save:'Save room',act_suite_save:'Save suite',act_resource_update:'Update resource',act_resource_archive:'Archive resource',
  act_business_date_init:'Start business day',act_night_audit:'Night audit',act_shift_save:'Save shift',act_shift_delete:'Delete shift',
  act_shift_handover:'Handover',act_cash_variance_approve:'Approve cash variance',act_member_save:'Manage members',act_role_save:'Save role',
  act_role_delete:'Delete role',act_member_permission_save:'Member extra actions',act_site_save:'Publish website',act_notice_severity_save:'Notice priority',
  act_notice_rule_save:'Notice rules',act_purge_test_orders:'Purge test orders',act_booking_request_decision:'Decide booking requests',
  act_commission_save:'Commission settings',act_guest_read:'Read guest messages',act_guest_sync:'Sync guest messages',act_guest_send:'Send guest messages',
  act_guest_note:'Guest message note',act_guest_handled:'Mark handled',act_guest_bind:'Bind guest thread',act_guest_reconcile:'Reconcile guest messages',
  act_sc_read:'View self check-in',act_sc_invite:'Send check-in invite',act_sc_revoke:'Revoke invite',act_sc_review:'Review self check-in',
  act_sc_document:'View documents',act_sc_checkin:'Complete check-in',act_sc_policy_save:'Self check-in policy',act_sc_purge_identity:'Purge identity data',
  act_support_create:'Open ticket',act_support_reply:'Reply to ticket',act_support_status:'Ticket status',act_support_contact_save:'Support contact details',
  member_stale:'Member access changed. Review the latest details and try again.',
  member_exists:'This account already exists. Check the member list. Nothing was changed.',member_input:'Check the account, password length, role and property scope.',member_scope:'You can only manage members who share a property with you, inside properties you can reach.',
  member_self:'Your own access cannot be changed here.',member_last_admin:'At least one active administrator must remain.',password_length:'The password needs at least 10 characters.'},
 ms:{teamAccess:'Pasukan & akses',teamAccessNote:'Peranan akaun ialah lalai di semua hartanah; peranan hartanah hanya berkuat kuasa di hartanah itu dan mengatasinya. Hanya pentadbir akaun boleh menukar ahli, hanya dalam hartanah yang dikongsi, tidak pernah diri sendiri, dan tidak pernah pentadbir terakhir.',
  teamReadOnly:'Hanya pentadbir akaun boleh melihat dan menukar akses pasukan.',
  memberList:'Ahli',memberNew:'Tambah ahli',memberCreate:'Cipta ahli',memberUsername:'Akaun',memberRole:'Peranan akaun',
  memberNewPassword:'Kata laluan awal (10 aksara atau lebih)',memberPassword:'Tetap semula kata laluan',memberPasswordHint:'Biarkan kosong untuk kekalkan kata laluan',
  memberProperties:'Hartanah',memberPropertyRole:'Peranan di hartanah ini',memberState:'Status',memberEnabled:'Aktif',memberDisabled:'Dinyahaktif',
  memberSelf:'Akaun sendiri tidak boleh diubah di sini',memberPasswordChanged:'kata laluan ditukar',memberCreated:'dicipta',memberTarget:'Ahli',
  memberRolesTitle:'Apa yang setiap peranan benarkan',memberAuditTitle:'Perubahan akses terkini',actions:'Tindakan',
  role_admin:'Pentadbir',role_operations:'Operasi',role_finance:'Kewangan',role_viewer:'Baca sahaja',role_account:'Ikut peranan akaun',
  roleDesc_admin:'Kadar dan sumber, ahli dan akses, audit malam, serahan syif, serta semua operasi harian.',
  roleDesc_operations:'Status bilik, tempahan, penetapan, daftar masuk dan keluar, terimaan, pembersihan dan sekatan, audit malam dan serahan. Tiada kadar, sumber atau tetapan ahli.',
  roleDesc_finance:'Penyelesaian dan rekod terimaan sahaja. Tiada status bilik, kadar atau tetapan ahli.',
  roleDesc_viewer:'Baca sahaja. Tidak boleh menulis sebarang data perniagaan.',
  roleSectionNote:'Peranan ialah satu set tindakan: tandakan apa yang dibenarkan, kemudian berikan kepada ahli. Peranan hanya berkuat kuasa di hartanah pemiliknya, dan ahli boleh membawa beberapa tindakan tambahan - tidak pernah tindakan yang pemberi sendiri tiada.',
  roleName:'Nama peranan',roleWhatItAllows:'Apa yang dibenarkan',roleBuiltin:'Terbina dalam, tidak boleh diubah',roleReadOnly:'Tiada kebenaran mengubah',
  roleNoneYet:'Belum ada peranan tersuai. Cipta satu dan tandakan apa yang dibenarkan.',roleNew:'Peranan baharu',roleEdit:'Sunting peranan',roleCreate:'Cipta peranan',
  roleNameHint:'Contoh: Kaunter malam',memberExtraTitle:'Tindakan tambahan ahli',memberExtraNote:'Tambah tindakan tunggal kepada ahli di atas peranannya; menyimpan menggantikan keseluruhan set, dan tindakan yang pemberi sendiri tiada tidak boleh diberi.',teamSharedOnly:'Peranan dan akses hanya tersedia pada pelayan dikongsi.',delete:'Padam',roleDeleteConfirm:'Padam peranan ini? Tindakan ini tidak boleh dibatalkan.',
  role_input:'Semak nama peranan dan tindakan yang ditanda.',role_name_taken:'Hartanah ini sudah ada peranan dengan nama itu.',role_in_use:'Masih ada ahli memegang peranan ini. Beri mereka peranan lain dahulu.',role_limit:'Satu hartanah boleh menentukan paling banyak 50 peranan.',
  mod_reservations:'Tempahan',mod_frontDesk:'Kaunter hadapan',mod_housekeeping:'Pembersihan',mod_money:'Kewangan',mod_catalog:'Kadar & sumber',
  mod_operationsDay:'Hari perniagaan',mod_access:'Akses',mod_site:'Laman web',mod_notice:'Notis',mod_data:'Data',
  mod_guest:'Mesej tetamu',mod_selfCheckin:'Daftar masuk sendiri',mod_support:'Meja sokongan',
  act_ar_account_save:"Simpan akaun AR",act_ar_post:"Pindah ke AR",act_ar_write_off:"Rekod dan padankan terimaan",act_ar_undo_write_off:"Balikkan padanan",act_ar_transfer:"Pindah baki belum terima",act_ar_undo_post:"Balikkan catatan AR",act_ar_adjust:"Catat pelarasan AR",act_ar_undo_adjust:"Balikkan pelarasan AR",act_commission_close_month:"Tutup bulan komisen",act_ar_close_month:"Tutup bulan AR",act_ar_report_view:"Lihat akaun belum terima",act_settle_split:"Pecah bil",act_settle_bill:"Selesaikan bil",act_settle_undo:"Balikkan penyelesaian bil",act_settle_unsplit:"Batal pecahan",act_transfer_folio_credit:'Pindahkan lebihan bayaran',act_undo_reservation_payment:'Balikkan bayaran tempahan',act_payment_reservation:'Rekod bayaran tempahan',act_settle_reservation:'Selesaikan folio tempahan',act_settle:'Selesaikan bil',act_reopen_folio:'Buka semula folio',act_rate_plan_save:'Simpan pelan kadar',act_rate_plan_update:'Edit pelan kadar',act_rate_plan_archive:'Arkib pelan kadar',
  act_rates_bulk_update:'Kemas kini kadar pukal',act_box_stays:'Pindah ke belum ditetapkan',act_restore_stays:'Kembali ke grid',act_create_reservation:'Cipta tempahan',
  act_memo_save:'Simpan nota',act_create:'Cipta tempahan',act_assign:'Tetapkan bilik',act_edit:'Sunting tempahan',act_lock:'Kunci tempahan',act_payment:'Terima bayaran',
  act_cancel:'Batal tempahan',act_checkin:'Daftar masuk',act_checkout:'Daftar keluar',act_clean:'Tanda bersih',act_block:'Sekat tarikh',act_unblock:'Buka sekatan',
  act_bulk_clean:'Bersih pukal',act_bulk_block:'Sekat pukal',act_bulk_unblock:'Buka sekatan pukal',act_room_type_save:'Simpan jenis bilik',
  act_physical_room_save:'Simpan bilik',act_suite_save:'Simpan suite',act_resource_update:'Kemas kini sumber',act_resource_archive:'Arkib sumber',
  act_business_date_init:'Mula hari perniagaan',act_night_audit:'Audit malam',act_shift_save:'Simpan syif',act_shift_delete:'Padam syif',
  act_shift_handover:'Serahan syif',act_cash_variance_approve:'Lulus beza tunai',act_member_save:'Urus ahli',act_role_save:'Simpan peranan',
  act_role_delete:'Padam peranan',act_member_permission_save:'Tindakan tambahan ahli',act_site_save:'Terbitkan laman web',act_notice_severity_save:'Keutamaan notis',
  act_notice_rule_save:'Peraturan notis',act_purge_test_orders:'Bersihkan tempahan ujian',act_booking_request_decision:'Putus permintaan tempahan',
  act_commission_save:'Tetapan komisen',act_guest_read:'Baca mesej tetamu',act_guest_sync:'Segerak mesej tetamu',act_guest_send:'Hantar mesej tetamu',
  act_guest_note:'Nota mesej tetamu',act_guest_handled:'Tanda selesai',act_guest_bind:'Ikat benang tetamu',act_guest_reconcile:'Runding mesej tetamu',
  act_sc_read:'Lihat daftar masuk sendiri',act_sc_invite:'Hantar jemputan daftar masuk',act_sc_revoke:'Tarik balik jemputan',act_sc_review:'Semak daftar masuk sendiri',
  act_sc_document:'Lihat dokumen',act_sc_checkin:'Selesaikan daftar masuk',act_sc_policy_save:'Polisi daftar masuk sendiri',act_sc_purge_identity:'Hapus data identiti',
  act_support_create:'Buka tiket',act_support_reply:'Balas tiket',act_support_status:'Status tiket',act_support_contact_save:'Maklumat hubungan sokongan',
  member_stale:'Akses ahli berubah. Semak maklumat terkini dan cuba lagi.',
  member_exists:'Akaun ini sudah wujud. Semak senarai ahli. Tiada perubahan dibuat.',member_input:'Semak akaun, panjang kata laluan, peranan dan skop hartanah.',member_scope:'Anda hanya boleh mengurus ahli yang berkongsi hartanah dengan anda, dalam hartanah yang boleh anda capai.',
  member_self:'Akses sendiri tidak boleh diubah di sini.',member_last_admin:'Sekurang-kurangnya seorang pentadbir aktif mesti kekal.',password_length:'Kata laluan perlu sekurang-kurangnya 10 aksara.'}
};

export function propertySitePage({sites=[],siteAudit=[],roomTypes=[],ratePlans=[],propertyId,propertyName='',can,t,escape}) {
 const esc=escape||(v=>String(v??''));
 const editable=can('site_save');
 const site=sites.find(s=>s.propertyId===propertyId)||null;
 // A multi-property sign-in carries the catalogues together. A plan code
 // identifies a plan only within its own hotel.
 const inProperty=row=>row.propertyId===propertyId;
 const auditRows=siteAudit.filter(inProperty);
 const languages=[['zh','langZh'],['en','langEn'],['ms','langMs']];
 const textField=(name,label,max)=>`<label class="site-text">${esc(t(label))}<span class="muted">${esc(t(name+'Hint'))}</span>${
   languages.map(([lang])=>`<input data-site-text="${esc(name)}" data-site-lang="${lang}" maxlength="${max}"
     placeholder="${esc(lang.toUpperCase())}" value="${esc(site?.[name]?.[lang]||'')}" ${editable?'':'disabled'}>`).join('')}</label>`;
 const typeOptions=roomTypes.filter(r=>inProperty(r)&&!r.archived).map(r=>`<option value="${esc(r.id)}" ${(site?.roomTypeIds||[]).includes(r.id)?'selected':''} ${
   (site?.roomTypeIds||[]).includes(r.id)?'':'data-off'}>${esc(r.names?.[Object.keys(r.names||{})[0]]||r.id)}</option>`).join('');
 const planOptions=ratePlans.filter(p=>inProperty(p)&&!p.archived).map(p=>`<option value="${esc(p.code)}" ${(site?.planCodes||[]).includes(p.code)?'selected':''}>${
   esc(p.name&&p.name!==p.code?p.name+' · '+p.code:p.code)}</option>`).join('');
 const url=site?.slug?`${typeof location==='undefined'?'':location.origin}/sites/${esc(site.slug)}`:'';
 const form=`<form id="site-form" class="order-filters">
  <label>${esc(t('siteSlug'))}<input name="slug" value="${esc(site?.slug||'')}" pattern="[a-z0-9][a-z0-9-]{0,46}[a-z0-9]"
    placeholder="kl-bukit-bintang" ${editable?'':'disabled'}></label>
  <label>${esc(t('siteEnabled'))}<select name="enabled" ${editable?'':'disabled'}>
   <option value="false" ${site?.enabled?'':'selected'}>${esc(t('siteDraft'))}</option>
   <option value="true" ${site?.enabled?'selected':''}>${esc(t('sitePublished'))}</option></select></label>
  ${textField('title','siteTitle',120)}${textField('description','siteDescription',2000)}
  ${textField('contact','siteContact',500)}${textField('bookingNote','siteBookingNote',500)}
  <label>${esc(t('siteRoomTypes'))}<select name="roomTypes" multiple ${editable?'':'disabled'}>${typeOptions}</select></label>
  <label>${esc(t('sitePlans'))}<select name="plans" multiple ${editable?'':'disabled'}>${planOptions}</select></label>
  ${editable?`<button class="primary">${esc(t('siteSave'))}</button>`:''}
 </form>`;
 const audit=auditRows.length?`<h3>${esc(t('siteAuditTitle'))}</h3><div class="table-wrap"><table><thead><tr>${['time','createdBy','slug','siteState'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${
   auditRows.map(a=>`<tr><td>${esc(a.at)}</td><td>${esc(a.actor)}</td><td>${esc(a.slug||'—')}</td><td>${
     esc(t(a.enabled?'sitePublished':'siteDraft'))}</td></tr>`).join('')}</tbody></table></div>`:'';
 return `<section class="panel"><div class="panel-head"><h2>${esc(t('propertySite'))}</h2></div>
  <p class="muted">${esc(t('siteNote'))}</p>
  ${site?.slug?`<p>${esc(t('siteUrl'))} <a href="/sites/${esc(site.slug)}" target="_blank" rel="noopener">${esc(url)}</a>${
    site.enabled?'':` <strong>${esc(t('siteNotLive'))}</strong>`}</p>`:`<p class="muted">${esc(t('siteNoSlug'))}</p>`}
  ${editable?'':`<p class="muted">${esc(t('siteReadOnly'))}</p>`}
  ${form}${audit}</section>`;
}

export const siteWords={
 zh:{propertySite:'\u95e8\u5e97\u7f51\u7ad9',siteNote:'\u53d1\u5e03\u540e\u4f1a\u751f\u6210\u4e00\u4e2a\u516c\u5f00\u53ea\u8bfb\u9875\u9762\uff0c\u5c55\u793a\u623f\u578b\u4e0e\u53ef\u8ba2\u60c5\u51b5\u3002\u7cfb\u7edf\u672a\u63a5\u5165\u5728\u7ebf\u652f\u4ed8\uff0c\u4e5f\u4e0d\u4f1a\u81ea\u52a8\u53d1\u4fe1\uff0c\u6240\u4ee5\u9875\u9762\u4e0d\u63a5\u53d7\u5728\u7ebf\u4e0b\u5355\uff0c\u9884\u8ba2\u4ecd\u9700\u4eba\u5de5\u8054\u7cfb\u786e\u8ba4\u3002',
  siteSave:'保存网站设置',
  siteSlug:'\u7f51\u5740\u6807\u8bc6\uff08\u5c0f\u5199\u5b57\u6bcd\u3001\u6570\u5b57\u4e0e\u8fde\u5b57\u7b26\uff09',siteEnabled:'\u53d1\u5e03\u72b6\u6001',siteDraft:'\u8349\u7a3f',sitePublished:'\u5df2\u53d1\u5e03',
  siteTitle:'\u7ad9\u70b9\u6807\u9898',titleHint:'\u4e09\u79cd\u8bed\u8a00\u5404\u586b\u4e00\u884c',siteDescription:'\u7b80\u4ecb',descriptionHint:'\u5c55\u793a\u5728\u9875\u9762\u9876\u90e8',
  siteContact:'\u8054\u7cfb\u65b9\u5f0f',contactHint:'\u7535\u8bdd\u3001\u90ae\u7bb1\u6216\u5176\u4ed6\u8054\u7cfb\u65b9\u5f0f',siteBookingNote:'\u9884\u8ba2\u8bf4\u660e',bookingNoteHint:'\u544a\u8bc9\u5ba2\u4eba\u5982\u4f55\u5b8c\u6210\u9884\u8ba2',
  siteRoomTypes:'\u5bf9\u5916\u5c55\u793a\u7684\u623f\u578b\uff08\u4e0d\u9009\u5219\u5c55\u793a\u5168\u90e8\uff09',sitePlans:'\u5bf9\u5916\u516c\u5f00\u7684\u4ef7\u8ba1\u5212\uff08\u4e0d\u9009\u5219\u4e0d\u663e\u793a\u4ef7\u683c\uff09',
  siteUrl:'\u516c\u5f00\u5730\u5740',siteNoSlug:'\u5c1a\u672a\u8bbe\u7f6e\u7f51\u5740\u6807\u8bc6\uff0c\u9875\u9762\u8fd8\u4e0d\u4f1a\u5bf9\u5916\u5f00\u653e\u3002',siteNotLive:'\u5f53\u524d\u4e3a\u8349\u7a3f\uff0c\u5916\u90e8\u65e0\u6cd5\u8bbf\u95ee\u3002',
  siteReadOnly:'\u53ea\u6709\u672c\u95e8\u5e97\u7684\u7ba1\u7406\u5458\u53ef\u4ee5\u53d1\u5e03\u7f51\u7ad9\u3002',siteAuditTitle:'\u6700\u8fd1\u53d1\u5e03\u8bb0\u5f55',
  langZh:'\u4e2d\u6587',langEn:'English',langMs:'Bahasa Melayu',slug:'\u7f51\u5740\u6807\u8bc6',
  site_slug:'\u7f51\u5740\u6807\u8bc6\u53ea\u80fd\u4f7f\u7528\u5c0f\u5199\u5b57\u6bcd\u3001\u6570\u5b57\u4e0e\u8fde\u5b57\u7b26\uff0c\u4e14\u4e0d\u80fd\u4e0e\u5176\u4ed6\u95e8\u5e97\u91cd\u590d\u3002',
  site_input:'\u8bf7\u68c0\u67e5\u6240\u9009\u7684\u623f\u578b\u4e0e\u4ef7\u8ba1\u5212\u662f\u5426\u5c5e\u4e8e\u672c\u95e8\u5e97\u3002'},
 en:{propertySite:'Property site',siteNote:'Publishing creates a public read-only page showing room types and availability. No online payment is connected and nothing is sent automatically, so the site takes no booking: a reservation still has to be confirmed by a person.',
  siteSave:'Save site settings',
  siteSlug:'Address slug (lower-case letters, digits and hyphens)',siteEnabled:'Publication',siteDraft:'Draft',sitePublished:'Published',
  siteTitle:'Site title',titleHint:'One line per language',siteDescription:'Introduction',descriptionHint:'Shown at the top of the page',
  siteContact:'Contact details',contactHint:'Phone, email or anything else a guest can reach',siteBookingNote:'Booking note',bookingNoteHint:'Tell guests how to complete a booking',
  siteRoomTypes:'Room types shown (leave empty to show all)',sitePlans:'Rate plans published (leave empty to show no price)',
  siteUrl:'Public address',siteNoSlug:'No address slug set yet, so the page is not reachable from outside.',siteNotLive:'Currently a draft, so it cannot be opened from outside.',
  siteReadOnly:'Only an administrator of this property can publish the site.',siteAuditTitle:'Recent publishing activity',
  langZh:'Chinese',langEn:'English',langMs:'Malay',slug:'Address slug',
  site_slug:'The slug may only use lower-case letters, digits and hyphens, and must not be reused by another property.',
  site_input:'Check that the room types and rate plans you selected belong to this property.'},
 ms:{propertySite:'Laman hartanah',siteNote:'Penerbitan menghasilkan halaman awam baca sahaja yang memaparkan jenis bilik dan ketersediaan. Tiada pembayaran dalam talian disambungkan dan tiada apa dihantar secara automatik, jadi laman ini tidak mengambil tempahan: tempahan masih perlu disahkan oleh seseorang.',
  siteSave:'Simpan tetapan laman',
  siteSlug:'Slug alamat (huruf kecil, nombor dan sengkang)',siteEnabled:'Penerbitan',siteDraft:'Draf',sitePublished:'Diterbitkan',
  siteTitle:'Tajuk laman',titleHint:'Satu baris bagi setiap bahasa',siteDescription:'Pengenalan',descriptionHint:'Dipaparkan di bahagian atas halaman',
  siteContact:'Butiran hubungan',contactHint:'Telefon, e-mel atau apa-apa yang boleh dicapai tetamu',siteBookingNote:'Nota tempahan',bookingNoteHint:'Beritahu tetamu cara melengkapkan tempahan',
  siteRoomTypes:'Jenis bilik dipaparkan (kosongkan untuk papar semua)',sitePlans:'Pelan kadar diterbitkan (kosongkan untuk tiada harga)',
  siteUrl:'Alamat awam',siteNoSlug:'Tiada slug alamat ditetapkan, jadi halaman tidak boleh dicapai dari luar.',siteNotLive:'Masih draf, jadi tidak boleh dibuka dari luar.',
  siteReadOnly:'Hanya pentadbir hartanah ini boleh menerbitkan laman.',siteAuditTitle:'Aktiviti penerbitan terkini',
  langZh:'Cina',langEn:'Inggeris',langMs:'Melayu',slug:'Slug alamat',
  site_slug:'Slug hanya boleh menggunakan huruf kecil, nombor dan sengkang, dan tidak boleh digunakan semula oleh hartanah lain.',
  site_input:'Semak bahawa jenis bilik dan pelan kadar yang dipilih milik hartanah ini.'}
};

// A prefix selects candidates only. Show the same batch-wide decision the reducer
// enforces, including reasons found beyond the first fifty preview rows.
export function cleanupWarning(reason,t){
  const key=({bill_state:'purge_transfer',ar_state:'purge_ar',commission_period:'purge_commission'})[reason]||reason;
  return key&&key.startsWith('purge_')?t('cleanupBlocked')+' '+t(key):'';
}
export function cleanupPreview({state,propertyId,prefix,t,escape:esc}){
 const review=testOrderCleanup(state,propertyId,prefix);
 const doomed=review.candidates,warning=cleanupWarning(review.reason,t);
 const preview=doomed.length?`<div class="table-wrap"><table><thead><tr>${['guest','movementStart','movementEnd','stayStatus'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${
   doomed.slice(0,50).map(o=>`<tr><td>${esc(o.guest)}</td><td>${esc(o.start)}</td><td>${esc(o.end)}</td><td>${esc(
     t('status_'+(o.status||''))||o.status||'')}</td></tr>`).join('')}</tbody></table></div>${
   doomed.length>50?`<p class="muted">${esc(t('cleanupMore'))} ${doomed.length-50}</p>`:''}`:`<p class="muted">${esc(t('cleanupNone'))}</p>`;
 const html=`<p>${esc(t('cleanupRule'))} <strong>${esc(review.prefix)}</strong></p>
  <p data-cleanup-counts><strong>${esc(t('cleanupWillDelete'))}</strong> ${review.removeCount} · <strong>${esc(t('cleanupWillKeep'))}</strong> ${review.keepCount}</p>
  ${warning?`<p role="alert" data-cleanup-warning>${esc(warning)}</p>`:''}
  ${preview}`;
 return {html,prefix:review.prefix,removeCount:review.removeCount};
}
export function dataMaintenancePage(options) {
 const {state=options,propertyId,can,t,escape}=options;
 const esc=escape||(v=>String(v??''));
 const editable=can('purge_test_orders');
 const review=cleanupPreview({state,propertyId,prefix:'TEST',t,escape:esc});
 return `<section class="panel"><div class="panel-head"><h2>${esc(t('dataMaintenance'))}</h2></div>
  <p class="muted">${esc(t('cleanupNote'))}</p>
  ${editable?`<form id="cleanup-form" class="order-filters">
   <label>${esc(t('cleanupPrefix'))}<input name="prefix" data-cleanup-prefix value="${esc(review.prefix)}" maxlength="20" required></label>
  </form>`:''}
  <div data-cleanup-preview aria-live="polite">${review.html}</div>
  ${editable?`<p><button type="button" class="danger" data-cleanup-run ${review.removeCount?'':'disabled'}>${esc(t('cleanupRun'))}</button></p>`:`<p class="muted">${esc(t('cleanupReadOnly'))}</p>`}
  <p class="muted">${esc(t('cleanupIrreversible'))}</p></section>`;
}

export const cleanupWords={
 zh:{dataMaintenance:'数据维护',cleanupNote:'前缀只用于查找。请逐笔核对，仅删除测试预订。只要有一笔受保护，整批都会保留。',
  cleanupBlocked:'整批已保留。',purge_transactions:'匹配订单有收款、退款或押金流水，已退回的款项也受保护。',
  purge_folio:'匹配订单有结账或拆账记录，撤销后仍保留。',purge_invoice:'匹配订单有关联发票，作废后仍保留。',
  purge_charges:'匹配订单有附加账项、餐券、取消费用或佣金。',purge_stay:'匹配订单有入住或退房记录，或当前状态不支持清理。',
  purge_external:'匹配订单与外部来源或渠道有关联。',purge_group:'同一主订单的住宿项未全部匹配，或关联不完整。',
  purge_transfer:'匹配订单有账款转移记录。',purge_ar:'匹配订单有应收账记录。',purge_commission:'匹配订单涉及已关闭的佣金账期。',
  cleanupRule:'\u5339\u914d\u89c4\u5219\uff1a\u5bbe\u5ba2\u540d\u79f0\u4ee5\u4e0b\u5217\u524d\u7f00\u5f00\u5934\uff08\u4e0d\u533a\u5206\u5927\u5c0f\u5199\uff09',cleanupWillDelete:'\u5c06\u5220\u9664',cleanupWillKeep:'\u5c06\u4fdd\u7559',
  cleanupNone:'\u5f53\u524d\u6ca1\u6709\u7b26\u5408\u8be5\u524d\u7f00\u7684\u8ba2\u5355\u3002',cleanupMore:'\u8fd8\u6709',cleanupPrefix:'\u5bbe\u5ba2\u540d\u79f0\u524d\u7f00',
  cleanupRun:'\u6e05\u7a7a\u8fd9\u4e9b\u8ba2\u5355',cleanupReadOnly:'\u53ea\u6709\u672c\u95e8\u5e97\u7684\u7ba1\u7406\u5458\u53ef\u4ee5\u6e05\u7a7a\u6d4b\u8bd5\u8ba2\u5355\u3002',
  cleanupIrreversible:'\u5220\u9664\u4e0d\u53ef\u6062\u590d\uff1b\u6bcf\u4e00\u7b14\u88ab\u5220\u9664\u7684\u8ba2\u5355\u90fd\u4f1a\u8bb0\u5f55\u5728\u5ba1\u8ba1\u91cc\uff08\u5bbe\u5ba2\u540d\u3001\u65e5\u671f\u4e0e\u72b6\u6001\uff09\u3002',
  nothing_to_purge:'\u6ca1\u6709\u7b26\u5408\u8be5\u524d\u7f00\u7684\u8ba2\u5355\uff0c\u672a\u505a\u4efb\u4f55\u6539\u52a8\u3002',cleanupConfirm:'\u786e\u5b9a\u8981\u5220\u9664\u8fd9\u4e9b\u8ba2\u5355\u5417\uff1f\u6b64\u64cd\u4f5c\u4e0d\u53ef\u6062\u590d\u3002'},
 en:{dataMaintenance:'Data maintenance',cleanupNote:'Review every match and delete only test bookings. A single protected booking blocks the entire batch.',
  cleanupBlocked:'The entire batch was kept.',purge_transactions:'A booking has a payment, refund or deposit record, including returned funds.',
  purge_folio:'A booking has a settlement or split bill, even if reversed.',purge_invoice:'An invoice was issued, even if later voided.',
  purge_charges:'A booking has extra items, meal vouchers, a cancellation fee or a commission.',purge_stay:'A booking has check-in or check-out history, or its status prevents deletion.',
  purge_external:'A booking is linked to an external source or channel.',purge_group:'Not all stays in a reservation match, or their links are incomplete.',
  purge_transfer:'A booking has a credit transfer.',purge_ar:'A booking has a receivables entry.',purge_commission:'A booking is part of a closed commission period.',
  cleanupRule:'Matching rule: the guest name begins with this prefix (case-insensitive)',cleanupWillDelete:'Will delete',cleanupWillKeep:'Will keep',
  cleanupNone:'Nothing currently matches that prefix.',cleanupMore:'more',cleanupPrefix:'Guest name prefix',
  cleanupRun:'Delete these bookings',cleanupReadOnly:'Only an administrator of this property can clear test bookings.',
  cleanupIrreversible:'Deletion cannot be undone. Every booking removed is listed in the audit with its guest name, dates and state.',
  nothing_to_purge:'Nothing matched that prefix, so nothing was changed.',cleanupConfirm:'Delete these bookings? This cannot be undone.'},
 ms:{dataMaintenance:'Penyelenggaraan data',cleanupNote:'Semak setiap padanan dan padam tempahan ujian sahaja. Satu tempahan yang dilindungi akan menghalang pemadaman semua padanan.',
  cleanupBlocked:'Semua tempahan dikekalkan.',purge_transactions:'Tempahan mempunyai rekod bayaran, bayaran balik atau deposit, termasuk wang yang telah dipulangkan.',
  purge_folio:'Tempahan mempunyai rekod penyelesaian atau pecahan bil, walaupun telah dibatalkan.',purge_invoice:'Invois telah dikeluarkan, walaupun dibatalkan kemudian.',
  purge_charges:'Tempahan mempunyai item tambahan, baucar makanan, caj pembatalan atau komisen.',purge_stay:'Terdapat rekod daftar masuk atau keluar, atau status tempahan menghalang pemadaman.',
  purge_external:'Tempahan terikat dengan sumber atau saluran luar.',purge_group:'Sebahagian penginapan dalam satu tempahan tidak sepadan atau pautannya tidak lengkap.',
  purge_transfer:'Terdapat rekod pindahan kredit.',purge_ar:'Terdapat rekod akaun belum terima.',purge_commission:'Tempahan termasuk dalam tempoh komisen yang telah ditutup.',
  cleanupRule:'Peraturan padanan: nama tetamu bermula dengan awalan ini (tidak kira huruf besar atau kecil)',cleanupWillDelete:'Akan dipadam',cleanupWillKeep:'Akan dikekalkan',
  cleanupNone:'Tiada yang sepadan dengan awalan itu sekarang.',cleanupMore:'lagi',cleanupPrefix:'Awalan nama tetamu',
  cleanupRun:'Padam tempahan ini',cleanupReadOnly:'Hanya pentadbir hartanah ini boleh mengosongkan tempahan ujian.',
  cleanupIrreversible:'Pemadaman tidak boleh dibuat asal. Setiap tempahan yang dipadam disenaraikan dalam audit bersama nama tetamu, tarikh dan status.',
  nothing_to_purge:'Tiada yang sepadan dengan awalan itu, jadi tiada apa diubah.',cleanupConfirm:'Padam tempahan ini? Ini tidak boleh dibuat asal.'}
};

// Booking requests raised from a published site. Accepting one is what turns it into a
// stay, so until someone does, nothing is booked, charged or held, and the quoted
// figure is only what the site showed the guest at the moment they asked.
export function requestBreakdown(r,roomTypes,lang,t,money){
 const typeName=id=>{const type=roomTypes.find(item=>item.id===id&&(!item.propertyId||item.propertyId===r.propertyId));return type?.names?.[lang]||Object.values(type?.names||{}).find(Boolean)||id;};
 return r.selections?.length?r.selections.map(line=>typeName(line.roomTypeId)+' × '+line.rooms+' · '+
   (Number.isSafeInteger(line.total)?money(line.total):t('requestNoQuote'))):[typeName(r.roomTypeId)];
}

export function bookingRequestsPage({requests=[],events:allEvents=[],roomTypes=[],propertyId,lang,can,t,escape,currency}) {
 const esc=escape||(v=>String(v??''));
 const money=currency||(v=>String(v??''));
 const editable=can('booking_request_decision');
 const mine=requests.filter(r=>r.propertyId===propertyId);
 const events=allEvents.filter(e=>mine.some(r=>r.id===e.requestId));
 const pending=mine.filter(r=>r.status==='pending').length;
 const accept=editable&&can('create_reservation');
 const statusKey=r=>r.withdrawnAt?'requestWithdrawn':({pending:'requestPending',accepted:'requestAccepted',declined:'requestDeclined'}[r.status]||r.status);
 const actionKey=action=>({submit:'requestSubmitted',accept:'requestAccepted',decline:'requestDeclined',withdraw:'requestWithdrawn',selection:'requestSelection',promo:'requestPromotion'}[action]||action);
 const quote=r=>r.quotedTotal===null||r.quotedTotal===undefined
   ?`<span class="muted">${esc(t('requestNoQuote'))}</span>`:esc(money(r.quotedTotal));
 const cell=(r,key)=>esc({time:String(r.createdAt||'').slice(0,16).replace('T',' '),guest:r.guest,contact:r.contact,
   start:r.start,end:r.end,roomType:requestBreakdown(r,roomTypes,lang,t,money).join(' / '),guests:r.guests,rooms:r.rooms||1}[key]??'');
 const rows=mine.map(r=>{
   const action=r.status!=='pending'?'':editable?`${accept?`<button type="button" data-request-accept="${esc(r.id)}">${esc(t('requestAccept'))}</button>`:''}
     <input data-request-reason="${esc(r.id)}" maxlength="500" placeholder="${esc(t('requestReason'))}" aria-label="${esc(t('requestReason'))}">
     <button type="button" data-request-decline="${esc(r.id)}">${esc(t('requestDecline'))}</button>`
     :`<span class="muted">${esc(t('requestReadOnly'))}</span>`;
   const outcome=r.withdrawnAt?esc(t('requestGuestWithdrawn')):r.status==='accepted'
     ?(r.orderId?`<button type="button" data-open-stay="${esc(r.orderId)}">${esc(t('requestOrder'))}</button>`
       :esc(t('requestAccepted'))):r.status==='declined'?esc(r.decisionNote||''):'';
   return `<tr data-request-row data-request-state="${esc(r.withdrawnAt?'withdrawn':r.status)}"><td>${cell(r,'time')}</td><td><strong>${cell(r,'guest')}</strong></td><td>${cell(r,'contact')}</td>
    <td>${cell(r,'start')}</td><td>${cell(r,'end')}</td><td>${cell(r,'roomType')}</td><td>${cell(r,'guests')}</td>
    <td>${cell(r,'rooms')}</td><td>${quote(r)}</td><td>${esc(t(statusKey(r)))}</td><td>${action}${outcome?` ${outcome}`:''}</td></tr>`;
  }).join('');
 const history=events.length?`<h3>${esc(t('requestEvents'))}</h3><div class="table-wrap"><table><thead><tr>${['time','createdBy','requestStatus','requestReason'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${
   events.slice(0,50).map(e=>`<tr><td>${esc(String(e.at||'').slice(0,16).replace('T',' '))}</td><td>${esc(e.actor)}</td><td>${
     esc(t(actionKey(e.action)))}</td><td>${esc(e.reason||'')}</td></tr>`).join('')}</tbody></table></div>`:'';
 return `<section class="panel"><div class="panel-head"><h2>${esc(t('bookingRequests'))}</h2><span>${esc(t('requestAwaiting'))}: ${pending}</span></div>
  <p class="muted">${esc(t('requestsNote'))}</p><form data-request-query><label>${esc(t('search'))}<input name=query maxlength=100></label><label>${esc(t('requestStatus'))}<select name=status><option value="">—</option><option>pending</option><option>accepted</option><option>declined</option><option>withdrawn</option></select></label><button>${esc(t('search'))}</button><output></output></form>
  <p class="muted">${esc(t('requestsPriceNote'))}</p>
  <p class="muted">${esc(t('requestReasonNote'))}</p>
  ${mine.length?`<div class="table-wrap"><table><thead><tr>${['requestTime','requestGuest','requestContact','requestStart','requestEnd','requestRoomType','requestGuests','requestRooms','requestQuote','requestStatus','requestActions'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`
    :`<p class="empty">${esc(t('requestsNone'))}</p>`}
  ${editable?'':`<p class="muted">${esc(t('requestReadOnly'))}</p>`}
  ${history}</section>`;
}

export const requestWords={
 zh:{bookingRequests:'预订请求',requestAwaiting:'待确认',
  requestsNote:'来自已发布门店网站的请求。接受后才会生成订单并占用库存；系统未接入在线支付，接受不等于收款，款项仍在前台按实际收取。',
  requestsPriceNote:'报价按提交时的价格计算。仅未报价的住宿项会以零房费建单，请前台核实并补价。',
  requestTime:'提交时间',requestGuest:'客人',requestContact:'联系方式',requestStart:'入住',requestEnd:'退房',requestRoomType:'房型',
  requestGuests:'每间人数',requestSelection:'选择房型',requestPromotion:'使用优惠码',requestRooms:'房间数',requestWithdrawn:'已撤回',requestGuestWithdrawn:'客人自行撤回',requestReasonNote:'拒绝时填写的原因会原样展示给客人查询自己的请求，请勿写入内部信息。',requestQuote:'提交时报价',requestStatus:'状态',requestActions:'处理',
  requestPending:'待确认',requestAccepted:'已接受',requestDeclined:'已拒绝',requestSubmitted:'已提交',
  requestNoQuote:'无公布价格',requestAccept:'接受并生成订单',requestDecline:'拒绝',requestReason:'拒绝原因',requestOrder:'查看订单',
  requestReadOnly:'只有本门店的操作员及以上可以处理预订请求。',requestsNone:'本门店暂无来自网站的预订请求。',requestEvents:'最近处理记录',
  requestConfirm:'接受后会立即生成订单并占用库存，确定继续吗？',
  request_state:'这条请求已经处理过了，请刷新后查看结果。',request_input:'请指定接受或拒绝。',request_reason:'拒绝必须填写原因。'},
 en:{bookingRequests:'Booking requests',requestAwaiting:'Awaiting a decision',
  requestsNote:'Requests raised from the published property site. Only accepting one creates a booking and takes inventory. No online payment is connected, so accepting is not taking money: payment is still taken at the desk as usual.',
  requestsPriceNote:'Prices reflect the original request. Only unpriced stays need a rate entered at the desk. Their initial room charge is zero.',
  requestTime:'Asked at',requestGuest:'Guest',requestContact:'Contact',requestStart:'Arrival',requestEnd:'Departure',requestRoomType:'Room type',
  requestGuests:'Guests per room',requestSelection:'Room selection',requestPromotion:'Promo code applied',requestRooms:'Rooms',requestWithdrawn:'Withdrawn',requestGuestWithdrawn:'Withdrawn by the guest',requestReasonNote:'The reason given when declining is shown to the guest looking up their request, so do not put internal notes there.',requestQuote:'Quoted when asked',requestStatus:'Status',requestActions:'Decision',
  requestPending:'Awaiting a decision',requestAccepted:'Accepted',requestDeclined:'Declined',requestSubmitted:'Submitted',
  requestNoQuote:'No published price',requestAccept:'Accept and create the booking',requestDecline:'Decline',requestReason:'Reason',requestOrder:'Open booking',
  requestReadOnly:'Only an operator or an administrator of this property can decide on booking requests.',requestsNone:'No booking request has reached this property yet.',requestEvents:'Recent decisions',
  requestConfirm:'Accepting creates the booking at once and takes the inventory. Continue?',
  request_state:'That request has already been decided, so refresh and check the result.',request_input:'Say whether the request is accepted or declined.',request_reason:'Declining needs a reason.'},
 ms:{bookingRequests:'Permintaan tempahan',requestAwaiting:'Menunggu keputusan',
  requestsNote:'Permintaan daripada laman hartanah yang diterbitkan. Hanya menerima mencipta tempahan dan mengambil inventori. Tiada pembayaran dalam talian disambungkan, jadi menerima bukan mengambil wang: bayaran masih diambil di kaunter seperti biasa.',
  requestsPriceNote:'Harga mengikut sebut harga asal. Hanya penginapan tanpa harga bermula dengan caj bilik sifar. Sila lengkapkan kadar di kaunter.',
  requestTime:'Diminta pada',requestGuest:'Tetamu',requestContact:'Hubungan',requestStart:'Daftar masuk',requestEnd:'Daftar keluar',requestRoomType:'Jenis bilik',
  requestGuests:'Tetamu setiap bilik',requestSelection:'Pilihan bilik',requestPromotion:'Kod promosi digunakan',requestRooms:'Bilik',requestWithdrawn:'Ditarik balik',requestGuestWithdrawn:'Ditarik balik oleh tetamu',requestReasonNote:'Sebab semasa menolak ditunjukkan kepada tetamu yang menyemak permintaan, jangan tulis nota dalaman di situ.',requestQuote:'Sebut harga semasa diminta',requestStatus:'Status',requestActions:'Keputusan',
  requestPending:'Menunggu keputusan',requestAccepted:'Diterima',requestDeclined:'Ditolak',requestSubmitted:'Dihantar',
  requestNoQuote:'Tiada harga diterbitkan',requestAccept:'Terima dan cipta tempahan',requestDecline:'Tolak',requestReason:'Sebab',requestOrder:'Buka tempahan',
  requestReadOnly:'Hanya operator atau pentadbir hartanah ini boleh membuat keputusan tentang permintaan tempahan.',requestsNone:'Belum ada permintaan tempahan untuk hartanah ini.',requestEvents:'Keputusan terkini',
  requestConfirm:'Menerima akan mencipta tempahan serta-merta dan mengambil inventori. Teruskan?',
  request_state:'Permintaan itu sudah diputuskan, sila muat semula dan semak hasilnya.',request_input:'Nyatakan sama ada permintaan diterima atau ditolak.',request_reason:'Menolak memerlukan sebab.'}
};
// What the system wants a person to notice. These are raised inside JOVIAN only: with no
// email, SMS or push connected, nothing is delivered anywhere, so a notice is seen by
// signing in. It points at the work and never does the work itself.
export function notificationsPage({notifications=[],properties=[],propertyId,noticeSettings=[],noticeSettingsAudit=[],noticeRules=[],noticeRulesAudit=[],can=()=>false,t,escape,currency=v=>'MYR '+(v/100).toFixed(2)}) {
 const esc=escape||(v=>String(v??''));
 const propertyName=id=>properties.find(p=>p.id===id)?.name||id;
 // Only this property's notices are acted on from here. Reading one belonging to
 // another property would have to be sent against that property's revision, so the
 // count of those is shown and the list stays where it can be dealt with.
 const mine=notifications.filter(n=>n.propertyId===propertyId);
 const unread=mine.filter(n=>!n.readAt).length;
 const other=notifications.filter(n=>!n.readAt&&n.propertyId!==propertyId).length;
 const kindKey=kind=>({booking_request:'noticeBookingRequest',no_show:'noticeNoShow',overdue_checkout:'noticeOverdue',
  unassigned_arrival:'noticeUnassigned',rooms_to_clean:'noticeCleaning',request_waiting:'noticeWaiting',checkin_review:'noticeCheckinReview'}[kind]||kind);
 // A guest standing outside the door is not the same as a room needing cleaning. The
 // level is what the list is ordered by, so the person reading it sees people first.
 const level=n=>n.severity==='urgent'?'severityUrgent':n.severity==='routine'?'severityRoutine':'severityAttention';
 const rank=n=>n.severity||'attention';
 // A stored notice repeats what was asked for; a standing one names what is still wrong.
 const detail=n=>{
   if(n.kind==='staff_notice')return esc(n.text);
   if(n.kind==='booking_request')return `${esc(n.guest||'')} · ${esc(n.from||'')} → ${esc(n.to||'')} · ${esc(n.nights??'')} ${esc(t('nights'))} · ${esc(t('requestRooms'))} ${esc(n.rooms??1)} · ${esc(t('requestQuote'))} ${esc(Number.isSafeInteger(n.quotedTotal)?currency(n.quotedTotal):t('requestNoQuote'))}`;
   if(n.kind==='no_show')return `${esc(n.guest||'')} · ${esc(t('noticeDue'))} ${esc(n.date||'')}`;
   if(n.kind==='overdue_checkout')return `${esc(n.guest||'')} · ${esc(t('noticeDue'))} ${esc(n.date||'')}`;
   if(n.kind==='unassigned_arrival')return `${esc(n.guest||'')} · ${esc(n.date||'')}`;
   if(n.kind==='rooms_to_clean')return `${esc(n.count??0)} ${esc(t('noticeRoomsUnit'))}`;
   if(n.kind==='request_waiting')return `${esc(n.guest||'')} · ${esc(t('noticeWaitingNote'))}`;
   if(n.kind==='checkin_review')return `${esc(n.guest||'')} · ${esc(t('noticeCheckinReviewNote'))}`;
   return esc(t(kindKey(n.kind)));
 };
 // Where the work actually is: an order opens its own details, cleaning opens the task
 // board, and a request opens the queue. None of them decides anything by itself.
 const action=n=>{
   if(n.kind==='booking_request'||n.kind==='request_waiting')return n.requestId?`<button type="button" data-notice-open="${esc(n.requestId)}">${esc(t('noticeOpen'))}</button>`:'';
   if(n.kind==='rooms_to_clean')return `<button type="button" data-notice-view="tasks">${esc(t('noticeOpen'))}</button>`;
   // Identity handed in and waiting on a person: the review page is where it is checked.
   if(n.kind==='checkin_review')return `<button type="button" data-notice-view="checkin">${esc(t('noticeOpen'))}</button>`;
   return n.orderId?`<button type="button" data-open-stay="${esc(n.orderId)}">${esc(t('noticeOpenOrder'))}</button>`:'';
 };
 const rows=mine.map(n=>`<tr class="${n.readAt?'':'unread'} sev-${esc(rank(n))}"><td>${esc(n.due??String(n.at||'').slice(0,16).replace('T',' '))}</td>
   <td><span class="sev sev-${esc(rank(n))}">${esc(t(level(n)))}</span>${n.escalated?` <small class="muted">${esc(t('noticeRuleEscalated'))}</small>`:''}</td>
   <td>${esc(t(kindKey(n.kind)))}</td><td>${detail(n)}</td><td>${esc(propertyName(n.propertyId))}</td>
   <td>${esc(t(n.readAt?'noticeRead':'noticeUnread'))}</td>
   <td>${action(n)}${n.readAt?'':`<button type="button" data-notice-read="${esc(n.id)}">${esc(t('noticeMarkRead'))}</button>`}</td></tr>`).join('');
 // A property may decide that housekeeping matters more to it than a late arrival,
 // or the other way round. Only the levels it actually changed are stored, so leaving
 // one at the default keeps following the system rule rather than freezing an old one.
 const levelKey=l=>l==='urgent'?'severityUrgent':l==='routine'?'severityRoutine':'severityAttention';
 const editable=can('notice_severity_save');
 const setting=(noticeSettings||[]).find(s=>s.propertyId===propertyId);
 const levels=setting?.levels||{};
 const levelRows=noticeKinds.map(kind=>{
   const fallback=severityOf(kind),chosen=levels[kind];
   const options=`<option value="default" ${chosen?'':'selected'}>${esc(t('noticeLevelDefault'))} · ${esc(t(levelKey(fallback)))}</option>`+
     noticeLevels.map(l=>`<option value="${l}" ${chosen===l?'selected':''}>${esc(t(levelKey(l)))}</option>`).join('');
   return `<tr><td>${esc(t(kindKey(kind)))}</td><td>${esc(t(levelKey(fallback)))}</td>
     <td><select name="${esc(kind)}" data-notice-level ${editable?'':'disabled'}>${options}</select></td></tr>`;
 }).join('');
 const levelAudit=(noticeSettingsAudit||[]).filter(a=>a.propertyId===propertyId).slice(0,10).map(a=>{
   const changed=noticeKinds.filter(k=>(a.previous?.[k]??null)!==(a.next?.[k]??null))
     .map(k=>`${esc(t(kindKey(k)))}: ${esc(a.previous?.[k]?t(levelKey(a.previous[k])):t('noticeLevelDefault'))} → ${esc(a.next?.[k]?t(levelKey(a.next[k])):t('noticeLevelDefault'))}`).join('; ');
   return `<tr><td>${esc(a.at)}</td><td>${esc(a.actor)}</td><td>${changed||'—'}</td></tr>`;
 }).join('');
 // A rule is written against a fact that can be counted, never against an event. The
 // count is left empty to disable it, and the level can only raise the fact towards the
 // top. The system default is shown alongside so the choice is made with it in view.
 const ruleEditable=can('notice_rule_save');
 const ruleSetting=(noticeRules||[]).find(s=>s.propertyId===propertyId);
 const ruleLevels=ruleSetting?.rules||{};
 const ruleRows=noticeRuleKinds.map(kind=>{
   const chosen=ruleLevels[kind];
   const levelOptions=noticeLevels.map(l=>`<option value="${l}" ${chosen?.level===l?'selected':''}>${esc(t(levelKey(l)))}</option>`).join('');
   return `<tr><td>${esc(t(kindKey(kind)))}</td><td>${esc(t(levelKey(severityOf(kind))))}</td>
     <td><input type="number" min="1" max="99" step="1" inputmode="numeric" name="${esc(kind)}" data-notice-rule-at-least="${esc(kind)}"
       value="${chosen?esc(chosen.atLeast):''}" placeholder="${esc(t('noticeRuleOff'))}" ${ruleEditable?'':'disabled'}></td>
     <td><select name="${esc(kind)}-level" data-notice-rule-level="${esc(kind)}" ${ruleEditable?'':'disabled'}>${levelOptions}</select></td></tr>`;
 }).join('');
 const ruleLabel=r=>r?`${esc(r.atLeast)} → ${esc(t(levelKey(r.level)))}`:esc(t('noticeRuleOff'));
 const ruleAudit=(noticeRulesAudit||[]).filter(a=>a.propertyId===propertyId).slice(0,10).map(a=>{
   const changed=noticeRuleKinds.filter(k=>JSON.stringify(a.previous?.[k]??null)!==JSON.stringify(a.next?.[k]??null))
     .map(k=>`${esc(t(kindKey(k)))}: ${ruleLabel(a.previous?.[k])} → ${ruleLabel(a.next?.[k])}`).join('; ');
   return `<tr><td>${esc(a.at)}</td><td>${esc(a.actor)}</td><td>${changed||'—'}</td></tr>`;
 }).join('');
 return `<section class="panel"><div class="panel-head"><h2>${esc(t('notifications'))}</h2><span>${esc(t('noticeUnreadCount'))}: ${unread}</span></div>
  <p class="muted">${esc(t('noticeNote'))}</p>
  <p class="muted">${esc(t('noticeStandingNote'))}</p>
  ${other?`<p class="muted">${esc(t('noticeOtherProperty'))}: ${other}</p>`:''}
  ${mine.length?`<div class="table-wrap"><table><thead><tr>${['time','noticeSeverity','noticeKind','noticeDetail','noticeProperty','noticeState','noticeActions'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`
    :`<p class="empty">${esc(t('noticeNone'))}</p>`}
  <p class="muted">${esc(t('noticeSeverityNote'))}</p>
  ${unread?`<div class="actions"><button type="button" data-notice-all>${esc(t('noticeMarkAllRead'))}</button></div>`:''}</section>
  <section class="panel"><div class="panel-head"><h2>${esc(t('noticeLevelTitle'))}</h2>${setting?`<span>${esc(t('noticeLevelChanged'))}: ${esc(setting.updatedBy)} · ${esc(setting.updatedAt)}</span>`:''}</div>
   <p class="muted">${esc(t('noticeLevelNote'))}</p>
   <form id="notice-severity-form" class="notice-settings">
    <div class="table-wrap"><table><thead><tr>${['noticeKind','noticeLevelBuiltIn','noticeLevelProperty'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${levelRows}</tbody></table></div>
    ${editable?`<button class="primary">${esc(t('noticeLevelSave'))}</button>`:`<p class="muted">${esc(t('noticeLevelReadOnly'))}</p>`}
   </form>
   ${levelAudit?`<h3>${esc(t('noticeLevelAudit'))}</h3><div class="table-wrap"><table><thead><tr>${['time','createdBy','noticeLevelChange'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${levelAudit}</tbody></table></div>`:''}
  </section>
  <section class="panel"><div class="panel-head"><h2>${esc(t('noticeRuleTitle'))}</h2>${ruleSetting?`<span>${esc(t('noticeLevelChanged'))}: ${esc(ruleSetting.updatedBy)} · ${esc(ruleSetting.updatedAt)}</span>`:''}</div>
   <p class="muted">${esc(t('noticeRuleNote'))}</p>
   <p class="muted">${esc(t('noticeRuleScopeNote'))}</p>
   <form id="notice-rule-form" class="notice-settings">
    <div class="table-wrap"><table><thead><tr>${['noticeKind','noticeLevelBuiltIn','noticeRuleAtLeast','noticeRuleLevel'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${ruleRows}</tbody></table></div>
    ${ruleEditable?`<button class="primary">${esc(t('noticeRuleSave'))}</button>`:`<p class="muted">${esc(t('noticeRuleReadOnly'))}</p>`}
   </form>
   ${ruleAudit?`<h3>${esc(t('noticeRuleAudit'))}</h3><div class="table-wrap"><table><thead><tr>${['time','createdBy','noticeLevelChange'].map(h=>`<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${ruleAudit}</tbody></table></div>`:''}
  </section>`;
}

export const noticeWords={
 zh:{notifications:'提醒',noticeUnreadCount:'未读',noticeNote:'提醒只在系统内出现：没有连接邮件、短信或推送，不会发给任何人，登录后才能看到。提醒只指向需要处理的事，不会替你处理。',
  noticeOtherProperty:'其它门店的未读',noticeKind:'类型',noticeDetail:'内容',noticeProperty:'门店',noticeState:'状态',noticeActions:'操作',
  noticeUnread:'未读',noticeRead:'已读',noticeOpen:'前往处理',noticeMarkRead:'标记已读',noticeMarkAllRead:'把当前门店全部标为已读',
  noticeBookingRequest:'新的网站预订请求',noticeNone:'暂时没有提醒。',nights:'晚',requestQuote:'含报价',
  noticeNoShow:'应入住未入住',noticeOverdue:'应离店未退房',noticeUnassigned:'今日到店未分房',noticeCleaning:'待清洁房',
  noticeWaiting:'预订请求等待过久',noticeDue:'到期日',noticeRoomsUnit:'间待清洁',noticeWaitingNote:'已等待超过一天',
  noticeLevelTitle:'提醒级别设置',noticeLevelNote:'门店可以自己决定每类提醒排在哪里：把待清洁房设为紧急，或把某类到店提醒设为常规，只影响本店。留空（系统默认）会跟随当前系统规则，不会把旧默认值冻结在设置里。级别只改变列表顺序与标签，不改变提醒是否产生、未读数量，也不替任何人处理事情。',noticeLevelBuiltIn:'系统默认',noticeLevelProperty:'本店级别',noticeLevelDefault:'系统默认',noticeLevelSave:'保存级别',noticeLevelReadOnly:'只有本店管理员可以调整提醒级别。',noticeLevelAudit:'最近的级别调整',noticeLevelChange:'改动',noticeLevelChanged:'最近修改',noticeSeverity:'级别',severityUrgent:'紧急',severityAttention:'需处理',severityRoutine:'常规',noticeCheckinReview:'自助登记待核验',noticeCheckinReviewNote:'已提交身份资料，等待人工核验',noticeSeverityNote:'默认排序按级别：该来的客人、该走的客人、未分房的到店和等待核验的登记排在最前，待清洁房排在最后。本店可在下方调整每类的级别。',noticeOpenOrder:'打开订单',noticeStandingNote:'下面这些是当前仍未处理的事实，不是事件：一旦处理完，它们会自己消失。',
  notice_read_failed:'标记已读失败，请稍后再试。',notifications_polling:'提醒每约一分钟自动检查一次，不刷新你正在操作的页面。',
  noticeRuleTitle:'条件升级规则',noticeRuleNote:'门店可以让某类待办在积压到一定程度时自动升级：例如待清洁房达到 3 间就按紧急处理。规则只影响本店这些仍然成立的待办的排序与标签，不改变系统默认级别、不产生或清除提醒、不投递给任何人，也不推进业务版本。规则只能升级，不能把紧急的客人降级。数量留空表示不启用该规则。',
  noticeRuleScopeNote:'数量口径：待清洁房按待清洁的房间数；等待过久的预订请求与待核验登记按当前本店同类待办条数。',
  noticeRuleAtLeast:'当数量达到',noticeRuleLevel:'升级为',noticeRuleOff:'不启用',noticeRuleSave:'保存规则',
  noticeRuleReadOnly:'只有本店管理员可以调整条件规则。',noticeRuleAudit:'最近的规则调整',noticeRuleEscalated:'已按规则升级'},
 en:{notifications:'Notifications',noticeUnreadCount:'Unread',noticeNote:'Notices stay inside JOVIAN: no email, SMS or push is connected, so nothing is sent to anyone and they are only seen by signing in. A notice points at the work; it never does the work.',
  noticeOtherProperty:'Unread in other properties',noticeKind:'Type',noticeDetail:'Detail',noticeProperty:'Property',noticeState:'State',noticeActions:'Actions',
  noticeUnread:'Unread',noticeRead:'Read',noticeOpen:'Go to it',noticeMarkRead:'Mark read',noticeMarkAllRead:'Mark everything in this property read',
  noticeBookingRequest:'New booking request from the site',noticeNone:'Nothing to notify you about.',nights:'nights',requestQuote:'quoted',
  noticeNoShow:'Arrival that never arrived',noticeOverdue:'Departure that never left',noticeUnassigned:'Arriving today, no room yet',
  noticeCleaning:'Rooms needing cleaning',noticeWaiting:'Booking request left waiting',noticeDue:'Due',noticeRoomsUnit:'to clean',
  noticeWaitingNote:'waiting for more than a day',noticeLevelTitle:'Notice priority settings',noticeLevelNote:'A property decides where each kind of notice sits: make cleaning urgent, or make an arrival routine. It only affects this property. Leaving one at the system default keeps following the current rule instead of freezing an old default into a setting. A level changes the order and the label only: it does not change whether a notice is raised, the unread count, or do any of the work.',noticeLevelBuiltIn:'System default',noticeLevelProperty:'This property',noticeLevelDefault:'System default',noticeLevelSave:'Save priorities',noticeLevelReadOnly:'Only an administrator of this property can change notice priorities.',noticeLevelAudit:'Recent priority changes',noticeLevelChange:'Change',noticeLevelChanged:'Last changed',noticeSeverity:'Priority',severityUrgent:'Urgent',severityAttention:'Attention',severityRoutine:'Routine',noticeCheckinReview:'Registration waiting for review',noticeCheckinReviewNote:'identity details submitted, waiting for a person to check them',noticeSeverityNote:'By default the list is ordered by priority: guests who should have arrived or left, arrivals with no room, and registrations waiting for review come first; rooms needing cleaning come last. This property can change each level below.',noticeOpenOrder:'Open booking',
  noticeStandingNote:'These are facts still standing rather than things that happened. Once one is dealt with it disappears by itself.',
  notice_read_failed:'Marking as read failed, so please try again.',notifications_polling:'Notices are checked about once a minute. The page you are working on is not reloaded.',
  noticeRuleTitle:'Conditional priority rules',noticeRuleNote:'A property can let a kind of standing work rise in the list once it has piled up: for example, treat rooms needing cleaning as urgent once there are 3 of them. A rule only changes the order and label of these still-standing facts at this property. It does not change the system default, does not raise or dismiss a notice, sends nothing to anyone, and advances no business revision. A rule can only raise a notice; it can never push an urgent guest down. Leaving the count empty disables that rule.',
  noticeRuleScopeNote:'What is counted: cleaning counts dirty rooms; waiting requests and registrations waiting for review count how many of that kind are outstanding at this property.',
  noticeRuleAtLeast:'When there are at least',noticeRuleLevel:'Raise to',noticeRuleOff:'No rule',noticeRuleSave:'Save rules',
  noticeRuleReadOnly:'Only an administrator of this property can change the conditional rules.',noticeRuleAudit:'Recent rule changes',noticeRuleEscalated:'raised by a rule'},
 ms:{notifications:'Pemberitahuan',noticeUnreadCount:'Belum dibaca',noticeNote:'Pemberitahuan kekal dalam JOVIAN: tiada e-mel, SMS atau push disambungkan, jadi tiada apa dihantar dan hanya kelihatan selepas log masuk. Ia menunjuk kepada kerja, bukan melakukannya.',
  noticeOtherProperty:'Belum dibaca di hartanah lain',noticeKind:'Jenis',noticeDetail:'Butiran',noticeProperty:'Hartanah',noticeState:'Status',noticeActions:'Tindakan',
  noticeUnread:'Belum dibaca',noticeRead:'Dibaca',noticeOpen:'Pergi ke situ',noticeMarkRead:'Tanda dibaca',noticeMarkAllRead:'Tandakan semua di hartanah ini sebagai dibaca',
  noticeBookingRequest:'Permintaan tempahan baharu dari laman',noticeNone:'Tiada pemberitahuan.',nights:'malam',requestQuote:'ada sebut harga',
  noticeNoShow:'Ketibaan yang tidak tiba',noticeOverdue:'Berlepas yang tidak keluar',noticeUnassigned:'Tiba hari ini, belum ada bilik',
  noticeCleaning:'Bilik perlu dibersihkan',noticeWaiting:'Permintaan tempahan terbiar',noticeDue:'Tarikh akhir',noticeRoomsUnit:'perlu dibersih',
  noticeWaitingNote:'menunggu lebih daripada sehari',noticeLevelTitle:'Tetapan keutamaan pemberitahuan',noticeLevelNote:'Hartanah boleh menentukan kedudukan setiap jenis pemberitahuan: jadikan pembersihan mendesak, atau ketibaan sesuatu rutin. Ia hanya memberi kesan kepada hartanah ini. Biarkan pada lalai sistem untuk terus mengikut peraturan semasa, bukan membeku nilai lama. Keutamaan hanya mengubah susunan dan label: ia tidak mengubah sama ada pemberitahuan dijana, bilangan belum dibaca, atau melakukan sebarang kerja.',noticeLevelBuiltIn:'Lalai sistem',noticeLevelProperty:'Hartanah ini',noticeLevelDefault:'Lalai sistem',noticeLevelSave:'Simpan keutamaan',noticeLevelReadOnly:'Hanya pentadbir hartanah ini boleh mengubah keutamaan pemberitahuan.',noticeLevelAudit:'Perubahan keutamaan terkini',noticeLevelChange:'Perubahan',noticeLevelChanged:'Terakhir diubah',noticeSeverity:'Keutamaan',severityUrgent:'Mendesak',severityAttention:'Perhatian',severityRoutine:'Rutin',noticeCheckinReview:'Pendaftaran menunggu semakan',noticeCheckinReviewNote:'butiran identiti dihantar, menunggu semakan oleh kakitangan',noticeSeverityNote:'Secara lalai senarai mengikut keutamaan: tetamu yang sepatutnya tiba atau keluar, ketibaan tanpa bilik, dan pendaftaran menunggu semakan di hadapan; bilik perlu dibersihkan di akhir. Hartanah ini boleh menukar setiap tahap di bawah.',noticeOpenOrder:'Buka tempahan',
  noticeStandingNote:'Ini fakta yang masih berlaku, bukan peristiwa. Setelah selesai ia hilang dengan sendirinya.',
  notice_read_failed:'Menanda dibaca gagal, sila cuba lagi.',notifications_polling:'Pemberitahuan diperiksa kira-kira setiap minit. Halaman yang sedang digunakan tidak dimuat semula.',
  noticeRuleTitle:'Peraturan keutamaan bersyarat',noticeRuleNote:'Hartanah boleh membiarkan kerja yang masih tertunggak naik dalam senarai apabila ia cukup banyak: contohnya, anggap bilik perlu dibersihkan sebagai mendesak apabila ada 3 bilik. Peraturan hanya mengubah susunan dan label fakta yang masih berlaku di hartanah ini. Ia tidak mengubah lalai sistem, tidak menjana atau membuang pemberitahuan, tidak menghantar apa-apa, dan tidak memajukan versi perniagaan. Peraturan hanya boleh menaikkan, tidak boleh menurunkan tetamu mendesak. Biarkan kosong untuk melumpuhkan peraturan itu.',
  noticeRuleScopeNote:'Apa yang dikira: pembersihan mengira bilik kotor; permintaan menunggu dan pendaftaran menunggu semakan mengira berapa banyak yang masih tertunggak di hartanah ini.',
  noticeRuleAtLeast:'Apabila sekurang-kurangnya',noticeRuleLevel:'Naik ke',noticeRuleOff:'Tiada peraturan',noticeRuleSave:'Simpan peraturan',
  noticeRuleReadOnly:'Hanya pentadbir hartanah ini boleh mengubah peraturan bersyarat.',noticeRuleAudit:'Perubahan peraturan terkini',noticeRuleEscalated:'dinaikkan oleh peraturan'}
};

export const operationsDisplayWords={
  zh:{operationsDisplay:'房态显示设置与前台住宿规则',roomGroups:'房间分组',groupName:'分组名称',addGroup:'添加分组',removeGroup:'删除分组',typeOrder:'按房型排序',roomOrder:'按房间排序',groupOrder:'按分组排序',paymentOrder:'付款方式排列',channelOrder:'渠道排列',enabledList:'启用',disabledList:'停用',ungrouped:'未分组',reorderHelp:'拖动条目调整顺序，或用上下按钮。将房间拖入分组以修改归属。',advanceCard:'预发预订房卡',advanceMinutes:'入住时间前的分钟数',advanceNote:'仅保存规则，不实际发卡；此设置不是智能锁密码。',invalidGroups:'请为每个分组填写名称。'},
  en:{operationsDisplay:'Calendar display and front desk stay rules',roomGroups:'Room groups',groupName:'Group name',addGroup:'Add group',removeGroup:'Remove group',typeOrder:'Sort by room type',roomOrder:'Sort by room',groupOrder:'Sort by group',paymentOrder:'Payment method order',channelOrder:'Channel order',enabledList:'Enabled',disabledList:'Disabled',ungrouped:'Ungrouped',reorderHelp:'Drag items to reorder, or use the up and down buttons. Drag a room into a group to assign it.',advanceCard:'Advance Key Card Issuance for Reserved Reservations',advanceMinutes:'Minutes before check-in time',advanceNote:'Saves the rule only; no key card is issued. This is not a smart-lock passcode.',invalidGroups:'Enter a name for each room group.'},
  ms:{operationsDisplay:'Paparan kalendar dan peraturan penginapan kaunter',roomGroups:'Kumpulan bilik',groupName:'Nama kumpulan',addGroup:'Tambah kumpulan',removeGroup:'Buang kumpulan',typeOrder:'Susun mengikut jenis bilik',roomOrder:'Susun mengikut bilik',groupOrder:'Susun mengikut kumpulan',paymentOrder:'Susunan kaedah pembayaran',channelOrder:'Susunan saluran',enabledList:'Aktif',disabledList:'Tidak aktif',ungrouped:'Tanpa kumpulan',reorderHelp:'Seret item untuk menyusun, atau gunakan butang atas dan bawah. Seret bilik ke kumpulan untuk menetapkannya.',advanceCard:'Pengeluaran awal kad kunci untuk tempahan',advanceMinutes:'Minit sebelum masa daftar masuk',advanceNote:'Simpan peraturan sahaja; tiada kad kunci dikeluarkan. Ini bukan kod laluan kunci pintar.',invalidGroups:'Masukkan nama bagi setiap kumpulan bilik.'}
};
for(const labels of Object.values(operationsDisplayWords))labels.act_display_preferences_save=labels.operationsDisplay;

export function preferenceOptions(defaults, saved=[], {includeDisabled=false, keep}={}){
  const known=saved.filter(row=>defaults.includes(row.id));
  const seen=new Set(known.map(row=>row.id));
  return [...known,...defaults.filter(id=>!seen.has(id)).map(id=>({id,enabled:true}))]
    .filter(row=>includeDisabled||row.enabled||row.id===keep);
}

export function bindOperationsDisplay(root,{view='operationsDisplay',preferences,rooms,types,payments,channels,t,save,editable,errorText}){
  // Re-render only the draft, preserving the other front desk forms and handlers.
  const slot=root.ownerDocument.createElement('div');
  root.replaceChildren(slot);
  const groupsOnly=view==='roomGroupSettings',sortingOnly=view==='sortSettings',frontDesk=view==='operationsDisplay';
  const groupMap=new Map((preferences.groups||[]).map(group=>[group.id,{...group,roomIds:group.roomIds.filter(id=>rooms.some(room=>room.id===id))}]));
  const ordered=(ids,entries)=>[...(ids||[]).filter(id=>entries.some(row=>row.id===id)),...entries.map(row=>row.id).filter(id=>!ids?.includes(id))];
  const optionLists=(key,ids)=>Object.fromEntries([true,false].map(enabled=>[key+(enabled?'-enabled':'-disabled'),preferenceOptions(ids,preferences[key],{includeDisabled:true}).filter(row=>row.enabled===enabled).map(row=>row.id)]));
  const lists={
    roomTypeOrder:ordered(preferences.roomTypeOrder,types),
    roomOrder:ordered(preferences.roomOrder,rooms),
    groupOrder:ordered(preferences.groupOrder,[...groupMap.values()]),
    ...optionLists('payments',payments),...optionLists('channels',channels)
  };
  const advance={enabled:false,minutes:0,...preferences.advanceCard};
  const options=key=>[true,false].flatMap(enabled=>lists[key+(enabled?'-enabled':'-disabled')].map(id=>({id,enabled})));
  // Use the displayed defaults as the comparison baseline. Saving one setting must
  // not materialise defaults or remove hidden/archived entries in unrelated lists.
  function draft(){
    const changes={groupOrder:lists.groupOrder};
    if(!sortingOnly)changes.groups=lists.groupOrder.map(id=>groupMap.get(id));
    if(!groupsOnly)Object.assign(changes,{roomTypeOrder:lists.roomTypeOrder,roomOrder:lists.roomOrder,payments:options('payments'),channels:options('channels')});
    if(frontDesk)changes.advanceCard={enabled:advance.enabled,minutes:advance.enabled?Number(advance.minutes):0};
    return changes;
  }
  const original=structuredClone(draft());
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ro=editable?'':' disabled';
  const roomLabel=id=>rooms.find(room=>room.id===id)?.label||id;
  const name=(key,id)=>key==='roomTypeOrder'?types.find(row=>row.id===id)?.label:key==='groupOrder'?groupMap.get(id)?.name||t('groupName'):key==='roomOrder'||key.startsWith('member:')?roomLabel(id):t(id);
  const renderList=(key,ids)=>`<ul class="list" data-layout-list="${escape(key)}">${ids.map((id,i)=>`<li draggable="${editable}" data-layout-item="${escape(id)}">${escape(name(key,id))} <button type="button" data-layout-step="-1" aria-label="${escape(t('previous'))}" ${i?ro:'disabled'}>↑</button> <button type="button" data-layout-step="1" aria-label="${escape(t('next'))}" ${i<ids.length-1?ro:'disabled'}>↓</button>${key.includes('-enabled')||key.includes('-disabled')?` <button type="button" data-layout-toggle${ro}>${t(key.endsWith('-enabled')?'disabledList':'enabledList')}</button>`:''}</li>`).join('')}</ul>`;
  const members=key=>key==='member:'?rooms.map(r=>r.id).filter(id=>![...groupMap.values()].some(group=>group.roomIds.includes(id))):groupMap.get(key.slice(7))?.roomIds||[];
  const render=()=>{
    const wasOpen=slot.querySelector('[data-layout-more]')?.open;
    const groupsPanel=sortingOnly?'':`<section><h3>${t('roomGroups')}</h3><button type="button" data-add-room-group${ro}>${t('addGroup')}</button><fieldset><legend>${t('ungrouped')}</legend>${renderList('member:',members('member:'))}</fieldset>${lists.groupOrder.map(id=>`<fieldset><legend>${t('roomGroups')}</legend><label>${t('groupName')}<input required maxlength="80" data-group-name="${escape(id)}" value="${escape(groupMap.get(id).name)}"${ro}></label><button type="button" data-remove-room-group="${escape(id)}"${ro}>${t('removeGroup')}</button>${renderList('member:'+id,members('member:'+id))}</fieldset>`).join('')}<label>${t('roomGroups')}<select data-move-room${ro}><option value="">${t('room')}</option>${rooms.map(r=>`<option value="${escape(r.id)}">${escape(r.label)}</option>`).join('')}</select><select data-move-group${ro}><option value="member:">${t('ungrouped')}</option>${lists.groupOrder.map(id=>`<option value="member:${escape(id)}">${escape(groupMap.get(id).name||t('groupName'))}</option>`).join('')}</select><button type="button" data-move-room-button${ro}>${t('apply')}</button></label></section>`;
    const orderPanel=groupsOnly?'':`<section><h3>${t('displaySettings')}</h3>${[['roomTypeOrder','typeOrder'],['roomOrder','roomOrder'],['groupOrder','groupOrder']].map(([key,label])=>`<fieldset><legend>${t(label)}</legend>${renderList(key,lists[key])}</fieldset>`).join('')}</section>${[['payments','paymentOrder'],['channels','channelOrder']].map(([key,label])=>`<section><h3>${t(label)}</h3>${['enabled','disabled'].map(status=>`<fieldset><legend>${t(status+'List')}</legend>${renderList(key+'-'+status,lists[key+'-'+status])}</fieldset>`).join('')}</section>`).join('')}`;
    const advancePanel=frontDesk?`<fieldset><legend>${t('advanceCard')}</legend><p>${t('advanceNote')}</p><label><input name="advanceEnabled" type="checkbox" ${advance.enabled?'checked':''}${ro}> ${t('advanceCard')}</label><label>${t('advanceMinutes')}<input name="advanceMinutes" type="number" min="0" max="1440" step="1" required value="${escape(advance.minutes)}"${advance.enabled?ro:' disabled'}></label></fieldset>`:'';
    const layout=`<p>${t('reorderHelp')}</p>${groupsPanel}${orderPanel}`;
    slot.innerHTML=`<section class="panel" data-operations-display>
      ${frontDesk?'':'<h2>'+t(view)+'</h2>'}
      <form id="operations-display-form">
        ${advancePanel}
        ${frontDesk?`<details data-layout-more ${wasOpen?'open':''}><summary>${t('displaySettings')}</summary>${layout}</details>`:layout}
        <p role="alert" data-layout-error></p>
        <button class="primary" ${ro}>${t('apply')}</button>
      </form>
    </section>`;
  };
  const move=(from,to,id,before)=>{
    if(from.startsWith('member:')&&to.startsWith('member:')){
      if(from===to)return;
      for(const group of groupMap.values())group.roomIds=group.roomIds.filter(room=>room!==id);
      if(to!=='member:')groupMap.get(to.slice(7))?.roomIds.push(id);
    }else{
      if(from!==to&&(!from.includes('-')||from.split('-')[0]!==to.split('-')[0]))return;
      if(!lists[from]?.includes(id)||!lists[to]||before===id)return;
      lists[from]=lists[from].filter(row=>row!==id);
      const index=lists[to].indexOf(before);
      lists[to].splice(index<0?lists[to].length:index,0,id);
    }
    render();
  };
  let dragged;
  root.ondragstart=e=>{const item=e.target.closest('[data-layout-item]');if(!editable||!item)return;dragged={key:item.closest('[data-layout-list]').dataset.layoutList,id:item.dataset.layoutItem};e.dataTransfer?.setData('text/plain',dragged.id);};
  root.ondragend=()=>{dragged=null;};
  root.ondragover=e=>{if(dragged&&(e.target.closest('[data-layout-list]')||e.target.closest('fieldset')?.querySelector('[data-layout-list]')))e.preventDefault();};
  root.ondrop=e=>{
    const target=(e.target.closest('[data-layout-list]')||e.target.closest('fieldset')?.querySelector('[data-layout-list]'));
    if(!dragged||!target)return;
    e.preventDefault();
    const item=e.target.closest('[data-layout-item]');
    move(dragged.key,target.dataset.layoutList,dragged.id,item?.dataset.layoutItem);
    dragged=null;
  };
  root.oninput=e=>{
    const input=e.target;
    if(input.dataset.groupName)groupMap.get(input.dataset.groupName).name=input.value;
    if(input.name==='advanceEnabled'){advance.enabled=input.checked;if(!advance.enabled)advance.minutes=0;const minutes=root.querySelector('[name=advanceMinutes]');minutes.disabled=!advance.enabled;minutes.value=advance.minutes;}
    if(input.name==='advanceMinutes')advance.minutes=input.value;
  };
  root.onclick=e=>{
    if(!editable)return;
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-add-room-group')){
      const id=crypto.randomUUID();groupMap.set(id,{id,name:'',roomIds:[]});lists.groupOrder.push(id);render();root.querySelector('[data-group-name="'+id+'"]').focus();
    }
    if(button.dataset.removeRoomGroup){
      const id=button.dataset.removeRoomGroup;groupMap.delete(id);lists.groupOrder=lists.groupOrder.filter(row=>row!==id);render();
    }
    if(button.hasAttribute('data-move-room-button')){
      const id=root.querySelector('[data-move-room]').value,to=root.querySelector('[data-move-group]').value;
      if(id)move('member:'+([...groupMap.values()].find(group=>group.roomIds.includes(id))?.id||''),to,id);
    }
    const item=button.closest('[data-layout-item]');
    if(!item)return;
    const key=item.closest('[data-layout-list]').dataset.layoutList,id=item.dataset.layoutItem;
    if(button.hasAttribute('data-layout-toggle')){
      const [kind,status]=key.split('-');move(key,kind+'-'+(status==='enabled'?'disabled':'enabled'),id);
    }
    if(button.dataset.layoutStep&&lists[key]){
      const index=lists[key].indexOf(id),next=index+Number(button.dataset.layoutStep);
      if(next>=0&&next<lists[key].length){[lists[key][index],lists[key][next]]=[lists[key][next],lists[key][index]];render();}
    }
  };
  root.onsubmit=async e=>{
    if(e.target.id!=='operations-display-form')return;
    e.preventDefault();
    if(!editable)return;
    const current=draft();
    const error=root.querySelector('[data-layout-error]');
    if(current.groups?.some(group=>!group.name.trim())){error.textContent=t('invalidGroups');return;}
    const changes=Object.fromEntries(Object.entries(current).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify(original[key])));
    if(!Object.keys(changes).length){error.textContent='';return;}
    const button=e.submitter||e.target.querySelector('.primary');
    button.disabled=true;
    try{await save(changes);}
    catch(err){error.textContent=errorText(err);button.disabled=false;}
  };
  render();
}

// Keep the selected panel through the app's post-save redraw. No guest, user or setting values are cached.
const frontDeskSelection=new WeakMap();
export function bindFrontDeskTabs(root,{view,state,propertyId,escape,t,can}){
  if(view!=='operationsDisplay')return;
  const switches=root.querySelector('.front-desk-rules');
  const layout=root.querySelector('[data-operations-display]').parentElement;
  const defaults=switches.querySelector('#stay-default-times');
  const status=switches.querySelector('#rules-error');
  const doc=root.ownerDocument;
  const container=doc.createElement('section');
  const labels={switches:'deskSwitches',defaults:'stayDefaults',automation:'deskAutomation',direct:'deskDirect',shifts:'deskShifts'};
  const tabs=Object.keys(labels);
  container.innerHTML=`<div class="order-tabs" role="tablist" aria-label="${escape(t('frontDeskSettings'))}">
    ${tabs.map(id=>`<button type="button" role="tab" id="desk-tab-${id}" aria-controls="desk-panel-${id}" data-frontdesk-tab="${id}">${escape(t(labels[id]))}</button>`).join('')}
    </div>${tabs.map(id=>`<div id="desk-panel-${id}" role="tabpanel" tabindex="0" aria-labelledby="desk-tab-${id}" data-frontdesk-panel="${id}"></div>`).join('')}`;
  const panel=id=>container.querySelector('[data-frontdesk-panel="'+id+'"]');
  const defaultsPanel=doc.createElement('section');
  defaultsPanel.className='panel front-desk-rules';
  defaultsPanel.append(defaults.previousElementSibling,defaults);
  for(const input of switches.querySelectorAll('[data-rule="closedInMetrics"],[data-rule="hourlyAsNight"],[data-rule-number="lateCheckoutMinutes"]')){
    defaultsPanel.append(input.closest('.rule-row'));
  }
  const note=doc.createElement('p');
  note.className='muted';
  note.textContent=t('deskImmediate');
  switches.querySelector('.panel-head').after(note);
  panel('switches').append(switches);
  panel('defaults').append(defaultsPanel,layout);
  for(const key of ['automation','direct']){
    panel(key).innerHTML=`<section class="panel"><p class="muted">${escape(t(labels[key]+'Note'))}</p></section>`;
  }
  const mode=state.properties?.find(row=>row.id===propertyId)?.handoverMode||'shift';
  panel('shifts').innerHTML=`<section class="panel"><h2>${escape(t('deskShifts'))}</h2>
    ${handoverSelector(mode,{t,escape,can})}<p class="muted">${escape(t('deskNoHandover'))}</p></section>
    ${state.businessDate?shiftEditor(state.shiftTypes||[],{t,escape,can}):'<p>'+escape(t('businessDateUnsetNote'))+'</p>'}`;
  root.replaceChildren(container,status);
  const buttons=Array.from(container.querySelectorAll('[data-frontdesk-tab]'));
  function show(index){
    const id=tabs[index];
    frontDeskSelection.set(doc,{propertyId,id});
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-selected',String(i===index));
      button.tabIndex=i===index?0:-1;
      panel(tabs[i]).hidden=i!==index;
    });
  }
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>show(i));
    button.addEventListener('keydown',event=>{
      const next={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if(!Number.isInteger(next))return;
      event.preventDefault();
      show(next);
      buttons[next].focus();
    });
  });
  const selected=frontDeskSelection.get(doc);
  show(selected?.propertyId===propertyId?tabs.indexOf(selected.id):0);
}

// Internal operations workbench; all labels are deliberately local to this batch.
export function internalOperationsPanel({state,propertyId,lang='en',username='',admin=false,view,escape:esc}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),own=key=>(state[key]||[]).filter(r=>r.propertyId===propertyId);
 const field=(name,label,type='text',extra='')=>`<label>${esc(label)} <input name="${name}" type="${type}" ${extra}></label>`;
 const select=(name,label,rows)=>`<label>${esc(label)} <select name="${name}">${rows.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label>`;
 const tasks=housekeepingTasks(state,propertyId);
 const form=(type,body)=>`<form data-internal-command="${type}">${body}<button>${esc(L('保存','Save','Simpan'))}</button><output role="status"></output></form>`;
 const table=rows=>`<div class="table-wrap"><table><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell??'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 let body='';
 if(view==='calendar')body+=`<button type="button" data-calendar-range-query>${L('当前日历区间住宿查询','Stays in the displayed calendar range','Penginapan dalam julat kalendar')}</button>`;
 if(view==='notifications'){
 body+=`<h3>${L('员工提醒与历史','Staff notices and history','Notis kakitangan dan sejarah')}</h3><p>${L('仅系统内。短信、电邮及推送未连接。日期按营业日；撤回保留原文。','Internal only. SMS, email and push are not connected. Dates use business day; withdrawal keeps the original.','Dalaman sahaja. SMS, e-mel dan push tidak disambungkan. Tarikh hari perniagaan; penarikan menyimpan asal.')}</p>`;
 body+=form('notice_send',field('text',L('内容','Message','Mesej'),'text','maxlength="1000" required')+field('recipient',L('接收账号（空为全店）','Recipient account (blank: property)','Akaun penerima (kosong: hartanah)')));
 body+=field('noticeSearch',L('查询：内容、发出人、状态、日期','Search: message, sender, status, date','Cari: mesej, penghantar, status, tarikh'));
 body+=`<div data-staff-history>${own('staffNotices').filter(n=>!n.recipient||n.recipient===username||n.actor===username).map(n=>{const withdrawn=own('noticeWithdrawals').find(w=>w.noticeId===n.id);return `<article data-history-row><p>${esc([n.businessDate,n.actor,n.recipient,n.text,withdrawn?L('已撤回','Withdrawn','Ditarik'):L('已发出','Sent','Dihantar')].join(' · '))}</p>${!withdrawn&&n.actor===username?form('notice_withdraw',`<input type="hidden" name="noticeId" value="${esc(n.id)}">`+field('reason',L('撤回原因','Withdrawal reason','Sebab penarikan'),'text','required maxlength="500"')):''}${withdrawn?`<p>${esc(withdrawn.actor+' · '+withdrawn.reason+' · '+withdrawn.at)}</p>`:''}</article>`;}).join('')}</div>`;
 if(admin)body+=`<h3>${L('班次 / 账号升级规则','Shift / account escalation rules','Peraturan eskalasi syif / akaun')}</h3>`+form('notice_scope_save',select('kind',L('提醒种类','Notice kind','Jenis notis'),noticeKinds.map(k=>[k,k]))+select('level',L('级别','Level','Tahap'),noticeLevels.map(k=>[k,k]))+select('shiftId',L('班次（可空）','Shift (optional)','Syif (pilihan)'),[['','—'],...(state.shiftTypes||[]).filter(r=>!r.propertyId||r.propertyId===propertyId).map(r=>[r.id,r.name])])+field('username',L('员工账号（可空）','Account (optional)','Akaun (pilihan)')))+table(own('noticeScopes').map(r=>[r.kind,r.shiftId,r.username,r.level,r.actor,r.at]));
 }
 if(view==='commission'){
 body+=`<h3>${L('渠道默认佣金费率（生效历史）','Default channel commission rates (effective history)','Kadar komisen saluran (sejarah kuat kuasa)')}</h3>`;
 if(admin)body+=form('commission_rate_save',select('source',L('渠道','Channel','Saluran'),['direct','booking','agoda','airbnb','expedia','tripcom','traveloka','tiket','chinesesite','rednote','neppan','hostelworld','tujia','vrbo','xiaozhu','temairazu','rakuten','klook','walkin','bookingengine','other'].map(k=>[k,k]))+field('percent',L('百分比','Percent','Peratus'),'number','required min="0" max="100" step="0.01"')+field('effectiveFrom',L('生效营业日期','Effective business date','Tarikh perniagaan kuat kuasa'),'date','required'));
 body+=table([[L('渠道','Channel','Saluran'),L('费率','Rate','Kadar'),L('生效日期','Effective date','Tarikh kuat kuasa'),L('操作人','Actor','Pelaku'),L('时间','Time','Masa')],...own('commissionRates').map(r=>[r.source,r.percent+'%',r.effectiveFrom,r.actor,r.at])]);
 body+=table([[L('住宿项','Stay','Penginapan'),L('渠道','Channel','Saluran'),L('费率 %','Rate %','Kadar %'),L('预期（MYR）','Expected (MYR)','Jangkaan (MYR)'),L('实际（MYR）','Actual (MYR)','Sebenar (MYR)'),L('差额（MYR）','Variance (MYR)','Beza (MYR)')],...state.orders.filter(o=>o.propertyId===propertyId&&o.commission).map(o=>[staffReportValue('orderId',o.id,state,lang),o.source,o.commission.expected?.rate==null?'—':o.commission.expected.rate+'%',staffReportValue('expected',o.commission.expected?.amount,state,lang),staffReportValue('actual',o.commission.amount,state,lang),o.commission.expected?.amount==null?'—':staffReportValue('variance',o.commission.amount-o.commission.expected.amount,state,lang)])]);
 body+=`<p>${L('预期/实际/差额以MYR显示；无费率显示空。预期基数为首次录入时账页应付总额（含附加费及取消费），仅供人工核对。无 OTA 导入或银行连接。','Expected / actual / variance in MYR; missing rates stay blank. The indicative basis is the folio charge at first invoice entry, including extras and penalties, for manual review. No OTA import or bank connection.','Jangkaan / sebenar / beza dalam MYR; kadar tiada kekal kosong. Asas indikatif ialah caj folio semasa entri invois pertama, termasuk tambahan dan penalti, untuk semakan manual. Tiada import OTA atau bank.')}</p>`;
 }
 if(view==='resourcesSettings'){
 body+=`<h3>${L('公开房源链接批量导入草稿','Public listing URL import drafts','Draf import URL penyenaraian awam')}</h3><p>${L('仅公开可读页面；失败如实显示。逐行检查并由管理员确认后才保存草稿，不发布、不建库存。','Publicly readable pages only; failures are reported. Check each row; only administrator confirmation saves a draft. No publishing or inventory creation.','Halaman awam sahaja; kegagalan dilaporkan. Semak setiap baris; hanya pengesahan pentadbir menyimpan draf. Tiada penerbitan atau inventori.')}</p><form data-listing-preview><textarea name="urls" rows="4" required placeholder="https://…"></textarea><button>${L('读取预览（最多10条）','Read preview (up to 10)','Baca pratonton (maksimum 10)')}</button><output></output></form><div data-listing-results></div>`;
 body+=table(own('listingDrafts').map(r=>[r.title,r.capacity,r.description,r.url,r.status]));
 }
 if(view==='propertySite'||view==='resourcesSettings'){
 body+=`<h3>${L('照片顺序 / 封面及三语描述','Photo order / cover and descriptions','Susunan foto / muka depan dan huraian')}</h3>`;
 if(admin){const targets=[...state.roomTypes.filter(r=>r.propertyId===propertyId).map(r=>['type:'+r.id,r.names?.[lang]||r.id]),...state.physicalRooms.filter(r=>r.propertyId===propertyId).map(r=>['room:'+r.id,r.label]),...own('listingDrafts').map(r=>['draft:'+r.id,r.title])];
 body+=form('booking_content_save',select('target',L('房型 / 房间 / 草稿','Room type / room / draft','Jenis bilik / bilik / draf'),targets)+field('title',L('草稿标题','Draft title','Tajuk draf'))+field('draftCapacity',L('草稿人数（可空；房型人数请在资源设置维护）','Draft capacity (optional; edit live capacity in resources)','Kapasiti draf (pilihan; edit kapasiti bilik di sumber)'),'number','min="1" max="100"')+`<label>${L('照片 URL：逐行排序','Photo URLs: ordered lines','URL foto: baris tersusun')}<textarea name="photos" rows="3"></textarea></label>`+field('cover',L('封面 URL（空用首张）','Cover URL (blank: first)','URL muka depan (kosong: pertama)'))+['zh','en','ms'].map(l=>`<label>${l}<textarea name="description_${l}" maxlength="2000"></textarea></label>`).join(''));
 body+=`<p>${L('选择目标后载入现有内容，保存会替换该目标内容。','Selecting a target loads its current content; save replaces that content.','Memilih sasaran memuatkan kandungan semasa; simpan menggantikannya.')}</p>`;}
 }
 if(view==='commission'||view==='notifications')body+=`<h3>${L('营业日报表与 CSV','Business date reports and CSV','Laporan hari perniagaan dan CSV')}</h3><form data-internal-report>${field('from',L('从','From','Dari'),'date','required')}${field('to',L('至','To','Hingga'),'date','required')}<label>${L('房型','Room type','Jenis bilik')}<select name="roomTypeId"><option value="">—</option>${state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>`<option value="${esc(r.id)}">${esc(r.names?.[lang]||r.id)}</option>`).join('')}</select></label><label>${L('渠道（库存容量始终是门店总量）','Channel (inventory capacity remains property wide)','Saluran (kapasiti inventori seluruh premis)')}<select name="source"><option value="all">—</option>${[...new Set([...state.orders.filter(o=>o.propertyId===propertyId).map(o=>o.source),'internal','website'])].map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select></label><label>${L('操作员','Operator','Petugas')}<input name="actor"></label><label>${L('付款方式','Payment method','Kaedah bayaran')}<select name="method"><option value="">—</option>${['cash','card','bank'].map(v=>`<option>${v}</option>`).join('')}</select></label><label>${L('交班快照班次（仅含时间记录）','Handover shift (timestamped records only)','Syif serahan (rekod bermasa sahaja)')}<select name="shiftTypeId"><option value="">—</option>${(state.shiftTypes||[]).filter(r=>r.propertyId===propertyId).map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label><label>${L('未来库存布局','Future inventory layout','Susun atur inventori masa depan')}<select name=layout><option value=rows>${L('逐日分项','Daily breakdown','Pecahan harian')}</option><option value=matrix>${L('横向日期矩阵','Date matrix','Matriks tarikh')}</option></select></label><label>${L('状态筛选（餐食明细 / 失败清单）','Status (meal detail / failures)','Status (butiran hidangan / kegagalan)')}<select name=status><option value="">—</option>${['confirmed','checked_in','checked_out','cancelled','declined','failed','expired','withdrawn'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label><label>${L('报表分页','Report section','Bahagian laporan')}<select name=section><option value=historicalUndated>${L('历史未注明日期（不按日期区间筛选）','Historical undated (outside date-range filtering)','Sejarah tanpa tarikh (tanpa penapis julat)')}</option><option value=detail selected>${L('明细','Detail','Butiran')}</option><option value=cashierSummary>${L('收银汇总','Cashier summary','Ringkasan juruwang')}</option><option value=actorSummary>${L('操作员汇总','Operator summary','Ringkasan petugas')}</option><option value=sourceSummary>${L('渠道汇总','Source summary','Ringkasan sumber')}</option><option value=receptionSummary>${L('接待动作汇总','Reception action summary','Ringkasan tindakan penerimaan')}</option><option value=handoverWindows>${L('已完成交班窗口','Completed handover windows','Jendela serahan selesai')}</option><option value=reception>${L('接待记录','Reception records','Rekod penerimaan')}</option><option value=roomCards>${L('房卡（未接通）','Room cards (unconnected)','Kad bilik (belum disambung)')}</option><option value=staySummary>${L('完整住宿账簿','Full stay ledger','Lejar penginapan penuh')}</option></select></label><label>${L('操作日起','Operation date from','Tarikh operasi dari')}<input name=operationFrom type=date></label><label>${L('操作日止','Operation date to','Tarikh operasi hingga')}<input name=operationTo type=date></label><label>${L('价格计划','Rate plan','Pelan kadar')}<input name=planCode></label><label>${L('分组维度（住宿汇总支持日期/房型/产品/房间/渠道）','Group (accommodation: date/type/product/room/channel)','Kumpulan (penginapan: tarikh/jenis/produk/bilik/saluran)')}<select name=dimension><option value=>—</option>${['date','source','roomTypeId','productId','resourceId','ratePlanCode','bookingKind','companyName','country','createdBy','actor','method','category'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label><label>${L('第二维度（营收/交易/渠道/销售）','Second group (revenue/transactions/channels/sales)','Kumpulan kedua (hasil/transaksi/saluran/jualan)')}<select name=dimension2><option value=>—</option>${['date','source','roomTypeId','productId','resourceId','ratePlanCode','bookingKind','companyName','country','createdBy','actor','method','category'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label>${['createdFrom','createdTo','completedFrom','completedTo'].map(k=>`<label>${parityLabel(k,lang)}<input name="${k}" type=date></label>`).join('')}<label>${L('账项类型','Line kind','Jenis baris')}<select name=lineKind><option value=>—</option>${['room','hourly','charge','discount','cancellation','payment','refund','deposit_in','deposit_out','ar_transfer','folio_transfer'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label><label>${L('独立客户编号','Customer profile ID','ID profil pelanggan')}<select name=customerId><option value=>—</option>${directoryEntries(state,propertyId,'customer').map(r=>`<option value="${esc(r.entryId)}">${esc(r.name)}</option>`).join('')}</select></label><label>${L('房价变更项目','Rate adjustment item','Item perubahan kadar')}<select name=adjustmentItem><option value="">—</option>${['amount','minStay','maxStay','sale','cta','ctd'].map(v=>`<option>${v}</option>`).join('')}</select></label><button>${L('查询','Query','Cari')}</button><button type="button" data-report-csv>CSV</button></form><div data-report-results></div>`;
 return body?`<section class="panel" data-internal-operations>${body}</section>`:'';
}

export const parityLabels={
 schedule_review:['排期已变，待核对','Schedule changed · review','Jadual berubah · semak'],
 parityWorkspace:['运营查询工作台','Operations queries','Pertanyaan operasi'],dailyInventory:['每日库存','Daily inventory','Inventori harian'],futureInventory:['未来库存','Future inventory','Inventori akan datang'],housekeepingCalendar:['清洁周转日历','Housekeeping turnover calendar','Kalendar pertukaran bilik'],housekeepingList:['当前清洁列表','Current cleaning list','Senarai pembersihan semasa'],rateHistory:['房价及可售变更历史','Rate and sale change history','Sejarah kadar dan jualan'],customerDetails:['客户住宿详情','Customer stay details','Butiran penginapan pelanggan'],revenueSummary:['营收汇总','Revenue summary','Ringkasan hasil'],transactionSummary:['交易汇总','Transaction summary','Ringkasan transaksi'],channelSummary:['渠道汇总','Channel summary','Ringkasan saluran'],salesSummary:['销售汇总（预订类型 / 公司）','Sales by booking type / company','Jualan mengikut jenis tempahan / syarikat'],accommodationSummary:['住宿汇总','Accommodation summary','Ringkasan penginapan'],quickNoteSummary:['备忘录历史','Quick note history','Sejarah nota ringkas'],invoice:['内部账单（非税务发票）','Internal invoice (not a tax invoice)','Invois dalaman (bukan invois cukai)'],
 tags:['当前标签','Current tags','Tag semasa'],date:['日期','Date','Tarikh'],roomTypeId:['房型','Room type','Jenis bilik'],productId:['产品','Product','Produk'],capacity:['当前目录单位数','Current catalogue units','Unit katalog semasa'],occupied:['区间内占用住宿数','Stays occupying this date','Penginapan pada tarikh ini'],available:['可售单位（各房型独立）','Available units (independent by type)','Unit tersedia (setiap jenis berasingan)'],resourceId:['房间 / 床位','Room / bed','Bilik / katil'],cleaning:['当前清洁状态','Current cleanliness','Kebersihan semasa'],arrivals:['计划抵达数','Planned arrivals','Ketibaan dirancang'],departures:['计划离店数','Planned departures','Pelepasan dirancang'],at:['操作时间','Recorded time','Masa rekod'],actor:['操作人','Actor','Pelaku'],batchId:['变更批次','Change batch','Kumpulan perubahan'],planCode:['价格计划','Rate plan','Pelan kadar'],before:['原快照','Before snapshot','Petikan sebelum'],after:['新快照','After snapshot','Petikan selepas'],orderId:['住宿项','Stay','Penginapan'],guest:['联系人','Contact','Kenalan'],phone:['电话','Phone','Telefon'],email:['邮箱','Email','E-mel'],country:['国家','Country','Negara'],start:['入住日','Arrival','Ketibaan'],end:['离店日','Departure','Pelepasan'],status:['状态','Status','Status'],charge:['账页费用（MYR）','Folio charges (MYR)','Caj folio (MYR)'],paid:['住宿净实收（MYR）','Net accommodation receipts (MYR)','Terimaan penginapan bersih (MYR)'],due:['待收 / 负数待退（MYR）','Due / negative refund owed (MYR)','Baki / negatif perlu dipulang (MYR)'],deposit:['押金余额（MYR）','Deposit held (MYR)','Deposit dipegang (MYR)'],key:['日期 / 来源','Date / source','Tarikh / sumber'],total:['总费用（MYR）','Total charges (MYR)','Jumlah caj (MYR)'],roomFee:['房费（MYR）','Room charges (MYR)','Caj bilik (MYR)'],extras:['附加费、钟点及取消费（MYR）','Extras, hourly charges and penalties (MYR)','Tambahan, caj jam dan penalti (MYR)'],unitNights:['单位夜','Unit nights','Malam unit'],method:['收付方式','Method','Kaedah'],payment:['收款（MYR）','Payments (MYR)','Bayaran (MYR)'],refund:['退款（MYR）','Refunds (MYR)','Pulangan (MYR)'],deposit_in:['收押金（MYR）','Deposits in (MYR)','Deposit masuk (MYR)'],deposit_out:['退押金（MYR）','Deposits out (MYR)','Deposit keluar (MYR)'],netAccommodation:['住宿净收（MYR）','Net receipts (MYR)','Terimaan bersih (MYR)'],netDeposit:['押金净额（MYR）','Net deposits (MYR)','Deposit bersih (MYR)'],bookingKind:['预订类型','Booking type','Jenis tempahan'],companyName:['公司','Company','Syarikat'],revenue:['房费营收（MYR）','Room revenue (MYR)','Hasil bilik (MYR)'],soldNights:['已售单位夜','Sold unit nights','Malam unit dijual'],sellableNights:['可售单位夜','Sellable unit nights','Malam unit boleh dijual'],occupancy:['入住率（比例）','Occupancy ratio','Nisbah penghunian'],adr:['ADR（MYR）','ADR (MYR)','ADR (MYR)'],revpar:['RevPAR（MYR）','RevPAR (MYR)','RevPAR (MYR)'],businessDate:['营业日','Business date','Hari perniagaan'],text:['原文','Original text','Teks asal'],kind:['账项类型','Line kind','Jenis baris'],name:['项目','Item','Item'],amount:['账项金额（MYR）','Line amount (MYR)','Amaun baris (MYR)']
};
Object.assign(parityLabels,{
 mealGrantId:['餐食权益编号','Meal grant ID','ID hak hidangan'],redemption:['核销状态','Redemption','Penebusan'],
 mealNone:['未核销','Not redeemed','Belum ditebus'],mealPartial:['部分核销','Partly redeemed','Sebahagian ditebus'],
 mealFull:['已全部核销','Fully redeemed','Ditebus sepenuhnya']
});
export function parityLabel(key,lang){return parityLabels[key]?.[{zh:0,en:1,ms:2}[lang]??1]||key;}
for(const lang of ['zh','en','ms'])shellWords[lang].parityWorkspace=parityLabel('parityWorkspace',lang);
Object.assign(parityLabels,{
 source:['渠道','Channel','Saluran'],
 direct:['直接预订','Direct','Terus'],walkin:['门市','Walk-in','Tanpa tempahan'],internal:['内部','Internal','Dalaman'],website:['网站','Website','Laman web'],
 cash:['现金','Cash','Tunai'],card:['银行卡','Card','Kad'],bank:['银行转账','Bank transfer','Pindahan bank'],unspecified:['未注明','Unspecified','Tidak dinyatakan'],
 createdDate:['创建日','Creation date','Tarikh dicipta'],
 paymentCount:['收款笔数','Payments (count)','Bilangan bayaran'],refundCount:['退款笔数','Refunds (count)','Bilangan pulangan'],
 depositInCount:['收押金笔数','Deposits in (count)','Bilangan deposit diterima'],depositOutCount:['退押金笔数','Deposits out (count)','Bilangan deposit dipulangkan'],
 reverses:['冲销原流水','Original transaction','Transaksi asal'],reversesBatchId:['冲销原批次','Original batch','Kumpulan asal'],
 receiptBatch:['收款批次','Receipt batch','Kumpulan terimaan'],transactionRows:['流水行数','Transaction rows','Baris transaksi'],
 singleStayBatch:['单房多笔','Single stay','Satu penginapan'],combinedReceiptBatch:['合并收款','Combined payment','Bayaran gabungan'],
 rateDate:['价格日期','Rate date','Tarikh kadar'],rateAt:['操作时间 (MYT)','Changed at (MYT)','Masa perubahan (MYT)'],
 rateBefore:['调整前','Before','Sebelum'],rateAfter:['调整后','After','Selepas'],
 rateMode:['调整类型','Adjustment type','Jenis pelarasan'],parentCode:['母计划','Parent plan','Pelan induk']
});
function rateOperationTime(at){
  const stamp=rateOperationStamp(at);
  return stamp.day?stamp.text+' MYT':'—';
}
function rateItemLabels(lang){
  const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
  return {amount:L('价格','Price','Harga'),minStay:L('最小入住','Minimum stay','Penginapan minimum'),
    maxStay:L('最大入住','Maximum stay','Penginapan maksimum'),sale:L('停售','Stop sell','Henti jualan'),
    cta:L('禁止抵达 (CTA)','Closed to arrival (CTA)','Tutup ketibaan (CTA)'),ctd:L('禁止离店 (CTD)','Closed to departure (CTD)','Tutup pelepasan (CTD)')};
}
function rateChangeMode(change,lang){
  const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
  const labels={derived:L('派生','Derived','Terbitan'),fixed:L('固定金额','Fixed amount','Jumlah tetap'),
    percent:L('百分比','Percentage','Peratus'),delta:L('差额','Difference','Perbezaan')};
  const {priceMode,adjustment}=change||{};
  if(!Object.hasOwn(labels,priceMode))return '';
  const label=labels[priceMode];
  if(!['delta','percent'].includes(priceMode)||!Number.isSafeInteger(adjustment))return label;
  const amount=(adjustment>0?'+':'')+(adjustment/100).toFixed(2);
  return label+' '+(priceMode==='percent'?amount+'%':'MYR '+amount);
}
function rateSnapshot(value,lang){
  if(!value)return '—';
  let row=value;
  if(typeof row==='string'){try{row=JSON.parse(row);}catch{return '—';}}
  if(!row||typeof row!=='object')return '—';
  row=rateHistoryDisplayTerms(row);
  const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
  const source=row.source==='default'?' · '+L('默认价','Default rate','Kadar lalai'):'';
  const amount=Number.isSafeInteger(row.amount)?'MYR '+(row.amount/100).toFixed(2)+source:'—';
  const sale=row.sale==='closed'?L('停售','Closed','Ditutup'):row.sale==='open'?L('开售','Open','Dibuka'):'—';
  const limit=n=>n===0?L('不限','No limit','Tiada had'):Number.isSafeInteger(n)?String(n):'—';
  const allowed=v=>v===true?L('禁止','Blocked','Disekat'):v===false?L('允许','Allowed','Dibenarkan'):'—';
  return [amount,sale,L('最短','Min','Min')+' '+limit(row.minStay),L('最长','Max','Maks')+' '+limit(row.maxStay),
    'CTA '+allowed(row.cta),'CTD '+allowed(row.ctd)].join(' · ');
}
// The calendar uses Intl (e.g. RM 1,234.56), while report and CSV show
// MYR 1234.56. Compare complete amounts as text without parsing raw snapshots.
export function rateHistoryMatcher(report,scope,lang,search){
  const query=search.trim().toLowerCase();
  const amount=/^(?:(?:myr|rm)[ \u00a0\u202f]*)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})$/.exec(query)?.[1].replaceAll(',','');
  const parts=/^([+-]?\d+)(?:\.(\d{1,2}))?\s*%$/.exec(query);
  const percent=parts&&parts[1]+'.'+(parts[2]||'').padEnd(2,'0');
  const wanted=amount||percent;
  if(wanted){
    // Never fall through to substring search in an operator, plan name or
    // percentage. A negative change must not match the same positive number.
    const keys=report.columns.filter(k=>k==='rateMode'||(amount&&(k==='before'||k==='after')));
    const pattern=percent?/([+-]?\d+\.\d{2})%$/:/\bMYR ([+-]?\d+\.\d{2})\b/;
    return row=>keys.some(key=>{
      const value=pattern.exec(reportCell(report,key,row[key],scope,lang))?.[1];
      return value===wanted||value==='+'+wanted;
    });
  }
  return row=>String(row.batchId).toLowerCase()===query||report.columns.some(key=>
    String(reportCell(report,key,row[key],scope,lang)).toLowerCase().includes(query));
}
function ratePlanLabels(state,propertyId){
  const plans=new Map();
  for(const p of state.ratePlans||[])if(p.propertyId===propertyId){
    // Changes store a plan code, not a link to a particular duplicate.
    // A scoped view may carry the conflict without the other definition.
    const unique=!plans.has(p.code)&&!p.codeConflict;
    plans.set(p.code,unique&&p.name&&p.name!==p.code?p.name+' ('+p.code+')':p.code);
  }
  for(const row of state.rateChanges||[]){
    if(!rateChangeInProperty(row,propertyId))continue;
    const code=row.after?.planCode;
    if(code&&!plans.has(code))plans.set(code,code);
  }
  return plans;
}
// Older room types have product and gender keys but no translated name.
// Keep the same fallback in the picker, lookup text, printed results and CSV.
function rateRoomLabel(type,lang,translate=String,fallback=type?.id||'—'){
  return typeName(type,lang,[type?.productId,type?.gender].filter(Boolean).map(key=>translate(key)).join(' · ')||fallback);
}
export function parityWorkspacePage({state,propertyId,lang,date,kind='dailyInventory',escape:esc,t}){
 const pricePlans=ratePlanLabels(state,propertyId),changeItems=rateItemLabels(lang);
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),label=k=>parityLabel(k,lang);
 const methods=[...new Set(['cash','card','bank',...state.orders.filter(o=>o.propertyId===propertyId).flatMap(o=>(o.transactions||[]).map(r=>r.method||'unspecified'))])];
 const dates=`<label hidden>${L('日期口径','Date basis','Asas tarikh')}<select name="dateType" disabled>
  <option value="start">${L('入住日期','Arrival','Tarikh masuk')}</option>
  <option value="end">${L('离店日期','Departure','Tarikh keluar')}</option>
  <option value="created">${L('创建日期','Creation','Tarikh dicipta')}</option>
  <option value="transaction">${L('交易日（马来西亚）','Transaction day (Malaysia)','Hari transaksi (Malaysia)')}</option>
 </select></label>`;
 const receipts=`<div class="panel-head" data-transaction-nav>${['transactionSummary','transactionDetail'].map(k=>`<button type="button" data-transaction-view="${k}">${label(k)}</button>`).join('')}</div>`;
 return `<section class="panel" data-parity-workspace><h2>${label('parityWorkspace')}</h2><p>${L('只读查询。营收、销售及备注按记录的营业日；交易按马来西亚自然日。金额为 MYR，押金不计营收。空白表示未记录。库存按当前目录计算，各房型是共享空间的独立销售选择，不能相加。','Read-only. Revenue, sales and notes use recorded business dates; transactions use Malaysia local days. Amounts are MYR; deposits are not revenue. Blank means unrecorded. Inventory uses the current catalogue; types are alternative uses of shared space and cannot be added.','Baca sahaja. Hasil, jualan dan nota mengikut hari perniagaan direkod; transaksi mengikut hari Malaysia. Amaun dalam MYR; deposit bukan hasil. Kosong bermakna tidak direkod. Inventori menggunakan katalog semasa; jenis berkongsi ruang tidak boleh dijumlah.')}</p>${receipts}<form data-parity-query><label>${L('视图','View','Paparan')}<select name="kind">${parityKinds.map(k=>`<option value="${k}" ${k===kind?'selected':''}>${label(k)}</option>`).join('')}</select></label>${dates}<label>${L('从','From','Dari')}<input name="from" type="date" value="${esc(date)}" required></label><label><span data-report-to-label>${L('至','To','Hingga')}</span><input name="to" type="date" value="${esc(date)}" required></label><label>${L('搜索结果字段','Search result fields','Cari medan hasil')}<input name="search" maxlength="200"></label><label>${L('房型','Room type','Jenis bilik')}<select name="roomTypeId"><option value="">—</option>${state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>`<option value="${esc(r.id)}">${esc(rateRoomLabel(r,lang,t))}</option>`).join('')}</select></label><label>${L('渠道（库存容量始终是门店总量）','Channel (inventory capacity remains property wide)','Saluran (kapasiti inventori seluruh premis)')}<select name="source"><option value="all">—</option>${[...new Set([...state.orders.filter(o=>o.propertyId===propertyId).map(o=>o.source),'internal','website'])].map(v=>`<option value="${esc(v)}">${esc(label(v))}</option>`).join('')}</select></label><label>${L('操作员','Operator','Petugas')}<input name="actor"></label><label>${L('付款方式','Payment method','Kaedah bayaran')}<select name="method"><option value="">—</option>${methods.map(v=>`<option value="${esc(v)}">${esc(label(v))}</option>`).join('')}</select></label><label>${L('交班快照班次（仅含时间记录）','Handover shift (timestamped records only)','Syif serahan (rekod bermasa sahaja)')}<select name="shiftTypeId"><option value="">—</option>${(state.shiftTypes||[]).filter(r=>r.propertyId===propertyId).map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label><label>${L('未来库存布局','Future inventory layout','Susun atur inventori masa depan')}<select name=layout><option value=rows>${L('逐日分项','Daily breakdown','Pecahan harian')}</option><option value=matrix>${L('横向日期矩阵','Date matrix','Matriks tarikh')}</option></select></label><label>${L('状态筛选（餐食明细 / 失败清单）','Status (meal detail / failures)','Status (butiran hidangan / kegagalan)')}<select name=status><option value="">—</option>${['confirmed','checked_in','checked_out','cancelled','declined','failed','expired','withdrawn'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label><label>${L('报表分页','Report section','Bahagian laporan')}<select name=section><option value=historicalUndated>${L('历史未注明日期（不按日期区间筛选）','Historical undated (outside date-range filtering)','Sejarah tanpa tarikh (tanpa penapis julat)')}</option><option value=detail selected>${L('明细','Detail','Butiran')}</option><option value=cashierSummary>${L('收银汇总','Cashier summary','Ringkasan juruwang')}</option><option value=actorSummary>${L('操作员汇总','Operator summary','Ringkasan petugas')}</option><option value=sourceSummary>${L('渠道汇总','Source summary','Ringkasan sumber')}</option><option value=receptionSummary>${L('接待动作汇总','Reception action summary','Ringkasan tindakan penerimaan')}</option><option value=handoverWindows>${L('已完成交班窗口','Completed handover windows','Jendela serahan selesai')}</option><option value=reception>${L('接待记录','Reception records','Rekod penerimaan')}</option><option value=roomCards>${L('房卡（未接通）','Room cards (unconnected)','Kad bilik (belum disambung)')}</option><option value=staySummary>${L('完整住宿账簿','Full stay ledger','Lejar penginapan penuh')}</option></select></label><label>${L('操作日起','Operation date from','Tarikh operasi dari')} (MYT)<input name=operationFrom type=date></label><label>${L('操作日止','Operation date to','Tarikh operasi hingga')} (MYT)<input name=operationTo type=date></label><label>${L('价格计划','Rate plan','Pelan kadar')}<input name=planCode><template data-rate-plan-control><select name="planCode"><option value="">${L('全部','All','Semua')}</option>${[...pricePlans].map(([code,name])=>`<option value="${esc(code)}">${esc(name)}</option>`).join('')}</select></template></label><label>${L('分组维度（住宿汇总支持日期/房型/产品/房间/渠道）','Group (accommodation: date/type/product/room/channel)','Kumpulan (penginapan: tarikh/jenis/produk/bilik/saluran)')}<select name=dimension><option value=>—</option>${['date','source','roomTypeId','productId','resourceId','ratePlanCode','bookingKind','companyName','country','createdBy','actor','method','category'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label><label>${L('第二维度（营收/交易/渠道/销售）','Second group (revenue/transactions/channels/sales)','Kumpulan kedua (hasil/transaksi/saluran/jualan)')}<select name=dimension2><option value=>—</option>${['date','source','roomTypeId','productId','resourceId','ratePlanCode','bookingKind','companyName','country','createdBy','actor','method','category'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label>${['createdFrom','createdTo','completedFrom','completedTo'].map(k=>`<label>${parityLabel(k,lang)}<input name="${k}" type=date></label>`).join('')}<label>${L('账项类型','Line kind','Jenis baris')}<select name=lineKind><option value=>—</option>${['room','hourly','charge','discount','cancellation','payment','refund','deposit_in','deposit_out','ar_transfer','folio_transfer'].map(v=>`<option value="${v}">${esc(String(parityLabel(v,lang)).replace(/\s*[（(]MYR[)）]/g,''))}</option>`).join('')}</select></label><label>${L('独立客户编号','Customer profile ID','ID profil pelanggan')}<select name=customerId><option value=>—</option>${directoryEntries(state,propertyId,'customer').map(r=>`<option value="${esc(r.entryId)}">${esc(r.name)}</option>`).join('')}</select></label><label>${L('房价变更项目','Rate adjustment item','Item perubahan kadar')}<select name=adjustmentItem><option value="">—</option>${Object.entries(changeItems).map(([key,title])=>`<option value="${key}">${esc(title)}</option>`).join('')}</select></label><button>${L('查询','Query','Cari')}</button><button type="button" data-parity-csv disabled>CSV</button><output role="status"></output></form><div data-receipt-group hidden></div><p data-parity-note></p><div data-parity-results></div><div data-report-ical><h3>iCal</h3><p>${L('仅离线文件：导出无个人资料的占用区间；粘贴全天 ICS 预览。不会抓取网址、保存导入或占用库存；不支持重复事件。','Offline files only: export occupancy without personal data; paste all-day ICS for preview. No URL fetch, saved import or inventory changes; recurring events are unsupported.','Fail luar talian sahaja: eksport penghunian tanpa data peribadi; tampal ICS sepanjang hari untuk pratonton. Tiada capaian URL, simpan import atau perubahan inventori; acara berulang tidak disokong.')}</p><form data-parity-ical><label>${L('房间 / 床位','Room / bed','Bilik / katil')}<select name="resourceId">${state.resources.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>`<option value="${esc(r.id)}">${esc(r.label)}</option>`).join('')}</select></label><button type="button" data-parity-ical-export>${L('导出所选日期区间','Export selected date range','Eksport julat tarikh dipilih')}</button><label>ICS<textarea name="ics" maxlength="100000" rows="5"></textarea></label><button>${L('仅预览粘贴文件','Preview pasted fixture','Pratonton fail ditampal')}</button><output role="status"></output><pre data-ical-preview></pre></form></div></section>`;
}
const staffMoneyKeys=new Set('tourismTax sstBase sstAmount balance ar folioCredit amount charge paid due deposit total roomFee extras payment refund deposit_in deposit_out netAccommodation netDeposit revenue adr revpar unitAmount opening closing payments refunds depositIn depositOut netReceipts depositNet expected actual variance basis periodAmount monthAmount'.split(' '));
export function staffReportValue(key,value,state={},lang='zh'){
 if(value==null||value==='')return '';
 if(staffMoneyKeys.has(key)&&typeof value==='number')return 'MYR '+(value/100).toFixed(2);
 if(key==='foreignAmount'&&typeof value==='number')return (value/100).toFixed(2);
 // Resolve references only in typed columns. Notes, transaction IDs and method
 // codes are free text, even when they happen to match another entity's ID.
 if(key==='orderId'){
  const order=(state.orders||[]).find(o=>o.id===value);
  if(order)return [order.guest,(state.resources||[]).find(r=>r.id===order.resourceId&&r.propertyId===order.propertyId)?.label||'—'].join(' · ');
 }
 if(['entryId','customerId','mealId','tagId','corporateId','itemId','hourlyId'].includes(key)){
  const directory=(state.directoryHistory||[]).filter(r=>r.entryId===value).at(-1);if(directory)return directory.name;
 }
 if(key==='resourceId'){
  const resource=(state.resources||[]).find(r=>r.id===value);if(resource)return resource.label;
 }
 if(key==='roomTypeId'){
  const type=(state.roomTypes||[]).find(r=>r.id===value);if(type)return type.names?.[lang]||type.names?.en||type.name||'—';
 }
 if(typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value))return '—';
 return value;
}
export function reportScope(state,propertyId,translate){
 const within=rows=>(rows||[]).filter(r=>r.propertyId===propertyId);
 return {orders:within(state.orders),roomTypes:within(state.roomTypes),resources:within(state.resources),directoryHistory:within(state.directoryHistory),...(translate?{translate}:{})};
}
export function reportColumn(report,k){
 if(report.kind==='rateHistory')return ({at:'rateAt',date:'rateDate',before:'rateBefore',after:'rateAfter'})[k]||k;
 if(report.kind==='mealRedemption'&&k==='id')return 'mealGrantId';
 if(report.kind==='transactionSummary'){
  if(k==='key')return report.dimension||'method';
  if(k==='key2')return report.dimension2||k;
  if(k==='count')return 'transactionRows';
 }
 if(report.kind==='transactionDetail'&&k==='batchId')return 'receiptBatch';
 return k;
}
export function reportCell(report,k,value,state,lang){
 if(k==='tasks'&&['housekeepingList','housekeepingCalendar'].includes(report.kind)){
   // The existing taskId:status is a searchable reference in both output formats.
   return String(value??'').replace(/:schedule_review(?= \/ |$)/g,' · '+parityLabel('schedule_review',lang));
 }
 if(report.kind==='rateHistory'){
  if(k==='date')return validRateDate(value)?value:'—';
  if(k==='batchId')return shortReceiptId(value)||'—';
  if(k==='at')return rateOperationTime(value);
  if(k==='parentCode')return value||'—';
  if(k==='rateMode'){
    if(!value)return '—';
    try{return rateChangeMode(JSON.parse(value),lang)||'—';}catch{return '—';}
  }
  if(k==='before'||k==='after')return rateSnapshot(value,lang);
  if(k==='roomTypeId'){
    const type=state.roomTypes?.find(r=>r.id===value);
    return rateRoomLabel(type,lang,state.translate,staffReportValue(k,value,state,lang));
  }
 }
 if(report.kind==='transactionDetail'&&value&&['batchId','reversesBatchId','id','reverses'].includes(k)){
  // Table and CSV use the same short reference. Never expose a full command
  // UUID just because a line number was appended to it.
  const single=k==='batchId'&&String(value).startsWith('cashier:');
  const ref=single?value.slice(8):String(value);
  const short=shortReceiptId(ref);
  if(k==='batchId')return parityLabel(single?'singleStayBatch':'combinedReceiptBatch',lang)+' · '+short;
  if(k==='reversesBatchId'||short!==ref&&ref.includes(':'))return short;
 }
 if(k==='redemption'&&report.kind==='mealRedemption')return parityLabel(({none:'mealNone',partial:'mealPartial',full:'mealFull'})[value]||value,lang);
 if(['transactionSummary','transactionDetail'].includes(report.kind)&&['source','method','kind'].includes(reportColumn(report,k))){
  return String(parityLabel(value,lang)??'').replace(/\s*[（(]MYR[)）]/g,'');
 }
 if(['status','kind','eventType','heat','pricingMethod','consumptionTiming','side','metric','inventoryPolicy'].includes(k))return parityLabel(value,lang);
 return staffReportValue(reportColumn(report,k),value,state,lang);
}
function receiptTotals(report,lang,esc){
 if(!['transactionDetail','transactionSummary'].includes(report.kind))return '';
 return `<div class="period-totals" data-receipt-totals>${['count','netAccommodation','netDeposit'].map(k=>`<div>${esc(parityLabel(k==='count'?'transactionRows':k,lang))}<strong>${esc(staffReportValue(k,report.totals[k],{},lang))}</strong></div>`).join('')}</div>`;
}
export function parityReportTable(report,lang,esc,state={}){
 const summary=report.kind==='transactionSummary',title={zh:'查看明细',en:'View details',ms:'Lihat butiran'}[lang]||'Details';
 const prices=report.kind==='rateHistory';
 const labels=report.columns.map(k=>esc(parityLabel(reportColumn(report,k),lang).replace(/（MYR）|\(cents\)|\(sen\)/g,'(MYR)')));
 const headers=labels.map(label=>`<th>${label}</th>`).join('');
 const cells=r=>report.columns.map((k,i)=>`<td${prices?` data-price-field="${k==='before'||k==='after'?k:'context'}" data-label="${labels[i]}"`:''}>${esc(reportCell(report,k,r[k],state,lang))}${k==='orderId'&&r[k]?` <button type="button" data-open-stay="${esc(r[k])}">${{zh:'详情',en:'Details',ms:'Butiran'}[lang]||'Details'}</button>`:''}</td>`).join('');
 const rows=report.rows.map((r,i)=>`<tr>${summary?`<td><button type="button" data-transaction-drill="${i}">${title}</button></td>`:''}${cells(r)}</tr>`).join('');
 const totals=report.columns.map(k=>`<td>${esc(staffReportValue(k,report.totals?.[k],state,lang))}</td>`).join('');
 return `<p>${esc(parityLabel(report.kind,lang))} · ${esc(report.from)} → ${esc(report.to)} · ${report.rows.length}</p>${receiptTotals(report,lang,esc)}${report.kind==='holidays'?holidayCalendar(report,lang,esc):''}<div class="table-wrap"${prices?' data-price-report':''}><table><thead><tr>${summary?`<th>${title}</th>`:''}${headers}</tr></thead><tbody>${rows}</tbody>${prices?'':`<tfoot><tr>${summary?'<td></td>':''}${totals}</tr></tfoot>`}</table></div>`;
}

import {directoryEntries,directoryKinds} from '../src/demo-store.js';
const directorySettings={hourlySettings:['hourly'],mealSettings:['mealCategory','meal'],itemSettings:['item']};
export function directorySettingPage({view,t,...context}){
  const kinds=directorySettings[view];
  if(!Array.isArray(kinds))throw Error('Unknown directory setting');
  return directoryPanel({...context,kinds,title:t(view)});
}
export function directoryPanel({state,propertyId,lang,admin,escape:esc,kinds,title}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
 const names={customer:L('独立客户档案','Standalone customer profiles','Profil pelanggan bebas'),quickCategory:L('快记账分类','Quick entry categories','Kategori catatan pantas'),invoiceTemplate:L('内部账单模板','Internal invoice templates','Templat invois dalaman'),mealCategory:L('餐食分类','Meal categories','Kategori hidangan'),tagGroup:L('标签组','Tag groups','Kumpulan tag'),tag:L('标签','Tags','Tag'),corporate:L('公司客户','Corporate clients','Pelanggan korporat'),meal:L('餐食目录','Meal catalogue','Katalog hidangan'),item:L('物品目录','Item catalogue','Katalog item'),holiday:L('节假日与活动','Holidays and events','Cuti dan acara'),inspectionItem:L('清洁检查项','Inspection items','Item pemeriksaan'),hourly:L('钟点房定义','Hourly room definitions','Takrif bilik jam')};
 const rows=directoryEntries(state,propertyId).filter(row=>!kinds||kinds.includes(row.kind));
 const input=(name,label,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
 const select=(name,label,options)=>`<label>${label}<select name="${name}"><option value="">—</option>${options.map(r=>`<option value="${esc(r.entryId||r.id)}">${esc(r.name||r.label||r.id)}</option>`).join('')}</select></label>`;
 const heading=title||L('内部目录与客户标签','Internal directories and customer tags','Direktori dalaman dan tag pelanggan');
 const note=kinds?L('金额单位为 MYR。每次保存新增一个版本，已保存的住宿费用保持不变。','Prices are in MYR. Saving adds a version and preserves existing stay charges.','Harga dalam MYR. Setiap simpanan menambah versi dan mengekalkan caj penginapan sedia ada.'):L('每次保存追加版本；不改旧住宿价格。目录价格以 MYR 输入。餐食权益与核销在下方独立记录，不自动收费；钟点房仅定义，不创建按小时库存或预订。标签绑定住宿项，不按同名合并客户。公司关联 AR 只作展示，不挂账。','Each save appends a version and does not reprice stays. Prices are entered in MYR. Meal entitlements and redemption are recorded below without automatic charges; hourly definitions create no hourly inventory or reservations. Tags belong to stays and never merge matching names. Corporate AR links are display references and do not post charges.','Setiap simpan menambah versi dan tidak mengubah harga penginapan. Harga dalam MYR. Hak dan penebusan hidangan direkod di bawah tanpa caj automatik; takrif jam tidak mencipta inventori atau tempahan jam. Tag milik penginapan, bukan gabungan nama sama. Pautan AR syarikat hanya rujukan paparan, bukan catatan caj.');
 // Promotions, FX, payment methods, bookkeeping and consumables have separate editors.
 const forms=(kinds||directoryKinds.filter(kind=>Object.hasOwn(names,kind))).map(kind=>`<details${kinds?' open':''}><summary>${names[kind]} (${rows.filter(r=>r.kind===kind).length})</summary>${admin?`<form data-directory-save="${kind}">${select('entryId',L('新建（空）/ 更新已有','New (blank) / update existing','Baharu (kosong) / kemas kini'),rows.filter(r=>r.kind===kind))}${input('name',L('名称','Name','Nama'),'text','required maxlength="100"')}${kind==='customer'?['phone','email','country','guestLanguage','birthday','documentHint','note'].map(k=>input(k,parityLabel(k,lang),k==='birthday'?'date':k==='email'?'email':'text',k==='documentHint'?'maxlength=4 pattern=[A-Za-z0-9]{1,4}':k==='note'?'maxlength=500':'maxlength=100')).join(''):''}${kind==='quickCategory'?'<label>'+L('方向（有住宿归属）','Direction (attributed to a stay)','Arah (dikaitkan penginapan)')+'<select name=direction><option value=payment>'+L('收款','Payment','Bayaran')+'</option><option value=refund>'+L('退款','Refund','Pulangan')+'</option></select></label>':''}${kind==='invoiceTemplate'?input('heading',L('内部账单标题','Internal invoice heading','Tajuk invois dalaman'),'text','maxlength=500')+input('footer',L('纯文字页脚','Plain text footer','Pengaki teks biasa'),'text','maxlength=500'):''}${kind==='tag'?select('groupId',names.tagGroup,rows.filter(r=>r.kind==='tagGroup')):''}${kind==='corporate'?input('contact',L('联系人','Contact','Kenalan'),'text','maxlength="100"')+input('phone',L('电话','Phone','Telefon'),'text','maxlength="100"')+select('arAccountId','AR',(state.arAccounts||[]).filter(r=>r.propertyId===propertyId)):''}${['meal','item','hourly'].includes(kind)?input('unitAmount',L('单价（MYR）','Unit rate (MYR)','Kadar unit (MYR)'),'number','required min="0" max="1000000" step="0.01"'):''}${kind==='meal'?select('categoryId',names.mealCategory,rows.filter(r=>r.kind==='mealCategory'))+'<label>'+L('计价单位（数量手工确认）','Pricing unit (quantity confirmed manually)','Unit harga (kuantiti disahkan manual)')+'<select name=pricingMethod><option value=unit>'+L('份','Unit','Unit')+'</option><option value=person>'+L('人','Person','Orang')+'</option><option value=room>'+L('房','Room','Bilik')+'</option></select></label>':''}${kind==='holiday'?input('date',L('日期','Date','Tarikh'),'date','required')+'<label>'+L('类型','Type','Jenis')+'<select name=eventType><option value=holiday>'+L('节假日','Holiday','Cuti')+'</option><option value=event>'+L('活动','Event','Acara')+'</option></select></label><label>'+L('热度','Heat','Tahap')+'<select name=heat><option value=low>'+L('低','Low','Rendah')+'</option><option value=medium>'+L('中','Medium','Sederhana')+'</option><option value=high>'+L('高','High','Tinggi')+'</option></select></label>':''}${kind==='inspectionItem'?select('roomTypeId',L('房型（空为全店）','Room type (blank: property wide)','Jenis bilik (kosong: seluruh premis)'),state.roomTypes.filter(r=>r.propertyId===propertyId).map(r=>({id:r.id,name:r.names?.[lang]||r.id}))):''}${['holiday','inspectionItem','meal','customer','quickCategory','invoiceTemplate'].includes(kind)?'<label>'+L('显示 / 启用','Display / active','Papar / aktif')+'<select name=active><option value=true>'+L('是','Yes','Ya')+'</option><option value=false>'+L('否','No','Tidak')+'</option></select></label>':''}${kind==='hourly'?select('roomTypeId',L('房型','Room type','Jenis bilik'),state.roomTypes.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>({id:r.id,name:r.names?.[lang]||r.id})))+input('minHours',L('最低小时','Minimum hours','Jam minimum'),'number','required min="1" max="24" step="1"')+input('baseAmount',L('基础价（MYR）','Base rate (MYR)','Kadar asas (MYR)'),'number','required min="0" max="1000000" step="0.01"')+input('unitHours',L('单位小时','Unit hours','Jam unit'),'number','required min="1" max="24" step="1"')+input('maxHours',L('最大小时','Maximum hours','Jam maksimum'),'number','required min="1" max="24" step="1"'):''}<button>${L('保存追加版本','Save new version','Simpan versi baharu')}</button><output role="status"></output></form>`:''}<ul>${rows.filter(r=>r.kind===kind).map(r=>`<li>${esc(r.name)} · ${r.unitAmount==null?'':('MYR '+(r.unitAmount/100).toFixed(2))} ${esc(r.date||'')} ${esc(r.eventType||'')} ${esc(r.heat||'')} ${esc(r.active??'')} ${kind==='inspectionItem'?esc(staffReportValue('roomTypeId',r.roomTypeId,state,lang)||L('全店','Property wide','Seluruh premis')):''} ${esc(rows.find(c=>c.entryId===r.categoryId)?.name||'')} ${esc(r.pricingMethod||'')} ${kind==='hourly'?esc([staffReportValue('roomTypeId',r.roomTypeId,state,lang),r.minHours,'MYR '+(r.baseAmount/100).toFixed(2),r.unitHours,r.maxHours].join(' / ')):''}${kind==='customer'?esc([r.phone,r.email,r.country,r.guestLanguage,r.birthday,r.documentHint,r.note].join(' / ')):''}${kind==='quickCategory'?esc(parityLabel(r.direction,lang)):''}${kind==='invoiceTemplate'?esc([r.heading,r.footer].join(' / ')):''}${kind==='corporate'?esc([r.contact,r.phone,r.arAccountId].join(' / ')):''}${kind==='tag'?esc(rows.find(g=>g.entryId===r.groupId)?.name||''):''} · ${esc(r.actor)} · ${esc(r.at)}</li>`).join('')}</ul></details>`).join('');
 const tagging=admin&&!kinds?`<form data-customer-tag>${select('orderId',L('住宿项','Stay','Penginapan'),state.orders.filter(r=>r.propertyId===propertyId).map(r=>({id:r.id,name:r.guest+' · '+r.id})))}${select('tagId',names.tag,rows.filter(r=>r.kind==='tag'))}<label>${L('添加 / 移除','Add / remove','Tambah / buang')}<select name="active"><option value="true">${L('添加','Add','Tambah')}</option><option value="false">${L('移除','Remove','Buang')}</option></select></label><button>${L('保存标签','Save tag','Simpan tag')}</button><output role="status"></output></form>`:'';
 const history=kinds?(state.directoryHistory||[]).filter(row=>kinds.includes(row.kind)):[...(state.directoryHistory||[]),...(state.customerTagHistory||[])];
 return `<section class="panel" data-directory-panel><h2>${esc(heading)}</h2><p>${esc(note)}</p>${forms}${tagging}<h3>${kinds?L('设置历史','Settings history','Sejarah tetapan'):L('标签及设置历史','Tag and settings history','Sejarah tag dan tetapan')}</h3><div class="table-wrap"><table><tbody>${history.filter(r=>r.propertyId===propertyId).map(r=>`<tr><td>${esc(r.at)}</td><td>${esc(r.actor)}</td><td>${esc(r.kind||r.orderId)}</td><td>${esc(r.name||rows.find(t=>t.entryId===r.tagId)?.name||'')}</td><td>${esc(r.active??r.entryId)}</td></tr>`).join('')}</tbody></table></div></section>`;
}

Object.assign(parityLabels,{
 mealRedemption:['餐食权益 / 核销','Meal entitlements / redemption','Hak / penebusan hidangan'],mealSummary:['餐食汇总','Meal summary','Ringkasan hidangan'],holidays:['节假日历','Holiday calendar','Kalendar cuti'],inspections:['清洁检查记录','Inspection records','Rekod pemeriksaan'],failedReservations:['失败及未完成预订','Failed and unfulfilled reservations','Tempahan gagal dan belum dipenuhi'],shiftAccrual:['交班营业日明细','Shift business-date detail','Butiran hari perniagaan syif'],managerBusiness:['经理营业日报表','Manager business-day report','Laporan hari perniagaan pengurus'],ledgerRecords:['统一账簿记录','Unified ledger records','Rekod lejar bersepadu'],accrualOperating:['权责经营明细','Accrual operating detail','Butiran operasi akruan'],guestBalances:['营业日客账余额','Business-date guest balances','Baki tetamu hari perniagaan'],sellable:['可售容量','Sellable capacity','Kapasiti boleh dijual'],staying:['续住占用','Continuing occupancy','Penghunian bersambung'],departing:['离店','Departing','Berlepas'],arriving:['到店','Arriving','Ketibaan'],unassigned:['未分房','Unassigned','Tanpa bilik'],boxed:['暂存','Boxed','Dalam kotak'],cancelled:['取消','Cancelled','Dibatalkan'],hold:['保留关闭','Hold','Tahanan'],maintenance:['维修关闭','Maintenance','Penyelenggaraan'],outOfService:['停用关闭','Out of service','Tidak beroperasi'],linkedClosed:['共享空间关闭','Shared-space closure','Penutupan ruang bersama'],clean:['当前干净','Currently clean','Bersih semasa'],dirty:['当前脏房','Currently dirty','Kotor semasa'],channelOccupied:['所选渠道占用','Selected channel occupancy','Penghunian saluran dipilih'],usageDate:['使用日期','Usage date','Tarikh guna'],mealId:['餐食编号','Meal ID','ID hidangan'],quantity:['数量','Quantity','Kuantiti'],redeemed:['已核销','Redeemed','Ditebus'],remaining:['剩余','Remaining','Baki'],unitAmount:['快照单价（MYR）','Snapshot unit price (MYR)','Harga unit semasa (MYR)'],eventType:['活动类型','Event type','Jenis acara'],heat:['热度','Heat level','Tahap'],active:['显示 / 启用','Display / active','Papar / aktif'],passed:['通过','Passed','Lulus'],requestId:['请求编号','Request ID','ID permintaan'],reason:['原因','Reason','Sebab'],opening:['期初余额','Opening balance','Baki awal'],closing:['期末余额','Closing balance','Baki akhir'],localDate:['马来西亚交易日','Malaysia transaction day','Hari transaksi Malaysia'],ar:['应收转账','AR transfer','Pindahan AR'],folioCredit:['账单转账','Folio transfer','Pindahan folio'],unallocated:['日期未记录','Date unrecorded','Tarikh tiada']
});
export function operationsPanel({state,propertyId,lang,admin,canClean=false,escape:esc}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),options=(rows,key='id')=>rows.map(r=>`<option value="${esc(r[key])}">${esc(r.name||r.guest||r.label||r.id)}</option>`).join(''),input=(name,type='text',extra='')=>`<input name="${name}" type="${type}" ${extra}>`;
 const meals=directoryEntries(state,propertyId,'meal').filter(m=>m.active!==false),entitlements=mealEntitlements(state,propertyId),history=(state.operationsHistory||[]).filter(r=>r.propertyId===propertyId),items=directoryEntries(state,propertyId,'inspectionItem').filter(r=>r.active!==false);
 const rooms=state.resources.filter(r=>r.propertyId===propertyId&&!r.archived);
 const roomNames=new Map(rooms.map(r=>[r.id,r.label||r.id]));
 const tasks=canClean?housekeepingTasks(state,propertyId).filter(x=>
   roomNames.has(x.resourceId)&&!x.scheduleReview&&['open','in_progress'].includes(x.status)):[];
 const taskTypes={checkout:L('退房清洁','Checkout clean','Pembersihan keluar'),
   stayover:L('续住清洁','Stay-over clean','Pembersihan penginapan'),other:L('其他','Other','Lain-lain')};
 const taskFields=`<label>${L('新建或更新任务','Create or update a task','Cipta atau kemas kini tugas')}
   <select name=taskId><option value="">${L('新任务','New task','Tugas baharu')}</option>
   ${tasks.map(x=>`<option value="${esc(x.taskId)}">${esc([x.date,roomNames.get(x.resourceId),taskTypes[x.taskType]||taskTypes.other,parityLabel(x.status,lang),x.taskId].join(' · '))}</option>`).join('')}</select></label>
   <label>${L('房间','Room','Bilik')}<select name=resourceId required><option value="">—</option>${options(rooms)}</select></label>
   <label>${L('日期','Date','Tarikh')}${input('date','date','required')}</label>
   <label>${L('负责人（空为未分配）','Assignee (blank: unassigned)','Petugas (kosong: belum ditugaskan)')}${input('assignee','text','maxlength=100')}</label>
   <label>${L('状态','Status','Status')}<select name=status disabled>${['open','in_progress','done','cancelled'].map(v=>`<option value="${v}">${parityLabel(v,lang)}</option>`).join('')}</select></label>
   <label>${L('备注','Note','Nota')}${input('note','text','maxlength=500')}</label>`;
 const form=(type,body)=>!canClean&&['inspection_record','housekeeping_task'].includes(type)?'':
   `<form data-operations-command="${type}"><h3>${L(...({housekeeping_task:['清洁任务（手动创建 / 更新）','Cleaning task (manual create / update)','Tugas pembersihan (cipta / kemas kini manual)'],reservation_failure_record:['记录内部失败预订','Record internal reservation failure','Rekod kegagalan tempahan dalaman'],meal_grant:['分配餐食权益','Grant meal entitlement','Beri hak hidangan'],meal_redeem:['核销餐食','Redeem meal','Tebus hidangan'],meal_reverse:['撤销核销（保留原记录）','Reverse redemption (retain original)','Balik penebusan (kekal rekod)'],inspection_record:['记录清洁检查','Record inspection','Rekod pemeriksaan']}[type]))}</h3>${body}<button>${L('记录','Record','Rekod')}</button><output role=status></output></form>`;
 return `<section class=panel data-operations-panel><h2>${L('餐食与清洁操作','Meals and inspections','Hidangan dan pemeriksaan')}</h2><p>${L('权益不自动收费。核销仅限马来西亚使用当天；撤销需管理员及原因。检查和任务不会自动更改房态。内部失败清单需人工记录；网站拒绝请求自动汇入，不声称OTA失败推送。节假日为人工内部日历，无官方自动订阅。报表房卡、储值未接入；旧账项缺营业日单列，不按交易日补填。库存干净/脏房列是当前状态，不代表历史。','Entitlements do not charge automatically. Redemption uses today in Malaysia; reversal requires an administrator and reason. Inspections and tasks do not change room status. Internal failures are manually logged; declined website requests are included, without OTA failure feeds. Holidays are a manual internal calendar. Room cards and stored value are unconnected; missing business dates are unallocated, never inferred from transaction days. Clean/dirty counts are current, not historical.','Hak tidak mengenakan caj automatik. Penebusan pada hari guna Malaysia; pembalikan memerlukan pentadbir dan sebab. Pemeriksaan dan tugas tidak mengubah status bilik. Kegagalan dalaman direkod manual; permintaan laman ditolak disertakan tanpa suapan OTA. Cuti ialah kalendar dalaman manual. Kad bilik dan nilai tersimpan belum disambung; hari perniagaan tiada tidak diteka. Bilangan bersih/kotor adalah semasa.')}</p>${admin?form('meal_grant',`<label>${L('住宿','Stay','Penginapan')}<select name=orderId>${options(state.orders.filter(o=>o.propertyId===propertyId))}</select></label><label>${L('餐食','Meal','Hidangan')}<select name=mealId>${options(meals,'entryId')}</select></label><label>${L('使用日期','Usage date','Tarikh guna')}${input('usageDate','date','required')}</label><label>${L('数量','Quantity','Kuantiti')}${input('quantity','number','required min=1 max=1000 value=1')}</label>`):''}${form('meal_redeem',`<label>${L('权益','Entitlement','Hak')}<select name=entitlementId>${options(entitlements)}</select></label><label>${L('数量','Quantity','Kuantiti')}${input('quantity','number','required min=1 max=1000 value=1')}</label>`)}${admin?form('meal_reverse',`<label>${L('核销记录','Redemption record','Rekod penebusan')}<select name=redemptionId>${options(history.filter(r=>r.type==='meal_redeem'))}</select></label><label>${L('原因','Reason','Sebab')}${input('reason','text','required maxlength=500')}</label>`):''}${form('inspection_record',`<label>${L('房间（仅勾选匹配房型的检查项）','Room (only matching checklist items apply)','Bilik (item jenis sepadan sahaja)')}<select name=resourceId>${options(state.resources.filter(r=>r.propertyId===propertyId&&!r.archived))}</select></label>${items.map(i=>`<label>${esc(i.name)}<input type=checkbox name="inspection:${esc(i.entryId)}" data-inspection-item="${esc(i.entryId)}" data-room-type="${esc(i.roomTypeId||'')}"></label>`).join('')}<label>${L('备注','Note','Nota')}${input('note','text','maxlength=500')}</label>`)}${form('reservation_failure_record',`<label>${L('失败日期','Failure date','Tarikh gagal')}${input('date','date','required')}</label><label>${L('内部参考号','Internal reference','Rujukan dalaman')}${input('reference','text','required maxlength=100')}</label><label>${L('原因','Reason','Sebab')}${input('reason','text','required maxlength=500')}</label>`)}${form('housekeeping_task',taskFields)}<ul>${entitlements.map(e=>`<li>${esc(e.name)} · ${esc(staffReportValue('orderId',e.orderId,state,lang))} · ${esc(e.usageDate)} · ${e.redeemed} / ${e.quantity}</li>`).join('')}</ul><details><summary>${L('追加操作历史','Append-only operation history','Sejarah operasi tambahan')}</summary><pre>${esc(JSON.stringify(history,null,2))}</pre></details></section>`;
}

Object.assign(parityLabels,{tasks:['任务状态','Task status','Status tugas'],assignees:['负责人','Assignees','Petugas'],lastInspection:['最近检查时间','Last inspection time','Masa pemeriksaan terakhir'],inspectionPassed:['检查通过','Inspection passed','Pemeriksaan lulus'],side:['借贷分类','Debit / credit category','Kategori debit / kredit'],periodAmount:['所选期间','Selected period','Tempoh dipilih'],monthAmount:['自所选月初','From selected month start','Dari awal bulan dipilih']});

Object.assign(parityLabels,{category:['餐食分类快照','Meal category snapshot','Kategori hidangan direkod'],pricingMethod:['计价单位','Pricing unit','Unit harga'],consumptionTiming:['按使用日','By usage date','Mengikut tarikh guna']});

Object.assign(parityLabels,{room_card_not_connected:['房卡未接通，无法提供发卡/退卡记录','Room cards unconnected; issuance/cancellation records unavailable','Kad bilik belum disambung; rekod pengeluaran/pembatalan tidak tersedia'],open:['待办','Open','Terbuka'],in_progress:['进行中','In progress','Sedang berjalan'],done:['完成','Done','Selesai'],holiday:['节假日','Holiday','Cuti'],event:['活动','Event','Acara'],low:['低','Low','Rendah'],medium:['中','Medium','Sederhana'],high:['高','High','Tinggi'],unit:['份','Unit','Unit'],person:['人','Person','Orang'],room:['房','Room','Bilik'],usage_date:['使用日','Usage date','Tarikh guna'],debit:['权责费用','Accrued charges','Caj akruan'],credit:['收款与转账','Collections and transfers','Kutipan dan pindahan'],deposit:['押金（独立负债）','Deposit (separate liability)','Deposit (liabiliti berasingan)']});

function holidayCalendar(report,lang,esc){
 const days=[];for(let day=report.from;day<=report.to;day=new Date(Date.parse(day)+86400000).toISOString().slice(0,10))days.push(day);
 return `<div data-holiday-calendar style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px">${days.map(date=>`<article class=panel><time datetime="${esc(date)}">${esc(date)}</time>${report.rows.filter(r=>r.date===date&&r.active).map(r=>`<p>${esc(r.name)} · ${esc(parityLabel(r.eventType,lang))} · ${esc(parityLabel(r.heat,lang))}</p>`).join('')}</article>`).join('')}</div>`;
}
Object.assign(parityLabels,{metric:['库存指标','Inventory metric','Metrik inventori'],confirmed:['已确认','Confirmed','Disahkan'],checked_in:['在住','Checked in','Daftar masuk'],checked_out:['已离店','Checked out','Daftar keluar'],declined:['已拒绝','Declined','Ditolak'],failed:['失败','Failed','Gagal'],expired:['过期','Expired','Tamat tempoh'],withdrawn:['已撤回','Withdrawn','Ditarik balik']});

Object.assign(parityLabels,{
 customerProfiles:['独立客户档案及绑定住宿','Customer profiles and linked stays','Profil pelanggan dan penginapan dipaut'],transactionDetail:['收银明细','Cashier details','Butiran juruwang'],quickEntries:['有住宿归属快记账','Stay attributed quick entries','Catatan pantas dikait penginapan'],customerId:['客户档案编号','Customer profile ID','ID profil pelanggan'],birthday:['生日（选填）','Birthday (optional)','Hari lahir (pilihan)'],documentHint:['证件末四位（选填）','Last four document characters (optional)','Empat aksara akhir dokumen (pilihan)'],note:['备注','Note','Nota'],stays:['明确绑定住宿编号','Explicitly linked stays','Penginapan dipaut jelas'],active:['启用','Active','Aktif'],createdAt:['创建时间','Created time','Masa dicipta'],completedAt:['实际退房时间','Actual checkout time','Masa daftar keluar sebenar'],createdBy:['创建人','Created by','Dicipta oleh'],createdFrom:['创建马来西亚日起','Created Malaysia day from','Hari Malaysia dicipta dari'],createdTo:['创建马来西亚日止','Created Malaysia day to','Hari Malaysia dicipta hingga'],completedFrom:['实际退房马来西亚日起','Checkout Malaysia day from','Hari Malaysia daftar keluar dari'],completedTo:['实际退房马来西亚日止','Checkout Malaysia day to','Hari Malaysia daftar keluar hingga'],key2:['第二分组','Second group','Kumpulan kedua'],ratePlanCode:['价格计划快照','Rate plan snapshot','Petikan pelan kadar'],category:['分类快照','Category snapshot','Petikan kategori'],count:['账项数','Line count','Bilangan baris'],heading:['账单标题','Invoice heading','Tajuk invois'],footer:['账单页脚','Invoice footer','Pengaki invois'],localDate:['马来西亚交易日','Malaysia transaction day','Hari transaksi Malaysia'],reference:['参考号','Reference','Rujukan']
});
export function completionPanel({state,propertyId,lang,admin,escape:esc}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),rows=directoryEntries(state,propertyId),orders=state.orders.filter(o=>o.propertyId===propertyId);
 const select=(key,title,items,blank=false)=>`<label>${title}<select name="${key}">${blank?'<option value=>—</option>':''}${items.map(r=>`<option value="${esc(r.entryId||r.id)}">${esc(r.name||r.guest||r.id)} · ${esc(r.entryId||r.id)}</option>`).join('')}</select></label>`;
 const field=(key,title,type='text',extra='')=>`<label>${title}<input name="${key}" type="${type}" ${extra}></label>`;
 const stay=()=>select('orderId',L('住宿','Stay','Penginapan'),orders),form=(type,title,body)=>`<details><summary>${title}</summary><form data-completion-command="${type}">${body}<button>${L('保存并追加审计','Save with audit','Simpan dengan audit')}</button><output role=status></output></form></details>`;
 const report=parityReport(state,{propertyId,from:'2000-01-01',to:'2000-01-01',kind:'customerProfiles'});
 return `<section class=panel data-completion-panel><h2>${L('客户档案与有归属业务','Customer profiles and attributed operations','Profil pelanggan dan operasi dikaitkan')}</h2><p>${L('小时预订按目录最低时长基础价加超出单位数计费，新预订按整点小时段占用，共享资源冲突校验；旧整日记录继续保护，人工清洁周转。独立编号，不按同名自动合并。档案修改不改住宿快照；停用保留历史。证件只录末四位。快记账只记已有住宿收退款，沿用余额保护，不是非住宿支出。物品逐次确认数量与当前目录价格，不维护自动库存。日期筛选中的完成日是实际退房时间；旧记录未记录不倒填。','Hourly price = base for minimum hours plus rounded extra units. New reservations use whole-hour slots with shared-resource checks; legacy day holds remain protected. Turnover requires manual cleaning. Separate IDs; matching names are never merged. Profile changes preserve stay snapshots; deactivation retains history. Store only the last four document characters. Quick entries record receipts/refunds for existing stays with balance protection, not non-stay expenses. Confirm item quantity and current catalogue price per posting; no automatic stock. Completion filters use actual checkout time; missing legacy times are not inferred.','Harga jam = asas bagi jam minimum serta unit tambahan dibundar ke atas. Tempahan baharu guna slot jam dengan semakan sumber bersama; pegangan lama kekal. Pembersihan manual diperlukan. ID berasingan; nama sama tidak digabung. Perubahan profil mengekalkan petikan penginapan; penyahaktifan menyimpan sejarah. Simpan empat aksara akhir dokumen sahaja. Catatan pantas ialah terimaan/pulangan penginapan sedia ada dengan perlindungan baki, bukan belanja luar. Sahkan kuantiti dan harga katalog setiap catatan; tiada stok automatik. Penapis selesai guna masa daftar keluar sebenar; masa lama tiada tidak diteka.')}</p>${parityReportTable(report,lang,esc,state)}${admin?form('customer_link',L('明确绑定 / 解绑客户','Explicitly link / unlink customer','Paut / nyahpaut pelanggan'),stay()+select('customerId',L('客户（空为解绑）','Customer (blank: unlink)','Pelanggan (kosong: nyahpaut)'),rows.filter(r=>r.kind==='customer'&&r.active),true)+field('reason',L('原因','Reason','Sebab'),'text','required maxlength=500')):''}${form('create_hourly',L('小时预订（小时段库存；旧记录整日保护）','Hourly reservation (hour slots; legacy day holds)','Tempahan jam (slot jam; pegangan lama sehari)'),select('hourlyId',L('钟点价格定义','Hourly price definition','Takrif harga jam'),rows.filter(r=>r.kind==='hourly'))+select('resourceId',L('指定房间','Assigned room','Bilik ditetapkan'),state.resources.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>({...r,name:r.label})))+field('guest',L('联系人','Contact','Kenalan'),'text','required maxlength=100')+field('phone',L('电话','Phone','Telefon'),'text','maxlength=40')+field('usageDate',L('使用日','Usage day','Hari guna'),'date','required')+field('startTime',L('起始整点（马来西亚）','Start hour (Malaysia)','Jam mula (Malaysia)'),'time','required step=3600')+field('hours',L('小时数（不跨午夜）','Hours (within one local day)','Bilangan jam (dalam satu hari)'),'number','required min=1 max=24 step=1'))}${form('quick_entry',parityLabel('quickEntries',lang),stay()+select('categoryId',L('启用分类','Active category','Kategori aktif'),rows.filter(r=>r.kind==='quickCategory'&&r.active))+field('amount',L('金额（MYR）','Amount (MYR)','Amaun (MYR)'),'number','required min=0.01 max=1000000 step=0.01')+select('method',L('方式','Method','Kaedah'),['cash','bank','card'].map(id=>({id,name:id})))+field('note',L('原因 / 备注','Reason / note','Sebab / nota'),'text','required maxlength=500'))}${form('item_charge',L('物品费用（保存目录价快照）','Item charge (catalogue price snapshot)','Caj item (petikan harga katalog)'),stay()+select('itemId',L('物品','Item','Item'),rows.filter(r=>r.kind==='item'))+field('quantity',L('数量','Quantity','Kuantiti'),'number','required min=1 max=100 step=1 value=1')+field('note',L('确认原因','Confirmation reason','Sebab pengesahan'),'text','required maxlength=500'))}<details><summary>${L('绑定及收付审计','Link and posting audit','Audit pautan dan catatan')}</summary><pre>${esc(JSON.stringify((state.completionHistory||[]).filter(r=>r.propertyId===propertyId),null,2))}</pre></details></section>`;
}

Object.assign(parityLabels,{hourlyReservations:['小时预订','Hourly reservations','Tempahan jam'],hours:['小时数','Hours','Jam'],usageDate:['使用日','Usage day','Hari guna'],startTime:['起始时间','Start time','Masa mula'],endTime:['结束时间','End time','Masa akhir'],inventoryPolicy:['库存策略','Inventory policy','Dasar inventori'],whole_day_hold:['整日保留至退房','Whole day held until checkout','Sehari dipegang hingga daftar keluar'],hourly:['钟点房费','Hourly charge','Caj bilik jam']});

Object.assign(parityLabels,{outstanding:['待收（不抵待退）','Outstanding (no offset)','Tertunggak (tanpa imbangan)'],refundOwed:['待退（不抵待收）','Refund owed (no offset)','Pulangan terhutang (tanpa imbangan)']});

Object.assign(parityLabels,{id:["记录编号","Record ID","ID rekod"]});

export function deskPanel({state,propertyId,lang,admin,escape:esc,compact=false}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),settings=deskSettings(state,propertyId),tasks=deskTasks(state,propertyId),history=(state.deskHistory||[]).filter(r=>r.propertyId===propertyId);
 if(compact)return `<section class=panel data-desk-summary><h2>${esc(settings.property?.values.displayName||state.properties.find(p=>p.id===propertyId)?.name||propertyId)}</h2><p>${esc(settings.frontdesk?.values.welcome||'')}</p><p>${esc(settings.notification?.values.text||'')}</p><p>${L('人工未完成任务','Open manual tasks','Tugas manual terbuka')}: ${tasks.filter(r=>r.status==='open').length}</p><ul>${tasks.filter(r=>r.status==='open').map(r=>`<li>${esc(r.dueDate)} · ${esc(r.title)} · ${esc(staffReportValue('orderId',r.orderId,state,lang)||'—')}</li>`).join('')}</ul><button data-view=parityWorkspace>${L('打开前台工作台','Open front desk workspace','Buka ruang meja hadapan')}</button></section>`;
 const label={property:L('门店资料','Property information','Maklumat premis'),frontdesk:L('前台及入住指引','Front desk and arrival guide','Meja hadapan dan panduan tiba'),quickReply:L('内部快捷回复','Internal quick reply','Balasan pantas dalaman'),notification:L('内部提醒公告','Internal notice','Notis dalaman'),channel:L('内部渠道备注','Internal channel notes','Nota saluran dalaman'),print:L('内部打印模板','Internal print template','Templat cetakan dalaman')};
 const names={displayName:['显示名','Display name','Nama paparan'],address:['地址','Address','Alamat'],phone:['电话','Phone','Telefon'],email:['邮箱','Email','E-mel'],description:['说明','Description','Huraian'],arrivalInstructions:['抵达指引','Arrival instructions','Arahan ketibaan'],checkinTime:['参考入住时间','Reference check-in time','Masa rujukan daftar masuk'],checkoutTime:['参考退房时间','Reference checkout time','Masa rujukan daftar keluar'],welcome:['欢迎词','Welcome','Ucapan alu-aluan'],checklist:['人工入住检查清单','Manual check-in checklist','Senarai semak daftar masuk manual'],name:['名称','Name','Nama'],text:['正文','Text','Teks'],heading:['标题','Heading','Tajuk'],footer:['页脚','Footer','Pengaki']};
 const field=(k,title,type='text',value='')=>`<label>${title}<input name="${k}" type="${type}" value="${esc(value)}" required maxlength=1000></label>`;
 const form=(type,title,body)=>`<details><summary>${title}</summary><form data-desk-command="${type}">${body}<button>${L('保存并追加记录','Save with history','Simpan dengan sejarah')}</button><output role=status></output></form></details>`;
 const select=(k,title,rows)=>`<label>${title}<select name="${k}"><option value=>—</option>${rows.map(r=>`<option value="${esc(r.entryId||r.taskId||r.id)}">${esc(r.name||r.title||r.guest||r.id)}</option>`).join('')}</select></label>`;
 const settingsHtml=Object.entries(deskSettingFields).map(([section,keys])=>`<article data-desk-section="${section}"><h3>${label[section]}</h3><dl>${keys.map(k=>`<dt>${L(...names[k])}</dt><dd>${esc(settings[section]?.values[k]||'—')}</dd>`).join('')}</dl>${section==='quickReply'?`<ul>${deskReplies(state,propertyId).map(r=>`<li>${esc(r.values.name)} · ${esc(r.values.text)} · ${r.active===false?L('停用','Inactive','Tidak aktif'):L('启用','Active','Aktif')}${r.active!==false?`<button type=button data-desk-copy data-copy-text="${esc(r.values.text)}">${L('复制','Copy','Salin')}</button>`:''}</li>`).join('')}</ul><output data-desk-copy-status></output>`:''}${admin?form('desk_setting_save',L('编辑','Edit','Sunting'),`<input type=hidden name=section value="${section}">`+(section==='quickReply'?select('entryId',L('原回复（空为新建）','Existing reply (blank: new)','Balasan sedia ada (kosong: baharu)'),deskReplies(state,propertyId).map(r=>({...r,name:r.values.name})))+`<label>${L('启用','Active','Aktif')}<select name=active><option value=true>${L('启用','Active','Aktif')}</option><option value=false>${L('停用','Inactive','Tidak aktif')}</option></select></label>`:'')+keys.map(k=>field(k,L(...names[k]),k.endsWith('Time')?'time':'text',settings[section]?.values[k]||'').replace(' required','')).join('')):''}</article>`).join('');
 const orders=state.orders.filter(o=>o.propertyId===propertyId),imports=history.filter(r=>r.type==='ical_import'&&!history.some(v=>v.type==='ical_revoke'&&v.importId===r.id));
 return `<section class=panel data-desk-panel><p data-desk-print-heading>${esc(settings.print?.values.heading||'')}</p><h2>${L('前台内部工作台','Internal front desk','Meja hadapan dalaman')}</h2><p>${L('手工维护；没有网络同步、自动发送或定时执行。设置不改变房价、营业日、入住权限或既有住宿快照。iCal只接受粘贴全天文件；确认保存后生成关房，撤销追加原因并保留导入记录，已夜审日期不可修改。','Manually maintained; no network sync, automatic sending or scheduled execution. Settings preserve rates, business dates, admission permissions and stay snapshots. Pasted all-day iCal creates holds after confirmation; revocation retains history and requires a reason. Audited dates are protected.','Diselenggara manual; tiada penyegerakan rangkaian, penghantaran automatik atau pelaksanaan berjadual. Tetapan mengekalkan kadar, hari perniagaan, kebenaran dan petikan penginapan. iCal sepanjang hari ditampal menghasilkan sekatan selepas pengesahan; pembatalan menyimpan sejarah dan sebab. Tarikh diaudit dilindungi.')}</p>${settingsHtml}<form data-hour-grid><h3>${L('整点库存查询（清洁为当前快照）','Whole-hour inventory (cleaning is current snapshot)','Inventori jam penuh (pembersihan ialah keadaan semasa)')}</h3>${field('usageDate',L('马来西亚使用日','Malaysia usage day','Hari guna Malaysia'),'date')}${select('resourceId',L('房间','Room','Bilik'),state.resources.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>({...r,name:r.label})))}<button>${L('查询','Query','Cari')}</button><output role=status></output><div data-hour-grid-result></div></form>
 ${admin?form('ical_import',L('iCal库存关闭导入（非客人预订）','Import iCal inventory holds (not guest reservations)','Import sekatan inventori iCal (bukan tempahan tetamu)'),select('resourceId',L('房间','Room','Bilik'),state.resources.filter(r=>r.propertyId===propertyId&&!r.archived).map(r=>({...r,name:r.label})))+`<p>${L('全天事件关闭所选房间库存；SUMMARY显示为关闭标签，不建立客人或OTA预订。空房间请选择目标房间。','All-day events hold the selected room. SUMMARY labels the block; no guest or OTA reservation is created. Select a target room.','Acara sehari menyekat bilik dipilih. SUMMARY melabel sekatan; tiada tempahan tetamu atau OTA. Pilih bilik sasaran.')}</p><label>ICS<textarea name=ics maxlength=100000 required></textarea></label>`+field('reason',L('确认原因','Confirmation reason','Sebab pengesahan')))+form('ical_revoke',L('撤销整次导入','Revoke entire import','Batalkan seluruh import'),select('importId',L('导入记录','Import record','Rekod import'),imports)+field('reason',L('原因','Reason','Sebab')))+form('corporate_link',L('公司关联（不改账）','Corporate relationship (no ledger changes)','Hubungan korporat (tiada perubahan lejar)'),select('orderId',L('住宿','Stay','Penginapan'),orders)+select('companyId',L('公司（空为解绑）','Company (blank: unlink)','Syarikat (kosong: nyahpaut)'),directoryEntries(state,propertyId,'corporate'))+field('reason',L('原因','Reason','Sebab'))):''}
 <h3>${L('公司住宿关联与当前账项（逐住宿，不互抵）','Corporate stays and current balances (no offsets)','Penginapan korporat dan baki semasa (tanpa imbangan)')}</h3><table data-corporate-stays><thead><tr>${[L('公司','Company','Syarikat'),L('住宿','Stay','Penginapan'),L('费用（MYR）','Charges (MYR)','Caj (MYR)'),L('待收/待退（MYR）','Due/refund owed (MYR)','Baki/pulangan (MYR)'),L('押金（MYR）','Deposit (MYR)','Deposit (MYR)')].map(v=>`<th>${v}</th>`).join('')}</tr></thead><tbody>${Object.values(history.filter(r=>r.type==='corporate_link').reduce((o,r)=>(o[r.orderId]=r,o),{})).filter(r=>r.companyId).map(r=>{const o=orders.find(o=>o.id===r.orderId);if(!o)return '';const f=folio(o);return `<tr><td>${esc(r.companyName)}</td><td>${esc(staffReportValue('orderId',r.orderId,state,lang))}</td><td>${esc(staffReportValue('charge',f.charge,state,lang))}</td><td>${esc(staffReportValue('due',f.due,state,lang))}</td><td>${esc(staffReportValue('deposit',f.deposit,state,lang))}</td></tr>`;}).join('')}</tbody></table>
 ${form('desk_task_save',L('人工待办 / 住宿跟进','Manual task / stay follow-up','Tugas manual / susulan penginapan'),select('taskId',L('原任务（空为新建）','Existing task (blank: new)','Tugas sedia ada (kosong: baharu)'),tasks)+select('orderId',L('住宿（可选）','Stay (optional)','Penginapan (pilihan)'),orders)+field('title',L('标题','Title','Tajuk'))+field('dueDate',L('马来西亚到期日','Malaysia due date','Tarikh akhir Malaysia'),'date')+`<label>${L('状态','Status','Status')}<select name=status><option value=open>${L('待办','Open','Terbuka')}</option><option value=done>${L('完成','Done','Selesai')}</option><option value=cancelled>${L('取消','Cancelled','Dibatalkan')}</option></select></label>`+field('note',L('备注','Note','Nota')))}
 <ul data-desk-tasks>${tasks.map(r=>`<li>${esc(r.title)} · ${esc(r.dueDate)} · ${esc(r.status)} · ${esc(staffReportValue('orderId',r.orderId,state,lang)||'—')}</li>`).join('')}</ul><p data-desk-print-footer>${esc(settings.print?.values.footer||'')}</p><button data-desk-print>${L('打印工作台','Print workspace','Cetak ruang kerja')}</button><details><summary>${L('不可变更的追加历史','Append-only history','Sejarah tambahan sahaja')}</summary><pre>${esc(JSON.stringify(history,null,2))}</pre></details></section>`;
}

Object.assign(parityLabels,{hour_slots:['整点时间窗','Whole-hour slots','Slot jam penuh']});

// Batch 08: internal sources, manual message drafts and a pure selected-day view.
import {channelSources,messageDrafts} from '../src/demo-store.js';
export function internalSourcePanel({state,propertyId,lang,admin,sources,escape:esc}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),current=channelSources(state,propertyId),drafts=messageDrafts(state,propertyId);
 const input=(name,label,extra='')=>`<label>${label}<input name="${name}" ${extra}></label>`;
 const rows=sources.map(id=>{const r=current.find(r=>r.sourceId===id);return `<tr><th>${esc(id)}</th><td>${esc(r?.name||id)}</td><td>${esc(r?.note||'')}</td><td>${r?.active===false?L('停用','Disabled','Tidak aktif'):L('启用','Enabled','Aktif')}</td><td>${state.orders.filter(o=>o.propertyId===propertyId&&o.source===id).length}</td></tr>`;}).join('');
 const fields=admin?`<form data-source-command="channel_source_save"><label>${L('来源编号','Source ID','ID sumber')}<select name=sourceId>${sources.map(id=>`<option>${esc(id)}</option>`).join('')}</select></label>${input('name',L('显示名称','Display name','Nama paparan'),'required maxlength=100')}${input('note',L('内部说明','Internal notes','Nota dalaman'),'maxlength=500')}<label>${L('启用','Enabled','Aktif')}<select name=active><option value=true>${L('启用','Enabled','Aktif')}</option><option value=false>${L('停用','Disabled','Tidak aktif')}</option></select></label>${input('reason',L('变更原因','Change reason','Sebab perubahan'),'required maxlength=200')}<button>${L('保存来源版本','Save source version','Simpan versi sumber')}</button><output role=status></output></form>`:'';
 const orders=state.orders.filter(o=>o.propertyId===propertyId);
 return `<section class=panel data-internal-sources><h2>${L('内部渠道与人工来源','Internal channels and manual sources','Saluran dalaman dan sumber manual')}</h2><p>${L('只使用既有来源编号；停用禁止新单使用，旧单及原来源保留。没有OTA连接、倍率或汇率维护。','Existing source IDs only. Disabling prevents new use; existing stays keep their source. No OTA connection, multiplier or exchange-rate maintenance.','ID sumber sedia ada sahaja. Nyahaktif menghalang penggunaan baharu; sumber penginapan lama kekal. Tiada sambungan OTA, pengganda atau kadar tukaran.')}</p><table><thead><tr>${[L('编号','ID','ID'),L('名称','Name','Nama'),L('说明','Notes','Nota'),L('状态','Status','Status'),L('现有住宿数','Existing stays','Penginapan sedia ada')].map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>${fields}<details><summary>${L('来源版本历史','Source version history','Sejarah versi sumber')}</summary>${(state.deskHistory||[]).filter(r=>r.propertyId===propertyId&&r.type==='channel_source_save').map(r=>`<p>${esc(r.at)} · ${esc(r.actor)} · ${esc(r.sourceId)} · ${esc(r.name)} · ${esc(r.reason)}</p>`).join('')}</details>
 <h3>${L('人工定日消息草稿','Manual dated message drafts','Draf mesej bertarikh manual')}</h3><p>${L('到期日为马来西亚自然日。仅内部草稿，完成表示员工手动处理；系统不发送、不生成代码、不后台执行。','Due dates are Malaysia calendar days. Internal drafts only; done means handled manually by staff. No sending, codes or background execution.','Tarikh akhir ialah hari kalendar Malaysia. Draf dalaman sahaja; selesai bermakna dikendalikan staf secara manual. Tiada penghantaran, kod atau pelaksanaan latar.')}</p>
 ${admin?`<form data-source-command="message_draft_save"><label>${L('草稿版本','Draft version','Versi draf')}<select name=draftId><option value="">${L('新增','New','Baharu')}</option>${drafts.map(r=>`<option value="${esc(r.draftId)}">${esc(r.title)}</option>`).join('')}</select></label><label>${L('住宿','Stay','Penginapan')}<select name=orderId>${orders.map(o=>`<option value="${esc(o.id)}">${esc(staffReportValue('orderId',o.id,state,lang))}</option>`).join('')}</select></label>${input('dueDate',L('到期日','Due date','Tarikh akhir'),'type=date required')}${input('title',L('标题','Title','Tajuk'),'required maxlength=100')}<label>${L('纯文字内容','Plain text','Teks biasa')}<textarea name=text required maxlength=1000></textarea></label><label>${L('状态','Status','Status')}<select name=status>${['draft','done','cancelled'].map(v=>`<option value="${v}">${({draft:L('草稿','Draft','Draf'),done:L('人工已处理','Handled manually','Dikendalikan manual'),cancelled:L('取消','Cancelled','Dibatalkan')})[v]}</option>`).join('')}</select></label>${input('reason',L('原因','Reason','Sebab'),'required maxlength=200')}<button>${L('保存草稿版本','Save draft version','Simpan versi draf')}</button><output role=status></output></form>`:''}
 <div data-message-drafts>${drafts.map(r=>`<article><strong>${esc(r.title)}</strong><p>${esc(r.dueDate)} · ${esc(staffReportValue('orderId',r.orderId,state,lang))} · ${esc(r.status)}</p><pre>${esc(r.text)}</pre></article>`).join('')}</div><details><summary>${L('草稿追加历史','Append-only draft history','Sejarah draf tambah sahaja')}</summary>${(state.deskHistory||[]).filter(r=>r.propertyId===propertyId&&r.type==='message_draft_save').map(r=>`<p>${esc(r.at)} · ${esc(r.actor)} · ${esc(r.title)} · ${esc(r.status)} · ${esc(r.reason)}</p>`).join('')}</details></section>`;
}
import {preview as dailyPlan,isDate as boardDate} from '../src/demo-store.js';
import {queueOrders,departureDate} from '../src/dashboard.js';
import {rateItemChanged,rateHistoryBefore,rateHistoryDisplayTerms,rateChangeInProperty} from '../src/rates.js';
import {validRateDate,rateOperationStamp} from '../src/rate-dates.js';
import {saleResources,typeName,overlapsAtoms,isClean} from '../src/catalog.js';

// Compress only consecutive affected dates. Do not fill the gaps between ranges or weekdays.
function rateDateRuns(dates){
  const runs=[];
  for(const date of [...new Set(dates)].sort()){
    const last=runs.at(-1);
    if(last&&Date.parse(date)-Date.parse(last.end)===86400000)last.end=date;
    else runs.push({start:date,end:date});
  }
  return runs.map(({start,end})=>start===end?start:start+' → '+end).join(', ');
}

export function rateHistoryPage({state,propertyId,lang,t,escape:esc,currency,filter:f={}}){
  const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
  const all=L('全部','All','Semua'),join=lang==='zh'?'、':', ';
  const item=f.item??'amount';
  const labels=rateItemLabels(lang);
  const keys=Object.keys(labels);
  const days=[L('周一','Mon','Isn'),L('周二','Tue','Sel'),L('周三','Wed','Rab'),L('周四','Thu','Kha'),L('周五','Fri','Jum'),L('周六','Sat','Sab'),L('周日','Sun','Ahd')];
  const scoped=r=>r.propertyId===propertyId;
  const types=new Map((state.roomTypes||[]).filter(scoped).map(r=>[r.id,rateRoomLabel(r,lang,t,staffReportValue('roomTypeId',r.id))]));
  const plans=ratePlanLabels(state,propertyId);
  const actors=new Map(),groups=new Map(),timestamps=new Map(),prices=new Map();
  const badDate=[f.atFrom,f.atTo,f.from,f.to].some(d=>d&&!validRateDate(d));
  const invalid=badDate||(f.atFrom&&f.atTo&&f.atFrom>f.atTo)||(f.from&&f.to&&f.from>f.to);
  function display(key,value){
    if(value==null)return '—';
    if(key==='amount'){
      if(!Number.isSafeInteger(value))return '—';
      if(!prices.has(value))prices.set(value,currency(value));
      return prices.get(value);
    }
    if(key==='sale')return value==='closed'?L('停售','Closed','Ditutup'):value==='open'?L('开售','Open','Dibuka'):'—';
    if(key==='cta'||key==='ctd')return value?L('禁止','Blocked','Disekat'):L('允许','Allowed','Dibenarkan');
    return value===0?L('不限','No limit','Tiada had'):String(value);
  }
  // Match the operation date, affected date AND requested field on the same price cell.
  for(const r of state.rateChanges||[]){
    if(!rateChangeInProperty(r,propertyId))continue;
    const {roomTypeId,planCode}=r.after;
    const date=validRateDate(r.after.date)?r.after.date:'';
    if(r.actor)actors.set(r.actor,r.actor);
    if(roomTypeId&&!types.has(roomTypeId))types.set(roomTypeId,staffReportValue('roomTypeId',roomTypeId));
    if(planCode&&!plans.has(planCode))plans.set(planCode,planCode);
    if(invalid||f.roomTypeId&&roomTypeId!==f.roomTypeId||f.planCode&&planCode!==f.planCode||f.actor&&r.actor!==f.actor)continue;
    if(f.from&&(!date||date<f.from)||f.to&&(!date||date>f.to))continue;
    if(!timestamps.has(r.at))timestamps.set(r.at,rateOperationStamp(r.at));
    const stamp=timestamps.get(r.at);
    if(f.atFrom&&(!stamp.day||stamp.day<f.atFrom)||f.atTo&&(!stamp.day||stamp.day>f.atTo))continue;
    const recordedBefore=rateHistoryBefore(r);
    const changed=keys.filter(k=>rateItemChanged(recordedBefore,r.after,k));
    if(item&&!changed.includes(item))continue;
    // Older snapshots may have no batch identifier. Do not merge unrelated saves.
    const key=r.batchId?JSON.stringify([r.batchId,planCode,roomTypeId,r.at,r.actor]):r;
    if(!groups.has(key)){
      const mode=[rateChangeMode(r,lang),r.parentCode].filter(Boolean).join(' ← ');
      groups.set(key,{stamp,planCode,roomTypeId,actor:r.actor,batch:shortReceiptId(r.batchId),mode,dates:[],items:new Set(),changes:new Map()});
    }
    const group=groups.get(key);
    group.dates.push(date||'—');
    const prior=rateHistoryDisplayTerms(recordedBefore),current=rateHistoryDisplayTerms(r.after);
    const details=changed.map(k=>{
      group.items.add(k);
      const source=k==='amount'&&prior?.source==='default'?' ('+L('默认价','Default rate','Kadar lalai')+')':'';
      return labels[k]+' '+display(k,prior?.[k])+source+' → '+display(k,current[k]);
    });
    // A dated override can keep the effective price. Keep the default as
    // context in the audit detail without labelling it an amount change.
    if(prior?.source==='default'&&!changed.includes('amount')){
      details.unshift(L('默认价','Default rate','Kadar lalai')+' '+display('amount',prior.amount));
    }
    const detail=details.join(join)||L('无变化（重复保存）','No change (saved again)','Tiada perubahan');
    if(!group.changes.has(detail))group.changes.set(detail,[]);
    group.changes.get(detail).push(date||'—');
  }
  const rows=[...groups.values()].reverse().sort((a,b)=>b.stamp.ms-a.stamp.ms);
  function renderRow(g){
    const weekdays=[...new Set(g.dates.map(d=>new Date(d+'T00:00:00Z').getUTCDay()).filter(Number.isInteger).map(d=>(d+6)%7))].sort();
    const fields=keys.filter(k=>g.items.has(k)).map(k=>labels[k]);
    const detail=[...g.changes].map(([text,dates])=>esc((g.changes.size>1?rateDateRuns(dates)+' · ':'')+text)).join('<br>');
    return `<tr data-rate-history-row><td data-label="${esc(headers[0])}">${esc(types.get(g.roomTypeId)||'—')}</td><td data-label="${esc(headers[1])}">${esc(plans.get(g.planCode)||'—')}</td>
      <td data-label="${esc(headers[2])}" data-history-dates>${esc(rateDateRuns(g.dates))}</td><td data-label="${esc(headers[3])}">${esc(weekdays.length===7?all:weekdays.map(d=>days[d]).join(join)||'—')}</td>
      <td data-label="${esc(headers[4])}">${esc([g.mode,fields.join(join)].filter(Boolean).join(' · ')||'—')}</td><td data-label="${esc(headers[5])}" data-history-detail>${detail}</td>
      <td data-label="${esc(headers[6])}">${esc(g.actor||'—')}</td><td data-label="${esc(headers[7])}" data-history-time>${esc(g.stamp.text)}${g.batch?`<small data-history-batch> · ${esc(parityLabel('batchId',lang))} ${esc(g.batch)}</small>`:''}</td></tr>`;
  }
  const headers=[L('本地房型','Local room type','Jenis bilik tempatan'),L('PMS 价格计划','PMS rate plan','Pelan kadar PMS'),
    L('价格日期','Rate dates','Tarikh kadar'),L('适用周几','Weekdays','Hari terpakai'),L('调整类型','Adjustment type','Jenis pelarasan'),
    L('调整记录','Change record','Rekod pelarasan'),L('操作人','Changed by','Diubah oleh'),L('操作时间','Changed at','Masa perubahan')];
  const select=(label,name,options,value=f[name])=>`<label>${label}<select name="${name}"><option value="">${all}</option>${[...options].map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
  const datePair=(label,start,end)=>`<label>${label}<span class="range"><input type="date" name="${start}" value="${esc(f[start]||'')}">${L('至','to','hingga')}<input type="date" name="${end}" value="${esc(f[end]||'')}"></span></label>`;
  const empty=badDate?L('请选择有效日期','Choose a valid date','Pilih tarikh yang sah'):
    invalid?L('起始日期不能晚于结束日期','Start date cannot follow end date','Tarikh mula tidak boleh selepas tarikh akhir'):L('暂无改价记录','No matching rate changes','Tiada perubahan kadar yang sepadan');
  return `<section class="panel rate-history"><div class="panel-head"><h2>${t('rateHistory')}</h2><span class="muted">${rows.length}</span></div>
    <form id="rate-history-filter" class="filter-bar">
      ${datePair(L('操作日期','Operation date','Tarikh operasi')+' (MYT)','atFrom','atTo')}${datePair(headers[2],'from','to')}
      ${select(headers[0],'roomTypeId',types)}${select(headers[1],'planCode',plans)}${select(headers[6],'actor',actors)}
      ${select(L('更改项目','Changed item','Item diubah'),'item',Object.entries(labels),item)}
      <button type="button" data-rate-history-reset>${L('重置','Reset','Set semula')}</button>
    </form><div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(renderRow).join('')||`<tr><td colspan="8" class="muted" ${invalid?'role="alert"':''}>${empty}</td></tr>`}</tbody></table></div></section>`;
}
// Count each sales unit once within its own type. A suite and its rooms share atoms,
// so there is deliberately no sum of the rows. No room is assigned by this view.
export function roomTypeSummary({state,propertyId,date,plan,lang,t,escape:esc}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
 const onDay=item=>item.start<=date&&date<item.end;
 const units=saleResources(state,propertyId);
 const active=plan.filter(onDay);
 const blocks=state.blocks.filter(b=>b.propertyId===propertyId&&onDay(b));
 const assigned=new Map(active.map(p=>[p.demandId,p.resourceId]));
 const clock=inventoryBusinessDate(state,propertyId,date);
 const current=state.orders.filter(o=>o.propertyId===propertyId&&!isBoxed(o)&&o.start<=date&&
   (departureDate(o)>=date||o.status==='checked_in'&&overdueOn(o,date,clock)));
 const groupByType=new Map();
 for(const r of units){
   if(!groupByType.has(r.roomTypeId))groupByType.set(r.roomTypeId,[]);
   groupByType.get(r.roomTypeId).push(r);
 }
 const titles=[L('房型名称','Room type','Jenis bilik'),L('总数','Units','Jumlah'),t('available'),
   L('在住','In house','Menginap'),L('预离','Due out','Akan berlepas'),L('预抵','Due in','Akan tiba'),
   t('hold'),t('maintenance'),t('out_of_service'),L('净房','Clean','Bersih'),L('脏房','Dirty','Kotor')];
 const rows=[...groupByType].map(([typeId,group])=>{
   const type=state.roomTypes.find(r=>r.propertyId===propertyId&&r.id===typeId);
   const roomIds=new Set(group.map(r=>r.id));
   const hits=(items,r)=>items.some(item=>overlapsAtoms(item,r));
   const count=predicate=>group.filter(predicate).length;
   const closure=kind=>count(r=>blocks.some(b=>blockType(b)===kind&&overlapsAtoms(b,r)));
   const stays=current.filter(o=>{
     const resource=o.end===date?o.roomSegments?.at(-1)?.resourceId:assigned.get(o.id);
     return roomIds.has(resource||o.resourceId);
   });
   const live=stays.filter(o=>o.status==='checked_in');
   const values=[group.length,count(r=>!hits(active,r)&&!hits(blocks,r)),live.length,
     live.filter(o=>departureDate(o)===date).length,stays.filter(o=>o.status==='confirmed'&&o.start===date).length,
     closure('hold'),closure('maintenance'),closure('out_of_service'),count(r=>isClean(state,r)),count(r=>!isClean(state,r))];
   return `<tr data-summary-type="${esc(typeId)}"><th scope="row">${esc(typeName(type,lang,t(group[0].productId)))} · ${t(group[0].productId)}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`;
 }).join('');
 return `<section class="panel" data-room-type-summary><h2>${t('propertySummary')} · ${esc(date)}</h2>
   <div class="table-wrap"><table><thead><tr>${titles.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
   <p class="muted">${L('可售数按房态日历扣除占用和关房，含未排房占位。房间、床位与整套可能共用库存，请勿相加。在住含当日预离和逾期未退，清洁为当前状态。',
    'Availability excludes occupied, held and blocked units. Rooms, beds and suites may share inventory. In-house includes departures due today and overdue guests who have not checked out. Cleaning status is current.',
    'Ketersediaan menolak unit ditempah, dipegang dan disekat. Bilik, katil dan suite boleh berkongsi inventori. Penginap termasuk yang dijadualkan keluar hari ini dan yang lewat daftar keluar. Kebersihan ialah status semasa.')}</p></section>`;
}
// A view selects its grouping independently. Both views use the property's
// existing display ranks. Never sort the inventory or the preference lists in place.
export function roomDisplayOrder(state,propertyId,mode='product'){
 const pref=state.properties?.find(p=>p.id===propertyId)?.displayPreferences||{};
 const ranks=ids=>new Map((ids||[]).map((id,index)=>[id,index]));
 const typeRanks=ranks(pref.roomTypeOrder),roomRanks=ranks(pref.roomOrder),groupRanks=ranks(pref.groupOrder);
 const byGroup=new Map((pref.groups||[]).flatMap(g=>g.roomIds.map(id=>[id,g])));
 const local=rows=>new Map((rows||[]).filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
 const rooms=local(state.physicalRooms),types=local(state.roomTypes);
 const compare=new Intl.Collator('en',{numeric:true}).compare;
 // When labels collate equally (e.g. 2 and 02), compare the keys too so each
 // rowspan on the calendar still covers one uninterrupted group.
 const key=(a,b)=>a===b?0:compare(a,b)||(a<b?-1:1);
 const ranked=(map,a,b)=>(map.get(a)??map.size)-(map.get(b)??map.size);
 const room=r=>r.roomId||r.id;
 const roomLabel=r=>rooms.get(room(r))?.label||(!r.roomId&&r.label)||room(r);
 const type=r=>r.roomTypeId||r.productId+'-'+r.gender;
 return (a,b)=>{
   const x=room(a),y=room(b);
   if(mode==='group'){
     const ga=byGroup.get(x),gb=byGroup.get(y);
     if(Boolean(ga)!==Boolean(gb))return ga?-1:1;
     if(ga&&ga.id!==gb.id)return ranked(groupRanks,ga.id,gb.id)||compare(ga.name,gb.name)||key(ga.id,gb.id);
   }else if(mode!=='room'){
     const ta=type(a),tb=type(b);
     if(ta!==tb)return ranked(typeRanks,ta,tb)||(types.get(ta)?.sortOrder||0)-(types.get(tb)?.sortOrder||0)||key(ta,tb);
   }
   if(x!==y)return ranked(roomRanks,x,y)||compare(roomLabel(a),roomLabel(b))||key(x,y);
   return (a.sortOrder||0)-(b.sortOrder||0)||compare(a.label,b.label)||key(a.id,b.id);
 };
}

export function stayDisplayName(order,showOccupant=false){
 if(showOccupant&&Array.isArray(order.occupants)){
   for(const person of order.occupants){
     if(typeof person?.name==='string'&&person.name.trim())return person.name.trim();
   }
 }
 return order.guest||'';
}

// The list and single-day cards read the same sales units, shared inventory
// and cleaning flags. Only an explicit assignment can identify a guest.
function roomDayIndex(state,propertyId,plan){
 const rooms=saleResources(state,propertyId);
 const types=state.roomTypes.filter(r=>r.propertyId===propertyId);
 const groups=state.properties.find(p=>p.id===propertyId)?.displayPreferences?.groups||[];
 const byRoom=new Map(groups.flatMap(g=>g.roomIds.map(id=>[id,g])));
 const groupOf=r=>r&&byRoom.get(r.roomId||r.id);
 const units=new Map(state.resources.filter(r=>r.propertyId===propertyId).map(r=>[r.id,r]));
 const stays=state.orders.filter(o=>o.propertyId===propertyId&&!isBoxed(o)&&o.status!=='cancelled');
 const booked=new Map(stays.map(o=>[o.id,o]));
 const blocks=state.blocks.filter(b=>b.propertyId===propertyId);
 const ordinary=plan??dailyPlan(state,propertyId);
 const floating=stays.some(o=>!o.resourceId&&o.status==='confirmed');
 const cleanById=new Map(rooms.map(r=>[r.id,isClean(state,r)?'clean':'dirty']));
 const cleaning=r=>r?cleanById.get(r.id)||'':'';
 // One atom may affect both a standalone room and one or more suites.
 const salesByAtom=new Map();
 for(const room of rooms)for(const atom of room.atoms){
   if(!salesByAtom.has(atom))salesByAtom.set(atom,[]);
   salesByAtom.get(atom).push(room);
 }
 const affected=entry=>new Set(entry.atoms.flatMap(a=>salesByAtom.get(a)||[]));
 function day(date){
   const onDay=p=>p.start<=date&&date<p.end;
   const selectedUnit=o=>{
     if(!o.resourceId)return;
     const segment=o.roomSegments?.find(onDay);
     return units.get(segment?.resourceId||o.resourceId);
   };
   const flags=new Map(rooms.map(r=>[r.id,new Set([cleaning(r)])]));
   const plannedType=new Map(),byUnit=new Map();
   for(const b of blocks)if(onDay(b))for(const r of affected(b)){
     flags.get(r.id).add('blocked').add(blockType(b));
   }
   for(const r of rooms)if(r.productId==='suite')flags.get(r.id).add('bundle');
   const snapshot=inventoryAt(state,propertyId,inventoryBusinessDate(state,propertyId,date));
   for(const p of snapshot.sharedOccupancy||[])if(p.propertyId===propertyId&&(onDay(p)||p.inHouse&&p.end<=date)){
     for(const r of affected(p))flags.get(r.id).add('shared');
   }
   for(const o of stays){
     const end=departureDate(o);
     if(o.start>date||end<date&&o.status!=='checked_in')continue;
     const unit=selectedUnit(o);
     if(!unit)continue;
     if(!byUnit.has(unit.id))byUnit.set(unit.id,[]);
     byUnit.get(unit.id).push(o);
     // A due or overdue departure still occupies the physical space. Never
     // extend its inventory interval or give the planner a different room.
     if(o.status==='checked_in'&&end<=date)for(const r of affected(unit)){
       flags.get(r.id).add(r.id===unit.id?(end===date?'dueOut':'overdue'):'shared');
     }
   }
   const dated=floating?calendarInventory(state,propertyId,date,nextDay(date),date,ordinary):ordinary;
   for(const p of dated)if(onDay(p)){
     if(p.allocationConflict)for(const r of affected(p))flags.get(r.id).add('shared');
     const order=booked.get(p.demandId);
     if(!order)continue;
     plannedType.set(p.demandId,units.get(p.resourceId)?.roomTypeId);
     for(const r of affected(p)){
       const list=flags.get(r.id);
       if(order.hourly&&p.resourceId===r.id)list.add('hourly');
       list.add(p.resourceId!==r.id?'shared':!order.resourceId?'provisional':order.status);
     }
   }
   for(const list of flags.values()){
     if(list.has('checked_in'))list.add(list.has('clean')?'occupiedClean':'occupiedDirty');
     else if(!['blocked','confirmed','shared','provisional','dueOut','overdue'].some(k=>list.has(k)))
       list.add(list.has('clean')?'vacantClean':'vacantDirty');
   }
   return {selectedUnit,plannedType,flags,byUnit};
 }
 return {rooms,types,groups,groupOf,stays,cleaning,day};
}

function roomFlagLabels(L){
 return {
   clean:L('净房','Clean','Bersih'),dirty:L('脏房','Dirty','Kotor'),blocked:L('关房','Blocked','Disekat'),
   confirmed:L('已预订','Reserved','Ditempah'),checked_in:L('在住','In house','Menginap'),
   dueOut:L('预离未退房','Due out, still in house','Akan berlepas, masih menginap'),
   overdue:L('逾期未退房','Overdue, still in house','Lewat keluar, masih menginap'),
   provisional:L('未排房占位','Unassigned hold','Pegangan belum ditetapkan'),
   shared:L('共享空间已占','Shared space occupied','Ruang dikongsi digunakan'),
   out_of_service:L('停用房','Out of service','Tidak beroperasi'),hold:L('保留房','On hold','Ditahan'),maintenance:L('维修房','Maintenance','Penyelenggaraan'),
   occupiedClean:L('住净','Occupied, clean','Dihuni, bersih'),occupiedDirty:L('住脏','Occupied, dirty','Dihuni, kotor'),
   vacantClean:L('空净','Vacant, clean','Kosong, bersih'),vacantDirty:L('空脏','Vacant, dirty','Kosong, kotor'),
   hourly:L('钟点房','Hourly','Mengikut jam'),bundle:L('包栋','Bundle','Pakej')
 };
}

export const boardPageSize=50;
function boardCopy(lang){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
 const headers={
   date:L('日期','Date','Tarikh'),room:L('房号 / 床号','Room / bed','Bilik / katil'),
   roomType:L('房型','Room type','Jenis bilik'),group:L('分组','Group','Kumpulan'),
   roomState:L('房间状态','Room status','Status bilik'),cleaning:L('脏净','Cleaning','Kebersihan'),
   occupancy:L('在住 / 空房','Occupancy','Penghunian'),status:L('预订状态','Reservation status','Status tempahan'),
   guest:L('预订人','Booked by','Penempah'),start:L('入住日期','Arrival','Ketibaan'),
   end:L('离店日期','Departure','Berlepas'),source:L('渠道','Channel','Saluran'),
   stayType:L('入住类型','Stay type','Jenis penginapan'),
   roomNote:L('房间备注（清洁）','Room note (cleaning)','Nota bilik (pembersihan)'),
   notes:L('订单备注','Reservation notes','Nota tempahan')
 };
 const flags=roomFlagLabels(L);
 const occupancy={occupied:flags.checked_in,vacant:L('空房','Vacant','Kosong'),
   blocked:flags.blocked,shared:flags.shared,provisional:flags.provisional};
 const status={confirmed:flags.confirmed,checked_in:flags.checked_in,checked_out:L('已退房','Checked out','Telah daftar keluar')};
 const stayType={normal:L('正常','Overnight','Bermalam'),hourly:flags.hourly};
 const sort={room:headers.room,type:headers.roomType,group:headers.group};
 const dateType={day:L('房态日期','Room status date','Tarikh status bilik'),start:headers.start,end:headers.end};
 return {L,headers,flags,occupancy,status,stayType,sort,dateType};
}

// One sales unit and date can have several stays. Keep the physical status
// for the full day, but never merge a departing guest with the next arrival.
export function roomBoardReport({state,propertyId,lang='en',t=k=>k,from,to=from,plan,
  query='',dateType='day',sort='room',roomTypeId,groupId,roomState,cleaning,occupancy,status,source,stayType}){
 const copy=boardCopy(lang),{L,headers}=copy;
 const index=roomDayIndex(state,propertyId,plan);
 const typeLabels=new Map(index.types.map(type=>[type.id,typeName(type,lang,[type.productId,type.gender].filter(Boolean).map(t).join(' · '))]));
 const groups=new Map(index.groups.map(g=>[g.id,g.name]));
 groups.set('ungrouped',L('未分组','Ungrouped','Tanpa kumpulan'));
 const sources=new Map(index.stays.filter(o=>o.source).map(o=>[o.source,t(o.source)]));
 const invalid=!boardDate(from)||!boardDate(to)||from>to||Date.parse(to)-Date.parse(from)>30*86400000||
   !Object.hasOwn(copy.dateType,dateType)||!Object.hasOwn(copy.sort,sort);
 const rows=[],columns=Object.keys(headers);
 const result={rows,headers,columns,copy,from,to,invalid,typeLabels,groups,sources};
 if(invalid)return result;
 const term=query.trim().toLowerCase(),matches=values=>values.some(v=>String(v??'').toLowerCase().includes(term));
 const units=index.rooms.filter(r=>(!roomTypeId||r.roomTypeId===roomTypeId)&&
   (!groupId||(index.groupOf(r)?.id||'ungrouped')===groupId)&&(!cleaning||index.cleaning(r)===cleaning))
   .sort(roomDisplayOrder(state,propertyId,sort));
 const assignedOnly=dateType!=='day'||status||source||stayType;
 for(let date=from;;date=nextDay(date)){
   const day=index.day(date);
   for(const r of units){
     const flags=day.flags.get(r.id);
     if(roomState&&!flags.has(roomState))continue;
     const presence=['checked_in','dueOut','overdue'].some(k=>flags.has(k))?'occupied':
       ['blocked','shared','provisional'].find(k=>flags.has(k))||'vacant';
     if(occupancy&&presence!==occupancy)continue;
     const group=index.groupOf(r)?.id||'ungrouped',type=typeLabels.get(r.roomTypeId)||t(r.productId);
     const note=r.cleaningNote||'';
     const matchesRoom=!term||matches([r.label,type,note]);
     const onUnit=day.byUnit.get(r.id);
     if(!onUnit&&assignedOnly)continue;
     const roomFlags=[...flags];
     const stateText=roomFlags.filter(k=>!['clean','dirty','occupiedClean','occupiedDirty','vacantClean','vacantDirty'].includes(k)&&
       !(k==='blocked'&&['maintenance','hold','out_of_service'].some(code=>flags.has(code))))
       .map(k=>copy.flags[k]).filter(Boolean).join(' · ');
     for(const o of onUnit||[null]){
       const end=o?departureDate(o):'',kind=o?(o.hourly?'hourly':'normal'):'';
       if(dateType==='start'&&o?.start!==date||dateType==='end'&&end!==date)continue;
       if(status&&o?.status!==status||source&&o?.source!==source||stayType&&kind!==stayType)continue;
       if(!matchesRoom&&!matches([o?.guest,o?.notes]))continue;
       rows.push({date,resourceId:r.id,room:r.label,roomTypeId:r.roomTypeId,roomType:type,
         groupId:group,group:groups.get(group),flags:roomFlags,roomState:stateText,
         cleaning:index.cleaning(r),occupancy:presence,status:o?.status||'',guest:o?.guest||'',
         orderId:o?.id||'',start:o?.start||'',end,source:o?.source||'',stayType:kind,
         arrivalTime:o?.hourly?.startTime||o?.arrivalTime||'',departureTime:o?.hourly?.endTime||o?.departureTime||'',
         roomNote:note,notes:o?.notes||''});
     }
   }
   if(date===to)break;
 }
 return result;
}

function boardValues(report,row){
 const {copy,sources}=report;
 const timed=(day,time)=>[day,time].filter(Boolean).join(' ');
 return {...row,cleaning:copy.flags[row.cleaning],occupancy:copy.occupancy[row.occupancy],
   status:copy.status[row.status]||'',stayType:copy.stayType[row.stayType]||'',source:sources.get(row.source)||'',
   start:timed(row.start,row.arrivalTime),end:timed(row.end,row.departureTime)};
}

export function roomBoardCsv(report){
 if(report.invalid||!report.rows.length)return '';
 return parityCsv({columns:report.columns,rows:report.rows.map(r=>boardValues(report,r))},key=>report.headers[key]);
}

export function roomBoardTable(report,rows,esc,linked){
 const {columns,headers,copy:{L}}=report;
 const body=rows.map(row=>{
   const values=boardValues(report,row);
   const cells=columns.map(key=>{
     let content=esc(values[key]||'—');
     if(key==='guest'&&linked&&row.orderId)content=`<button type="button" class="link" data-open-stay="${esc(row.orderId)}">${content}</button>`;
     if(key==='room')return `<th scope="row" data-field="${key}">${content}</th>`;
     if(key==='occupancy'||key==='cleaning')content=`<span class="board-value" data-state="${esc(row[key])}">${content}</span>`;
     return `<td data-field="${key}">${content}</td>`;
   });
   return `<tr data-date="${esc(row.date)}" data-unit="${esc(row.resourceId)}">${cells.join('')}</tr>`;
 }).join('');
 return `<div class="table-wrap room-board-table" tabindex="0" role="region" aria-label="${L('房态表','Room status','Status bilik')}">
   <table><thead><tr>${columns.map(key=>`<th scope="col" data-field="${key}">${headers[key]}</th>`).join('')}</tr></thead>
    <tbody>${body||`<tr><td colspan="${columns.length}" class="muted">${L('没有符合条件的房态','No matching rooms','Tiada bilik sepadan')}</td></tr>`}</tbody></table></div>`;
}

function boardExplanation(L){
 return L('按日列出已排房的住宿。同房交接和多笔钟点房分行显示。脏净和清洁备注为当前记录，未排房只标占位。空房仍可能有预订，不能据此判断可售量。',
   'Assigned stays are listed by day. Same-day handoffs and hourly stays have separate rows. Cleaning and its notes are current. Unassigned holds carry no guest. Vacant rooms may be reserved.',
   'Penginapan yang diberi bilik disenaraikan mengikut hari. Pertukaran tetamu dan penginapan mengikut jam dipaparkan berasingan. Status dan nota pembersihan adalah semasa. Pegangan tanpa bilik tidak memaparkan tetamu. Bilik kosong mungkin telah ditempah.');
}

export function roomBoardPreview(report,propertyName,esc){
 if(report.invalid||!report.rows.length)return '';
 const {L}=report.copy;
 return `<section data-board-print><h3>${esc(propertyName)} · ${esc(report.from)} → ${esc(report.to)}</h3>
   <p>${boardExplanation(L)}</p><p>${L('预览全部筛选结果','Preview all matching rows','Pratonton semua baris sepadan')} · ${report.rows.length}</p>
   ${roomBoardTable(report,report.rows,esc,false)}</section>`;
}

export function roomBoardPage(report,filters,page,esc,t){
 const {L,headers,flags,occupancy,status,stayType,sort,dateType}=report.copy;
 const total=report.rows.length,pages=Math.max(1,Math.ceil(total/boardPageSize));
 const extras=['roomTypeId','groupId','roomState','cleaning','occupancy','status','source','stayType'].filter(key=>filters[key]).length;
 const start=page*boardPageSize,rows=report.rows.slice(start,start+boardPageSize);
 function field(key,title,options,all=true){
   const choices=options instanceof Map?[...options]:Object.entries(options);
   const option=([value,label])=>`<option value="${esc(value)}"${filters[key]===value?' selected':''}>${esc(label)}</option>`;
   return `<label>${title}<select name="${key}">${all?option(['',L('全部','All','Semua')]):''}${choices.map(option).join('')}</select></label>`;
 }
 const date=(key,title)=>`<label>${title}<input name="${key}" type="date" required value="${esc(filters[key])}"></label>`;
 const disabled=!total?' disabled':'';
 return `<section data-room-board class="panel">
   <div class="board-head"><h2>${t('navOverview')}</h2>
    <div><button type="button" data-board-preview${disabled}>${L('打印预览','Print preview','Pratonton cetak')}</button>
     <button type="button" data-board-csv${disabled}>${L('导出 CSV','Export CSV','Eksport CSV')}</button></div>
   </div>
   <form data-board-query novalidate>
    ${field('dateType',L('日期类型','Date type','Jenis tarikh'),dateType,false)}
    ${date('from',L('开始日期','From','Dari'))}
    ${date('to',L('结束日期','To','Hingga'))}
    <label class="board-search">${L('搜索','Search','Cari')}<input name="query" type="search" value="${esc(filters.query||'')}" placeholder="${L('房型、房号、预订人或备注','Room type, number, guest or notes','Jenis bilik, nombor, tetamu atau nota')}"></label>
    ${field('sort',L('排序','Sort by','Susun mengikut'),sort,false)}
    <button type="button" data-board-more aria-controls="board-filters" aria-expanded="false">${L('更多筛选','Filters','Penapis')}${extras?' ('+extras+')':''}</button>
    <div id="board-filters">
    ${field('roomTypeId',headers.roomType,report.typeLabels)}
    ${field('groupId',headers.group,report.groups)}
    ${field('roomState',headers.roomState,flags)}
    ${field('cleaning',headers.cleaning,{clean:flags.clean,dirty:flags.dirty})}
    ${field('occupancy',headers.occupancy,occupancy)}
    ${field('status',headers.status,status)}
    ${field('source',headers.source,report.sources)}
    ${field('stayType',headers.stayType,stayType)}
    </div>
    <div class="board-actions"><button type="button" data-board-reset>${L('重置','Reset','Tetap semula')}</button>
     <button type="submit" class="primary">${L('查询','Search','Cari')}</button></div>
   </form>
   <div class="board-meta"><strong data-board-total aria-live="polite">${L('结果','Results','Hasil')} · ${total}</strong>
    <span data-board-pending role="status" hidden>${L('筛选已更改，请重新查询','Filters changed. Search again.','Penapis berubah. Cari semula.')}</span>
    ${pages>1?`<div><button type="button" data-board-prev${page===0?' disabled':''}>${L('上一页','Previous','Sebelumnya')}</button>
     <span>${page+1} / ${pages}</span>
     <button type="button" data-board-next${page+1>=pages?' disabled':''}>${L('下一页','Next','Seterusnya')}</button></div>`:''}
   </div>
   ${report.invalid?`<p class="error" data-board-error role="alert">${L('请选择有效日期，起止按先后顺序，含首尾最多 31 天。','Choose valid dates in order, up to 31 days inclusive.','Pilih tarikh mengikut urutan, maksimum 31 hari termasuk kedua-dua tarikh.')}</p>`:
      `<div data-board-results>${roomBoardTable(report,rows,esc,true)}</div>`}
   <p class="muted board-help">${boardExplanation(L)}</p>
 </section>`;
}
import {orderCashStatus} from '../src/order-filters.js';
export function dailyStayPage({state,propertyId,date,dailyGroup='product',showOccupant=false,query='',status='',roomType='',roomGroup='',source='',roomState='',queue='',lang,escape:esc,t=k=>k,plan}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en);
 const all=L('全部','All','Semua'),states={...roomFlagLabels(L),
   vacant:L('空房','Vacant','Kosong'),unpaid:L('欠费','Outstanding','Belum dibayar penuh'),overpaid:L('盈余','Overpaid','Terlebih bayar')};
 const balanceFilter=roomState==='unpaid'||roomState==='overpaid';
 const {rooms,types,groups,groupOf,stays,cleaning,day}=roomDayIndex(state,propertyId,plan);
 const {selectedUnit,plannedType,flags}=day(date);
 const typeLabel=r=>typeName(r,lang,[r.productId,r.gender].filter(Boolean).map(t).join(' · ')||'—');
 const term=query.trim().toLowerCase();
 const matchesTerm=values=>!term||values.some(v=>String(v||'').toLowerCase().includes(term));
 const matchesState=list=>roomState==='vacant'?list?.has('vacantClean')||list?.has('vacantDirty'):list?.has(roomState);
 const matchesUnit=(r,typeId)=>(!roomType||typeId===roomType)
   &&(!roomGroup||r&&(groupOf(r)?.id||'ungrouped')===roomGroup)
   &&(!roomState||balanceFilter||matchesState(flags.get(r?.id)));
 const filtered=stays.filter(o=>{
   if(o.start>date||departureDate(o)<date&&o.status!=='checked_in')return false;
   const r=selectedUnit(o);
   // A departure and the next arrival can share a room on the same date.
   // Filter each current folio separately before deriving the matching cards.
   return (!status||o.status===status)&&(!source||o.source===source)
      &&matchesUnit(r,r?.roomTypeId||o.roomTypeId||plannedType.get(o.id))
      &&(!balanceFilter||orderCashStatus(folio(o).due)===roomState)
      &&matchesTerm([o.id,o.reservationId,o.guest,stayDisplayName(o,showOccupant),o.email,o.phone,o.notes,o.channelOrderId,o.source,o.resourceId,r?.label]);
 });
 const selectedDay=filtered.filter(o=>o.start<=date&&departureDate(o)>=date);
 const queueLabels={arrivals:L('今日预抵','Arrivals today','Ketibaan hari ini'),departures:L('今日预离','Departures today','Berlepas hari ini'),
   arrived:L('今日在住','In house today','Menginap hari ini'),unassigned:L('未排房','Unassigned','Belum ditetapkan')};
 const queues=new Map(Object.keys(queueLabels).map(key=>[key,queueOrders({orders:selectedDay},propertyId,date,key)]));
 const orders=queues.get(queue)||selectedDay;
 const matchedRooms=new Set(orders.map(o=>selectedUnit(o)?.id).filter(Boolean));
 const cards=rooms.filter(r=>matchesUnit(r,r.roomTypeId)&&(matchedRooms.has(r.id)||(!balanceFilter&&!source&&!status&&!queue&&matchesTerm([r.label,r.id])))).sort(roomDisplayOrder(state,propertyId,dailyGroup));
 const select=(name,label,items,value)=>`<label>${label}<select name="${name}"><option value="">${all}</option>${items.map(([key,title])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(title)}</option>`).join('')}</select></label>`;
 const unitLabel=r=>typeLabel(types.find(type=>type.id===r.roomTypeId)||r);
 const queueButton=(key,label,count)=>`<button type="submit" form="daily-stay-query" data-daily-queue="${key}" aria-pressed="${queue===key}">${label} <strong>${count}</strong></button>`;
 const cardLabels=list=>{
   const combined=['vacantClean','vacantDirty','occupiedClean','occupiedDirty'].some(k=>list.has(k));
   return [...list].filter(k=>!combined||!['clean','dirty','checked_in'].includes(k)).map(k=>states[k]).filter(Boolean).join(' · ');
 };
 const dailyCard=r=>`<article data-daily-unit="${esc(r.id)}" data-daily-flags="${esc([...flags.get(r.id)].join(' '))}">
    <strong>${esc(r.label)}</strong><small>${esc(unitLabel(r))}${groupOf(r)?' · '+esc(groupOf(r).name):''}</small>
    <span>${cardLabels(flags.get(r.id))||'—'}</span></article>`;
 const row=o=>{
   const r=selectedUnit(o);
   const name=stayDisplayName(o,showOccupant);
   return `<tr><td><button data-open-stay="${esc(o.id)}">${esc([name,r?.label||'—'].join(' · '))}</button></td><td>${esc(name)}</td>
     <td>${esc(r?.label||'—')}</td><td>${esc(o.source?t(o.source):'—')}</td>
     <td>${esc(o.hourly?o.start+' '+o.hourly.startTime+'–'+o.hourly.endTime:o.start+' → '+o.end)}</td>
     <td>${esc(parityLabel(o.status,lang))}</td><td>${states[cleaning(r)]||'—'}</td></tr>`;
 };
 return `<section class="panel" data-daily-stays>
   <div class="calendar-mode"><button data-cal-view="calendar">${L('日历','Calendar','Kalendar')}</button><button class="selected" aria-current="page" disabled>${L('单日','Single day','Satu hari')}</button><button type="button" data-cal-tool="display">${esc(t('displaySettings'))}</button></div>
   <h2>${L('单日房态','Daily room status','Status harian bilik')}</h2>
   <p class="muted">${L('包含当日离店，逾期在住另列。清洁显示当前状态，房间、床位与整套可能共用空间。下列状态不代表可售库存。选择日期不改营业日。','Includes departures. Overdue stays appear separately. Cleaning is current. Rooms, beds and suites may share space. Status does not indicate availability. Selecting a date leaves the business date unchanged.','Termasuk keberangkatan. Penginapan lewat disenaraikan berasingan. Kebersihan ialah keadaan semasa. Bilik, katil dan suite boleh berkongsi ruang. Status tidak menunjukkan ketersediaan. Pilihan tarikh tidak mengubah hari operasi.')}</p>
   <div class="daily-queues">${queueButton('',all,selectedDay.length)}${[...queues].map(([key,items])=>queueButton(key,queueLabels[key],items.length)).join('')}</div>
   <form id="daily-stay-query" data-daily-query>
    <input type="hidden" name="queue" value="${esc(queue)}">
    <label>${L('显示日期','Display date','Tarikh paparan')}<input name="date" type="date" required value="${esc(date)}"></label>
    ${select('roomType',L('房型','Room type','Jenis bilik'),types.map(r=>[r.id,typeLabel(r)]),roomType)}
    ${select('roomGroup',L('房间分组','Room group','Kumpulan bilik'),[...groups.map(g=>[g.id,g.name]),['ungrouped',L('未分组','Ungrouped','Tanpa kumpulan')]],roomGroup)}
    ${select('source',L('渠道','Channel','Saluran'),[...new Set(stays.map(o=>o.source).filter(Boolean))].map(k=>[k,t(k)]),source)}
    ${select('roomState',L('房态','Room status','Status bilik'),Object.entries(states),roomState)}
    ${select('status',L('入住状态','Stay status','Status penginapan'),['confirmed','checked_in','checked_out'].map(k=>[k,parityLabel(k,lang)]),status)}
    <label>${L('搜索','Search','Cari')}<input name="query" maxlength="100" value="${esc(query)}"></label>
    <button type="submit" class="primary">${L('查询','Query','Cari')}</button>
   </form>
   ${balanceFilter?'<p class="muted">'+L('按每条住宿的当前余额筛选，押金单独计算。','Filters use the current balance of each stay. Deposits are separate.','Tapisan mengikut baki semasa setiap penginapan. Deposit dikira berasingan.')+'</p>':''}
   <div class="daily-cards">${cards.map(dailyCard).join('')}</div>
   <p>${L('住宿','Stays','Penginapan')} · ${orders.length}</p>
   <div class="table-wrap"><table><thead><tr>${[L('住宿','Stay','Penginapan'),L('住客','Guest','Tetamu'),L('资源','Unit','Unit'),L('来源','Source','Sumber'),L('到离','Arrival / departure','Tiba / berlepas'),L('状态','Status','Status'),L('当前清洁','Current cleaning','Kebersihan semasa')].map(k=>`<th>${k}</th>`).join('')}</tr></thead>
    <tbody>${orders.map(row).join('')}</tbody></table></div>
   <h3>${L('逾期在住（不等于可售）','Overdue in-house (not availability)','Masih menginap lewat (bukan ketersediaan)')}</h3>
   ${filtered.filter(o=>o.status==='checked_in'&&departureDate(o)<date).map(o=>`<p>${esc(stayDisplayName(o,showOccupant))} · ${esc(selectedUnit(o)?.label||'—')}</p>`).join('')}
 </section>`;
}

Object.assign(teamWords.zh,{accessConstraints:'有效动作来自本店服务端授权；部分设置还要求账号管理员，授予动作不会绕过账号、夜审、余额或门店保护。门锁及外部能力未接通。'});
Object.assign(teamWords.en,{accessConstraints:'Effective actions come from this property’s server authorization. Some settings additionally require an account administrator; grants never bypass account, audit, balance or property protections. Locks and external capabilities are unconnected.'});
Object.assign(teamWords.ms,{accessConstraints:'Tindakan berkesan daripada kebenaran pelayan premis ini. Sesetengah tetapan turut memerlukan pentadbir akaun; geran tidak memintas perlindungan akaun, audit, baki atau premis. Kunci dan keupayaan luar belum disambung.'});

Object.assign(parityLabels,{payments:['收款（MYR）','Payments (MYR)','Bayaran (MYR)'],refunds:['退款（MYR）','Refunds (MYR)','Bayaran balik (MYR)'],depositIn:['收押金（MYR）','Deposit in (MYR)','Deposit masuk (MYR)'],depositOut:['退押金（MYR）','Deposit out (MYR)','Deposit keluar (MYR)'],netReceipts:['净收款（MYR）','Net receipts (MYR)','Terimaan bersih (MYR)'],depositNet:['押金净额（MYR）','Net deposits (MYR)','Deposit bersih (MYR)'],transactions:['记录数','Records','Rekod'],shiftName:['班次','Shift','Syif'],operator:['窗口人员','Window operator','Petugas jendela'],reservationId:['整单编号','Reservation ID','ID tempahan']});
export function auditReadPanel({state,propertyId,lang,escape:esc,compact=false}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),audits=[...(state.nightAudits||[])].sort((a,b)=>b.businessDate.localeCompare(a.businessDate));
 return `<section class=panel data-audit-read><h3>${L('人工夜审只读检查','Manual audit read-only review','Semakan audit manual baca sahaja')}</h3><p>${L('营业日','Business date','Hari perniagaan')}: ${esc(state.businessDate||'—')} · ${L('已保存记录','Saved records','Rekod disimpan')}: ${audits.length} · ${L('强制关闭','Forced closes','Penutupan paksa')}: ${audits.filter(a=>a.forced).length}</p><button data-view=nightAudit>${L('人工逐日工作台','Manual one-day workbench','Ruang kerja manual sehari')}</button>${compact?'':`<form data-audit-read-query><label>${L('营业日起','Business date from','Hari perniagaan dari')}<input name=from type=date></label><label>${L('营业日止','Business date to','Hari perniagaan hingga')}<input name=to type=date></label><label>${L('人员或原因','Actor or reason','Pelaku atau sebab')}<input name=query maxlength=100></label><button>${L('筛选历史','Filter history','Tapis sejarah')}</button><output></output></form><table><thead><tr>${[L('营业日','Business date','Hari perniagaan'),L('操作时间','Recorded time','Masa rekod'),L('操作员','Actor','Pelaku'),L('模式','Mode','Mod'),L('异常数','Exceptions','Pengecualian'),L('原因','Reason','Sebab')].map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${audits.map(a=>`<tr data-audit-read-row data-date="${esc(a.businessDate)}"><th>${esc(a.businessDate)}</th><td>${esc(a.at)}</td><td>${esc(a.actor)}</td><td>${esc(a.mode||'')}</td><td>${a.exceptions?.length||0}</td><td>${esc(a.reason||'')}</td></tr>`).join('')}</tbody></table>`}</section>`;
}

import {bookingPreparation} from '../src/financial-reports.js';
export function bookingPreparationPanel({state,propertyId,from,to,lang,escape:esc}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),report=bookingPreparation(state,{propertyId,from,to});
 const label={title:L('标题','Title','Tajuk'),description:L('描述','Description','Huraian'),contact:L('联系说明','Contact text','Teks hubungan')};
 return `<section class=panel data-booking-preparation><h2>${L('内部网站预订准备检查','Internal website request preparation','Persediaan permintaan laman dalaman')}</h2><p>${L('本店内部网站的实际保存快照；不是供应商Booking Engine配置或接通证明。价格覆盖只检查已保存单元格，不保证可售或连续入住，不修改价格、税费、倍率、外部页面或身份。','Saved snapshot of this property’s internal site, not supplier Booking Engine configuration or integration proof. Price coverage checks saved cells only, never availability or a continuous-stay quote. No changes to rates, tax, multipliers, external pages or identity.','Petikan tersimpan laman dalaman premis ini, bukan konfigurasi atau bukti integrasi Booking Engine pembekal. Liputan harga menyemak sel tersimpan sahaja, bukan ketersediaan atau sebut harga penginapan berterusan. Tiada perubahan kadar, cukai, pengganda, halaman luar atau identiti.')}</p>
 <ol data-preparation-steps>${[['resourcesSettings',L('检查本店房型及资源','Review property types and units','Semak jenis dan unit premis')],['rates',L('检查房价计划与日期','Review plans and dates','Semak pelan dan tarikh')],['propertySite',L('检查内部网站草稿','Review internal site draft','Semak draf laman dalaman')],['bookingRequests',L('查看人工待处理请求','Review manual pending requests','Semak permintaan manual menunggu')]].map(([view,title])=>`<li><button type=button data-preparation-step="${view}">${title}</button></li>`).join('')}</ol>
 <p>${L('内部网站记录','Internal site record','Rekod laman dalaman')}: ${report.siteExists?L('已保存','Saved','Disimpan'):L('未保存','Unsaved','Belum disimpan')} · ${report.enabled?L('内部网站已发布','Internal site published','Laman dalaman diterbitkan'):L('未发布','Unpublished','Belum diterbitkan')} · ${esc(report.slug||'—')} · ${esc(report.updatedAt||'—')}</p>
 <p>${L('本店有效房型 / 计划 / 房源草稿','Property types / plans / listing drafts','Jenis / pelan / draf penyenaraian premis')}: ${report.configuredTypes} / ${report.configuredPlans} / ${report.listingDrafts}</p>
 <table data-preparation-text><tbody>${report.textChecks.map(r=>`<tr><th>${label[r.field]} · ${r.lang.toUpperCase()}</th><td>${r.recorded?L('已记录','Recorded','Direkod'):L('未记录','Missing','Tiada')}</td></tr>`).join('')}</tbody></table>
 <form data-preparation-query><label>${L('价格覆盖从','Price coverage from','Liputan harga dari')}<input name=from type=date required value="${esc(from)}"></label><label>${L('至（最多31日）','To (up to 31 days)','Hingga (maksimum 31 hari)')}<input name=to type=date required value="${esc(to)}"></label><button>${L('只读检查','Read-only check','Semak baca sahaja')}</button><output role=status></output></form>
 <p>${L('以下仅为内部网站选定的房型与价格计划；未选计划显示缺价格，不等于免费。资源数按产品独立，套房与床位不能相加；开放单元格不等于实时可售。','Below are only types and plans selected for the internal site. No selected plan means missing prices, not free rooms. Unit counts are per product; suites and beds cannot be added. Open cells do not mean live availability.','Di bawah hanya jenis dan pelan dipilih untuk laman dalaman. Tiada pelan bermakna harga tiada, bukan bilik percuma. Bilangan unit mengikut produk; suite dan katil tidak boleh dijumlah. Sel terbuka bukan ketersediaan langsung.')}</p>
 <table data-preparation-coverage><thead><tr>${[L('房型','Room type','Jenis bilik'),L('本店资源','Property units','Unit premis'),L('选定计划','Selected plan','Pelan dipilih'),L('有价格日','Priced days','Hari berharga'),L('开放价格日','Open priced days','Hari harga terbuka'),L('缺价格日','Missing days','Hari tiada harga')].map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${report.rows.map(r=>`<tr><th>${esc(state.roomTypes.find(t=>t.propertyId===propertyId&&t.id===r.roomTypeId)?.names?.[lang]||r.roomTypeId)}</th><td>${r.units}</td><td>${esc(r.planCode||'—')}</td><td>${r.pricedDays}</td><td>${r.openDays}</td><td>${r.missingDays}</td></tr>`).join('')}</tbody></table>
 <p data-preparation-requests>${L('当前请求：待处理 / 已接受 / 已拒绝 / 已撤回','Current requests: pending / accepted / declined / withdrawn','Permintaan semasa: menunggu / diterima / ditolak / ditarik balik')}: ${Object.values(report.counts).join(' / ')}</p></section>`;
}
export function stayMorePanel({order,resource,lastClosed,lang,escape:esc,currency}){
 const L=(zh,en,ms)=>({zh,en,ms}[lang]||en),f=folio(order);
 const flags=[[L('订单状态','Stay status','Status penginapan'),parityLabel(order.status,lang)],[L('资源','Unit','Unit'),resource?.label||'—'],[L('分房锁定（不是门锁）','Allocation locked (not a door lock)','Peruntukan dikunci (bukan kunci pintu)'),order.locked?L('是','Yes','Ya'):L('否','No','Tidak')],[L('库存','Inventory','Inventori'),isBoxed(order)?L('暂存，恢复需重新校验','Boxed; restore revalidates','Disimpan; pemulihan disemak semula'):L('按当前状态核算','Uses current stay state','Mengikut status semasa')],[L('账单关闭','Folio closed','Folio ditutup'),order.folioClosed?L('是','Yes','Ya'):L('否','No','Tidak')],[L('拆账 / AR / 账单转账记录数','Split / AR / folio transfer counts','Bilangan pecahan / AR / pindahan folio'),[order.splitBills?.length||0,order.arMoves?.length||0,order.folioTransfers?.length||0].join(' / ')],[L('最近已夜审日','Last audited business date','Hari perniagaan diaudit terakhir'),lastClosed||'—']];
 return `<details data-stay-more-review><summary>${L('更多：操作前核对','More: review before acting','Lagi: semak sebelum bertindak')}</summary><table><tbody>${flags.map(([title,value])=>`<tr><th>${title}</th><td>${esc(value)}</td></tr>`).join('')}</tbody></table><p>${L('待收 / 待退 / 持有押金（分开核对）','Outstanding / refund owed / held deposits (separate)','Tertunggak / pulangan / deposit dipegang (berasingan)')}: ${currency(Math.max(0,f.due))} / ${currency(Math.max(0,-f.due))} / ${currency(f.deposit)}</p>
 <p>${L('当前快照不承诺操作可执行。改期/取消、暂存恢复、AR、结账和收退款继续由原表单及服务端检查角色、共享库存、夜审、余额与原因；不自动重报价、不移动附加费用，不批量历史结算。','This snapshot does not promise an action is allowed. Date changes/cancellation, box restore, AR, settlement and receipts/refunds still use existing forms and server checks for role, shared inventory, audited dates, balances and reasons. No automatic re-quote, moving extras or historical batch settlement.','Petikan ini tidak menjanjikan tindakan dibenarkan. Perubahan tarikh/pembatalan, pemulihan simpanan, AR, penyelesaian dan bayaran masih menggunakan borang serta semakan pelayan bagi peranan, inventori kongsi, audit, baki dan sebab. Tiada sebut harga automatik, pindahan caj tambahan atau penyelesaian kelompok sejarah.')}</p><div class=actions>${[['details',order.hourly?L('住宿信息','Stay details','Butiran penginapan'):L('住宿与修改','Stay and amendment','Penginapan dan pindaan')],['bill',L('账项与收退款','Folio and receipts','Folio dan bayaran')],['audit',L('日志与原因','History and reasons','Sejarah dan sebab')],['channel',L('人工来源参考','Manual source reference','Rujukan sumber manual')]].map(([tab,title])=>`<button type=button data-detail-go="${tab}">${title}</button>`).join('')}</div></details>`;
}
// Reports added for SmartOrder parity (企业充值 / 抵扣明细、财务异动、记一笔明细).
Object.assign(parityLabels,{
 corporateTopups:['企业充值明细表','Corporate top-up detail','Butiran tambah nilai korporat'],
 corporateDeductions:['企业抵扣明细表','Corporate deduction detail','Butiran potongan korporat'],
 financeChanges:['财务异动记录表','Finance change log','Log perubahan kewangan'],
 cashNoteDetail:['记一笔明细表','Bookkeeping detail','Butiran catatan kewangan'],
 company:['企业名称','Company','Syarikat'],balance:['余额','Balance','Baki'],voucher:['凭证','Voucher','Baucar'],
 currency:['原币种','Original currency','Mata wang asal'],foreignAmount:['原币金额','Original amount','Amaun asal'],
 topup:['充值','Top-up','Tambah nilai'],topup_refund:['充值退款','Top-up refund','Bayaran balik'],deduct:['订单抵扣','Booking deduction','Potongan tempahan'],deduct_refund:['抵扣退回','Deduction returned','Potongan dipulangkan'],
 income:['收入','Income','Pendapatan'],expense:['支出','Expense','Perbelanjaan'],voided:['已作废','Voided','Dibatalkan'],active:['有效','Active','Aktif'],
 cash_note_void:['记一笔作废','Bookkeeping voided','Catatan dibatalkan'],corporate_topup_refund:['企业储值退款','Stored value refunded','Simpanan dibayar balik'],meal_reverse:['餐食核销撤销','Meal redemption reversed','Penebusan dibatalkan']
});

Object.assign(parityLabels,{taxDetail:['税费明细表','Tax detail','Butiran cukai'],country:['国籍','Nationality','Kewarganegaraan'],nights:['间夜','Room nights','Malam bilik'],tourismTax:['旅游税','Tourism tax','Cukai pelancongan'],tourismBy:['旅游税收取','Tourism tax collected by','Dikutip oleh'],sstBase:['SST 计税金额','SST taxable amount','Amaun bercukai SST'],sstAmount:['SST 税额','SST amount','Amaun SST'],hotel:['本店代收','Hotel','Hotel'],platform:['平台已代收','Platform','Platform'],exempt:['免收','Exempt','Dikecualikan'],unknown:['缺国籍','No nationality','Tiada kewarganegaraan']});
