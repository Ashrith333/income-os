'use strict';
((root,make)=>{
  const rules=make();
  if(typeof module==='object'&&module.exports)module.exports=rules;
  else root.IncomeDecisions=rules;
})(globalThis,()=>{
  const minutes=60000,day=1440*minutes;
  const valid=(x,min=0,max=100000)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
  const zone=s=>typeof s==='string'?s.trim().toLocaleLowerCase('en-IN').replace(/\s+/g,' '):'';
  function bucket(t){
    const local=new Date(t+330*minutes);
    return [local.toISOString().slice(0,10),[0,6].includes(local.getUTCDay()),Math.floor(local.getUTCHours()/2)];
  }
  function history(query,rows,now){
    const empty={wait:null,count:0,days:0,censored:0};
    if(!query||!zone(query.area)||!query.job||!query.vehicle||!valid(query.when,1,8e15)||!valid(now,1,8e15))return empty;
    const [,dayType,hour]=bucket(query.when);
    const seen=new Set(),days=new Set(),samples=[];
    let censored=0,first=Infinity,last=0;
    for(const r of rows){
      if(!r||zone(r.area)!==zone(query.area)||r.vehicle!==query.vehicle||r.job!==query.job||
        !valid(r.when,now-60*day,now)||seen.has(r.when))continue;
      const [date,weekend,block]=bucket(r.when);
      if(weekend!==dayType||block!==hour)continue;
      seen.add(r.when);
      if(r.minutes===null){censored++;continue}
      if(!valid(r.minutes,0,1440)||r.when+r.minutes*minutes>now)continue;
      days.add(date);first=Math.min(first,r.when);last=Math.max(last,r.when);samples.push(r.minutes);
    }
    const count=samples.length;
    samples.sort((a,b)=>a-b);
    const wait=count>=5&&days.size>=3?(samples[Math.floor((count-1)/2)]+samples[Math.floor(count/2)])/2:null;
    return {wait,count,days:days.size,censored,first:count?first:null,last:count?last:null};
  }
  function compare(input,useWait=true,floorPaise=null){
    const rows=input.filter(x=>Number.isSafeInteger(x.netPaise)&&Number.isFinite(x.tripMin)&&x.tripMin>0);
    const include=useWait&&rows.every(x=>Number.isFinite(x.waitMin)&&x.waitMin>=0);
    return rows.map(row=>{
      const duration=row.tripMin+(include?row.waitMin:0),rate=row.netPaise*60/duration;
      const floor=floorPaise==null?'unset':rate>=floorPaise?'above_floor':'below_floor';
      return {...row,rate,duration,include,floor,recommend:row.netPaise>0&&floor!=='below_floor'};
    }).sort((a,b)=>b.rate-a.rate||a.tripMin-b.tripMin||a.pickup-b.pickup||
      (b.recordedAt??0)-(a.recordedAt??0)||String(a.id).localeCompare(String(b.id)));
  }
  function policy(record){
    if(!record)return {allowed:false,reason:'Not selected for your current role'};
    if(record.registration!=='approved')return {allowed:false,reason:'Registration not approved'};
    if(record.online!=='online')return {allowed:false,reason:record.online==='offline'?'Marked offline':'Online status unknown'};
    return {allowed:true};
  }
  return Object.freeze({compare,history,policy});
});
