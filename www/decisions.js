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
  // Absolute timestamps in milliseconds. The decision deadline limits when B
  // can still be chosen. Its pickup window independently limits arrival.
  function pairWindow(p){
    const base={autoAccept:false,showAction:false,countSecondFare:false};
    const reject=reason=>({...base,suggestion:'reject',reason});
    const needs=reason=>({...base,suggestion:'needs_details',reason});
    if(p.status==='historical_only')return {...base,suggestion:'context_only',reason:'History is not a booking'};
    if(['withdrawn','cancelled'].includes(p.status))return reject('Second offer withdrawn');
    if(p.compatible===false)return reject('The second job is incompatible');
    if(p.compatible!==true)return needs('Check vehicle, energy, capacity and source rules');
    if(!['scheduled_available','instant','confirmed'].includes(p.status))return needs('Check second offer status');
    const confirmed=p.status==='confirmed'&&p.confirmedByWorker===true;
    if(p.status==='confirmed'&&!confirmed)return needs('Confirm the booking in the original app first');
    if(![p.pickupEarliest,p.pickupLatest,p.drop].every(t=>valid(t,1,8e15))||
       ![p.connectorMin,p.unloadMin,p.bufferMin].every(t=>valid(t,0,1440)))return needs('Complete both pickup times and all travel times');
    const free=p.drop+p.unloadMin*minutes;
    if(!confirmed){
      if(!valid(p.offerExpiry,1,8e15)||!valid(p.decisionAt,1,8e15))return needs('Check the decision deadline');
      if(p.decisionSafe!==true||p.decisionAt<free)return needs('Recheck after drop-off when stationary');
      if(p.decisionAt>=p.offerExpiry)return reject('Expires before a safe decision');
      if(p.status==='instant')return needs('Recheck instant offers at drop-off');
    }
    const ready=(confirmed?free:p.decisionAt)+(p.connectorMin+p.bufferMin)*minutes;
    const pickup=Math.max(ready,p.pickupEarliest);
    if(p.pickupEarliest>p.pickupLatest)return reject('Invalid pickup window');
    if(pickup>p.pickupLatest)return {...reject('Too late for the next pickup'),ready};
    return {...base,ready,pickup,waitAfterBufferMin:(pickup-ready)/minutes,
      countSecondFare:true,suggestion:confirmed?'confirmed':'conditional'};
  }
  function pairValue({startA,endB,netAPaise,netBBeforeConnectorPaise,unaccountedConnectorPaise}){
    if(!valid(startA,1,8e15)||!valid(endB,startA+1,8e15)||!valid(netAPaise,-1e10,1e10)||
       !valid(netBBeforeConnectorPaise,-1e10,1e10)||!valid(unaccountedConnectorPaise,0,1e10))return null;
    const netPaise=netAPaise+netBBeforeConnectorPaise-unaccountedConnectorPaise;
    const elapsed=(endB-startA)/minutes;
    return {netPaise,minutes:elapsed,rate:60*netPaise/elapsed,postToLedger:false};
  }
  function link(p){
    const window=pairWindow(p);
    const stop=(reason,suggestion='reject')=>({suggestion,reason,autoAccept:false,showAction:false,countSecondFare:false});
    if(!window.countSecondFare)return window;
    if(!valid(p.startA,1,p.drop-1)||!valid(p.durationB,1,1440)||!valid(p.connectorMetres,0,1e7))
      return stop('Check trip duration and empty distance','needs_details');
    if(p.rangeMetres!=null){
      if(!valid(p.rangeMetres,0,1e7)||![p.distanceA,p.distanceB].every(n=>valid(n,0,1e7)))
        return stop('Add both trip distances to check remaining range','needs_details');
      if(p.distanceA+p.distanceB+p.connectorMetres>p.rangeMetres)return stop('Not enough remaining range');
    }
    const endB=window.pickup+p.durationB*minutes;
    if(p.appointment!=null&&(!valid(p.onwardMin,0,1440)||!valid(p.anchorBufferMin,0,1440)))
      return stop('Add travel time after B','needs_details');
    const free=endB+(p.appointment==null?0:p.onwardMin*minutes);
    if(p.appointment!=null&&free+p.anchorBufferMin*minutes>p.appointment)return stop('Conflicts with next appointment');
    if(p.endShift!=null&&free>p.endShift)return stop('Finishes after shift end');
    const value=pairValue({...p,endB:free});
    if(!value)return stop('Check both net amounts and extra travel cost','needs_details');
    const better=value.netPaise>p.netAPaise&&value.netPaise>0&&value.rate>p.singleRate&&
      (p.floor==null||value.rate>=p.floor);
    return {...window,...value,better,endB};
  }
  function widgetSnapshot(row,group,mode,active,now,deadline){
    if(group!=='timed'||mode!=='available'||active||!row?.recommend||row.o?.demo||
        !valid(now,1,8e15)||!valid(deadline,now+1,8e15)||!valid(row.recordedAt,1,now)||
        !valid(row.pickup,0,1440)||!Number.isFinite(row.rate)||row.rate<=0||row.rate>1e8)return null;
    const provider=typeof row.o?.platform==='string'?row.o.platform.trim():'';
    if(!provider||provider.length>48||[...provider].some(ch=>ch.charCodeAt(0)<32))return null;
    const reviewUntil=Math.min(deadline,now+5*minutes,row.recordedAt+5*minutes);
    if(reviewUntil<=now)return null;
    return {provider,ratePaise:Math.round(row.rate),pickupMin:row.pickup,recordedAt:row.recordedAt,reviewUntil,explicitReview:true};
  }
  return Object.freeze({compare,history,policy,pairWindow,pairValue,link,widgetSnapshot});
});
