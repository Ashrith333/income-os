'use strict';
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomePilotMeasurement=api;})(globalThis,()=>{
  const VERSION=1;
  const EVENTS=['offer-added','offer-usable-estimate','outcome-completed','outcome-reviewed','document-check','statement-match','local-support-review','error-native','error-file','error-storage'];
  const DEVICES=['browser-manual','android-unvalidated'];
  const SUPPORT=['none','needs-review','reviewed-locally'];
  const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
  const num=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max?x:null;
  const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=10000?x:0;
  const empty=()=>({version:VERSION,enabled:false,fixture:false,support:'none',days:[]});
  function clean(raw,today){
    const state=empty();if(!raw||raw.version!==VERSION||!date(today))return state;
    state.enabled=raw.enabled===true;state.fixture=raw.fixture===true;
    state.support=SUPPORT.includes(raw.support)?raw.support:'none';
    if(!state.enabled||!Array.isArray(raw.days))return state;
    const earliest=new Date(Date.parse(today+'T00:00:00Z')-29*86400000).toISOString().slice(0,10),seen=new Set();
    for(const r of raw.days.slice(-60)){
      if(!date(r?.date)||r.date<earliest||r.date>today||!DEVICES.includes(r.device))continue;
      const id=r.date+'|'+r.device;if(seen.has(id))continue;seen.add(id);
      const counts=Object.fromEntries(EVENTS.map(k=>[k,count(r.counts?.[k])]));
      if(Object.values(counts).some(Boolean))state.days.push({date:r.date,device:r.device,counts});
    }
    return state;
  }
  function control(raw,action,value,today,confirmed){
    const state=clean(raw,today);if(confirmed!==true)return state;
    if(action==='consent'&&typeof value==='boolean'){state.enabled=value;if(!value)state.days=[];}
    if(action==='fixture'&&typeof value==='boolean')state.fixture=value;
    if(action==='support'&&SUPPORT.includes(value))state.support=value;
    if(action==='erase'){state.days=[];state.enabled=false;}
    return state;
  }
  function record(raw,event,device,today){
    const state=clean(raw,today);
    if(!state.enabled||!EVENTS.includes(event)||!DEVICES.includes(device)||!date(today))return {recorded:false,state};
    let r=state.days.find(x=>x.date===today&&x.device===device);
    if(!r){r={date:today,device,counts:Object.fromEntries(EVENTS.map(k=>[k,0]))};state.days.push(r);}
    r.counts[event]=Math.min(r.counts[event]+1,10000);
    return {recorded:true,state};
  }
  function localReport(raw,today,from,to){
    const state=clean(raw,today);if(!date(from)||!date(to)||from>to||to>today)return null;
    const rows=state.enabled?state.days.filter(r=>r.date>=from&&r.date<=to):[];
    return {schema:VERSION,kind:'local-optional-usage-counts-only',window:{from,to,zone:'Asia/Kolkata'},consentCurrentlyEnabled:state.enabled,
      byDevice:DEVICES.map(device=>({device,daysObserved:rows.filter(x=>x.device===device).length,counts:Object.fromEntries(EVENTS.map(k=>[k,rows.filter(x=>x.device===device).reduce((a,r)=>a+r.counts[k],0)]))})),
      note:'Explicit local actions, not real provider offer coverage or causal outcomes. No server transfer. Supported hardware is not inferred.'};
  }
  const ratio=(n,d)=>({numerator:n,denominator:d,value:d?Math.round(n*10000/d)/10000:null});
  const median=xs=>{if(!xs.length)return null;const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
  const rounded=x=>x===null?null:Math.round(x*100)/100;
  const avg=xs=>xs.length?rounded(xs.reduce((a,b)=>a+b,0)/xs.length):null;
  const p95=xs=>xs.length?[...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*.95)-1]:null;
  // Fixed fabricated observations only. No file-format import or real-source adapter.
  // All grouping labels and reference IDs are synthetic and never exported.
  function fixture(){
    return {
      offers:[
        {id:'o1',source:'fixture-A',version:'1',day:'2026-12-20',device:'supported-fixture',window:'w1',seen:true,usable:true,criticalCorrect:true,seenSec:0,expirySec:60,decisionSec:6},
        {id:'o1',source:'fixture-A',version:'1',day:'2026-12-20',device:'supported-fixture',window:'w1',seen:true,usable:true,criticalCorrect:true,seenSec:0,expirySec:60,decisionSec:6},
        {id:'o2',source:'fixture-B',version:'1',day:'2026-12-20',device:'supported-fixture',window:'w1',seen:true,usable:true,criticalCorrect:true,seenSec:8,expirySec:40,decisionSec:9},
        {id:'o3',source:'fixture-A',version:'2',day:'2026-12-20',device:'unsupported-fixture',window:'w2',seen:false,usable:false,criticalCorrect:null,miss:'not-visible'},
        {id:'o4',source:'fixture-B',version:'1',day:'2026-12-20',device:'supported-fixture',window:'w3',seen:true,usable:false,criticalCorrect:null,miss:'missing-field'},
        {id:'o5',source:'fixture-A',version:'1',day:'2026-12-21',device:'supported-fixture',window:'w4',seen:true,usable:true,criticalCorrect:false,seenSec:0,expirySec:15,decisionSec:12},
        {id:'o6',source:'fixture-B',version:'2',day:'2026-12-21',device:'unsupported-fixture',window:'w5',seen:true,usable:false,criticalCorrect:null,miss:'missing-field'},
        {id:'o7',source:'fixture-B',version:'1',day:'2026-12-21',device:'supported-fixture',window:'w6',seen:true,usable:true,criticalCorrect:true,seenSec:0,expirySec:20,decisionSec:3}],
      waits:[{day:'2026-12-20',predicted:8,actual:10},{day:'2026-12-20',predicted:null,actual:12},{day:'2026-12-21',predicted:15,actual:11},{day:'2026-12-21',predicted:5,actual:null}],
      chains:[{day:'2026-12-20',feasible:true,actionable:true,confirmed:true,completed:true,late:false,connectorPaise:2000,wait:3},
        {day:'2026-12-20',feasible:true,actionable:false,confirmed:false,completed:false,late:false,connectorPaise:null,wait:null},
        {day:'2026-12-21',feasible:false,actionable:false,confirmed:false,completed:false,late:false,connectorPaise:null,wait:null},
        {day:'2026-12-21',feasible:true,actionable:true,confirmed:true,completed:true,late:true,connectorPaise:3000,wait:5},
        {day:'2026-12-21',feasible:false,actionable:false,confirmed:false,completed:false,late:false,connectorPaise:null,wait:null}],
      shifts:[
        {day:'2026-12-20',worker:'a',pair:'a',arm:'baseline',online:[[0,240],[60,300]],breaks:[[120,150]],gross:120000,cost:30000,fee:10000,jobs:8,empty:32,wait:30,cancels:1,late:0,safety:0},
        {day:'2026-12-21',worker:'a',pair:'a',arm:'assisted',online:[[0,240],[60,300]],breaks:[[120,150]],gross:130000,cost:30000,fee:10000,jobs:8,empty:25,wait:24,cancels:0,late:0,safety:0},
        {day:'2026-12-20',worker:'b',pair:'b',arm:'baseline',online:[[0,300]],breaks:[],gross:120000,cost:20000,fee:10000,jobs:7,empty:20,wait:22,cancels:0,late:0,safety:0},
        {day:'2026-12-21',worker:'b',pair:'b',arm:'assisted',online:[[0,300]],breaks:[],gross:110000,cost:20000,fee:10000,jobs:7,empty:22,wait:28,cancels:1,late:1,safety:1},
        {day:'2026-12-20',worker:'c',pair:'c',arm:'baseline',online:[[0,180]],breaks:[],gross:70000,cost:null,fee:5000,jobs:4,empty:null,wait:null,cancels:0,late:0,safety:0},
        {day:'2026-12-21',worker:'c',pair:'c',arm:'assisted',online:[[0,180]],breaks:[],gross:80000,cost:10000,fee:5000,jobs:5,empty:10,wait:12,cancels:0,late:0,safety:0}],
      pathways:[{day:'2026-12-20',baseline:true,qualified:true,approved:true,firstPaid:true,qualifyDays:2,repeat:true},
        {day:'2026-12-20',baseline:false,qualified:false,approved:false,firstPaid:false,qualifyDays:null,repeat:false},
        {day:'2026-12-21',baseline:false,qualified:true,approved:true,firstPaid:false,qualifyDays:1,repeat:false}],
      operations:[{day:'2026-12-20',kind:'complaint'},{day:'2026-12-21',kind:'takedown'}]
    };
  }
  function unionMinutes(online,breaks){
    const mark=new Uint8Array(1440);
    const paint=(rows,value)=>{for(const [start,end] of rows){if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>1440||end<=start)throw Error('invalid synthetic window');mark.fill(value,start,end);}};
    paint(online,1);paint(breaks,0);return mark.reduce((a,b)=>a+b,0);
  }
  function fixtureReport(from,to){
    if(!date(from)||!date(to)||from>to)return null;
    const f=fixture(),inside=x=>x.day>=from&&x.day<=to;
    const offers=[...new Map(f.offers.filter(inside).map(x=>[x.id,x])).values()];
    const offerMetrics=all=>{
      const seen=all.filter(x=>x.seen),usable=seen.filter(x=>x.usable),audited=usable.filter(x=>typeof x.criticalCorrect==='boolean'),times=usable.filter(x=>Number.isFinite(x.decisionSec)),remain=times.map(x=>x.expirySec-x.seenSec-x.decisionSec);
      return {seen:ratio(seen.length,all.length),usable:ratio(usable.length,seen.length),criticalCorrect:ratio(audited.filter(x=>x.criticalCorrect).length,audited.length),
        decisionP95Seconds:p95(times.map(x=>x.decisionSec)),decisionTimingCoverage:ratio(times.length,usable.length),remainingAtDecisionMedianSeconds:rounded(median(remain)),
        misses:{notVisible:all.filter(x=>x.miss==='not-visible').length,missingField:all.filter(x=>x.miss==='missing-field').length}};
    };
    const cohorts=['supported-fixture','unsupported-fixture'].map(device=>({device,...offerMetrics(offers.filter(x=>x.device===device))}));
    const sources=['fixture-A','fixture-B'].flatMap(source=>['1','2'].map(version=>({source,version,...offerMetrics(offers.filter(x=>x.source===source&&x.version===version))})));
    const windows=new Map();for(const o of offers){if(!windows.has(o.window))windows.set(o.window,[]);windows.get(o.window).push(o);}
    const overlap=[...windows.values()].filter(xs=>xs.some((a,i)=>a.seen&&a.usable&&xs.slice(i+1).some(b=>b.seen&&b.usable&&Math.max(a.seenSec,b.seenSec)<Math.min(a.expirySec,b.expirySec))));
    const waits=f.waits.filter(inside),pairedWait=waits.filter(x=>x.predicted!==null&&x.actual!==null);
    const chain=f.chains.filter(inside),follow=chain.filter(x=>x.completed);
    const shifts=f.shifts.filter(inside).map(x=>({...x,minutes:unionMinutes(x.online,x.breaks),net:x.cost===null||x.fee===null?null:x.gross-x.cost-x.fee}));
    const group=arm=>{const xs=shifts.filter(x=>x.arm===arm),complete=xs.filter(x=>x.net!==null&&x.minutes>0),empty=xs.filter(x=>x.empty!==null&&x.jobs>0),wait=xs.filter(x=>x.wait!==null);
      return {shiftCount:xs.length,costCoverage:ratio(complete.length,xs.length),medianNetPaise:rounded(median(complete.map(x=>x.net))),medianNetPaisePerOnlineHour:rounded(median(complete.map(x=>x.net*60/x.minutes))),medianOnlineMinutes:median(xs.map(x=>x.minutes)),
      emptyKmPerPaidJob:{sumEmptyKm:empty.reduce((a,x)=>a+x.empty,0),paidJobs:empty.reduce((a,x)=>a+x.jobs,0),coverage:ratio(empty.length,xs.length),value:empty.length?rounded(empty.reduce((a,x)=>a+x.empty,0)/empty.reduce((a,x)=>a+x.jobs,0)):null},waitMinutesAverage:avg(wait.map(x=>x.wait)),waitCoverage:ratio(wait.length,xs.length),cancellations:xs.reduce((a,x)=>a+x.cancels,0),late:xs.reduce((a,x)=>a+x.late,0),distractionReports:xs.reduce((a,x)=>a+x.safety,0)};};
    const pairs=new Map();for(const x of shifts){if(!pairs.has(x.pair))pairs.set(x.pair,{});pairs.get(x.pair)[x.arm]=x;}
    const changes=[];
    for(const x of pairs.values()){const a=x.baseline,b=x.assisted;if(!a||!b||a.worker!==b.worker||a.net===null||b.net===null||a.net<=0||!a.minutes||!b.minutes)continue;changes.push({ratePercent:(b.net/b.minutes/(a.net/a.minutes)-1)*100,net:b.net-a.net,minutes:b.minutes-a.minutes});}
    const paths=f.pathways.filter(inside),qualified=paths.filter(x=>x.qualified),paid=paths.filter(x=>x.firstPaid),op=f.operations.filter(inside);
    return {schema:VERSION,kind:'fabricated-pilot-fixture-not-real-outcomes',window:{from,to,zone:'Asia/Kolkata'},offers:{uniqueReferenceOffers:offers.length,byDevice:cohorts,byFictionalSourceVersion:sources,concurrentEligibleWindows:ratio(overlap.length,windows.size)},
      wait:{coverage:ratio(pairedWait.length,waits.length),meanAbsoluteErrorMinutes:avg(pairedWait.map(x=>Math.abs(x.predicted-x.actual)))},
      chaining:{firstCompleted:chain.length,feasiblePer100:ratio(chain.filter(x=>x.feasible).length,chain.length),actionable:ratio(chain.filter(x=>x.actionable).length,chain.length),confirmed:ratio(chain.filter(x=>x.confirmed).length,chain.length),followups:ratio(follow.length,chain.length),lateAmongFollowups:ratio(follow.filter(x=>x.late).length,follow.length),meanConnectorCostPaise:avg(follow.filter(x=>x.connectorPaise!==null).map(x=>x.connectorPaise)),meanConnectorWaitMinutes:avg(follow.filter(x=>x.wait!==null).map(x=>x.wait))},
      outcomes:{baseline:group('baseline'),assisted:group('assisted'),comparablePairCoverage:ratio(changes.length,pairs.size),medianRateChangePercent:rounded(median(changes.map(x=>x.ratePercent))),medianNetChangePaise:rounded(median(changes.map(x=>x.net))),medianMinutesChange:median(changes.map(x=>x.minutes)),worseOff:ratio(changes.filter(x=>x.ratePercent<0).length,changes.length),rateChangeRangePercent:changes.length?[rounded(Math.min(...changes.map(x=>x.ratePercent))),rounded(Math.max(...changes.map(x=>x.ratePercent)))]:null},
      longerTerm:{cohortWithBaseline:paths.filter(x=>x.baseline).length,firstEarners:paths.filter(x=>!x.baseline).length,qualified:ratio(qualified.length,paths.length),approved:ratio(paths.filter(x=>x.approved).length,paths.length),firstPayment:ratio(paid.length,paths.length),timeToQualifyMeanDays:avg(qualified.filter(x=>x.qualifyDays!==null).map(x=>x.qualifyDays)),repeatUse:ratio(paths.filter(x=>x.repeat).length,paths.length),takedowns:op.filter(x=>x.kind==='takedown').length,complaints:op.filter(x=>x.kind==='complaint').length,thirtyDayIncomeChange:'not measured',incomeAfterAssetCosts:'not measured',retainedRental:'not measured',refunds:'not measured',weeklyActiveValue:'not measured',willingnessToPay:'not measured'},
      definitions:{ratio:'Numerator / denominator; value is fraction, null if denominator zero. Chaining per 100 = fraction × 100.',offerCoverage:'Unique reference events; seen/reference, usable/seen, audited correctness/usable audited. Windows group unique observations with overlapping usable valid intervals.',net:'Actual gross minus operating costs and allocated daily fee; missing cost excluded. Online minutes union less breaks, idle included.',paired:'Same fabricated worker/comparable pair; median within-pair relative net/hour change, missing pairs excluded.',limits:'Fabricated observations only; no real source precision, safety, income lift, commercial willingness or activation claim.'}};
  }
  return Object.freeze({VERSION,EVENTS,DEVICES,SUPPORT,clean,control,record,localReport,fixtureReport,unionMinutes});
});
