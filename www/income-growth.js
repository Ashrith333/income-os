'use strict';
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomeGrowth=api;})(globalThis,()=>{
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 const bounded=(v,min,max,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v))?v:null;
 const pos=x=>bounded(x,0,100000000,true);
 const rate=(pay,cost,minutes,unpaid)=>pos(pay)===null||pos(cost)===null||bounded(minutes,1,1440)===null||bounded(unpaid,0,1440)===null?null:Math.round((pay-cost)*60/(minutes+unpaid));
 const ratio=(n,d)=>({numerator:n,denominator:d,value:d?n/d:null});
 const pct=(values,p)=>{const a=[...values].sort((x,y)=>x-y);return a.length?a[Math.max(0,Math.ceil(a.length*p)-1)]:null;};
 const SCOPES=Object.freeze({city:'Bengaluru',area:'Fictional south-zone',category:'Fictional technician role',time:'Weekday morning'});
 function syntheticEvidence(){
  const openings=Array.from({length:24},(_,i)=>({id:'fake-opening-'+i,eligible:true,source:i%2?'fictional-A':'fictional-B'}));
  const outcomes=Array.from({length:20},(_,i)=>{
    if(i>=12)return {id:'fake-worker-'+i,status:i===19?'unknown':'not-paid',source:i%2?'fictional-A':'fictional-B'};
    return {id:'fake-worker-'+i,status:'first-paid',source:i%2?'fictional-A':'fictional-B',daysToFirst:i%5+1,
      payPaise:30000+i*1500,operatingPaise:6000,workMinutes:60,unpaidMinutes:15};
  });
  return {kind:'reviewed-fictional-fixture',scope:{...SCOPES},asOf:'2026-12-22',reviewBy:'2027-01-05',method:'consecutive-eligible',biasReviewed:true,sponsoredOnly:false,openings,outcomes};
 }
 function growthEvidence(raw,scope,today){
  const reasons=[];
  if(raw?.kind!=='reviewed-fictional-fixture')return {status:'no-evidence',reasons:['No authorized, reviewed real completion and opening data.']};
  if(!validDate(today)||!validDate(raw.asOf)||!validDate(raw.reviewBy)||today<raw.asOf||today>=raw.reviewBy||Date.parse(today)-Date.parse(raw.asOf)>14*86400000)reasons.push('Stale or invalid evidence window');
  if(!scope||Object.keys(SCOPES).some(k=>scope[k]!==raw.scope?.[k]||scope[k]!==SCOPES[k]))reasons.push('Neighborhood, occupation or schedule scope mismatch');
  if(raw.method!=='consecutive-eligible'||raw.biasReviewed!==true||raw.sponsoredOnly!==false)reasons.push('Selection bias or sponsorship-only data not resolved');
  const distinct=(rows,limit)=>Array.isArray(rows)&&rows.length<=limit?[...new Map(rows.filter(x=>typeof x?.id==='string'&&/^fake-[a-z]+-\d+$/.test(x.id)).map(x=>[x.id,x])).values()]:[];
  const openings=distinct(raw.openings,500).filter(x=>x.eligible===true);
  const outcomes=distinct(raw.outcomes,500),known=outcomes.filter(x=>['first-paid','not-paid'].includes(x.status)),paid=known.filter(x=>x.status==='first-paid');
  const valid=paid.map(x=>({rate:rate(x.payPaise,x.operatingPaise,x.workMinutes,x.unpaidMinutes),days:bounded(x.daysToFirst,0,365,true)}));
  const rates=valid.filter(x=>x.rate!==null).map(x=>x.rate),days=valid.filter(x=>x.days!==null).map(x=>x.days);
  const groups=new Set(openings.map(x=>x.source).filter(x=>['fictional-A','fictional-B'].includes(x)));
  if(openings.length<20||outcomes.length<15||paid.length<10||groups.size<2)reasons.push('Insufficient distinct eligible openings or completed worker outcomes');
  if(known.length*5<outcomes.length*4||rates.length*5<paid.length*4||days.length*5<paid.length*4)reasons.push('Insufficient outcome, costs/time or first-payment coverage');
  if(reasons.length)return {status:'no-evidence',reasons:[...new Set(reasons)]};
  return {status:'fictional-qualified',scope:{...SCOPES},asOf:raw.asOf,reviewBy:raw.reviewBy,openings:openings.length,activation:ratio(paid.length,outcomes.length),
    outcomeCoverage:ratio(known.length,outcomes.length),rateCoverage:ratio(rates.length,paid.length),firstPaidTimeCoverage:ratio(days.length,paid.length),
    avgNetHourlyPaise:Math.round(rates.reduce((a,b)=>a+b,0)/rates.length),rates:{low:pct(rates,.25),base:pct(rates,.5),high:pct(rates,.75)},medianDaysToFirst:pct(days,.5)};
 }
 function payback(evidence,scope,today,assumptions){
  const ev=growthEvidence(evidence,scope,today);if(ev.status!=='fictional-qualified')return {status:'no-evidence',reasons:ev.reasons};
  const a=assumptions??{},required=['coursePaise','toolsPaise','examPaise','travelPaise','depositPaise','recurringPaise','baselineRatePaise'];
  const missing=required.filter(k=>pos(a[k])===null);
  for(const k of ['unpaidTrainingHours','newWorkHoursMonthly','displacedHoursMonthly'])if(bounded(a[k],0,k==='unpaidTrainingHours'?5000:496)===null)missing.push(k);
  if(!missing.length&&a.displacedHoursMonthly>a.newWorkHoursMonthly)missing.push('Displaced hours cannot exceed plan');
  if(a.monthlyCapacity!==undefined&&(bounded(a.monthlyCapacity,0,496)===null||a.newWorkHoursMonthly>a.monthlyCapacity))missing.push('Planned hours exceed profile schedule capacity');
  if(missing.length)return {status:'incomplete',missing};
  const cashCost=a.coursePaise+a.toolsPaise+a.examPaise+a.travelPaise,foregone=Math.round(a.baselineRatePaise*a.unpaidTrainingHours),investment=cashCost+foregone;
  const cases=Object.fromEntries(Object.entries(ev.rates).map(([name,r])=>{
    const benefit=Math.round(r*a.newWorkHoursMonthly-a.baselineRatePaise*a.displacedHoursMonthly-a.recurringPaise);
    return [name,{incrementalMonthlyPaise:benefit,paybackMonths:benefit>0?Math.ceil(investment/benefit*10)/10:null,positive:benefit>0}];
  }));
  return {status:'fictional-scenario-only',evidence:ev,investmentPaise:investment,cashNeededPaise:cashCost+a.depositPaise,foregonePaise:foregone,
    refundableDepositPaise:a.depositPaise,cases};
 }
 function sourceConcentration(rows,from,to){
  if(!validDate(from)||!validDate(to)||from>to)return null;
  const groups=new Map();for(const r of Array.isArray(rows)?rows:[]){
    if(r?.kind!=='Income'||!validDate(r.date)||r.date<from||r.date>to||typeof r.source!=='string'||!r.source.trim()||r.source.length>75||bounded(r.amount,.01,1000000)===null)continue;
    const k=r.source.trim().toLowerCase(),existing=groups.get(k)??{label:r.source.trim(),paise:0,jobs:0};existing.paise+=Math.round(r.amount*100);existing.jobs++;groups.set(k,existing);
  }
  const sources=[...groups.values()].sort((a,b)=>b.paise-a.paise||a.label.localeCompare(b.label)),total=sources.reduce((a,r)=>a+r.paise,0);
  return {totalPaise:total,sources:sources.map(r=>({...r,share:ratio(r.paise,total)})),topShare:sources.length?ratio(sources[0].paise,total):ratio(0,0),label:'Self-reported recorded gross earnings by source; no cost attribution or market inference.'};
 }
 function organicOptions(ranked){
  return (Array.isArray(ranked)?ranked:[]).filter(x=>x?.entry&&!x.entry.sponsored).sort((a,b)=>Number(a.stale)-Number(b.stale)||Number(b.entry.free)-Number(a.entry.free)||(b.score??0)-(a.score??0)||a.entry.id.localeCompare(b.entry.id));
 }
 return Object.freeze({SCOPES,syntheticEvidence,growthEvidence,payback,sourceConcentration,organicOptions});
});
