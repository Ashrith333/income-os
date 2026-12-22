// Synthetic-only persistent ingestion boundary. Never contacts any provider or publishes a job.
// One process writes a disposable state file. All caller data is inert and strictly normalized.
import {createHmac,createHash,timingSafeEqual,randomUUID} from 'node:crypto';
import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname,isAbsolute} from 'node:path';
const own=(o,k)=>Object.hasOwn(o,k);
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const token=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0&&v<8e15;
const day=86400000;
const cents=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const exact=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k))&&keys.every(k=>own(x,k));
const failure=(msg)=>{throw Error(msg)};
const digest=raw=>createHash('sha256').update(raw).digest('hex');
const sign=(secret,raw)=>createHmac('sha256',secret).update(raw).digest('hex');
export const fixtureSignature=sign;
function equalSignature(secret,raw,sig){
 return typeof sig==='string'&&/^[a-f0-9]{64}$/.test(sig)&&timingSafeEqual(Buffer.from(sign(secret,raw),'hex'),Buffer.from(sig,'hex'));
}
function validLink(link,host){
 if(!text(link,500))return false;
 try{const u=new URL(link);return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&!u.port&&u.origin==='https://'+host&&!u.hash;}
 catch{return false;}
}
const initial=()=>({version:1,sources:{},events:{},listings:{},applications:{},audit:[]});
const sourceState=(s,k)=>s.sources['source:'+k]??={enabled:false,cursor:null,attemptAt:null,successAt:null,failedAt:null,rate:[]};
function audit(s,now,source,action,record=null){s.audit.push({now,source,action,record});if(s.audit.length>5000)s.audit.splice(0,s.audit.length-5000);}
function normalizeEvent(e,source,cfg,now){
 if(!exact(e,['eventId','kind','recordId','at','payload'])||!token(e.eventId)||!token(e.recordId)||!time(e.at)||e.at>now+60000)failure('Invalid fixture event');
 const p=e.payload;let normalized;
 if(e.kind==='listing'||e.kind==='signup-path'){
   if(!exact(p,['title','workType','city','link','payPaise','payUnit','expiresAt','upfrontFeePaise'])||!text(p.title,120)||!text(p.city,80)||!['job','shift','training','platform'].includes(p.workType)||!validLink(p.link,cfg.host)||!time(p.expiresAt)||p.expiresAt<=e.at||p.expiresAt>e.at+90*day||!(p.payPaise===null||cents(p.payPaise))||!['unknown','hour','shift','month','task'].includes(p.payUnit)||!(p.upfrontFeePaise===null||cents(p.upfrontFeePaise)))failure('Invalid listing fixture');
   if(e.kind==='signup-path'&&(p.payPaise!==null||p.payUnit!=='unknown'))failure('Signup path must not promise income');
   normalized={title:p.title.trim(),workType:p.workType,city:p.city.trim(),link:p.link,payPaise:p.payPaise,payUnit:p.payUnit,expiresAt:p.expiresAt,upfrontFeePaise:p.upfrontFeePaise};
 }else if(e.kind==='application'){
   if(!exact(p,['listingId','status'])||!token(p.listingId)||!['submitted','pending','approved','rejected','withdrawn'].includes(p.status))failure('Invalid application fixture');
   normalized={listingId:p.listingId,status:p.status};
 }else if(e.kind==='withdraw-listing'){
   if(!exact(p,[]))failure('Invalid withdrawal');normalized={};
 }else failure('Unknown event kind');
 return {source,eventId:e.eventId,kind:e.kind,recordId:e.recordId,at:e.at,payload:normalized};
}
function applyEvent(state,event,now,hash){
 const id=event.source+':'+event.eventId;
 if(own(state.events,id)){
   if(state.events[id].hash!==hash)failure('Conflicting duplicate event');
   return 'duplicate';
 }
 const key=event.source+':'+event.recordId,isApplication=event.kind==='application';
 const table=isApplication?state.applications:state.listings,old=table[key];
 let outcome='applied';
 if(isApplication&&!own(state.listings,event.source+':'+event.payload.listingId))failure('Unknown same-source listing');
 if(isApplication&&state.listings[event.source+':'+event.payload.listingId].kind!=='listing')failure('Cannot apply to signup path');
 if(old&&event.at<=old.at)outcome='stale';
 else if(event.kind==='withdraw-listing'){
   table[key]={...old,source:event.source,recordId:event.recordId,at:event.at,kind:old?.kind??'listing',withdrawn:true,receivedAt:now,provenance:event.eventId};
 }else{
   if(old&&old.kind!==event.kind)failure('Record kind cannot change');
   table[key]={...event.payload,source:event.source,recordId:event.recordId,at:event.at,kind:event.kind,withdrawn:false,receivedAt:now,provenance:event.eventId,reviewStatus:'unreviewed-synthetic'};
 }
 state.events[id]={hash,kind:event.kind,recordId:event.recordId,at:event.at,outcome};
 audit(state,now,event.source,outcome,event.recordId);
 return outcome;
}
export async function openFixtureFeed({mode,file,sources}){
 if(mode!=='disposable-local' || !isAbsolute(file)||!Array.isArray(sources)||!sources.length)failure('Disposable fixture mode required');
 const cfg=new Map();
 for(const c of sources){
  if(!token(c.id)||typeof c.host!=='string'||!/^[a-z0-9.-]+[.]invalid$/.test(c.host)||typeof c.secret!=='string'||c.secret.length<32||!Number.isInteger(c.ratePerMinute)||c.ratePerMinute<1||c.ratePerMinute>100||!Number.isInteger(c.ttlMs)||c.ttlMs<1000||c.ttlMs>30*day||!Number.isInteger(c.refreshMs)||c.refreshMs<1000||c.refreshMs>day||cfg.has(c.id))failure('Invalid synthetic source config');
  cfg.set(c.id,{...c});
 }
 let state;
 try{state=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state=initial();}
 if(!obj(state)||state.version!==1||!['sources','events','listings','applications'].every(k=>obj(state[k]))||!Array.isArray(state.audit))failure('Invalid fixture state');
 let chain=Promise.resolve();
 const execute=fn=>{
  const run=chain.then(async()=>{
   const next=structuredClone(state),res=fn(next);
   await mkdir(dirname(file),{recursive:true});
   const tmp=file+'.'+randomUUID()+'.tmp';
   await writeFile(tmp,JSON.stringify(next),{mode:0o600,flag:'wx'});
   await rename(tmp,file);state=next;return res;
  });
  chain=run.catch(()=>{});return run;
 };
 const known=k=>cfg.get(k)??failure('Source not approved');
 const checkTime=now=>{if(!time(now))failure('Invalid clock');};
 function limit(s,now,c){
  if(!s.enabled)failure('Source disabled');
  if(s.attemptAt!==null&&now<s.attemptAt)failure('Stale clock');
  s.rate=s.rate.filter(t=>t>now-60000&&t<=now);
  if(s.rate.length>=c.ratePerMinute)failure('Source rate limit');
  s.rate.push(now);s.attemptAt=now;
 }
 function parse(source,raw,sig){
  const c=known(source);
  if(typeof raw!=='string'||Buffer.byteLength(raw)>131072||!equalSignature(c.secret,raw,sig))failure('Invalid fixture signature or size');
  let data;try{data=JSON.parse(raw);}catch{failure('Invalid fixture JSON');}return {c,data};
 }
 return Object.freeze({
  async setEnabled(source,enabled,now){
   known(source);checkTime(now);if(typeof enabled!=='boolean')failure('Invalid enable flag');
   return execute(s=>{const st=sourceState(s,source);st.enabled=enabled;audit(s,now,source,enabled?'enabled':'disabled');return true;});
  },
  async webhook(source,raw,sig,now){
   checkTime(now);const {c,data}=parse(source,raw,sig);const event=normalizeEvent(data,source,c,now),hash=digest(JSON.stringify(event));
   return execute(s=>{
    const st=sourceState(s,source);if(!st.enabled)failure('Source disabled');
    const old=s.events[source+':'+event.eventId];if(old){if(old.hash!==hash)failure('Conflicting duplicate event');return 'duplicate';}
    limit(st,now,c);const outcome=applyEvent(s,event,now,hash);st.successAt=now;st.failedAt=null;return outcome;
   });
  },
  async refresh(source,raw,sig,now){
   checkTime(now);const {c,data}=parse(source,raw,sig);
   if(!exact(data,['cursor','nextCursor','events'])||!(data.cursor===null||token(data.cursor))||!(data.nextCursor===null||token(data.nextCursor))||!Array.isArray(data.events)||data.events.length>100)failure('Invalid cursor batch');
   const events=data.events.map(e=>normalizeEvent(e,source,c,now));const batchId='batch:'+source+':'+digest(raw);
   return execute(s=>{
    const st=sourceState(s,source);if(!st.enabled)failure('Source disabled');
    if(own(s.events,batchId))return {duplicate:true,cursor:st.cursor};
    if(st.cursor!==data.cursor)failure('Cursor mismatch; replay exact batch or resume current checkpoint');
    limit(st,now,c);
    for(const ev of events)applyEvent(s,ev,now,digest(JSON.stringify(ev)));
    st.cursor=data.nextCursor;st.successAt=now;st.failedAt=null;s.events[batchId]={hash:digest(raw),kind:'refresh',at:now};audit(s,now,source,'refresh');
    return {duplicate:false,cursor:st.cursor};
   });
  },
  async failRefresh(source,now){
   const c=known(source);checkTime(now);
   return execute(s=>{const st=sourceState(s,source);limit(st,now,c);st.failedAt=now;audit(s,now,source,'refresh-failed');return true;});
  },
  scheduled(now){checkTime(now);return [...cfg].flatMap(([id,c])=>{const st=state.sources['source:'+id];return st?.enabled&&(st.attemptAt===null||now-st.attemptAt>=c.refreshMs)?[{source:id,cursor:st.cursor}]:[];});},
  visible(now){
   checkTime(now);const rows=Object.values(state.listings).filter(r=>{
    const c=cfg.get(r.source),st=state.sources['source:'+r.source];
    return c&&st?.enabled&&!r.withdrawn&&r.expiresAt>now&&r.receivedAt+c.ttlMs>now;
   });
   return {jobs:rows.filter(r=>r.kind==='listing').map(r=>structuredClone(r)),signupPaths:rows.filter(r=>r.kind==='signup-path').map(r=>structuredClone(r)),live:false};
  },
  history(){return structuredClone(state);}
 });
}
