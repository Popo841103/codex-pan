// Distribution settings are test drafts. Nothing in this module
// publishes a site, evaluates tracking code, or requests an external calendar.
const copy = {
  bookingEngineSetup: ['预订引擎', 'Booking Engine', 'Enjin Tempahan'],
  bookingPayments: ['在线支付', 'Booking Payments', 'Bayaran Tempahan'],
  icalWorkspace: ['iCal', 'iCal', 'iCal'],
  propertySearch: ['搜索门店', 'Search properties', 'Cari premis'],
  noProperties: ['没有匹配的门店', 'No matching properties', 'Tiada premis sepadan'],
  siteSetup: ['站点设置', 'Site Setup', 'Persediaan Laman'],
  roomRates: ['房型与价格计划', 'Room Types & Rate Plans', 'Jenis Bilik & Pelan Kadar'],
  fees: ['税费', 'Taxes & Fees', 'Cukai & Fi'],
  seo: ['SEO', 'SEO', 'SEO'],
  settings: ['设置', 'Settings', 'Tetapan'],
  builder: ['网站编辑器', 'Website Builder', 'Pembina Laman Web'],
  chinese: ['中文站', 'Chinese Site', 'Laman Bahasa Cina'],
  red: ['小红书小程序', 'RedNote Mini Program', 'Program Mini RedNote'],
  wechat: ['微信小程序', 'WeChat Mini Program', 'Program Mini WeChat'],
  configure: ['配置', 'Configure', 'Konfigurasi'],
  serverDraft: ['测试草稿按账号和门店保存在服务器。请仅使用模拟数据。', 'Test drafts are saved on the server for your account and property. Use synthetic data only.', 'Draf ujian disimpan pada pelayan mengikut akaun dan premis anda. Gunakan data rekaan sahaja.'],
  loadFailed: ['无法载入测试草稿。', 'Unable to load the test draft.', 'Draf ujian tidak dapat dimuatkan.'],
  retry: ['重新载入草稿', 'Reload draft', 'Muat semula draf'],
  saving: ['正在保存草稿…', 'Saving draft…', 'Draf sedang disimpan…'],
  loading: ['正在载入测试草稿…', 'Loading test draft…', 'Draf ujian sedang dimuatkan…'],
  conflict: ['草稿已在其他页面更新。请重新打开此页面后再编辑。', 'The draft changed in another session. Reopen this workspace before editing again.', 'Draf telah berubah dalam sesi lain. Buka semula ruang kerja ini sebelum mengedit.'],
  draftOnly: ['测试草稿仅保存在此浏览器，不会发布或改变实际销售。', 'Test drafts are saved in this browser. They have no effect on publishing or live sales.', 'Draf ujian disimpan dalam pelayar ini. Draf tidak menjejaskan penerbitan atau jualan langsung.'],
  draftEnabled: ['草稿已启用', 'Enabled in draft', 'Aktif dalam draf'],
  disabled: ['未启用', 'Disabled', 'Tidak aktif'],
  plannedUrl: ['计划公开网址（测试）', 'Planned public URL (test)', 'URL awam dirancang (ujian)'],
  reservations: ['启用后，用户可以在线预订（草稿）', 'Allow guests to book online when enabled (draft)', 'Benarkan tetamu menempah dalam talian apabila aktif (draf)'],
  chat: ['站内聊天（草稿）', 'On-site chat (draft)', 'Sembang pada laman (draf)'],
  configured: ['已有配置', 'Configured', 'Dikonfigurasi'],
  pending: ['待配置', 'Pending setup', 'Menunggu persediaan'],
  guidance: ['开通指引', 'Business Guidance', 'Panduan Perniagaan'],
  details: ['门店资料', 'Property details', 'Butiran premis'],
  propertyName: ['门店显示名称', 'Property display name', 'Nama paparan premis'],
  description: ['门店简介', 'Property description', 'Perihal premis'],
  pmsRates: ['从 PMS 导入起始价', 'Import Starting Prices from PMS', 'Import Harga Permulaan daripada PMS'],
  importPricesNote: ['从本门店的默认价格计划填充空白起始价。已设置的起始价将保留。', 'Fill unset starting prices from this property’s default rate plans. Existing starting prices are kept.', 'Isi harga permulaan kosong daripada pelan kadar lalai premis ini. Harga permulaan sedia ada dikekalkan.'],
  noDefaultRates: ['暂无可导入的默认房价。', 'No default rates are available to import.', 'Tiada kadar lalai tersedia untuk diimport.'],
  guests: ['住客人数', 'Guests', 'Tetamu'],
  back: ['返回', 'Back', 'Kembali'],
  saved: ['草稿已保存。', 'Draft saved.', 'Draf disimpan.'],
  paymentsNote: ['测试站点尚未连接支付平台。', 'Payment processors are unconnected for these test sites.', 'Pemproses bayaran belum disambungkan untuk laman ujian ini.'],
  processor: ['支付平台', 'Payment processor', 'Pemproses bayaran'],
  unconnected: ['未连接', 'Not connected', 'Belum disambungkan'],
  selectAll: ['全选', 'Select all', 'Pilih semua'],
  selectRoom: ['请选择房间', 'Select a room', 'Pilih bilik'],
  selectRows: ['请至少选择一项。', 'Select at least one row.', 'Pilih sekurang-kurangnya satu baris.'],
  starting: ['起始价', 'Starting Price', 'Harga Permulaan'],
  manage: ['管理上架站点', 'Manage Sites', 'Urus Laman'],
  batchPrice: ['批量设置起始价', 'Batch Set Starting Price', 'Tetapkan Harga Permulaan Pukal'],
  batchSites: ['批量管理上架', 'Batch Manage Sites', 'Urus Penyenaraian Pukal'],
  listed: ['上架站点', 'Listed on', 'Disenaraikan pada'],
  noRates: ['本门店暂无房型或适用的价格计划。', 'This property has no room types or applicable rate plans.', 'Premis ini tiada jenis bilik atau pelan kadar yang berkenaan.'],
  noFees: ['暂无测试税费。', 'No test taxes or fees yet.', 'Tiada cukai atau fi ujian lagi.'],
  feeName: ['税费名称', 'Fee name', 'Nama fi'],
  calculation: ['计算方式', 'Calculation', 'Pengiraan'],
  fixed: ['每间每晚固定金额', 'Fixed per room night', 'Tetap setiap malam bilik'],
  percent: ['总额百分比', 'Percentage of total', 'Peratus daripada jumlah'],
  feeValue: ['金额 / 百分比', 'Amount / percentage', 'Amaun / peratus'],
  tracking: ['跟踪代码', 'Tracking Code', 'Kod Penjejakan'],
  trackingNote: ['粘贴计划放入网页 head 的测试代码。此处仅保存纯文本。', 'Paste test code intended for the page head. This field saves plain text only.', 'Tampal kod ujian untuk bahagian head halaman. Medan ini menyimpan teks biasa sahaja.'],
  compare: ['划线价', 'Compare-at Price', 'Harga Perbandingan'],
  multiplier: ['价格倍率', 'Price multiplier', 'Pengganda harga'],
  desktop: ['桌面', 'Desktop', 'Desktop'],
  mobile: ['手机', 'Mobile', 'Mudah alih'],
  theme: ['主题色', 'Theme color', 'Warna tema'],
  titleText: ['主标题', 'Main title', 'Tajuk utama'],
  subtitle: ['副标题', 'Subtitle', 'Subtajuk'],
  banner: ['横幅图片', 'Banner image', 'Imej sepanduk'],
  bannerHint: ['使用测试用 JPG、PNG 或 WebP 图片（最大 500 KB）。', 'Use a test JPG, PNG or WebP image (up to 500 KB).', 'Gunakan imej ujian JPG, PNG atau WebP (hingga 500 KB).'],
  removeImage: ['移除横幅', 'Remove banner', 'Buang sepanduk'],
  preview: ['预览', 'Preview', 'Pratonton'],
  previewSearch: ['预览搜索仅显示符合人数条件的房型。日期及促销码不会用于查询房量或价格。', 'Preview search shows room types matching the guest count. Dates and promo codes do not query availability or prices.', 'Carian pratonton memaparkan jenis bilik yang sepadan dengan bilangan tetamu. Tarikh dan kod promosi tidak menyemak ketersediaan atau harga.'],
  previewDates: ['退房日期必须晚于入住日期。', 'Check-out must be after check-in.', 'Tarikh daftar keluar mesti selepas daftar masuk.'],
  previewEmpty: ['没有符合人数条件的房型。', 'No room types match the guest count.', 'Tiada jenis bilik sepadan dengan bilangan tetamu.'],
  checkIn: ['入住日期', 'Check-in', 'Daftar masuk'],
  checkOut: ['退房日期', 'Check-out', 'Daftar keluar'],
  promo: ['促销码', 'Promo code', 'Kod promosi'],
  importCal: ['导入', 'Import', 'Import'],
  exportCal: ['导出', 'Export', 'Eksport'],
  generate: ['生成', 'Generate', 'Jana'],
  importNote: ['先在设置 → 房间设置 → 内部渠道与人工来源中保存并启用来源（例如 Traveloka）。正式上线后计划每小时同步，当前仅保存测试链接。', 'First save and enable a source such as Traveloka in Settings → Room types & resources → Internal channels and manual sources. Hourly sync is planned. This workspace only saves test links.', 'Simpan dan aktifkan sumber seperti Traveloka di Tetapan → Jenis bilik & sumber → Saluran dalaman dan sumber manual. Segerak setiap jam dirancang. Ruang kerja ini hanya menyimpan pautan ujian.'],
  setupSource: ['维护来源', 'Configure Sources', 'Konfigurasi Sumber'],
  noSource: ['本门店暂无已配置并启用的来源。', 'This property has no configured, active source.', 'Premis ini tiada sumber yang dikonfigurasi dan aktif.'],
  source: ['来源渠道', 'Source Channel', 'Saluran Sumber'],
  url: ['iCalendar 网址', 'iCalendar URL', 'URL iCalendar'],
  urlHint: ['请输入 .test 或 .example 域名的 HTTPS 测试网址，不含凭据、查询参数或片段。', 'Enter an HTTPS fixture URL on a .test or .example domain without credentials, query parameters or fragments.', 'Masukkan URL ujian HTTPS pada domain .test atau .example tanpa kelayakan, parameter pertanyaan atau fragmen.'],
  exportNote: ['每个房间可生成一个测试链接。预订每小时同步属于计划功能。测试链接暂无日历订阅服务。', 'Generate one test link per room. Hourly reservation sync is planned. Test links have no calendar subscription feed.', 'Jana satu pautan ujian bagi setiap bilik. Segerak tempahan setiap jam dirancang. Pautan ujian tiada suapan langganan kalendar.'],
  noImports: ['暂无导入链接。', 'No import links yet.', 'Tiada pautan import lagi.'],
  noExports: ['暂无导出链接。', 'No export links yet.', 'Tiada pautan eksport lagi.'],
  noRooms: ['本门店暂无可选客房。', 'This property has no eligible rooms.', 'Premis ini tiada bilik yang layak.'],
  duplicate: ['此测试导入链接已存在。', 'This test import already exists.', 'Import ujian ini sudah wujud.'],
  copied: ['已复制测试链接。', 'Test link copied.', 'Pautan ujian disalin.'],
  copyFailed: ['请从表格手动复制链接。', 'Copy the link manually from the table.', 'Salin pautan secara manual daripada jadual.'],
  copyLink: ['复制', 'Copy', 'Salin'],
  deleteDraft: ['删除草稿', 'Delete Draft', 'Padam Draf'],
  deletePrompt: ['删除此测试草稿？', 'Delete this test draft?', 'Padam draf ujian ini?'],
  saveFailed: ['无法保存测试草稿。', 'Unable to save the test draft.', 'Draf ujian tidak dapat disimpan.'],
  readOnly: ['此门店的测试草稿仅供查看。', 'Test drafts are read-only for your role at this property.', 'Draf ujian hanya boleh dibaca oleh peranan anda di premis ini.'],
  invalid: ['请检查输入内容。', 'Check the values entered.', 'Semak nilai yang dimasukkan.'],
  testDraft: ['测试草稿', 'Test draft', 'Draf ujian'],
  add: ['新增', 'Add', 'Tambah'],
  search: ['搜索', 'Search', 'Cari'],
  room: ['房间', 'Room', 'Bilik'],
};

const languages = ['zh', 'en', 'ms'];
export const distributionWords = Object.fromEntries(languages.map((language, index) => [
  language, Object.fromEntries(Object.entries(copy).map(([key, labels]) => [key, labels[index]])),
]));
export const distributionSites = ['bookingEngineSetup', 'chinese', 'red', 'wechat'];
const sites = distributionSites;
const sections = ['siteSetup', 'roomRates', 'fees', 'seo', 'settings'];
const draftKey = (userId, propertyId) => 'jovian.distribution.v1:' + JSON.stringify([userId, propertyId]);

export const emptyDistributionDraft = () => ({sites:{}, prices:{}, listings:{}, fees:[], seo:{}, imports:[], exports:[]});

export function readDistributionDraft(storage, userId, propertyId) {
  const empty = emptyDistributionDraft();
  const raw = storage.getItem(draftKey(userId, propertyId));
  if (raw == null) return empty;
  const value = JSON.parse(raw);
  const record = item => item !== null && typeof item === 'object' && !Array.isArray(item);
  if (!record(value)) throw Error('loadFailed');
  const draft = {...empty, ...value};
  for (const [key, fallback] of Object.entries(empty)) {
    if (Array.isArray(fallback) ? !Array.isArray(draft[key]) : !record(draft[key])) throw Error('loadFailed');
  }
  return draft;
}

export function saveDistributionDraft(storage, userId, propertyId, update, expected) {
  const next = readDistributionDraft(storage, userId, propertyId);
  // Compare the loaded snapshot again immediately before a local write.
  if (expected && JSON.stringify(next) !== JSON.stringify(expected)) throw Error('conflict');
  update(next);
  storage.setItem(draftKey(userId, propertyId), JSON.stringify(next));
}

export function distributionCatalog(state, propertyId) {
  const types = state.roomTypes.filter(row => row.propertyId === propertyId && !row.archived);
  const typeIds = new Set(types.map(row => row.id));
  return {
    types,
    plans: (state.ratePlans || []).filter(row => row.propertyId === propertyId && !row.archived),
    rooms: state.resources.filter(row => row.propertyId === propertyId && !row.archived &&
      row.productId === 'room' && typeIds.has(row.roomTypeId)),
  };
}

export function validateCalendarImport({roomId, sourceId, url}, rooms, sources, imports) {
  if (!rooms.some(room => room.id === roomId) || !sources.some(source => source.sourceId === sourceId && source.active)) {
    throw Error('invalid');
  }
  let parsed;
  try { parsed = new URL(url); } catch { throw Error('urlHint'); }
  if (url.length > 1024 || parsed.protocol !== 'https:' || !/\.(test|example)$/.test(parsed.hostname) ||
      parsed.username || parsed.password || url.includes('?') || url.includes('#')) throw Error('urlHint');
  if (imports.some(row => row.roomId === roomId && row.sourceId === sourceId && row.url === parsed.href)) {
    throw Error('duplicate');
  }
  return {roomId, sourceId, url:parsed.href};
}

export function calendarExportUrl(propertyId, roomId, origin) {
  return new URL('/web/test-ical/' + [propertyId, roomId].map(encodeURIComponent).join('/') + '.ics', origin).href;
}

const imageSource = value => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value || '') ? value : '';
const themeColor = value => /^#[a-f\d]{6}$/i.test(value || '') ? value : '#3f6a58';
const listingKey = (typeId, planCode) => JSON.stringify([typeId, planCode]);

export function mountDistribution(root, {
  view, state, propertyId, userId, editable, storage, remote, lang, t, escape:esc, currency,
  sources, openUtility, dialog, formError, goView, chooseProperty, screen, origin, preparation,
}) {
  const labels = distributionWords[lang] || distributionWords.en;
  const label = key => labels[key] || t(key);
  const tr = key => esc(label(key));
  const property = state.properties.find(row => row.id === propertyId);
  const {types, plans, rooms} = distributionCatalog(state, propertyId);
  const typeName = id => {
    const type = types.find(row => row.id === id);
    return type?.names?.[lang] || type?.names?.en || type?.names?.zh || id;
  };
  const btn = (key, command, id = '', {primary = false, pressed, disabled = false} = {}) =>
    `<button type="button" data-distribution="${command}" data-key="${esc(id)}"${primary ? ' class="primary"' : ''}${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}${disabled ? ' disabled' : ''}>${tr(key)}</button>`;
  const edit = (key, command, id, options) => btn(key, command, id, {...options, disabled:!editable || options?.disabled});
  const select = (key, name, options) => `<label>${tr(key)}<select required name="${name}"><option value="">—</option>${options.map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`).join('')}</select></label>`;
  const input = (key, name, value, attrs = '') => `<label>${tr(key)}<input name="${name}" value="${esc(value ?? '')}" ${attrs}></label>`;
  const check = (name, value, text, checked) => `<label class="distribution-check"><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''}> ${esc(text)}</label>`;
  const table = (headers, rows, empty) => `<div class="table-wrap"><table><thead><tr>${headers.map(key => `<th scope="col">${tr(key)}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${headers.length}" class="distribution-empty">${tr(empty)}</td></tr>`}</tbody></table></div>`;
  const row = cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`;
  const panel = (title, body) => `<section class="panel distribution-panel"><h3>${tr(title)}</h3>${body}</section>`;
  const status = `<output class="distribution-status" data-distribution-status aria-live="polite"></output>`;
  const disabled = editable ? '' : ' disabled';
  let draft = emptyDistributionDraft();
  let revision = 0;
  let saving = false;
  let selection = new Set();
  let priceSelection = new Set();

  function lockForm(form) {
    saving = true;
    const controls = [...form.elements].filter(field => !field.disabled);
    for (const field of controls) field.disabled = true;
    form.setAttribute('aria-busy','true');
    if (form.hasAttribute('data-distribution-dialog')) formError.textContent = '';
    else notify('saving');
    return () => {
      saving = false;
      form.removeAttribute('aria-busy');
      for (const field of controls) field.disabled = false;
    };
  }

  async function save(update) {
    if (!editable) throw Error('readOnly');
    const next = structuredClone(draft);
    update(next);
    try {
      if (remote) {
        const saved = await remote.save(revision, next);
        ({draft, revision} = saved);
      } else {
        saveDistributionDraft(storage, userId, propertyId, target => Object.assign(target, next), draft);
        draft = next;
      }
    } catch (error) {
      throw Error(error.status === 409 || error.message === 'conflict' ? 'conflict' : 'saveFailed');
    }
  }

  function notify(key) {
    root.querySelector('[data-distribution-status]').textContent = label(key);
  }

  function modal(title, fields, update) {
    if (!editable || saving) return;
    openUtility(label(title), `<form data-distribution-dialog>${fields}<button class="primary">${tr('save')}</button></form>`);
    const form = dialog.querySelector('[data-distribution-dialog]');
    dialog.querySelector('#utility-title').textContent = label(title);
    form.onsubmit = async event => {
      event.preventDefault();
      if (saving || !root.isConnected || !form.isConnected) return;
      const data = new FormData(form);
      const unlock = lockForm(form);
      try {
        await save(next => update(next, data));
        if (form.isConnected) dialog.close();
        if (root.isConnected) draw();
      } catch (error) {
        if (form.isConnected && root.isConnected) formError.textContent = label(error.message);
      } finally { unlock(); }
    };
  }

  function propertyCards() {
    return `<section class="panel distribution-panel"><h2>${tr('bookingEngineSetup')}</h2>
      ${input('propertySearch','propertySearch','','type="search" data-distribution-search')}
      <div class="distribution-grid">${state.properties.map(row => {
        let localStatus = '';
        if (!remote) {
          try {
            const saved = readDistributionDraft(storage, userId, row.id);
            localStatus = tr(saved.sites.bookingEngineSetup?.enabled ? 'draftEnabled' : 'disabled');
          } catch { localStatus = tr('loadFailed'); }
        }
        return `<article data-distribution-property class="distribution-card"><h3>${esc(row.name)}</h3>
          ${localStatus ? `<p>${localStatus}</p>` : ''}${btn('configure','property',row.id)}</article>`;
      }).join('')}</div><p data-distribution-no-match ${state.properties.length ? 'hidden' : ''}>${tr('noProperties')}</p></section>`;
  }

  function importablePrices(current) {
    return types.flatMap(type => {
      const plan = plans.find(row => row.code === type.defaultRatePlanCode && row.roomTypeIds?.includes(type.id));
      if (Object.hasOwn(current.prices,type.id) || !Number.isSafeInteger(plan?.defaultAmount)) return [];
      return [[type.id,plan.defaultAmount]];
    });
  }

  function setup() {
    if (!screen.site) {
      return panel('siteSetup', `<div class="distribution-grid">${sites.map(site => `<article class="distribution-card">
        <h3>${tr(site)}</h3><p>${tr(draft.sites[site]?.enabled ? 'draftEnabled' : 'disabled')}</p>
        ${btn('configure','site',site)}</article>`).join('')}</div>`);
    }
    const site = screen.site;
    const entry = draft.sites[site] || {};
    const publicUrl = new URL('/web/test-booking/' + [propertyId, site].map(encodeURIComponent).join('/'), origin).href;
    return panel(site, `${btn('back','site','')}<p>${tr('plannedUrl')} <code>${esc(publicUrl)}</code></p>
      <form data-distribution-site><fieldset${disabled}>
        ${check('enabled','yes',label('reservations'),entry.enabled)}
        ${check('chat','yes',label('chat'),entry.chat)}
        <button class="primary">${tr('save')}</button></fieldset></form>
      <h3>${tr('guidance')}</h3><ul class="distribution-grid distribution-checklist">${[
        ['details','details','',!!draft.details?.[lang]], ['roomTypes','jump','resourcesSettings',!!types.length],
        ['ratePlanSettings','jump','ratePlans',!!plans.length],
        ['pmsRates','importPrices','',Object.keys(draft.prices).length > 0],
        ['bookingPayments','jump','bookingPayments',false],
        ['builder','tab','builder',!!entry.builder],
      ].map(([key, action, id, ready]) => `<li class="distribution-card">
        <strong>${tr(key)}</strong><span class="badge">${tr(ready ? 'configured' : 'pending')}</span>
        ${['details','importPrices'].includes(action) ? edit('edit',action,id) : btn('edit',action,id)}</li>`).join('')}</ul>
      <details><summary>${tr('pmsRates')}</summary>${preparation()}</details>`);
  }

  function roomRates() {
    const rateRows = types.flatMap(type => {
      const entries = plans.filter(plan => plan.roomTypeIds?.includes(type.id));
      return [row([
        `<label class="distribution-check"><input type="checkbox" data-price-type="${esc(type.id)}"${priceSelection.has(type.id) ? ' checked' : ''}${disabled}> <strong>${esc(typeName(type.id))}</strong></label>`,
        Number.isFinite(draft.prices[type.id]) ? esc(currency(draft.prices[type.id])) : '—',
        '—', edit('starting','price',type.id),
      ]), ...entries.map(plan => {
        const key = listingKey(type.id, plan.code);
        return row([
          `<label class="distribution-check distribution-plan"><input type="checkbox" data-listing="${esc(key)}"${selection.has(key) ? ' checked' : ''}${disabled}> ${esc(plan.name && plan.name !== plan.code ? plan.name+' · '+plan.code : plan.code)}</label>`,
          '—', (draft.listings[key] || []).filter(id => sites.includes(id)).map(tr).join(', ') || '—',
          edit('manage','listing',key),
        ]);
      })];
    });
    return panel('roomRates', `<fieldset class="distribution-actions"${disabled}>
      ${check('all','yes',label('selectAll'),false)}
      ${edit('batchPrice','batchPrice')} ${edit('batchSites','batchSites')}
      </fieldset>${table(['roomRates','starting','listed','action'],rateRows,'noRates')}`);
  }

  function fees() {
    return panel('fees', `${edit('add','fee','',{primary:true})}<div class="distribution-table">
      ${table(['feeName','calculation','feeValue','action'], draft.fees.map(fee => row([
        esc(fee.name), tr(fee.kind), fee.kind === 'percent' ? esc(fee.value + '%') : esc(currency(fee.value)),
        edit('edit','fee',fee.id) + ' ' + edit('deleteDraft','deleteFee',fee.id),
      ])), 'noFees')}</div>`);
  }

  function seo() {
    return ['bookingEngineSetup','chinese'].map(site => panel(site,
      `<p>${tr('trackingNote')}</p><pre class="distribution-code">${draft.seo[site] ? esc(draft.seo[site]) : '—'}</pre>
      ${edit('edit','seo',site)}`)).join('');
  }

  function settings() {
    const compare = draft.compare || {};
    return panel('compare', `<p>${tr(compare.enabled ? 'draftEnabled' : 'disabled')} · × ${esc(compare.multiplier ?? 1.3)}</p>${edit('edit','compare')}`);
  }

  function payments() {
    return `<section class="panel distribution-panel"><h2>${tr('bookingPayments')}</h2><p>${tr('paymentsNote')}</p>
      ${table(['siteSetup','processor'], sites.map(site => row([tr(site), tr('unconnected')])),'siteSetup')}</section>`;
  }

  function websiteBuilder() {
    const site = screen.site || sites[0];
    const builder = draft.sites[site]?.builder || {};
    const details = draft.details?.[lang] || {};
    return panel('builder', `<div class="distribution-actions">
      ${btn('desktop','device','desktop',{pressed:screen.device !== 'mobile'})}
      ${btn('mobile','device','mobile',{pressed:screen.device === 'mobile'})}
      ${btn('preview','preview','',{pressed:!!screen.preview})}</div>
      <div class="distribution-builder${screen.preview ? ' preview-only' : ''}">
        <div class="distribution-preview${screen.device === 'mobile' ? ' mobile' : ''}">
          <div class="distribution-hero"><img class="distribution-logo" src="logo.png" alt="JOVIAN HOME">
            <img data-distribution-banner alt="" hidden>
            <h3 data-distribution-title></h3><p data-distribution-subtitle></p>
          </div>
          <form data-distribution-preview-search class="distribution-search">
            ${input('checkIn','from','','type="date" required')}${input('checkOut','to','','type="date" required')}
            ${input('guests','guests',1,'type="number" min="1" max="99" required')}
            ${input('promo','promo','','maxlength="40"')}
            <button class="primary">${tr('search')}</button>
          </form><p class="muted">${tr('previewSearch')}</p><p data-distribution-results role="status"></p>
          ${details.description ? `<p class="distribution-description">${esc(details.description)}</p>` : ''}
        </div>
        <form data-distribution-builder${screen.preview ? ' hidden' : ''}><fieldset${disabled}>
          ${input('theme','theme',themeColor(builder.theme),'type="color"')}
          ${input('titleText','title',builder.title ?? (details.name || property.name).slice(0,30),'maxlength="30"')}
          ${input('subtitle','subtitle',builder.subtitle,'maxlength="100"')}
          ${['desktop','mobile'].map(device => `<div>${input(device,device,'','type="file" accept="image/jpeg,image/png,image/webp"')}
            ${check('remove',device,label('removeImage'),false)}</div>`).join('')}
          <p class="muted">${tr('bannerHint')}</p><button class="primary">${tr('save')}</button>
        </fieldset></form>
      </div>`);
  }

  function calendar() {
    const exporting = screen.calendar === 'exportCal';
    const entries = exporting ? draft.exports : draft.imports;
    const rows = entries.map(entry => {
      const room = rooms.find(row => row.id === entry.roomId);
      return row([
        esc(room ? typeName(room.roomTypeId) : '—'), esc(room?.label || '—'),
        `<code>${esc(exporting ? calendarExportUrl(propertyId, entry.roomId, origin) : entry.url)}</code>`,
        ...(!exporting ? [esc(sources.find(source => source.sourceId === entry.sourceId)?.name || entry.sourceId)] : []),
        [exporting ? btn('copyLink','copy',entry.id) : '', edit('deleteDraft','deleteCal',entry.id)].join(' '),
      ]);
    });
    const missing = !rooms.length ? 'noRooms' : !exporting && !sources.some(source => source.active) ? 'noSource' : '';
    return `<section class="panel distribution-panel"><h2>iCal</h2><div class="distribution-actions">
      ${btn('importCal','calendar','importCal',{pressed:!exporting})}
      ${btn('exportCal','calendar','exportCal',{pressed:exporting})}</div>
      <p class="distribution-notice">${tr(exporting ? 'exportNote' : 'importNote')}</p>
      <div class="distribution-actions">${exporting ? '' : btn('setupSource','source')}
      ${edit(exporting ? 'generate' : 'add',exporting ? 'generate' : 'addImport','',{primary:true,disabled:!!missing})}</div>
      ${missing ? `<p>${tr(missing)}</p>` : ''}
      ${table(['roomTypes','room','url',...(!exporting ? ['source'] : []),'action'],rows,exporting ? 'noExports' : 'noImports')}</section>`;
  }

  function draw() {
    const note = `<p class="distribution-notice">${tr(remote ? 'serverDraft' : 'draftOnly')}${property && !editable ? ' ' + tr('readOnly') : ''}</p>`;
    let content;
    if (view === 'bookingEngineSetup' && !screen.property) content = propertyCards();
    else if (!property) content = `<p class="distribution-empty">${tr('noProperties')}</p>`;
    else if (view === 'icalWorkspace') content = calendar();
    else if (view === 'bookingPayments') content = payments();
    else {
      const pages = {siteSetup:setup, roomRates, fees, seo, settings, builder:websiteBuilder};
      const page = screen.tab || 'siteSetup';
      content = `<section class="distribution-heading"><div class="distribution-actions">${btn('back','properties')}
        <h2>${esc(property.name)}</h2></div><nav class="distribution-actions" aria-label="${tr('bookingEngineSetup')}">
        ${[...sections,'builder'].map(tab => btn(tab,'tab',tab,{pressed:page === tab})).join('')}
      </nav></section>${pages[page]()}`;
    }
    root.innerHTML = note + status + content;
    if (root.querySelector('[data-distribution-builder]')) updatePreview();
    const all = root.querySelector('[name=all]');
    if (all) updateSelection(all);
  }

  function updatePreview() {
    const form = root.querySelector('[data-distribution-builder]');
    const hero = root.querySelector('.distribution-hero');
    const settings = draft.sites[screen.site || sites[0]]?.builder || {};
    const device = screen.device === 'mobile' ? 'mobile' : 'desktop';
    const banner = root.querySelector('[data-distribution-banner]');
    const src = imageSource(settings[device]);
    banner.hidden = !src || new FormData(form).getAll('remove').includes(device);
    if (src) banner.src = src;
    hero.style.setProperty('--preview-theme', themeColor(form.elements.theme.value));
    hero.querySelector('[data-distribution-title]').textContent = form.elements.title.value;
    hero.querySelector('[data-distribution-subtitle]').textContent = form.elements.subtitle.value;
  }

  function confirmDelete(update) {
    modal('deleteDraft', `<p>${tr('deletePrompt')}</p>`, update);
  }

  function rateDialog(command, id) {
    const checked = [...selection];
    if ((command === 'batchPrice' && !priceSelection.size) || (command === 'batchSites' && !checked.length)) return notify('selectRows');
    if (['price','batchPrice'].includes(command)) {
      const ids = command === 'price' ? [id] : [...priceSelection];
      modal('starting', input('starting','price',command === 'price' && Number.isFinite(draft.prices[id]) ?
        draft.prices[id] / 100 : '', 'type="number" min="0" max="1000000" step="0.01" required'),
      (next, data) => ids.forEach(typeId => { next.prices[typeId] = Math.round(Number(data.get('price')) * 100); }));
      return;
    }
    const keys = command === 'listing' ? [id] : checked;
    modal('manage', `<fieldset><legend>${tr('listed')}</legend>${sites.map(site => check('listed',site,label(site),
      keys.every(key => draft.listings[key]?.includes(site)))).join('')}</fieldset>`,
    (next, data) => keys.forEach(key => { next.listings[key] = data.getAll('listed'); }));
  }

  async function handleClick(event) {
    const control = event.target.closest('[data-distribution]');
    if (!control || control.disabled || saving || !root.isConnected) return;
    const {distribution:command, key} = control.dataset;
    switch (command) {
      case 'retry': return loadDraft();
      case 'property':
        chooseProperty(key);
        return;
      case 'properties': screen.property = false; screen.tab = ''; screen.site = ''; screen.preview = false; break;
      case 'site': screen.site = key; break;
      case 'tab': screen.tab = key; screen.preview = false; selection.clear(); priceSelection.clear(); break;
      case 'details': {
        const details = draft.details?.[lang] || {};
        modal('details', input('propertyName','displayName',details.name || property.name,'required maxlength="120"') +
          `<label>${tr('description')}<textarea name="description" maxlength="1000">${esc(details.description || '')}</textarea></label>`,
        (next,data) => {
          const name = data.get('displayName').trim();
          if (!name) throw Error('invalid');
          next.details = {...next.details,[lang]:{name,description:data.get('description').trim()}};
        });
        return;
      }
      case 'importPrices': {
        const prices = importablePrices(draft);
        if (!prices.length) return notify('noDefaultRates');
        modal('pmsRates', `<p>${tr('importPricesNote')}</p><ul>${prices.map(([id,price]) =>
          `<li>${esc(typeName(id))} · ${esc(currency(price))}</li>`).join('')}</ul>`, next => {
          for (const [id,price] of importablePrices(next)) next.prices[id] = price;
        });
        return;
      }
      case 'jump': goView(key); return;
      case 'source': goView('resourcesSettings'); document.querySelector('[data-internal-sources]')?.scrollIntoView(); return;
      case 'device':
        screen.device = key;
        root.querySelector('.distribution-preview').classList.toggle('mobile', key === 'mobile');
        for (const button of root.querySelectorAll('[data-distribution=device]')) {
          button.setAttribute('aria-pressed', String(button.dataset.key === key));
        }
        updatePreview();
        return;
      case 'preview':
        screen.preview = !screen.preview;
        root.querySelector('.distribution-builder').classList.toggle('preview-only',screen.preview);
        root.querySelector('[data-distribution-builder]').hidden = screen.preview;
        control.setAttribute('aria-pressed', String(screen.preview));
        return;
      case 'calendar': screen.calendar = key; break;
      case 'price': case 'batchPrice': case 'listing': case 'batchSites': rateDialog(command,key); return;
      case 'seo':
        modal('tracking', `<p>${tr('trackingNote')}</p><label>${tr('tracking')}
          <textarea name="code" rows="9" maxlength="8000">${esc(draft.seo[key] || '')}</textarea></label>`,
        (next, data) => { next.seo[key] = data.get('code'); }); return;
      case 'compare':
        modal('compare', check('enabled','yes',label('compare'),draft.compare?.enabled) +
          input('multiplier','multiplier',draft.compare?.multiplier ?? 1.3,'type="number" min="1" max="10" step="0.01" required'),
        (next,data) => { next.compare = {enabled:data.has('enabled'),multiplier:Number(data.get('multiplier'))}; }); return;
      case 'fee': {
        const fee = draft.fees.find(entry => entry.id === key);
        modal(fee ? 'edit' : 'add', input('feeName','name',fee?.name,'required maxlength="60"') +
          `<label>${tr('calculation')}<select name="kind"><option value="fixed">${tr('fixed')}</option>
          <option value="percent"${fee?.kind === 'percent' ? ' selected' : ''}>${tr('percent')}</option></select></label>` +
          input('feeValue','value',fee?.kind === 'fixed' ? fee.value / 100 : fee?.value,'type="number" min="0" max="1000000" step="0.01" required'),
        (next, data) => {
          const kind = data.get('kind'), name = data.get('name').trim(), value = Number(data.get('value'));
          if (!name || (kind === 'percent' && value > 100)) throw Error('invalid');
          const existing = next.fees.find(entry => entry.id === key);
          const changed = {id:key || crypto.randomUUID(), name, kind, value:kind === 'fixed' ? Math.round(value * 100) : value};
          if (existing) Object.assign(existing, changed);
          else next.fees.push(changed);
        }); return;
      }
      case 'deleteFee': confirmDelete(next => { next.fees = next.fees.filter(fee => fee.id !== key); }); return;
      case 'addImport':
        modal('add', select('room','roomId',rooms.map(room => [room.id,`${typeName(room.roomTypeId)} · ${room.label}`])) +
          input('url','url','','type="url" required maxlength="1024" placeholder="https://calendar.example/room.ics"') +
          `<p class="muted">${tr('urlHint')}</p>` +
          select('source','sourceId',sources.filter(source => source.active).map(source => [source.sourceId,source.name])),
        (next, data) => {
          next.imports.push({id:crypto.randomUUID(), ...validateCalendarImport(Object.fromEntries(data),rooms,sources,next.imports)});
        }); return;
      case 'generate':
        modal('generate', `<div class="distribution-room-tree">${types.map(type => {
          const group = rooms.filter(room => room.roomTypeId === type.id);
          return group.length ? `<details open><summary>${esc(typeName(type.id))}</summary>${group.map(room =>
            check('rooms',room.id,room.label,false)).join('')}</details>` : '';
        }).join('')}</div>`, (next, data) => {
          const ids = data.getAll('rooms');
          if (!ids.length || ids.some(id => !rooms.some(room => room.id === id))) throw Error('selectRows');
          for (const roomId of new Set(ids)) {
            if (!next.exports.some(entry => entry.roomId === roomId)) {
              next.exports.push({id:crypto.randomUUID(),roomId});
            }
          }
        }); return;
      case 'copy': {
        const entry = draft.exports.find(item => item.id === key);
        if (!entry) return;
        try { await navigator.clipboard.writeText(calendarExportUrl(propertyId, entry.roomId, origin)); notify('copied'); }
        catch { notify('copyFailed'); }
        return;
      }
      case 'deleteCal': {
        const list = screen.calendar === 'exportCal' ? 'exports' : 'imports';
        confirmDelete(next => { next[list] = next[list].filter(entry => entry.id !== key); }); return;
      }
      default: return;
    }
    draw();
  }

  root.onclick = handleClick;
  root.oninput = event => {
    if (event.target.matches('[data-distribution-search]')) {
      const needle = event.target.value.trim().toLocaleLowerCase();
      const cards = [...root.querySelectorAll('[data-distribution-property]')];
      for (const card of cards) card.hidden = !card.querySelector('h3').textContent.toLocaleLowerCase().includes(needle);
      root.querySelector('[data-distribution-no-match]').hidden = cards.some(card => !card.hidden);
    }
    if (event.target.closest('[data-distribution-builder]')) updatePreview();
  };
  function updateSelection(all, toggleAll = false) {
    const boxes = [...root.querySelectorAll('[data-listing],[data-price-type]')];
    if (toggleAll) for (const box of boxes) box.checked = all.checked;
    const checked = boxes.filter(box => box.checked);
    selection = new Set(checked.filter(box => box.hasAttribute('data-listing')).map(box => box.dataset.listing));
    priceSelection = new Set(checked.filter(box => box.hasAttribute('data-price-type')).map(box => box.dataset.priceType));
    all.checked = boxes.length > 0 && checked.length === boxes.length;
    all.indeterminate = checked.length > 0 && !all.checked;
  }
  root.onchange = event => {
    if (!event.target.matches('[name=all],[data-listing],[data-price-type]')) return;
    const all = root.querySelector('[name=all]');
    updateSelection(all,event.target === all);
  };
  root.onsubmit = async event => {
    const form = event.target;
    if (!form.matches('[data-distribution-site],[data-distribution-builder],[data-distribution-preview-search]')) return;
    event.preventDefault();
    const data = new FormData(form);
    if (form.matches('[data-distribution-preview-search]')) {
      const results = root.querySelector('[data-distribution-results]');
      const names = types.filter(type => type.maxGuests >= Number(data.get('guests'))).map(type => typeName(type.id));
      results.textContent = data.get('from') >= data.get('to') ? label('previewDates') : names.join(', ') || label('previewEmpty');
      return;
    }
    if (!editable || saving || !form.isConnected) return;
    const site = screen.site || sites[0];
    const unlock = lockForm(form);
    try {
      if (form.matches('[data-distribution-site]')) {
        await save(next => { next.sites[site] = {...next.sites[site],enabled:data.has('enabled'),chat:data.has('chat')}; });
      } else {
        const builder = {theme:themeColor(data.get('theme')),title:data.get('title').trim(),subtitle:data.get('subtitle').trim()};
        for (const device of ['desktop','mobile']) {
          const file = data.get(device);
          if (data.getAll('remove').includes(device)) builder[device] = '';
          else if (file?.size) {
            if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 500000) throw Error('bannerHint');
            builder[device] = await new Promise((resolve,reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = () => reject(Error('bannerHint'));
              reader.readAsDataURL(file);
            });
          }
        }
        if (!form.isConnected) return;
        await save(next => { next.sites[site] = {...next.sites[site],builder:{...next.sites[site]?.builder,...builder}}; });
      }
      if (root.isConnected) {
        draw();
        notify('saved');
      }
    } catch (error) {
      if (form.isConnected) notify(error.message);
    } finally { unlock(); }
  };

  async function loadDraft() {
    root.innerHTML = `<p role="status">${tr('loading')}</p>`;
    try {
      if (remote) {
        const saved = await remote.load();
        if (!root.isConnected) return;
        ({draft, revision} = saved);
      } else {
        draft = readDistributionDraft(storage, userId, propertyId);
      }
      draw();
    } catch {
      if (root.isConnected) root.innerHTML = `<p role="alert">${tr('loadFailed')}</p>${btn('retry','retry')}`;
    }
  }
  if (property && view !== 'bookingPayments' && (view !== 'bookingEngineSetup' || screen.property)) {
    loadDraft();
  } else draw();
}
