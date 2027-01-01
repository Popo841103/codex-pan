import { typeName, saleResources, canAddDefaultPlan } from '../src/catalog.js';
import { activeDefaultPlan } from '../src/rates.js';
export const catalogWords = {
  zh: { defaultPrice:'默认价格', roomNumbers:'房间号', resourcesSettings:'房间设置', roomTypes:'房型', physicalRooms:'物理房间', salesUnits:'销售单位', suite:'整套／包栋', dorm:'宿舍', addType:'新增房型', addRoom:'新增房间／宿舍', addSuite:'组合整套', typeNameZh:'中文名称', typeNameEn:'英文名称', typeNameMs:'马来文名称', maxGuests:'最多入住人数', sortOrder:'显示顺序', resourceLabel:'房号／床号／名称', floor:'楼栋／楼层', bedLabels:'床号（每行一个）', selectType:'选择房型', selectRooms:'选择组成整套的物理房间', editResource:'修改销售单位', editRoom:'修改物理房间资料', editType:'修改房型', archive:'归档', restore:'恢复可售', archived:'已归档', selling:'可售配置', composition:'组成房间', cleanRequired:'新资源默认待清洁，完成清洁后才可入住。', catalogNote:'本店的房型、房号与床位全部由管理员自行配置，系统不预设任何房间数量。配置不会连接渠道或更新官网。', topologyNote:'房间与床位结构创建后不在原地重写；可改名称、楼层和排序，退役使用归档以保留历史。整套与组成房床共享容量，不能把各销售方式相加作为物理房数。', archiveNote:'归档会停止该单位的新销售；组成房床归档也会停止相关整套的销售。固定有效订单或剩余库存不足时拒绝，保留原数据。恢复不会取消维修或自动完成清洁。', catalogReadOnly:'只有本店管理员可以修改资源；其他已授权角色可查看。', confirmCatalog:'确认保存本次测试配置', catalog_input:'请填写有效名称、人数、顺序和床号。', catalog_duplicate:'本店名称或床号重复，请修改后重试。', catalog_immutable:'销售类型、性别分区和物理结构不可直接改写，请另建配置并归档旧单位。', catalog_composition:'组成房床已归档，或性别分区与整套不一致。', catalog_in_use:'资源仍有关联的有效订单，不能归档。', retypeNote:'更换房型后，有效订单仍保留在此销售单位，并按新房型显示。订单金额不会重新计算。', room_type_save:'保存房型', physical_room_save:'保存物理房间', suite_save:'创建整套', resource_update:'修改销售单位', resource_archive:'归档／恢复资源', independentlyAvailable:'独立可售数量', pricingSeparate:'人数上限是入住资料配置，不是库存份数；本轮单房／单床订单尚未支持多人登记。新建房型可同时设置默认房价，逐日覆盖仍在房价计划中配置。',newProperty:'新建门店',newPropertyNote:'新建的门店从零开始：没有房型、没有房间、没有床位，也没有任何订单。本店卖什么、有几间房、几张床，全部由你自己填，系统不会替你假设。',newPropertyName:'门店名称',newPropertyNamePlaceholder:'例如 CO-HUB 青旅 · 吉隆坡',newPropertyId:'门店代码',newPropertyIdPlaceholder:'例如 COHUB-KL',newPropertyIdNote:'门店代码用于内部识别与网址，创建后不可修改；只能使用英文字母、数字、下划线和连字符，长度 2–40。',newPropertySave:'创建空白门店',catalogEmptyNote:'本店目前还没有任何房型或房间。请先点上面的「新增房型」，再「新增房间／宿舍」把真实房号与床位逐个填进来。',property_input:'请填写有效的门店名称与门店代码（2–40 位字母、数字、下划线或连字符）。',property_exists:'该门店代码已被占用，请换一个。' },
  en: { defaultPrice:'Default price', roomNumbers:'Room numbers', resourcesSettings:'Room types & resources', roomTypes:'Room types', physicalRooms:'Physical rooms', salesUnits:'Sales units', suite:'Suite / whole property', dorm:'Dormitory', addType:'Add room type', addRoom:'Add room / dorm', addSuite:'Compose suite', typeNameZh:'Chinese name', typeNameEn:'English name', typeNameMs:'Malay name', maxGuests:'Maximum guests', sortOrder:'Display order', resourceLabel:'Room / bed / unit name', floor:'Building / floor', bedLabels:'Bed labels (one per line)', selectType:'Select room type', selectRooms:'Select physical rooms in this suite', editResource:'Edit sales unit', editRoom:'Edit physical room', editType:'Edit room type', archive:'Archive', restore:'Restore sales', archived:'Archived', selling:'Sales enabled', composition:'Component rooms', cleanRequired:'New units need cleaning before check-in.', catalogNote:'Room types, room numbers and beds are configured by the administrator here; the system assumes no room count for you. This does not connect channels or change the public website.', topologyNote:'Physical topology is not rewritten after creation. Edit names, floor and order; archive retired units to keep history. Suites share capacity with their component units; do not sum sales options as physical rooms.', archiveNote:'Archiving stops new sales of this unit and suites containing an archived child. Active fixed reservations or insufficient remaining capacity reject the change. Restoring does not remove maintenance blocks or mark units clean.', catalogReadOnly:'Only administrators of this property may configure resources. Other authorized roles can view them.', confirmCatalog:'Confirm this test configuration', catalog_input:'Check names, occupancy, order and bed labels.', catalog_duplicate:'Duplicate property name or bed label.', catalog_immutable:'Sales type, gender zone and topology cannot be overwritten. Create a new configuration and archive retired units.', catalog_composition:'A component is archived or has a different gender zone.', catalog_in_use:'An active reservation prevents archiving this resource.', retypeNote:'If you change the room type, active reservations stay on this sales unit and appear under the new type. Amounts are not recalculated.', room_type_save:'Save room type', physical_room_save:'Save physical room', suite_save:'Create suite', resource_update:'Update sales unit', resource_archive:'Archive / restore resource', independentlyAvailable:'Individually available', pricingSeparate:'Guest limits describe occupancy, not inventory quantity. Multi-guest registration is pending. Rate plans are separate.',newProperty:'New property',newPropertyNote:'A property created here starts from nothing: no room type, no room, no bed and no booking. What you sell, how many rooms and how many beds are yours to enter; the system never assumes a layout for you.',newPropertyName:'Property name',newPropertyNamePlaceholder:'e.g. CO-HUB Hostel · Kuala Lumpur',newPropertyId:'Property code',newPropertyIdPlaceholder:'e.g. COHUB-KL',newPropertyIdNote:'The code identifies the property internally and in its web address. It cannot be changed after creation and accepts only letters, digits, underscores and hyphens, 2-40 characters.',newPropertySave:'Create empty property',catalogEmptyNote:'This property has no room type or room yet. Start with Add room type, then Add room / dorm to enter the real room and bed numbers one by one.',property_input:'Enter a valid property name and code (2-40 letters, digits, underscores or hyphens).',property_exists:'That property code is already taken. Choose another.' },
  ms: { defaultPrice:'Harga lalai', roomNumbers:'Nombor bilik', resourcesSettings:'Jenis bilik & sumber', roomTypes:'Jenis bilik', physicalRooms:'Bilik fizikal', salesUnits:'Unit jualan', suite:'Suite / seluruh premis', dorm:'Asrama', addType:'Tambah jenis bilik', addRoom:'Tambah bilik / asrama', addSuite:'Gabung suite', typeNameZh:'Nama bahasa Cina', typeNameEn:'Nama bahasa Inggeris', typeNameMs:'Nama bahasa Melayu', maxGuests:'Maksimum tetamu', sortOrder:'Susunan paparan', resourceLabel:'Nama bilik / katil / unit', floor:'Bangunan / tingkat', bedLabels:'Label katil (satu setiap baris)', selectType:'Pilih jenis bilik', selectRooms:'Pilih bilik fizikal dalam suite', editResource:'Edit unit jualan', editRoom:'Edit bilik fizikal', editType:'Edit jenis bilik', archive:'Arkib', restore:'Pulihkan jualan', archived:'Diarkibkan', selling:'Jualan diaktifkan', composition:'Bilik komponen', cleanRequired:'Unit baharu perlu dibersihkan sebelum daftar masuk.', catalogNote:'Jenis bilik, nombor bilik dan katil dikonfigurasi oleh pentadbir di sini; sistem tidak menganggap bilangan bilik bagi pihak anda. Tiada sambungan saluran atau perubahan laman awam.', topologyNote:'Struktur fizikal tidak ditulis semula selepas dicipta. Edit nama, tingkat dan susunan; arkib unit lama untuk mengekalkan sejarah. Suite berkongsi kapasiti dengan komponennya; jangan jumlahkan pilihan jualan sebagai bilangan bilik fizikal.', archiveNote:'Arkib menghentikan jualan unit dan suite yang mengandungi komponen diarkibkan. Tempahan tetap aktif atau kapasiti tidak mencukupi akan menolak perubahan. Pulih tidak membuang sekatan atau menandakan bersih.', catalogReadOnly:'Hanya pentadbir hartanah ini boleh mengubah sumber. Peranan lain yang dibenarkan boleh melihat.', confirmCatalog:'Sahkan konfigurasi ujian ini', catalog_input:'Semak nama, kapasiti tetamu, susunan dan label katil.', catalog_duplicate:'Nama hartanah atau label katil berulang.', catalog_immutable:'Jenis jualan, zon jantina dan struktur tidak boleh ditulis semula. Cipta konfigurasi baharu dan arkib unit lama.', catalog_composition:'Komponen diarkibkan atau zon jantina berlainan.', catalog_in_use:'Sumber ini tidak boleh diarkibkan kerana masih mempunyai tempahan aktif.', retypeNote:'Jika jenis bilik ditukar, tempahan aktif kekal pada unit jualan ini dan dipaparkan di bawah jenis bilik baharu. Amaun tidak dikira semula.', room_type_save:'Simpan jenis bilik', physical_room_save:'Simpan bilik fizikal', suite_save:'Cipta suite', resource_update:'Kemas kini unit jualan', resource_archive:'Arkib / pulih sumber', independentlyAvailable:'Tersedia secara individu', pricingSeparate:'Had tetamu ialah kapasiti penghuni, bukan jumlah inventori. Pendaftaran berbilang tetamu belum dilaksanakan. Pelan kadar adalah berasingan.',newProperty:'Hartanah baharu',newPropertyNote:'Hartanah yang dicipta di sini bermula dari kosong: tiada jenis bilik, tiada bilik, tiada katil dan tiada tempahan. Apa yang dijual, berapa bilik dan berapa katil terpulang kepada anda; sistem tidak menganggap susun atur bagi pihak anda.',newPropertyName:'Nama hartanah',newPropertyNamePlaceholder:'cth. CO-HUB Hostel · Kuala Lumpur',newPropertyId:'Kod hartanah',newPropertyIdPlaceholder:'cth. COHUB-KL',newPropertyIdNote:'Kod mengenal pasti hartanah secara dalaman dan dalam alamat webnya. Ia tidak boleh diubah selepas dicipta dan hanya menerima huruf, angka, garis bawah dan sengkang, 2-40 aksara.',newPropertySave:'Cipta hartanah kosong',catalogEmptyNote:'Hartanah ini belum mempunyai jenis bilik atau bilik. Mula dengan Tambah jenis bilik, kemudian Tambah bilik / asrama untuk memasukkan nombor bilik dan katil sebenar satu demi satu.',property_input:'Masukkan nama dan kod hartanah yang sah (2-40 huruf, angka, garis bawah atau sengkang).',property_exists:'Kod hartanah itu telah digunakan. Pilih yang lain.' }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function catalogPage(state, propertyId, language, t, can, part='catalog') {
  const types = state.roomTypes.filter(r => r.propertyId === propertyId).sort((a,b) => a.sortOrder-b.sortOrder);
  const rooms = state.physicalRooms.filter(r => r.propertyId === propertyId);
  const units = state.resources.filter(r => r.propertyId === propertyId).sort((a,b) => a.sortOrder-b.sortOrder || a.label.localeCompare(b.label, undefined, {numeric:true}));
  const available = new Set(saleResources(state, propertyId).map(r => r.id));
  const name = id => { const type=types.find(r => r.id===id);return esc(typeName(type,language,type?t(type.productId)+' · '+t(type.gender):t('selectType'))); };
  const button = (action, id, title, permitted) => `<button data-catalog="${action}" data-id="${esc(id)}" ${can(permitted)?'':'disabled'}>${esc(t(title))}</button>`;
  // A property created here starts with nothing at all, so the page has to say that
  // plainly instead of showing three empty tables and leaving the operator to guess
  // whether something failed to load.
  const empty = !types.length && !rooms.length && !units.length;
  // A trial account exists to try one store, so the panel that creates another is
  // not merely hidden: the server refuses the command for that origin anyway.
  const trial = typeof window!=='undefined' && window.__pmsUserOrigin==='trial';
  const createPanel = trial ? '' : `<section class="panel"><div class="panel-head"><h2>${t('newProperty')}</h2></div>
    <p class="muted">${t('newPropertyNote')}</p>
    <div class="form-row"><label>${t('newPropertyName')}<input id="new-property-name" maxlength="80" placeholder="${t('newPropertyNamePlaceholder')}"></label>
    <label>${t('newPropertyId')}<input id="new-property-id" maxlength="40" pattern="[A-Za-z0-9_-]{2,40}" placeholder="${t('newPropertyIdPlaceholder')}"></label></div>
    <p class="muted">${t('newPropertyIdNote')}</p>
    <button id="new-property-save" class="primary">${t('newPropertySave')}</button></section>`;
  const starter = empty ? `<section class="panel"><p role="status">${t('catalogEmptyNote')}</p></section>` : '';
  // Creating a property is an account-level action, so it lives on its own page
  // under Property settings instead of sitting above this property's room list.
  if (part === 'create') return createPanel || `<section class="panel"><p class="muted">${t('newPropertyNote')}</p></section>`;
  return `${starter}<section class="panel catalog"><div class="panel-head"><h2>${t('resourcesSettings')}</h2><div class="actions">${button('type','','addType','room_type_save')}${button('room','','addRoom','physical_room_save')}${button('suite','','addSuite','suite_save')}</div></div><p class="muted">${t('catalogNote')}</p><p>${t('topologyNote')}</p>${can('room_type_save')?'':`<p class="muted">${t('catalogReadOnly')}</p>`}
    <h3>${t('roomTypes')}</h3><div class="table-wrap"><table class="room-type-table"><thead><tr>${['roomTypes','product','gender','maxGuests','defaultPrice','units','roomNumbers','action'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${types.map(type=>{const live=units.filter(r=>r.roomTypeId===type.id&&!r.archived);const plan=activeDefaultPlan(state,propertyId,type);return `<tr><td>${name(type.id)}</td><td>${t(type.productId)}</td><td>${t(type.gender)}</td><td>${type.maxGuests}</td><td class="weekday-prices">${weekdayPriceCell(plan,language)}</td><td>${live.length}</td><td class="room-numbers">${esc(live.map(r=>r.label).join('，')||'—')}</td><td>${button('type',type.id,'editType','room_type_save')}</td></tr>`;}).join('')}</tbody></table></div>
    <h3>${t('physicalRooms')}</h3><div class="table-wrap"><table><thead><tr>${['resourceLabel','product','floor','beds','action'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${rooms.map(room=>`<tr><td>${esc(room.label)}</td><td>${t(room.kind==='dorm'?'dorm':'room')}</td><td>${esc(room.floor)}</td><td>${room.kind==='dorm'?room.atoms.length:'—'}</td><td>${button('room',room.id,'editRoom','physical_room_save')}</td></tr>`).join('')}</tbody></table></div>
    <h3>${t('salesUnits')}</h3><div class="table-wrap"><table><thead><tr>${['resourceLabel','roomTypes','composition','status','action'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${units.map(r=>`<tr><td>${esc(r.label)}</td><td>${name(r.roomTypeId)}</td><td>${(r.componentRoomIds||[r.roomId]).map(id=>esc(rooms.find(room=>room.id===id)?.label||id)).join(', ')}</td><td>${t(r.archived?'archived':available.has(r.id)?'selling':'catalog_composition')}</td><td><div class="actions">${button('unit',r.id,'editResource','resource_update')}${button('archive',r.id,r.archived?'restore':'archive','resource_archive')}</div></td></tr>`).join('')}</tbody></table></div><p class="muted">${t('pricingSeparate')}</p></section>`;
}
export function bindCatalog({ root, getState, getProperty, getLanguage, t, can, openUtility, commit, closeUtility, errorText, getUtility }) {
  root.addEventListener('click', event => {
    const target = event.target.closest('[data-catalog]');
    if (!target || target.disabled) return;
    const state = getState(), propertyId = getProperty(), language = getLanguage();
    const { catalog: action, id } = target.dataset;
    const types = state.roomTypes.filter(type => type.propertyId === propertyId);
    const rooms = state.physicalRooms.filter(room => room.propertyId === propertyId);
    const resource = state.resources.find(r => r.id === id && r.propertyId === propertyId);
    const room = rooms.find(r => r.id === id), type = types.find(r => r.id === id);
    const input = (name, title, value='', extra='') => `<label>${t(title)}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
    const options = (values, selected) => values.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(t(v))}</option>`).join('');
    const typeOptions = (product, gender, selected) => types.filter(r=>(!product||r.productId===product)&&(!gender||r.gender===gender)).map(r=>`<option value="${esc(r.id)}" ${selected===r.id?'selected':''}>${esc(typeName(r,language,t(r.productId)+' · '+t(r.gender)))}</option>`).join('');
    let html, title, permission;
    if (action === 'type') {
      title = type ? 'editType' : 'addType'; permission = 'room_type_save';
      html = ['zh','en','ms'].map(l=>input(`name_${l}`,{zh:'typeNameZh',en:'typeNameEn',ms:'typeNameMs'}[l],typeName(type,l,''),'maxlength="100"')).join('')+
        `<div class="form-row"><label>${t('product')}<select name="productId" ${type?'disabled':''}>${options(['room','bed','suite'],type?.productId||'room')}</select></label><label>${t('gender')}<select name="gender" ${type?'disabled':''}>${options(['any','female','male'],type?.gender||'any')}</select></label></div>`+
        weekdayPriceFields(state,propertyId,type,language)+input('maxGuests','maxGuests',type?.maxGuests||1,'required type="number" min="1" max="100"')+input('sortOrder','sortOrder',type?.sortOrder||0,'required type="number" min="0" max="100000"');
    } else if (action === 'room') {
      title = room ? 'editRoom' : 'addRoom'; permission = 'physical_room_save';
      html = input('label','resourceLabel',room?.label,'required maxlength="60"')+input('floor','floor',room?.floor,'maxlength="40"')+
        (room ? `<p class="muted">${t('topologyNote')}</p>` : `<label>${t('product')}<select name="kind">${options(['room','dorm'],'room')}</select></label><label>${t('selectType')}<select name="roomTypeId" required>${typeOptions('room')}</select></label><label id="catalog-beds" hidden>${t('bedLabels')}<textarea name="bedLabels" maxlength="5000"></textarea></label><p>${t('cleanRequired')}</p>`);
    } else if (action === 'suite') {
      title = 'addSuite'; permission = 'suite_save';
      html = input('label','resourceLabel','','required maxlength="100"')+`<label>${t('selectType')}<select name="roomTypeId" required>${typeOptions('suite')}</select></label><fieldset><legend>${t('selectRooms')}</legend>${rooms.map(r=>`<label class="check-label"><input type="checkbox" name="roomIds" value="${esc(r.id)}">${esc(r.label)} · ${t(r.kind==='dorm'?'dorm':'room')}</label>`).join('')}</fieldset><p>${t('cleanRequired')}</p><p class="muted">${t('topologyNote')}</p>`;
    } else if (action === 'unit' && resource) {
      title = 'editResource'; permission = 'resource_update';
      html = input('label','resourceLabel',resource.label,'required maxlength="100"')+`<label>${t('selectType')}<select name="roomTypeId" required>${typeOptions(resource.productId,resource.gender,resource.roomTypeId)}</select></label>`+input('sortOrder','sortOrder',resource.sortOrder,'required type="number" min="0" max="100000"')+
        `<p class="muted">${t('retypeNote')}</p>`;
    } else if (action === 'archive' && resource) {
      title = resource.archived?'restore':'archive'; permission = 'resource_archive';
      html = `<p><strong>${esc(resource.label)}</strong></p><p>${t('archiveNote')}</p>`;
    } else return;
    if (!can(permission)) return;
    openUtility(title,`<form id="catalog-form">${html}<label class="check-label"><input type="checkbox" required>${t('confirmCatalog')}</label><button class="primary">${t('apply')}</button></form>`);
    const utility = getUtility(), form = utility.querySelector('#catalog-form');
    if (action==='room'&&!room) form.elements.kind.onchange=()=>{
      const beds=form.elements.kind.value==='dorm';
      utility.querySelector('#catalog-beds').hidden=!beds;form.elements.bedLabels.required=beds;
      form.elements.roomTypeId.innerHTML=typeOptions(beds?'bed':'room');
    };
    form.onsubmit = async event => {
      event.preventDefault();const data = Object.fromEntries(new FormData(form)), button = form.querySelector('button');
      button.disabled=true;
      try {
        let command;
        if(action==='type')command={type:permission,roomTypeId:type?.id,productId:type?.productId||data.productId,gender:type?.gender||data.gender,names:Object.fromEntries(['zh','en','ms'].map(l=>[l,data[`name_${l}`]])),maxGuests:Number(data.maxGuests),sortOrder:Number(data.sortOrder),...weekdayPricePayload(data)};
        if(action==='room')command=room?{type:permission,physicalRoomId:room.id,label:data.label,floor:data.floor,kind:room.kind}:{type:permission,label:data.label,floor:data.floor,kind:data.kind,roomTypeId:data.roomTypeId,...(data.kind==='dorm'?{bedLabels:data.bedLabels.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)}:{})};
        if(action==='suite')command={type:permission,label:data.label,roomTypeId:data.roomTypeId,roomIds:new FormData(form).getAll('roomIds')};
        if(action==='unit')command={type:permission,resourceId:resource.id,label:data.label,roomTypeId:data.roomTypeId,sortOrder:Number(data.sortOrder)};
        if(action==='archive')command={type:permission,resourceId:resource.id,archived:!resource.archived};
        await commit(command);closeUtility();
      }
      catch(error) { utility.querySelector('#utility-error').textContent=errorText(error); }
      finally { button.disabled=!can(permission); }
    };
  });
}

// 默认价格 per weekday (reference: 房间设置 默认价格 一 二 三 四 五 六 日, with 快速填充).
const weekdayLabels={
  zh:['一','二','三','四','五','六','日'],
  en:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  ms:['Isn','Sel','Rab','Kha','Jum','Sab','Ahd']
};
catalogWords.zh.weekday_incomplete='请填写完整七天的默认价，或将七天全部留空。';
catalogWords.en.weekday_incomplete='Enter prices for all seven days or leave all seven blank.';
catalogWords.ms.weekday_incomplete='Isi harga untuk ketujuh-tujuh hari atau biarkan semuanya kosong.';
function weekdayAmountsOf(plan){if(!plan)return null;if(Array.isArray(plan.weekdayAmounts)&&plan.weekdayAmounts.length===7)return plan.weekdayAmounts;return Number.isSafeInteger(plan.defaultAmount)?Array(7).fill(plan.defaultAmount):null;}
function weekdayPriceCell(plan,language){const w=weekdayAmountsOf(plan);if(!w)return '—';return new Set(w).size===1?'MYR '+(w[0]/100).toFixed(2):`<span class="wk">${w.map((v,i)=>`<span><small>${weekdayLabels[language][i]}</small>${(v/100).toFixed(2)}</span>`).join('')}</span>`;}
function weekdayPriceFields(state,propertyId,type,language){
  const text={zh:['默认价格（MYR，可选）','快速填充'],en:['Default price (MYR, optional)','Fill all'],ms:['Harga lalai (MYR, pilihan)','Isi semua']}[language];
  const plan=activeDefaultPlan(state,propertyId,type);
  if(!canAddDefaultPlan(type)&&(!plan||plan.partialScope||plan.kind!=='independent'))return '';
  const w=weekdayAmountsOf(plan)||Array(7).fill(null);
  return `<fieldset class="weekday-fields"><legend>${text[0]}</legend><label>${text[1]}<input name="fillAll" type="number" min="0" max="1000000" step="0.01" data-fill-week></label>${weekdayLabels[language].map((d,i)=>`<label>${d}<input name="wk${i}" type="number" min="0" max="1000000" step="0.01" value="${w[i]==null?'':(w[i]/100)}"></label>`).join('')}</fieldset>`;
}
function weekdayPricePayload(data){
  const vals=Array.from({length:7},(_,i)=>data['wk'+i]);if(vals.every(v=>v===''||v===undefined))return {};
  if(vals.some(v=>v===''||v===undefined))throw Error('weekday_incomplete');
  const cents=vals.map(v=>Math.round(Number(v)*100));
  return {defaultRate:cents[0],weekdayRates:cents};
}
