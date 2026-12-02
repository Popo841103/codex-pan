// 导入中心: turn CSV files (for example exported from another PMS and saved as "CSV UTF-8")
// into the same commands the screens send, so every row passes the normal validation.
// Nothing here writes: the caller previews the rows, dry-runs them, then sends one
// `import_batch` command per part.

export const importKinds = ['roomTypes', 'rooms', 'customers', 'corporates', 'bookings'];
export const importSubTypes = ['room_type_save', 'physical_room_save', 'directory_entry_save', 'create', 'payment', 'checkin'];

// Column aliases: Chinese, English and common export headings all map to one key.
const columns = {
  roomTypes: { name: ['房型名称', '房型', 'room type', 'name'], nameEn: ['英文名称', 'english name', 'name en'], product: ['销售类型', 'product', 'type'], gender: ['性别', '分区', 'gender'], maxGuests: ['最多入住人数', '最多入住', 'max guests', 'capacity'], rate: ['默认房价', '房价', 'default rate', 'rate'], d1: ['周一', '一', 'mon'], d2: ['周二', '二', 'tue'], d3: ['周三', '三', 'wed'], d4: ['周四', '四', 'thu'], d5: ['周五', '五', 'fri'], d6: ['周六', '六', 'sat'], d7: ['周日', '日', 'sun'] },
  rooms: { room: ['房号', '房间号', 'room', 'room no', 'room number'], roomType: ['房型', '房型名称', 'room type'], floor: ['楼层', '楼栋/楼层', 'floor'], beds: ['床位', '床位号', 'beds'] },
  customers: { name: ['姓名', '客人姓名', '客户名称', 'name', 'guest'], phone: ['电话', '手机', '手机号码', 'phone', 'mobile'], email: ['邮箱', 'email', 'e-mail'], country: ['国籍', '国家', 'country', 'nationality'], language: ['语言', 'language'], birthday: ['生日', 'birthday', 'date of birth'], document: ['证件末四位', 'id last 4', 'document'], note: ['备注', 'note', 'notes', 'remark'] },
  corporates: { name: ['名称', '公司名称', '企业名称', 'name', 'company'], corpType: ['类型', 'type'], contact: ['联系人', 'contact'], phone: ['电话', 'phone'], code: ['编码', '编号', 'code'], address: ['地址', 'address'], note: ['备注', 'note', 'notes'] },
  bookings: { guest: ['客人姓名', '姓名', '入住人', 'guest', 'guest name', 'name'], room: ['房号', '房间号', '房间', 'room', 'room no'], start: ['入住日期', '入住', '到店日期', 'check-in', 'checkin', 'arrival'], end: ['退房日期', '离店日期', '退房', 'check-out', 'checkout', 'departure'], nightly: ['每晚房费', '房价', '日均房价', 'nightly', 'nightly rate', 'rate'], total: ['总房费', '房费合计', '订单金额', 'total', 'room total'], source: ['渠道', '来源', '订单来源', 'source', 'channel'], channelOrderId: ['渠道订单号', '第三方订单号', 'ota订单号', 'channel order no', 'channel order id'], email: ['邮箱', 'email'], phone: ['电话', '手机', '手机号码', 'phone'], country: ['国籍', '国家', 'country'], notes: ['备注', 'notes', 'note', 'remark'], paid: ['已付', '已收', '已付金额', '已收金额', 'paid'], method: ['付款方式', '收款方式', 'payment method', 'method'], status: ['状态', '订单状态', 'status'] },
};
export const importRequired = { roomTypes: ['name'], rooms: ['room', 'roomType'], customers: ['name'], corporates: ['name'], bookings: ['guest', 'room', 'start', 'end'] };

// One example row per kind for the downloadable template (synthetic values).
export const importTemplates = {
  roomTypes: [['房型名称', '英文名称', '销售类型', '性别', '最多入住人数', '默认房价', '周一', '周二', '周三', '周四', '周五', '周六', '周日'], ['豪华大床房', 'Deluxe King', '房间', '不限', '2', '180.00', '', '', '', '', '200.00', '200.00', '']],
  rooms: [['房号', '房型', '楼层', '床位'], ['1201', '豪华大床房', '12', ''], ['D1', '六人间床位', '3', 'B1|B2|B3|B4|B5|B6']],
  customers: [['姓名', '电话', '邮箱', '国籍', '语言', '生日', '证件末四位', '备注'], ['Synthetic Guest', '+60 12-000 0000', 'guest@example.com', 'MY', 'en', '1990-01-31', '1234', '']],
  corporates: [['名称', '类型', '联系人', '电话', '编码', '地址', '备注'], ['Synthetic Travel Sdn Bhd', '旅行社', 'Ali', '+60 3-0000 0000', 'STS', 'Kuala Lumpur', '']],
  bookings: [['客人姓名', '房号', '入住日期', '退房日期', '每晚房费', '总房费', '渠道', '渠道订单号', '邮箱', '电话', '国籍', '备注', '已付', '付款方式', '状态'], ['Synthetic Guest', '1201', '2027-01-10', '2027-01-12', '180.00', '', 'Booking.com', 'BK-0001', '', '', 'SG', '', '360.00', 'ota', '预订']],
};

// RFC 4180 CSV: quoted fields, doubled quotes, CRLF / LF, optional UTF-8 BOM.
export function parseCsv(text) {
  if (typeof text !== 'string') return [];
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(v => v.trim() !== '')) rows.push(row);
  return rows;
}
export function toCsv(rows) { return '﻿' + rows.map(r => r.map(v => /[",\n\r]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)).join(',')).join('\r\n'); }

const norm = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[（(].*?[)）]/g, '').trim();
// Map the header row to field keys; unknown headings are reported, not guessed.
export function mapHeaders(kind, header) {
  const spec = columns[kind], map = {}, unknown = [];
  header.forEach((h, i) => {
    const key = Object.keys(spec).find(k => spec[k].some(a => norm(a) === norm(h)));
    if (key && map[key] === undefined) map[key] = i; else if (String(h).trim()) unknown.push(String(h).trim());
  });
  const missing = importRequired[kind].filter(k => map[k] === undefined);
  return { map, unknown, missing };
}

const toMinor = v => { const s = String(v ?? '').replace(/[,\s]|RM|MYR/gi, ''); if (s === '') return null; if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN; return Math.round(Number(s) * 100); };
const toDate = v => {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // day/month/year, as Malaysia writes it
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
};
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(Date.parse(d + 'T00:00:00Z')).toISOString().slice(0, 10) === d;
const nightsBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const productOf = v => ({ '房间': 'room', 'room': 'room', '客房': 'room', '床位': 'bed', 'bed': 'bed', '整套': 'suite', '包栋': 'suite', 'suite': 'suite', 'whole': 'suite' })[norm(v) || '房间'];
const genderOf = v => ({ '': 'any', '不限': 'any', 'any': 'any', '混合': 'any', '女': 'female', '女士': 'female', 'female': 'female', '男': 'male', '男士': 'male', 'male': 'male' })[norm(v)];
const corpTypeOf = v => ({ '': 'company', '公司': 'company', '企业': 'company', 'company': 'company', '旅行社': 'agency', '协议单位': 'company', 'agency': 'agency', 'ota': 'agency', '其他': 'other', 'other': 'other' })[norm(v)];
const sourceAliases = { '直接预订': 'direct', '直订': 'direct', '自来客': 'direct', '手动录入': 'direct', '官网': 'bookingengine', '前台': 'walkin', '现场散客': 'walkin', '散客': 'walkin', 'walk-in': 'walkin', 'walkin': 'walkin', 'direct': 'direct', 'booking.com': 'booking', 'booking': 'booking', 'airbnb': 'airbnb', 'agoda': 'agoda', 'trip.com': 'tripcom', '携程': 'tripcom', 'ctrip': 'tripcom', 'tripcom': 'tripcom', 'expedia': 'expedia', 'traveloka': 'traveloka', 'tiket.com': 'tiket', 'tiket': 'tiket', 'booking engine': 'bookingengine', 'hostelworld': 'hostelworld', 'klook': 'klook', 'vrbo': 'vrbo', '小红书': 'rednote', 'rednote': 'rednote' };
export const sourceOf = v => sourceAliases[norm(v)] || (norm(v) ? 'other' : 'direct');
const methodOf = (v, source) => ({ '现金': 'cash', 'cash': 'cash', '银行': 'bank', '转账': 'bank', '银行转账': 'bank', 'bank': 'bank', 'bank transfer': 'bank', '刷卡': 'card', '信用卡': 'card', '卡': 'card', 'card': 'card', 'ota': 'ota', '平台': 'ota', '渠道代收': 'ota', '企业': 'corporate' })[norm(v)] || (norm(v) ? null : ['direct', 'walkin', 'bookingengine'].includes(source) ? 'bank' : 'ota');
const statusOf = v => ({ '': 'confirmed', '预订': 'confirmed', '已确认': 'confirmed', '待入住': 'confirmed', 'confirmed': 'confirmed', 'reserved': 'confirmed', '在住': 'checked_in', '已入住': 'checked_in', '入住中': 'checked_in', 'checked in': 'checked_in', 'in house': 'checked_in' })[norm(v)];

// Build commands. `ctx` carries names created earlier in the same import so a rooms file
// can refer to room types from a room-types file imported just before.
export function buildImport(state, propertyId, kind, csvRows, importId, ctx = {}) {
  const errors = [], items = [];
  if (!importKinds.includes(kind)) return { errors: [{ row: 0, code: 'kind' }], items, unknown: [] };
  if (csvRows.length < 2) return { errors: [{ row: 0, code: 'empty' }], items, unknown: [] };
  const { map, unknown, missing } = mapHeaders(kind, csvRows[0]);
  if (missing.length) return { errors: [{ row: 1, code: 'missing_columns', detail: missing.join(', ') }], items, unknown };
  const types = [...(state.roomTypes || []).filter(t => t.propertyId === propertyId && !t.archived), ...(ctx.roomTypes || [])];
  const resources = (state.resources || []).filter(r => r.propertyId === propertyId && !r.archived);
  const bizDate = ctx.businessDate || state.businessDate || '';
  let n = 0;
  const id = () => `${importId}-${kind}-${++n}`;
  csvRows.slice(1).forEach((cells, i) => {
    const row = i + 2, get = k => map[k] === undefined ? '' : String(cells[map[k]] ?? '').trim();
    const fail = (code, detail = '') => errors.push({ row, code, detail });
    if (kind === 'roomTypes') {
      const product = productOf(get('product')), gender = genderOf(get('gender')), rate = toMinor(get('rate')), max = get('maxGuests') === '' ? (product === 'bed' ? 1 : 2) : Number(get('maxGuests'));
      if (!product) return fail('product', get('product'));
      if (!gender) return fail('gender', get('gender'));
      if (!Number.isInteger(max) || max < 1 || (product === 'bed' && max !== 1)) return fail('max_guests', get('maxGuests'));
      if (Number.isNaN(rate) || rate < 0) return fail('amount', get('rate'));
      // 周一…周日 prices (Monday first, as in the room settings); blanks take the default price.
      const week = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'].map(k => toMinor(get(k)));
      if (week.some(v => Number.isNaN(v) || v < 0)) return fail('amount', week.join('/'));
      const hasWeek = week.some(v => v !== null), base = rate ?? week.find(v => v !== null) ?? null;
      const cid = id(), zh = get('name'), en = get('nameEn') || zh;
      items.push({ row, label: zh, commands: [{ type: 'room_type_save', id: cid, names: { zh, en, ms: en }, productId: product, gender, maxGuests: max, ...(base !== null ? { defaultRate: base } : {}), ...(hasWeek ? { weekdayRates: week.map(v => v ?? base ?? 0) } : {}) }] });
      (ctx.roomTypes ??= []).push({ id: cid, propertyId, productId: product, gender, names: { zh, en, ms: en } });
    } else if (kind === 'rooms') {
      const typeName = norm(get('roomType')), type = types.find(t => Object.values(t.names || {}).some(v => norm(v) === typeName));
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
      const start = toDate(get('start')), end = toDate(get('end'));
      if (!validDate(start) || !validDate(end) || end <= start) return fail('dates', `${get('start')} → ${get('end')}`);
      const nights = nightsBetween(start, end), roomName = norm(get('room'));
      const resource = resources.find(r => norm(r.label) === roomName) || resources.find(r => r.productId !== 'bed' && norm(r.label).split(' · ')[0] === roomName && !resources.some(x => x !== r && norm(x.label) === roomName));
      if (!resource) return fail('room', get('room'));
      let nightly = toMinor(get('nightly'));
      const total = toMinor(get('total'));
      if (Number.isNaN(nightly) || Number.isNaN(total)) return fail('amount', get('nightly') || get('total'));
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
      const source = sourceOf(get('source')), paid = toMinor(get('paid'));
      if (Number.isNaN(paid) || paid < 0) return fail('amount', get('paid'));
      const method = methodOf(get('method'), source);
      if (paid && !method) return fail('method', get('method'));
      if (status === 'checked_in' && !(bizDate && start <= bizDate && bizDate < end)) return fail('in_house_date', `${start} → ${end}`);
      const oid = id(), commands = [{ type: 'create', id: oid, guest: get('guest'), productId: resource.productId, gender: resource.gender || 'any', roomTypeId: resource.roomTypeId, resourceId: resource.id, start, end, nightly, ...(nightlyRates ? { nightlyRates } : {}), source, channelOrderId: get('channelOrderId'), email: get('email'), phone: get('phone'), country: get('country'), notes: get('notes') }];
      if (paid) commands.push({ type: 'payment', id: oid + '-pay', orderId: oid, kind: 'payment', amount: paid, method, reference: 'import', note: '导入时已付' });
      if (status === 'checked_in') commands.push({ type: 'checkin', id: oid + '-in', orderId: oid, date: bizDate });
      items.push({ row, label: `${get('guest')} · ${resource.label} · ${start} → ${end}`, commands });
    }
  });
  return { errors, items, unknown };
}

// Split into parts that fit the server's request size (32 KB) with room to spare.
export function splitImport(items, maxBytes = 24000) {
  const parts = []; let cur = [], size = 0;
  for (const item of items) {
    const s = JSON.stringify(item.commands).length;
    if (cur.length && size + s > maxBytes) { parts.push(cur); cur = []; size = 0; }
    cur.push(item); size += s;
  }
  if (cur.length) parts.push(cur);
  return parts;
}
