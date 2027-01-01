// JOVIAN → Nobeds 房态房价推送：按「Nobeds 房源 ↔ JOVIAN 房型」对应关系，把未来 N 天每天的
// 可售数、价格（选定的价格计划）、最少入住晚数推给 Nobeds，再由 Nobeds 推给各 OTA。
// 只推变化过的格子（和上次成功推送的值比较）。默认关闭；打开前可以试运行看要推什么。
// Nobeds 的写接口没有分渠道价格字段：各渠道加价 / 减价在 Nobeds 后台设。
import { ServiceError } from './store.js';
import { nobedsToken } from './nobeds-sync.js';
import { roomMap } from './nobeds-orders-sync.js';
import { createChannelAvailabilityReader, channelInventoryConflicts } from '../src/rate-availability.js';
import { createChannelDayReader } from '../src/rates.js';

const DAY = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);

export function ensureNobedsPushTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS nobeds_push(property_id TEXT NOT NULL, nobeds_room_id INTEGER NOT NULL, date TEXT NOT NULL,
    available INTEGER NOT NULL, price REAL NOT NULL, min_stay INTEGER NOT NULL, pushed_at TEXT NOT NULL, PRIMARY KEY(property_id, nobeds_room_id, date))`);
  const receipts=db.prepare('PRAGMA table_info(nobeds_push)').all().map(c=>c.name);
  if(!receipts.includes('push_epoch'))db.exec('ALTER TABLE nobeds_push ADD COLUMN push_epoch INTEGER NOT NULL DEFAULT -1');
  if(!receipts.includes('pending'))db.exec('ALTER TABLE nobeds_push ADD COLUMN pending INTEGER NOT NULL DEFAULT 0');
  const cols = db.prepare('PRAGMA table_info(nobeds_config)').all().map(c => c.name);
  if (!cols.length) return;
  if(!cols.includes('push_epoch'))db.exec('ALTER TABLE nobeds_config ADD COLUMN push_epoch INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('push_enabled')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_enabled INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('push_plan')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_plan TEXT');
  if (!cols.includes('push_days')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_days INTEGER NOT NULL DEFAULT 180');
  if (!cols.includes('push_report')) db.exec('ALTER TABLE nobeds_config ADD COLUMN push_report TEXT');
}

function requireAdmin(store, user, propertyId) {
  const ok = typeof propertyId === 'string' && user?.id && store.db.prepare(`SELECT 1 FROM users JOIN user_properties ON users.id=user_properties.user_id
    WHERE users.id=? AND users.active=1 AND users.role='admin' AND user_properties.property_id=?`).get(user.id, propertyId);
  if (!ok) throw new ServiceError(403, 'forbidden');
}
const stateOf = (store, p) => JSON.parse(store.db.prepare('SELECT body FROM properties WHERE id=?').get(p)?.body || '{}');
const plansOf = (state, p) => (state.ratePlans || []).filter(x => x.propertyId === p && !x.archived);

const localDay=now=>ymd(now+8*3600000);
const revisionOf=(store,p)=>store.db.prepare('SELECT revision FROM properties WHERE id=?').get(p)?.revision;
const selectedPlan=(cfg,plans)=>cfg?.push_plan || plans.find(p=>p.kind!=='derived')?.code || null;
const reportError=code=>/^nobeds_push_(?:[1-5]\d\d|rejected|unconfirmed|request|stale)$/.test(code)?code:'nobeds_push_request';

export function nobedsPushStatus(store, user, propertyId) {
  requireAdmin(store,user,propertyId);
  const cfg=store.db.prepare('SELECT * FROM nobeds_config WHERE property_id=?').get(propertyId);
  const plans=plansOf(stateOf(store,propertyId),propertyId).map(p=>({code:p.code,name:p.name,kind:p.kind||'base'}));
  const plan=selectedPlan(cfg,plans),days=cfg?.push_days||180,epoch=cfg?.push_epoch||0;
  const mapped=Object.keys(roomMap(store,propertyId)).length;
  const report=cfg?.push_report?JSON.parse(cfg.push_report):null;
  if(report){
    // Legacy replies could include raw provider diagnostics. Do not echo them.
    report.errors=Array.isArray(report.errors)?report.errors.slice(0,10).map(reportError):[];
    if(report.epoch===undefined)delete report.problems;
    report.stale=!!report.stale||report.epoch!==epoch||report.from!==localDay(Date.now())||
      report.plan!==plan||report.days!==days||report.revision!==revisionOf(store,propertyId);
  }
  const ready=!!(mapped&&!cfg?.mapping_pending&&report?.dryRun&&!report.stale&&report.cells===mapped*days&&
    !report.skipped&&!report.problemCount&&!report.errors.length&&!report.failed);
  // Version zero includes legacy installations with an old "on" switch.
  // Keep the stored flag and receipts intact but never replay them on upgrade.
  const reviewRequired=cfg?.push_enabled===1&&epoch===0;
  return {configured:!!cfg,enabled:cfg?.push_enabled===1&&!reviewRequired,reviewRequired,plan,days,epoch,plans,mapped,
    mappingPending:!!cfg?.mapping_pending,ready,report};
}

export function saveNobedsPush(store,user,{propertyId,plan,days,enabled,expectedEpoch}={}){
  return store.transaction(()=>{
    const current=nobedsPushStatus(store,user,propertyId);
    if(!current.configured)throw new ServiceError(404,'not_configured');
    if(expectedEpoch!==undefined&&expectedEpoch!==current.epoch)throw new ServiceError(409,'nobeds_push_stale');
    if(plan!==undefined&&!current.plans.some(p=>p.code===plan))throw new ServiceError(400,'input');
    if(days!==undefined&&(!Number.isInteger(days)||days<7||days>365))throw new ServiceError(400,'input');
    if(enabled!==undefined&&typeof enabled!=='boolean')throw new ServiceError(400,'input');
    const edited=plan!==undefined&&plan!==current.plan||days!==undefined&&days!==current.days;
    if(enabled&&current.mappingPending)throw new ServiceError(409,'nobeds_map_pending');
    if(enabled&&!current.mapped)throw new ServiceError(409,'nobeds_map_required');
    if(enabled&&(edited||!current.ready))throw new ServiceError(409,'nobeds_trial_required');
    // A changed plan or range has not yet been reviewed. Do not carry over the old activation.
    const active=edited?false:enabled??current.enabled;
    const invalidate=edited||current.enabled&&!active||active&&current.epoch===0;
    store.db.prepare(`UPDATE nobeds_config SET push_plan=COALESCE(?,push_plan), push_days=?,
      push_enabled=?,push_epoch=push_epoch+? WHERE property_id=?`)
      .run(plan??(active?current.plan:null),days??current.days,active?1:0,invalidate?1:0,propertyId);
    return nobedsPushStatus(store,user,propertyId);
  });
}

// Only project fields supported by the existing availability adapter. A
// departure restriction can affect earlier arrivals. Keep the entire rental
// from reopening if a restriction cannot be represented. A known closure
// must still reach the channel even if another date cannot be published.
export function pushRows(state,propertyId,map,planCode,from,days,{previewClosures=true}={}){
  const rows=[],issues=[],problems=[],issueCounts={};
  let problemCount=0,closed=0;
  const problem=(code,nobedsRoomId,date)=>{
    issueCounts[code]=(issueCounts[code]||0)+1;
    problemCount++;
    if(issues.length<20){
      issues.push({code,...(nobedsRoomId?{nobedsRoomId}:{}),...(date?{date}:{})});
      problems.push([code,nobedsRoomId,date].filter(Boolean).join(':'));
    }
  };
  const entries=Object.entries(map);
  const result=()=>({rows,closed,skipped:days*entries.length-rows.length,issues,problems,problemCount,issueCounts});
  if(!entries.length){problem('map_missing');return result();}
  if(!plansOf(state,propertyId).some(p=>p.code===planCode)){problem('plan_missing');return result();}
  const terms=createChannelDayReader(state,propertyId,planCode,{previewClosures});
  const shared=channelInventoryConflicts(state,propertyId,map);
  const first=Date.parse(from+'T00:00:00Z');
  const availability=createChannelAvailabilityReader(state,propertyId,state.businessDate||from,map);
  for(const [key,roomTypeId] of entries){
    const id=Number(key);
    if(!Number.isSafeInteger(id)||id<1||String(id)!==key){problem('map_invalid');continue;}
    if(shared.has(key)){problem('shared_inventory',id);continue;}
    const selected=[];
    let unsupported=false;
    for(let i=0;i<days;i++){
      const date=ymd(first+i*DAY);
      let cell;
      try{cell=terms(roomTypeId,date);}
      catch(e){
        const code=({rate_missing:'price_missing',rate_plan:'plan_room_type',rate_meal_unavailable:'meal_unavailable',
          rate_parent:'rate_parent',policy_input:'policy_input'})[e.message]||'rate_input';
        problem(code,id,date);
        if(code==='price_missing')continue;
        unsupported=true;
        // A trial may still identify valid closures on subsequent dates.
        // Keep the live path strict and never return open rows from this rental.
        if(previewClosures&&(code==='meal_unavailable'||code==='rate_input'))continue;
        break;
      }
      if(cell.reason==='rate_meal_unavailable'){
        problem('meal_unavailable',id,date);
        unsupported=true;
      }
      for(const field of ['cta','ctd','maxStay'])if(cell[field]){problem(field,id,date);unsupported=true;}
      selected.push([date,cell]);
    }
    for(const [date,cell] of selected){
      if(unsupported&&cell.sale!=='closed')continue;
      let available=0;
      if(cell.sale==='closed')closed++;
      else try{
        const nights=cell.minStay||1;
        // A positive arrival also requires one continuous stay. Read beyond
        // the last output day for the required nights and departure boundary.
        const start=Date.parse(date+'T00:00:00Z');
        let open=true;
        for(let j=1;j<=nights;j++){
          const night=ymd(start+j*DAY);
          let rule;
          try{rule=terms(roomTypeId,night);}
          catch(e){
            if(j===nights&&e.message==='rate_missing')break;
            problem('stay_unverified',id,date);open=false;break;
          }
          if(j===nights){
            if(rule.ctd){if(night>ymd(first+(days-1)*DAY))problem('ctd',id,night);open=false;}
          }else if(rule.sale==='closed'){open=false;break;}
        }
        if(open){
          const count=availability(roomTypeId,date,nights);
          if(!Number.isSafeInteger(count)||count<0)throw Error('inventory');
          available=count;
        }
      }catch(e){problem(e.message==='shared_demand'?'shared_demand':'inventory_zero',id,date);}
      rows.push({nobedsRoomId:id,date,available,price:cell.amount/100,minStay:cell.minStay});
    }
  }
  return result();
}

// Only accept the two explicit acknowledgements exercised by the adapter.
// HTTP success alone does not establish acceptance of an individual row.
async function acknowledgement(res){
  if(!res.ok)return 'nobeds_push_'+res.status;
  const body=(await res.text()).trim();
  if(body==='ok')return null;
  let reply;
  try{reply=JSON.parse(body);}catch{return 'nobeds_push_unconfirmed';}
  const hasErrors=reply?.errors!=null&&(!Array.isArray(reply.errors)||reply.errors.length!==0);
  if(reply?.error||reply?.success===false||hasErrors)return 'nobeds_push_rejected';
  return reply?.success===true?null:'nobeds_push_unconfirmed';
}

const runningByStore=new WeakMap();
export async function runNobedsPush(store,propertyId,options={}){
  let running=runningByStore.get(store);
  if(!running){running=new Set();runningByStore.set(store,running);}
  if(running.has(propertyId))throw new ServiceError(409,'nobeds_push_busy');
  running.add(propertyId);
  try{return await pushSnapshot(store,propertyId,options);}
  finally{running.delete(propertyId);}
}

async function pushSnapshot(store,propertyId,{dryRun=false,fetchImpl=globalThis.fetch,now=Date.now(),concurrency=4,expectedEpoch}={}){
  const cfg=store.db.prepare('SELECT * FROM nobeds_config WHERE property_id=?').get(propertyId);
  const report={at:new Date(now).toISOString(),dryRun,cells:0,changed:0,pushed:0,failed:0,uncertain:0,notAttempted:0,
    sample:[],problems:[],errors:[],stale:false};
  if(!cfg)return {...report,errors:['not_configured']};
  if(expectedEpoch!==undefined&&cfg.push_epoch!==expectedEpoch)throw new ServiceError(409,'nobeds_push_stale');
  if(cfg.mapping_pending)return {...report,errors:['nobeds_map_pending']};
  const token=dryRun?null:nobedsToken(store,propertyId);
  if(!dryRun&&!token)return {...report,errors:['not_configured']};
  const record=store.db.prepare('SELECT revision,body FROM properties WHERE id=?').get(propertyId);
  const state=JSON.parse(record.body),map=roomMap(store,propertyId);
  const plan=selectedPlan(cfg,plansOf(state,propertyId)),days=cfg.push_days||180;
  const from=localDay(now),to=ymd(Date.parse(from+'T00:00:00Z')+(days-1)*DAY);
  const {rows,...coverage}=pushRows(state,propertyId,map,plan,from,days,{previewClosures:dryRun===true});
  Object.assign(report,coverage,{from,to,days,plan,cells:rows.length,revision:record.revision,epoch:cfg.push_epoch});
  const last=new Map(store.db.prepare('SELECT * FROM nobeds_push WHERE property_id=? AND push_epoch=? AND pending=0')
    .all(propertyId,cfg.push_epoch).map(r=>[r.nobeds_room_id+':'+r.date,r]));
  const changed=rows.filter(r=>{
    const old=last.get(r.nobedsRoomId+':'+r.date);
    return !old||old.available!==r.available||old.price!==r.price||old.min_stay!==r.minStay;
  });
  report.changed=changed.length;
  report.sample=changed.slice(0,10);
  if(!dryRun&&changed.length){
    // Do not hold a transaction across the network. Stop when the property,
    // mapping, account, plan or switch no longer matches the source snapshot.
    const guard=store.db.prepare(`SELECT 1 FROM nobeds_config c JOIN properties p ON p.id=c.property_id
      WHERE c.property_id=? AND p.revision=? AND c.push_epoch=? AND c.push_enabled=? AND c.sealed_token=?`);
    const current=()=>!!guard.get(propertyId,record.revision,cfg.push_epoch,cfg.push_enabled,cfg.sealed_token);
    const stale=()=>{if(!report.stale)report.errors.push('nobeds_push_stale');report.stale=true;};
    // Keep the last receipt, but it cannot suppress a retry if an intervening
    // write was rejected, timed out, or was in flight at process shutdown.
    const mark=store.db.prepare('UPDATE nobeds_push SET pending=1 WHERE property_id=? AND nobeds_room_id=? AND date=?');
    const save=store.db.prepare(`INSERT OR REPLACE INTO nobeds_push
      (property_id,nobeds_room_id,date,available,price,min_stay,pushed_at,push_epoch,pending) VALUES(?,?,?,?,?,?,?,?,0)`);
    let index=0;
    const worker=async()=>{
      while(index<changed.length&&!report.stale){
        if(!current()){stale();return;}
        const r=changed[index++];
        mark.run(propertyId,r.nobedsRoomId,r.date);
        let error;
        try{
          const res=await fetchImpl(new URL('https://api.nobeds.com/api/availability/'+encodeURIComponent(token)),{
            method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
            headers:{'Content-Type':'application/json',Accept:'application/json'},
            body:JSON.stringify({room_id:r.nobedsRoomId,date:r.date,available:r.available,price:r.price,min_stay:r.minStay})
          });
          error=await acknowledgement(res);
        }catch{error='nobeds_push_request';}
        if(!current()){report.uncertain++;stale();return;}
        if(error){
          report.failed++;
          if(report.errors.length<10)report.errors.push(reportError(error));
          continue;
        }
        save.run(propertyId,r.nobedsRoomId,r.date,r.available,r.price,r.minStay,report.at,cfg.push_epoch);
        report.pushed++;
      }
    };
    await Promise.all(Array.from({length:Math.max(1,Math.min(concurrency,changed.length))},worker));
    report.notAttempted=changed.length-index;
  }
  // A late reply from the preceding account must not replace a current report.
  store.db.prepare('UPDATE nobeds_config SET push_report=? WHERE property_id=? AND push_epoch=? AND sealed_token=?')
    .run(JSON.stringify(report),propertyId,cfg.push_epoch,cfg.sealed_token);
  return report;
}

export function startNobedsPush(store, { minutes = 5 } = {}) {
  let running = false;
  const tick = async () => {
    if (running) return; running = true;
    try { for (const { property_id } of store.db.prepare('SELECT property_id FROM nobeds_config WHERE push_enabled=1 AND push_epoch>0 AND mapping_pending=0').all()) {
      try { await runNobedsPush(store, property_id); } catch (e) { console.error('nobeds push', property_id, e?.message); }
    } } finally { running = false; }
  };
  const t = setInterval(tick, minutes * 60000); t.unref?.(); setTimeout(tick, 40000).unref?.();
  return t;
}
