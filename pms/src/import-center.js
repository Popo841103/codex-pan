// 导入中心: turn CSV files (for example exported from another PMS and saved as "CSV UTF-8")
// into the same commands the screens send, so every row passes the normal validation.
// Nothing here writes: the caller previews the rows, dry-runs them, then sends one
// `import_batch` command per part.

export const importKinds = ['roomTypes', 'rooms', 'customers', 'corporates', 'bookings'];
export const importSubTypes = ['room_type_save', 'physical_room_save', 'directory_entry_save', 'create', 'payment', 'checkin'];

// Column aliases: Chinese, English, Malay and common export headings.
// These values can corroborate the active desk, never select a different one.
const propertyColumns = {
  propertyId: ['property id','hotel id','门店id','酒店id','门店编号','酒店编号','id penginapan','id hotel','id premis'],
  propertyName: ['property name','hotel name','门店名称','酒店名称','nama penginapan','nama hotel','nama premis'],
  property: ['property','hotel','门店','酒店','penginapan','premis']
};
const columns = {
  roomTypes: {
    name: ['房型名称', '房型', 'room type', 'name', 'nama jenis bilik', 'jenis bilik', 'nama'],
    nameEn: ['英文名称', 'english name', 'name en', 'nameEn', 'nama inggeris', 'nama bahasa inggeris'],
    nameMs: ['马来文名称', '马来语名称', '马来名称', 'malay name', 'name ms', 'nameMs', 'nama melayu', 'nama bahasa melayu'],
    product: ['销售类型', 'product', 'type', 'jenis jualan'], gender: ['性别', '分区', 'gender', 'jantina'],
    maxGuests: ['最多入住人数', '最多入住', 'max guests', 'capacity', 'tetamu maksimum', 'kapasiti'],
    rate: ['默认房价', '房价', 'default rate', 'rate', 'kadar lalai', 'harga lalai'],
    d1: ['周一', '一', 'mon', 'isnin'], d2: ['周二', '二', 'tue', 'selasa'], d3: ['周三', '三', 'wed', 'rabu'],
    d4: ['周四', '四', 'thu', 'khamis'], d5: ['周五', '五', 'fri', 'jumaat'], d6: ['周六', '六', 'sat', 'sabtu'], d7: ['周日', '日', 'sun', 'ahad']
  },
  rooms: {
    room: ['房号', '房间号', 'room', 'room no', 'room number', 'nombor bilik', 'no bilik', 'no. bilik'],
    roomType: ['房型', '房型名称', 'room type', 'jenis bilik', 'nama jenis bilik'],
    floor: ['楼层', '楼栋/楼层', 'floor', 'tingkat', 'aras'], beds: ['床位', '床位号', 'beds', 'katil', 'nombor katil']
  },
  customers: { name: ['姓名', '客人姓名', '客户名称', 'name', 'guest'], phone: ['电话', '手机', '手机号码', 'phone', 'mobile'], email: ['邮箱', 'email', 'e-mail'], country: ['国籍', '国家', 'country', 'nationality'], language: ['语言', 'language'], birthday: ['生日', 'birthday', 'date of birth'], document: ['证件末四位', 'id last 4', 'document'], note: ['备注', 'note', 'notes', 'remark'] },
  corporates: { name: ['名称', '公司名称', '企业名称', 'name', 'company'], corpType: ['类型', 'type'], contact: ['联系人', 'contact'], phone: ['电话', 'phone'], code: ['编码', '编号', 'code'], address: ['地址', 'address'], note: ['备注', 'note', 'notes'] },
  bookings: {
    guest: ['客人姓名', '姓名', '入住人', 'guest', 'guest name', 'name', 'nama tetamu'],
    room: ['房号', '房间号', '房间', 'room', 'room no', 'room number', 'nombor bilik', 'no bilik', 'no. bilik'],
    roomType: ['房型', '房型名称', 'room type', 'room type name', 'jenis bilik', 'nama jenis bilik'],
    start: ['入住日期', '入住', '到店日期', 'check-in', 'checkin', 'arrival', 'check-in date', 'checkin date', 'arrival date', 'tarikh daftar masuk'],
    end: ['退房日期', '离店日期', '退房', 'check-out', 'checkout', 'departure', 'check-out date', 'checkout date', 'departure date', 'tarikh daftar keluar'],
    arrivalTime: ['入住时间', '到店时间', '入住时刻', 'arrival time', 'check-in time', 'checkin time', 'masa daftar masuk'],
    departureTime: ['离店时间', '退房时间', '退房时刻', 'departure time', 'check-out time', 'checkout time', 'masa daftar keluar'],
    nightly: ['每晚房费', '房价', '日均房价', 'nightly', 'nightly rate', 'rate', 'kadar semalam'],
    total: ['总房费', '房费合计', '订单金额', 'total', 'room total', 'jumlah harga bilik'],
    source: ['渠道', '来源', '订单来源', 'source', 'channel', 'saluran'],
    channelOrderId: ['渠道订单号', '第三方订单号', 'ota订单号', 'channel order no', 'channel order id', 'nombor tempahan saluran'],
    email: ['邮箱', 'email', 'e-mel'], phone: ['电话', '手机', '手机号码', 'phone', 'telefon'],
    country: ['国籍', '国家', 'country', 'negara'], notes: ['备注', 'notes', 'note', 'remark', 'catatan'],
    paid: ['已付', '已收', '已付金额', '已收金额', '已付款', '已收款', '已收款金额', 'paid', 'paid amount', 'amount paid', 'total paid', 'total paid amount', 'telah dibayar', 'jumlah dibayar'],
    method: ['付款方式', '收款方式', 'payment method', 'method', 'kaedah bayaran'],
    status: ['状态', '订单状态', '预订状态', '预定状态', 'status', 'booking status', 'reservation status', 'order status', 'status tempahan']
  },
};
export const importRequired = { roomTypes: ['name'], rooms: ['room', 'roomType'], customers: ['name'], corporates: ['name'], bookings: ['guest', 'room', 'start', 'end'] };

// One example row per kind for the downloadable template (synthetic values).
export const importTemplates = {
  roomTypes: [['房型名称', '英文名称', '马来文名称', '销售类型', '性别', '最多入住人数', '默认房价', '周一', '周二', '周三', '周四', '周五', '周六', '周日'], ['豪华大床房', 'Deluxe King', 'Bilik Deluxe King', '房间', '不限', '2', '180.00', '', '', '', '', '200.00', '200.00', '']],
  rooms: [['房号', '房型', '楼层', '床位'], ['1201', '豪华大床房', '12', ''], ['D1', '六人间床位', '3', 'B1|B2|B3|B4|B5|B6']],
  customers: [['姓名', '电话', '邮箱', '国籍', '语言', '生日', '证件末四位', '备注'], ['Synthetic Guest', '+60 12-000 0000', 'guest@example.com', 'MY', 'en', '1990-01-31', '1234', '']],
  corporates: [['名称', '类型', '联系人', '电话', '编码', '地址', '备注'], ['Synthetic Travel Sdn Bhd', '旅行社', 'Ali', '+60 3-0000 0000', 'STS', 'Kuala Lumpur', '']],
  bookings: [['客人姓名', '房号', '入住日期', '退房日期', '每晚房费', '总房费', '渠道', '渠道订单号', '邮箱', '电话', '国籍', '备注', '已付', '付款方式', '状态'], ['Synthetic Guest', '1201', '2027-01-10', '2027-01-12', '180.00', '', 'Booking.com', 'BK-0001', '', '', 'SG', '', '360.00', 'ota', '预订']],
};

// RFC 4180 CSV: quoted fields, doubled quotes, CRLF / LF, optional UTF-8 BOM.
export function parseCsv(text) {
  if (typeof text !== 'string') return [];
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], field = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; closed = false; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; closed = false;
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = [];
    } else if (closed || ch === '"') throw new Error('csv_quotes');
    else field += ch;
  }
  if (quoted) throw new Error('csv_quotes');
  row.push(field);
  if (row.some(v => v.trim() !== '')) rows.push(row);
  return rows;
}
export function toCsv(rows) { return '﻿' + rows.map(r => r.map(v => /[",\n\r]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)).join(',')).join('\r\n'); }

// A heading can have a parenthesized hint. A room or type can have a
// parenthesized qualifier identifying a building, gender or specific bed.
const labelKey = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const norm = v => labelKey(v).replace(/[（(].*?[)）]/g, '').trim();
// Normalize heading styles only. Never apply these substitutions to IDs.
const headingKey = v => norm(String(v ?? '').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2')
  .replace(/([a-z\d])([A-Z])/g,'$1 $2')).replace(/[_\s-]+/g,' ').replace(/\.$/,'').trim();
const compactHeading = v => norm(v).replace(/[_\s-]+/g,'').replace(/\.$/,'');
// An OTA number and a hotel's internal booking number are not interchangeable.
// These are CSV aliases for the existing channel field, not provider mappings.
function bookingReferenceHeading(value){
  const heading=headingKey(value);
  if(/^(ota|channel) (order|booking|reservation) (id|number|no|reference|ref|#)$/.test(heading)||
     /^(ota|channel) (reference|ref)$/.test(heading)||
     /^(ota|渠道|第三方)\s*(订单号|预订号|预定号)$/.test(heading)||
     /^(nombor|no\.?) tempahan (ota|saluran)$/.test(heading))return 'channelOrderId';
  if(/^(?:(?:ota|channel|external) )?(reservation|booking|order|confirmation|channel|ota) (id|number|no|reference|ref|#)$/.test(heading)||
     /^(预订号|预定号|订单号|预订单号|预订编号|订单编号|外部订单号|(?:nombor|no\.?) tempahan)$/.test(heading))return 'ambiguous';
}
// Review populated, ambiguous operational columns instead of interpreting a
// payment state as an amount or a bed number as a physical room label.
function criticalHeading(kind,value){
  const h=headingKey(value);
  if(/^(property code|hotel code|门店代码|酒店代码|门店编码|酒店编码|kod penginapan|kod hotel)$/.test(h))return true;
  return kind==='bookings' && (
    /^(room id|room type id|bed|bed number|bed no|bed id|床号|床位号|nombor katil)$/.test(h)||
    /^(payment status|payment amount|prepaid|prepayment|paid status|付款状态|支付状态|预付款|status bayaran)$/.test(h)||
    /^(booking state|reservation state|order state|stay status|住宿状态|入住状态)$/.test(h));
}
// Only an explicit ringgit unit may qualify an import amount. Check the raw
// heading before compactHeading removes hints like "(US$)" or "(SGD/night)".
const amountKey = k => /^(rate|d[1-7]|nightly|total|paid)$/.test(k);
function moneyHeading(h,aliases,original) {
  const text=labelKey(h);
  const notes=[...text.matchAll(/[（(\[]([^()（）\[\]]*)[）)\]]/g)];
  const bare=text.replace(/[（(\[][^()（）\[\]]*[）)\]]/g,'').trim();
  // Accept suffixes such as "Paid MYR", but do not drop "Paid USD" as
  // an unknown column when the payable amount is already present.
  const suffix=bare.match(/^(.+?)[\s_-]+([a-z]{3}|rm|[a-z]{0,2}\p{Sc})(?:\s*\/\s*(night|晚|malam))?$/u);
  const key=original??aliases.get(compactHeading(suffix?suffix[1]:bare));
  if(!amountKey(key))return {key:original};
  const units=notes.map(m=>m[1].trim()).filter(s=>!/^(optional|required|选填|必填|pilihan|wajib)$/.test(s));
  if(!original&&suffix)units.push(suffix[2]);
  return {key,invalid:units.some(s=>!/^(myr|rm)(?:\s*\/\s*(night|晚|malam))?$/.test(s))};
}
// Map the header row to field keys; unknown headings are reported, not guessed.
export function mapHeaders(kind, header) {
  const spec = {...propertyColumns,...columns[kind]}, map = {}, unknown = [], issues = [];
  const financial = kind === 'roomTypes' || kind === 'bookings';
  const aliases = new Map(Object.entries(spec).flatMap(([key,names])=>names.map(name=>[compactHeading(name),key])));
  const matches = (list, heading) => list.some(a => compactHeading(a) === compactHeading(heading));
  header.forEach((h, i) => {
    let key = financial && matches(['币种','货币','currency','currency code','mata wang'], h)
      ? 'currency' : kind==='bookings'&&bookingReferenceHeading(h)==='channelOrderId'
        ? 'channelOrderId' : aliases.get(compactHeading(h));
    if (kind === 'roomTypes' && matches(columns.rooms.room,h) ||
        kind === 'rooms' && (matches(columns.bookings.start,h) || matches(columns.bookings.end,h)))
      issues.push({row:1,code:'file_kind'});
    if(financial){
      const amount=moneyHeading(h,aliases,key);
      if(amount.invalid)issues.push({row:1,code:'currency',detail:h});
      key=amount.key;
    }
    if (key && map[key] === undefined) map[key] = i;
    else if (key) issues.push({row:1,code:'duplicate_column',detail:h});
    else if (String(h).trim()) unknown.push(String(h).trim());
  });
  const missing = importRequired[kind].filter(k => map[k] === undefined);
  return { map, unknown, missing, issues };
}

// The import currency is MYR. Parse a single optional prefix or suffix and
// whole thousands groups only. Never erase a decimal comma or join digits.
function toMinor(v) {
  const s=String(v ?? '').trim();
  if (s === '') return null;
  const m=s.match(/^(?:(MYR|RM)\s*)?(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?(?:\s*(MYR|RM))?$/i);
  if (!m || (m[1] && m[4])) return NaN;
  const value=Number(m[2].replaceAll(',',''))*100 + Number((m[3]||'').padEnd(2,'0'));
  return Number.isSafeInteger(value) ? value : NaN;
}
const toDate = v => {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // day/month/year, as Malaysia writes it
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
};
// A timestamp in a room file denotes a property-local clock. Do not
// truncate invalid times, assume a zone for an offset, or round seconds.
const stayBoundary = raw => {
  const match = /^(\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4})(?:[ T]([01]?\d|2[0-3]):([0-5]\d)(?::00(?:\.0+)?)?)?$/.exec(raw);
  if (!match) return {};
  return {date:toDate(match[1]),time:match[2] && match[2].padStart(2,'0')+':'+match[3]};
};
function importBoundary(raw,clock) {
  const boundary=stayBoundary(raw);
  if(!clock||!boundary.date)return boundary;
  const {time}=stayBoundary(boundary.date+' '+clock);
  if(!time)return {};
  if(boundary.time&&boundary.time!==time)return {conflict:true};
  return {date:boundary.date,time};
}
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(Date.parse(d + 'T00:00:00Z')).toISOString().slice(0, 10) === d;
const nightsBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const productOf = v => ({ '房间': 'room', 'room': 'room', '客房': 'room', '床位': 'bed', 'bed': 'bed', '整套': 'suite', '包栋': 'suite', 'suite': 'suite', 'whole': 'suite', 'bilik': 'room', 'katil': 'bed', 'seluruh unit': 'suite', 'unit penuh': 'suite' })[norm(v) || '房间'];
const genderOf = v => ({ '': 'any', '不限': 'any', 'any': 'any', '混合': 'any', '女': 'female', '女士': 'female', 'female': 'female', '男': 'male', '男士': 'male', 'male': 'male', 'semua': 'any', 'campuran': 'any', 'wanita': 'female', 'perempuan': 'female', 'lelaki': 'male' })[norm(v)];
const corpTypeOf = v => ({ '': 'company', '公司': 'company', '企业': 'company', 'company': 'company', '旅行社': 'agency', '协议单位': 'company', 'agency': 'agency', 'ota': 'agency', '其他': 'other', 'other': 'other' })[norm(v)];
const sourceAliases = { '直接预订': 'direct', '直订': 'direct', '自来客': 'direct', '手动录入': 'direct', '官网': 'bookingengine', '前台': 'walkin', '现场散客': 'walkin', '散客': 'walkin', 'walk-in': 'walkin', 'walkin': 'walkin', 'direct': 'direct', 'booking.com': 'booking', 'booking': 'booking', 'airbnb': 'airbnb', 'agoda': 'agoda', 'trip.com': 'tripcom', '携程': 'tripcom', 'ctrip': 'tripcom', 'tripcom': 'tripcom', 'expedia': 'expedia', 'traveloka': 'traveloka', 'tiket.com': 'tiket', 'tiket': 'tiket', 'booking engine': 'bookingengine', 'hostelworld': 'hostelworld', 'klook': 'klook', 'vrbo': 'vrbo', '小红书': 'rednote', 'rednote': 'rednote' };
export const sourceOf = v => sourceAliases[norm(v)] || (norm(v) ? 'other' : 'direct');
// Import cell values, unlike column headings, must match in full. Removing
// parentheses can change the channel used to detect duplicate payments.
function fileSource(value){
  const key=labelKey(value);
  if(!key||key==='terus')return 'direct';
  return Object.hasOwn(sourceAliases,key)?sourceAliases[key]:'other';
}
const methodAliases = {
  '现金': 'cash', 'cash': 'cash', 'tunai': 'cash',
  '银行': 'bank', '转账': 'bank', '银行转账': 'bank', 'bank': 'bank', 'bank transfer': 'bank', 'pindahan bank': 'bank',
  '刷卡': 'card', '信用卡': 'card', 'card': 'card', 'kad': 'card',
  'ota': 'ota', '平台': 'ota', '渠道代收': 'ota', 'dikutip ota': 'ota', '企业': 'corporate'
};
function methodOf(value,source){
  const key=labelKey(value);
  if(!key)return ['direct','walkin','bookingengine'].includes(source)?'bank':'ota';
  return Object.hasOwn(methodAliases,key)?methodAliases[key]:null;
}
// A qualification such as "Confirmed (Cancelled)" is part of the state,
// unlike a parenthesized format hint on a heading.
const statusOf = v => ({
  '': 'confirmed', '预订': 'confirmed', '已确认': 'confirmed', '待入住': 'confirmed', 'confirmed': 'confirmed', 'reserved': 'confirmed',
  'ditempah': 'confirmed', 'disahkan': 'confirmed', 'dijangka tiba': 'confirmed',
  '在住': 'checked_in', '已入住': 'checked_in', '入住中': 'checked_in', 'checked in': 'checked_in', 'in house': 'checked_in',
  'menginap': 'checked_in', 'dalam penginapan': 'checked_in'
})[labelKey(v)];

function matchesProperty(state,propertyId,get){
  const id=get('propertyId'),name=get('propertyName'),either=get('property');
  if(id&&id!==propertyId)return false;
  const unique=(value,allowId)=>{
    const ids=new Set();
    if(allowId&&value===propertyId)ids.add(propertyId);
    for(const p of state.properties||[]){
      if((allowId&&p.id===value)||labelKey(p.name)===labelKey(value))ids.add(p.id);
    }
    return ids.size===1&&ids.has(propertyId);
  };
  return (!name||unique(name,false))&&(!either||unique(either,true));
}

// Index aliases once per file. Null records an ambiguity permanently, so
// neither input order nor a second alias for the same ID can pick a winner.
function roomLookup(state, propertyId, kind, ctx) {
  const byLabel = new Map();
  const add = (label, item) => {
    const key = labelKey(label);
    if (!key || !item.id) return;
    if (!byLabel.has(key)) byLabel.set(key, item);
    else if (byLabel.get(key)?.id !== item.id) byLabel.set(key, null);
  };
  if (kind === 'rooms') {
    const saved = (state.roomTypes || []).filter(t => t.propertyId === propertyId);
    const ids = new Set(saved.map(t => t.id));
    const pending = (ctx.roomTypes || []).filter(t => t.propertyId === propertyId && !ids.has(t.id));
    for (const type of [...saved, ...pending]) {
      if (!type.archived) for (const name of Object.values(type.names || {})) add(name, type);
    }
  } else if (kind === 'bookings') {
    for (const unit of state.resources || []) {
      if (unit.propertyId !== propertyId || unit.archived) continue;
      const label = labelKey(unit.label);
      add(label, unit);
      if (unit.productId !== 'bed' && label.includes(' · ')) add(label.split(' · ')[0], unit);
    }
  }
  return byLabel;
}

// Build commands. `ctx` carries names created earlier in the same import so a rooms file
// can refer to room types from a room-types file imported just before.
export function buildImport(state, propertyId, kind, csvRows, importId, ctx = {}) {
  const errors = [], items = [];
  if (!importKinds.includes(kind)) return { errors: [{ row: 0, code: 'kind' }], items, unknown: [] };
  if (csvRows.length < 2) return { errors: [{ row: 0, code: 'empty' }], items, unknown: [] };
  const { map, unknown, missing, issues } = mapHeaders(kind, csvRows[0]);
  if (issues.length) return { errors: issues, items, unknown };
  if (missing.length) return { errors: [{ row: 1, code: 'missing_columns', detail: missing.join(', ') }], items, unknown };
  const unclear = kind==='bookings' ? csvRows[0].flatMap((h,i)=>bookingReferenceHeading(h)==='ambiguous'?[i]:[]) : [];
  const critical = csvRows[0].flatMap((h,i)=>criticalHeading(kind,h)?[i]:[]);
  const lookup = roomLookup(state, propertyId, kind, ctx);
  const bookingTypes = kind==='bookings'&&map.roomType!==undefined ? roomLookup(state,propertyId,'rooms',{}) : null;
  const bizDate = ctx.businessDate || state.businessDate || '';
  let n = 0;
  const id = () => `${importId}-${kind}-${++n}`;
  csvRows.slice(1).forEach((cells, i) => {
    const row = i + 2, get = k => map[k] === undefined ? '' : String(cells[map[k]] ?? '').trim();
    const fail = (code, detail = '') => errors.push({ row, code, detail });
    if (cells.slice(csvRows[0].length).some(v => String(v ?? '').trim())) return fail('extra_columns');
    const ambiguous=critical.find(i=>String(cells[i]??'').trim());
    if(ambiguous!==undefined)return fail('critical_heading',csvRows[0][ambiguous]);
    if(!matchesProperty(state,propertyId,get))return fail('property_mismatch');
    if (get('currency') && !/^(RM|MYR)$/i.test(get('currency'))) return fail('currency', get('currency'));
    if (kind === 'roomTypes') {
      const product = productOf(get('product')), gender = genderOf(get('gender')), rate = toMinor(get('rate')), max = get('maxGuests') === '' ? (product === 'bed' ? 1 : 2) : Number(get('maxGuests'));
      if (!product) return fail('product', get('product'));
      if (!gender) return fail('gender', get('gender'));
      if (!Number.isInteger(max) || max < 1 || (product === 'bed' && max !== 1)) return fail('max_guests', get('maxGuests'));
      if (Number.isNaN(rate) || rate < 0) return fail('amount', get('rate'));
      // 周一…周日 prices (Monday first, as in the room settings); blanks take the default price.
      const week = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'].map(k => toMinor(get(k)));
      if (week.some(v => Number.isNaN(v) || v < 0)) return fail('amount', week.join('/'));
      const hasWeek = week.some(v => v !== null);
      if (hasWeek && rate === null && week.includes(null)) return fail('week_missing');
      const base = rate ?? week[0];
      const cid = id(), zh = get('name'), en = get('nameEn') || zh, ms = get('nameMs') || en;
      items.push({ row, label: zh, commands: [{ type: 'room_type_save', id: cid, names: { zh, en, ms }, productId: product, gender, maxGuests: max, ...(base !== null ? { defaultRate: base } : {}), ...(hasWeek ? { weekdayRates: week.map(v => v ?? base ?? 0) } : {}) }] });
      (ctx.roomTypes ??= []).push({ id: cid, propertyId, productId: product, gender, names: { zh, en, ms } });
    } else if (kind === 'rooms') {
      const type = lookup.get(labelKey(get('roomType')));
      if (!type) return fail('room_type', get('roomType'));
      const beds = get('beds') ? get('beds').split(/[|｜;；]/).map(v => v.trim()).filter(Boolean) : [];
      const kindRoom = type.productId === 'bed' ? 'dorm' : 'room';
      if (type.productId === 'suite') return fail('suite_room', get('roomType'));
      if (kindRoom === 'dorm' && !beds.length) return fail('beds', get('room'));
      if (kindRoom === 'room' && beds.length) return fail('beds', get('room'));
      items.push({ row, label: get('room'), commands: [{ type: 'physical_room_save', id: id(), label: get('room'), floor: get('floor'), kind: kindRoom, roomTypeId: type.id, ...(beds.length ? { bedLabels: beds } : {}) }] });
    } else if (kind === 'customers') {
      const birthday = get('birthday') ? toDate(get('birthday')) : '';
      if (get('birthday') && !validDate(birthday)) return fail('date', get('birthday'));
      items.push({ row, label: get('name'), commands: [{ type: 'directory_entry_save', id: id(), kind: 'customer', name: get('name'), phone: get('phone'), email: get('email'), country: get('country'), guestLanguage: get('language'), birthday, documentHint: get('document'), note: get('note'), active: true }] });
    } else if (kind === 'corporates') {
      const corpType = corpTypeOf(get('corpType'));
      if (!corpType) return fail('corp_type', get('corpType'));
      items.push({ row, label: get('name'), commands: [{ type: 'directory_entry_save', id: id(), kind: 'corporate', name: get('name'), corpType, contact: get('contact'), phone: get('phone'), code: get('code'), address: get('address'), note: get('note') }] });
    } else if (kind === 'bookings') {
      const arrival=importBoundary(get('start'),get('arrivalTime'));
      const departure=importBoundary(get('end'),get('departureTime'));
      if(arrival.conflict||departure.conflict)return fail('time_conflict');
      const {date:start,time:arrivalTime}=arrival;
      const {date:end,time:departureTime}=departure;
      if (!validDate(start) || !validDate(end) || end <= start) return fail('dates', `${get('start')} → ${get('end')}`);
      const nights = nightsBetween(start, end), resource = lookup.get(labelKey(get('room')));
      if (!resource) return fail('room', get('room'));
      if(get('roomType')){
        const type=bookingTypes.get(labelKey(get('roomType')));
        if(!type||type.id!==resource.roomTypeId)return fail('room_type',get('roomType'));
      }
      let nightly = toMinor(get('nightly'));
      const total = toMinor(get('total'));
      if (Number.isNaN(nightly) || Number.isNaN(total)) return fail('amount', get('nightly') || get('total'));
      if (nights > 366) return fail('dates');
      if (nightly !== null && total !== null && nightly * nights !== total) return fail('amount_conflict');
      // Existing callers can still use a zero-price draft for inventory tests.
      // The desk requires an explicit amount (including 0) before writing.
      if (ctx.requireBookingPrice && nightly === null && total === null) return fail('amount_missing');
      let nightlyRates = null;
      if (nightly === null && total !== null) {
        nightly = Math.floor(total / nights);
        // Uneven total: the extra sen go on the first night, so the stay total stays exact.
        if (total % nights) nightlyRates = Array.from({ length: nights }, (_, k) => ({ date: new Date(Date.parse(start + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10), amount: nightly + (k === 0 ? total - nightly * nights : 0) }));
      }
      if (nightly === null) nightly = 0;
      if (nightly < 0) return fail('amount', get('nightly'));
      const status = statusOf(get('status'));
      if (!status) return fail('status', get('status'));
      // A missing source would classify a channel reference as a direct stay
      // and may create a second receipt under a different payment method.
      const channelOrderId = get('channelOrderId'), channel = get('source');
      if (!channelOrderId) {
        const column=unclear.find(i=>String(cells[i]??'').trim());
        if(column!==undefined)return fail('reference_heading',csvRows[0][column]);
      }
      if (channelOrderId && !channel) return fail('channel_source');
      const source = fileSource(channel), paid = toMinor(get('paid'));
      if (Number.isNaN(paid) || paid < 0) return fail('amount', get('paid'));
      const method = methodOf(get('method'), source);
      if (paid && !method) return fail('method', get('method'));
      if (status === 'checked_in' && !(bizDate && start <= bizDate && bizDate < end)) return fail('in_house_date', `${start} → ${end}`);
      const oid = id(), commands = [{ type: 'create', id: oid, guest: get('guest'), productId: resource.productId, gender: resource.gender || 'any', roomTypeId: resource.roomTypeId, resourceId: resource.id, start, end, ...(arrivalTime?{arrivalTime}:{}), ...(departureTime?{departureTime}:{}), nightly, ...(nightlyRates ? { nightlyRates } : {}), source, channelOrderId, email: get('email'), phone: get('phone'), country: get('country'), notes: get('notes') }];
      if (source === 'other' && channel.trim().toLowerCase() === 'hotels.com') commands[0].importedChannel = 'Hotels.com';
      if (paid) commands.push({ type: 'payment', id: oid + '-pay', orderId: oid, kind: 'payment', amount: paid, method, reference: 'import', note: '导入时已付' });
      if (status === 'checked_in') commands.push({ type: 'checkin', id: oid + '-in', orderId: oid, date: bizDate });
      items.push({ row, label: `${get('guest')} · ${resource.label} · ${start}${arrivalTime?' '+arrivalTime:''} → ${end}${departureTime?' '+departureTime:''}`, commands });
      ctx.onBookingRow?.({row,paid,propertyMatched:Boolean(get('propertyId')||get('propertyName')||get('property')),
        ...(paid&&!get('method')?{defaultMethod:true}:{})});
    }
  });
  return { errors, items, unknown };
}

// Split into parts that fit the server's request size (32 KB) with room to spare.
export function splitImport(items, maxBytes = 24000) {
  const bytes = new TextEncoder();
  const parts = []; let cur = [], size = 2;
  for (const item of items) {
    const n = bytes.encode(JSON.stringify(item)).length;
    if (n + 2 > maxBytes) throw new Error(`import_row:${item.row}:import_size`);
    if (cur.length && (size + 1 + n > maxBytes || cur.length >= 500)) { parts.push(cur); cur = []; size = 2; }
    size += n + (cur.length ? 1 : 0); cur.push(item);
  }
  if (cur.length) parts.push(cur);
  return parts;
}
