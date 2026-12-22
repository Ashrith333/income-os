'use strict';
((root, build)=>{
  const engine=build();
  if(typeof module==='object'&&module.exports)module.exports=engine;
  else root.IncomeOfferEvents=engine;
})(globalThis,()=>{
  // No third-party integrations are active. An app cannot turn typed text into a live event.
  const allowedSources=['manual','paste','share','demo','replay'];
  const fields=['payPaise','remainingCostPaise','pickupMin','workMin','unpaidMin'];
  const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
  const key=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v)?v:null;
  const cleaned=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():null;
  const instant=v=>integer(v,0,8640000000000000);
  function normalize(raw,source){
    if(!raw||typeof raw!=='object'||!allowedSources.includes(source))return null;
    const candidateId=key(raw.candidateId),revision=integer(raw.revision,1,1e9);
    const eventTime=instant(raw.eventTime),expiresAt=instant(raw.expiresAt);
    if(candidateId===null||revision===null||eventTime===null||!['upsert','withdraw'].includes(raw.kind))return null;
    const meta={source,candidateId,revision,eventTime,kind:raw.kind};
    if(raw.kind==='withdraw')return meta;
    if(raw.expiresAt!=null&&(expiresAt===null||expiresAt<=eventTime))return null;
    const numeric={};
    for(const f of fields)numeric[f]=integer(raw[f],f==='workMin'?1:0,f.endsWith('Paise')?1e9:100000);
    return {
      ...meta,...numeric,...(raw.allowTripOnly===true&&source!=='replay'?{allowTripOnly:true}:{}),expiry:expiresAt,provider:cleaned(raw.provider,60),destination:cleaned(raw.destination,80),
      category:['passenger','delivery','cargo','service'].includes(raw.category)?raw.category:null,
      pickupMeters:integer(raw.pickupMeters,0,10000000),workMeters:integer(raw.workMeters,0,10000000),
      payBasis:['worker-payout','before-fees'].includes(raw.payBasis)?raw.payBasis:null,
      eligibility:['eligible','ineligible'].includes(raw.eligibility)?raw.eligibility:'unknown',
      certainty:['replay','demo'].includes(source)?'fictional':'self-reported'
    };
  }
  // Only explicitly labelled fields. Unrecognised content is never returned.
  function parseShared(text){
    if(typeof text!=='string'||text.length>2000)return {};
    const fields=new Map([
      ['platform','platform'],['fare','gross'],['cost','cost'],['pickup','pickup'],['work','duration'],
      ['wait','wait'],['destination','destination'],['work type','category'],['pay basis','payBasis']
    ]);
    const result={},seen=new Set();
    for(const line of text.split(/\r?\n/)){
      const at=line.indexOf(':');
      if(at<1)continue;
      const field=fields.get(line.slice(0,at).trim().toLowerCase());
      if(!field)continue;
      if(seen.has(field)){delete result[field];continue;}
      seen.add(field);
      const value=line.slice(at+1).trim();
      if(['gross','cost'].includes(field)){
        if(/^(?:₹\s*)?\d+(?:\.\d{1,2})?$/.test(value)){
          const v=Number(value.replace(/^₹\s*/,''));if(v<=100000)result[field]=v;
        }
      }else if(['pickup','duration','wait'].includes(field)){
        // A currency, distance or ambiguous fractional time must not become minutes.
        // A plain integer follows the explicit field label; optional min/minutes is accepted.
        if(/^\d+(?:\s*min(?:ute)?s?)?$/i.test(value)){
          const v=Number(value.replace(/\s*min(?:ute)?s?$/i,''));if(v<=100000&&!(field==='duration'&&v<1))result[field]=v;
        }
      }else if(field==='category'){
        if(['passenger','cargo','delivery','service'].includes(value.toLowerCase()))result[field]=value.toLowerCase();
      }else if(field==='payBasis'){
        if(['before-fees','worker-payout'].includes(value.toLowerCase()))result[field]=value.toLowerCase();
      }else if(cleaned(value,field==='platform'?60:80))result[field]=value;
    }
    return result;
  }
  function createBook(){
    const known=new Map();
    function ingest(raw,source){
      const next=normalize(raw,source);
      if(!next)return {status:'invalid'};
      const id=next.source+':'+next.candidateId,old=known.get(id);
      if(old&&next.revision<old.event.revision)return {status:'out-of-order'};
      if(old&&next.revision===old.event.revision){
        if(next.kind==='withdraw'&&old.event.kind!=='withdraw'){
          known.set(id,{event:next,conflict:false});
          return {status:'applied'};
        }
        if(old.event.kind==='withdraw'&&next.kind!=='withdraw')return {status:'out-of-order'};
        if(JSON.stringify(old.event)===JSON.stringify(next))return {status:'duplicate'};
        old.conflict=true;
        return {status:'conflict'};
      }
      // A later version from this candidate wins, including a withdrawal for an unseen candidate.
      known.set(id,{event:next,conflict:false});
      return {status:'applied'};
    }
    function snapshot(now){
      const rankable=[],needsDetails=[];
      if(instant(now)===null)return {rankable,needsDetails};
      for(const {event,conflict} of known.values()){
        if(event.kind==='withdraw'||event.eventTime>now||(event.expiry!==null&&event.expiry<=now))continue;
        if(event.eligibility==='ineligible')continue;
        const missing=fields.filter(f=>event[f]===null);
        if(event.payBasis===null)missing.push('payBasis');
        if(event.provider===null)missing.push('provider');
        // Manual snapshots can be estimates without a deadline, never actionable live offers.
        if(event.source==='replay'&&event.expiry===null)missing.push('expiry');
        if(conflict)missing.push('conflicting revision');
        if(event.allowTripOnly&&missing.length===1&&missing[0]==='unpaidMin')missing.pop();
        if(missing.length)needsDetails.push({event:{...event},missing});
        else rankable.push({...event});
      }
      return {rankable,needsDetails};
    }
    return Object.freeze({ingest,snapshot});
  }
  return Object.freeze({normalize,parseShared,createBook});
});
