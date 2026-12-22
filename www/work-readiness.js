'use strict';
((root,build)=>{
  const engine=build();
  if(typeof module==='object'&&module.exports)module.exports=engine;
  else root.IncomeWorkReadiness=engine;
})(globalThis,()=>{
  // Readiness is the worker's preparation, not evidence of a vacancy.
  const statuses=['ready','needs-signup','needs-document','needs-resource','needs-training','unavailable','unknown'];
  function assess(path,worker){
    if(!path||!worker||!path.evidence||path.evidence.current!==true)return {status:'unknown',missing:['Current opportunity requirements not verified']};
    if(path.evidence.intake==='closed')return {status:'unavailable',missing:['Intake closed']};
    const missing=[],unknown=[];
    const groups=new Set();
    const check=(known,pass,group,label)=>{
      if(!known)unknown.push(label);else if(!pass){groups.add(group);missing.push(label);}
    };
    if(path.assets?.length)check(worker.asset!=null,path.assets.includes(worker.asset),'needs-resource','Compatible vehicle or equipment');
    for(const item of path.resources??[])check(Object.hasOwn(worker.resources??{},item),worker.resources?.[item]===true,'needs-resource',item);
    for(const d of path.documents??[])check(Object.hasOwn(worker.documents??{},d),worker.documents?.[d]===true,'needs-document',d);
    for(const skill of path.skills??[])check(Array.isArray(worker.skills),worker.skills?.includes(skill),'needs-training',skill);
    if(path.provider)check(Object.hasOwn(worker.registrations??{},path.provider),
      worker.registrations?.[path.provider]==='approved','needs-signup','Approved registration');
    if(Number.isFinite(path.minHours))check(Number.isFinite(worker.hours),worker.hours>=path.minHours,'needs-resource','Required available hours');
    if(Number.isFinite(path.upfrontCost)&&path.upfrontCost>0)check(Number.isFinite(worker.budget),worker.budget>=path.upfrontCost,'needs-resource','Upfront budget');
    if(path.cities?.length)check(typeof worker.city==='string'&&worker.city.length>0,path.cities.includes(worker.city),'unavailable','Covered location');
    const status=['unavailable','needs-resource','needs-document','needs-training','needs-signup'].find(s=>groups.has(s))??(unknown.length?'unknown':'ready');
    return {status,missing,unknown,intake:path.evidence.intake==='open'?'reported open':'unknown',cost:path.upfrontCost??null,activation:path.activation??null,payout:path.payout??null};
  }
  // A path describes preparation for a published signup/search route, never a live vacancy.
  const checked='2026-12-22';
  const evidence={current:true,intake:'unknown',checked};
  const paths=[
    {id:'uber-owner',title:'Uber · commercial car owner-driver',category:'Flexible rides',provider:'uber-cab',assets:['Car'],
      documents:['Driving licence','Vehicle registration','Vehicle insurance','Vehicle permit'],evidence,
      url:'https://www.uber.com/in/en/drive/requirements/',context:'Owner-drivers need the listed documents; vehicle rules and sign-up checks vary by city.'},
    {id:'uber-partner',title:'Uber · drive a partner’s vehicle',category:'No owned vehicle',provider:'uber-fleet',
      documents:['Driving licence'],evidence,url:'https://www.uber.com/in/en/drive/requirements/',
      context:'The provider lists a route for drivers using a partner-owned vehicle. Finding a fleet, available vehicle and local approval remain unverified.'},
    {id:'uc-ac',title:'Urban Company · AC service and repair',category:'Local service / training',provider:'uc-ac',
      skills:['AC service training'],evidence,url:'https://www.urbancompany.com/blog/setting-up-service-partners-for-success-upskilling-at-urban-company',
      next:'https://partner.urbancompany.com/',context:'Specialized onboarding training is described. Current training, tool, fee, city and intake terms need confirmation.'},
    {id:'swiggy-bike',title:'Swiggy · motorbike delivery',category:'Flexible delivery',provider:'swiggy',
      assets:['Two-wheeler'],documents:['Government ID (Aadhaar or voter ID)','PAN','Driving licence','Bank details available'],evidence,
      url:'https://ride.swiggy.com/',costDisplay:'About ₹1,500 onboarding fee; city-specific instalments after onboarding',
      activation:'Provider advertises onboarding within 24 hours; local approval not confirmed',
      payout:'Weekly bank transfer schedule; first transfer date unknown',
      context:'Partner delivery route. Documents can be submitted later per the provider, but approval and local work are not confirmed.'},
    {id:'swiggy-cycle',title:'Swiggy · bicycle delivery',category:'Flexible delivery',provider:'swiggy',assets:['Bicycle'],
      documents:['Government ID (Aadhaar or voter ID)','PAN','Bank details available'],evidence,
      url:'https://ride.swiggy.com/',costDisplay:'About ₹1,500 onboarding fee; city-specific instalments after onboarding',
      activation:'Provider advertises onboarding within 24 hours; local approval not confirmed',
      payout:'Weekly bank transfer schedule; first transfer date unknown',
      context:'The provider says a driving licence is not required for cycle delivery. Confirm route availability and exact terms.'},
    {id:'swiggy-rent',title:'Swiggy · explore rented cycle delivery',category:'No owned vehicle',provider:'swiggy',
      resources:['Rental bicycle arranged'],documents:['Government ID (Aadhaar or voter ID)','PAN','Bank details available'],evidence,
      url:'https://ride.swiggy.com/',costDisplay:'About ₹1,500 onboarding fee; rental cost/deposit unknown',
      activation:'Provider advertises onboarding within 24 hours; rental and local approval unverified',
      payout:'Weekly bank transfer schedule; first transfer date unknown',
      context:'Swiggy describes rental options and possible vendor introductions. Confirm a usable bicycle and rental agreement directly before treating it as a resource.'},
    {id:'porter-bike',title:'Porter · two-wheeler goods delivery',category:'Flexible goods delivery',provider:'porter',
      assets:['Two-wheeler'],documents:['Driving licence','Vehicle registration','Vehicle insurance','Government ID (Aadhaar or voter ID)','Bank details available'],evidence,
      url:'https://porter.in/partners',costDisplay:'Published registration fee ₹0; equipment and ongoing costs not established',
      activation:'Document verification and trial order described; activation time unknown',
      payout:'Provider describes weekly payouts; first transfer date unknown',
      context:'Partner FAQ describes bike and scooter attachment. Confirm city, required documents and verification with the provider.'},
    {id:'namma',title:'Namma Yatri · auto or cab',category:'Flexible passenger rides',provider:'namma',
      assets:['Passenger auto','Car'],documents:['Provider KYC completed'],evidence,
      url:'https://www.nammayatri.in/about/',costDisplay:'Driver plan fees vary; check current plan',
      context:'The provider describes driver KYC for auto and cab. Check vehicle eligibility, city and applicable subscription directly.',
      next:'https://nammayatri.in/plans/'},
    {id:'ncs',title:'National Career Service · job search',category:'Fixed shifts / no owned vehicle',provider:'ncs',
      evidence,upfrontCost:0,costScope:'NCS search and application services only',url:'https://ncs.gov.in/',
      context:'Government job-search and career resources. Each employer sets its own eligibility, location, hours and payment terms.'}
  ];
  function evaluatePath(path,worker,now=Date.now()){
    const stamp=Date.parse(path.evidence?.checked+'T00:00:00+05:30');
    const fresh=Number.isFinite(stamp)&&Number.isFinite(now)&&now>=stamp&&now-stamp<=90*86400000;
    return assess({...path,evidence:{...path.evidence,current:!!path.evidence.current&&fresh}},worker);
  }
  // Pure, worker-entered rental scenario math. A deposit binds cash but is
  // not a recurring work expense. This does not establish any rental offer.
  function rentalScenario(raw){
    const keys=['jobs','payPerJobPaise','costPerJobPaise','dailyRentPaise','displacedIncomePaise','refundableDepositPaise'];
    const missing=keys.filter(k=>!Number.isSafeInteger(raw?.[k])||raw[k]<0||raw[k]>(k==='jobs'?1000:100000000));
    if(missing.length)return {status:'needs-details',missing};
    const contribution=raw.payPerJobPaise-raw.costPerJobPaise;
    const fixed=raw.dailyRentPaise+raw.displacedIncomePaise;
    const extraNetPaise=raw.jobs*contribution-fixed;
    const breakEvenJobs=contribution>0?Math.ceil(fixed/contribution):fixed===0&&contribution===0?0:null;
    const cashNeededStartPaise=raw.refundableDepositPaise+raw.dailyRentPaise;
    return {status:'scenario-only',extraNetPaise,breakEvenJobs,cashNeededStartPaise,
      contributionPaise:contribution,depositExpensePaise:0,
      guidance:extraNetPaise<=0?'Do not pay for the upgrade on these assumptions.':'Positive illustrative scenario only; validate actual cost, work availability and eligibility before paying.'};
  }
  function rentalDetails(raw={}){
    const whole=(k,max)=>Number.isSafeInteger(raw[k])&&raw[k]>=0&&raw[k]<=max;
    const required=['extraMinutes','minutesPerJob','chargeMinutes','downMinutes','metersPerJob','fixedOperatingPaise','upfrontFeePaise','exitFeePaise','plannedDays'];
    const missing=required.filter(k=>!whole(k,['fixedOperatingPaise','upfrontFeePaise','exitFeePaise'].includes(k)?100000000:k==='metersPerJob'?10000000:k==='plannedDays'?365:1440));
    if(raw.minutesPerJob===0)missing.push('minutesPerJob');
    if(raw.metersPerJob===0)missing.push('metersPerJob');
    if(raw.plannedDays===0)missing.push('plannedDays');
    if(!['limited','unlimited'].includes(raw.distanceBasis))missing.push('distanceBasis');
    if(raw.distanceBasis==='limited'&&!whole('distanceLimitMetres',100000000))missing.push('distanceLimitMetres');
    const canTime=['extraMinutes','minutesPerJob','chargeMinutes','downMinutes'].every(k=>!missing.includes(k)),
      timeCap=canTime?Math.max(0,Math.floor((raw.extraMinutes-raw.chargeMinutes-raw.downMinutes)/raw.minutesPerJob)):null;
    const canDistance=raw.distanceBasis==='limited'&&!missing.includes('distanceLimitMetres')&&!missing.includes('metersPerJob');
    const distanceCap=canDistance?Math.floor(raw.distanceLimitMetres/raw.metersPerJob):null;
    const caps=[timeCap,distanceCap].filter(v=>v!==null);
    const feeKnown=['fixedOperatingPaise','upfrontFeePaise','exitFeePaise','plannedDays'].every(k=>!missing.includes(k));
    const dailyExtras=feeKnown?raw.fixedOperatingPaise+Math.ceil((raw.upfrontFeePaise+raw.exitFeePaise)/raw.plannedDays):null;
    return {missing:[...new Set(missing)],capJobs:caps.length?Math.min(...caps):null,timeCap,distanceCap,dailyExtras,
      extraUpfrontPaise:feeKnown?raw.upfrontFeePaise+raw.fixedOperatingPaise:null,exitFeePaise:feeKnown?raw.exitFeePaise:null};
  }
  function detailedRental(raw,details){
    const requestedJobs=raw.jobs;
    const jobs=Number.isSafeInteger(requestedJobs)&&details.capJobs!==null?Math.min(requestedJobs,details.capJobs):requestedJobs;
    const dailyRentPaise=Number.isSafeInteger(raw.dailyRentPaise)&&details.dailyExtras!==null?raw.dailyRentPaise+details.dailyExtras:raw.dailyRentPaise;
    const result=rentalScenario({...raw,jobs,dailyRentPaise});
    if(result.status!=='scenario-only')return result;
    return {...result,requestedJobs,jobs,capacityKnown:details.missing.length===0,
      cashNeededStartPaise:details.extraUpfrontPaise===null?result.cashNeededStartPaise:raw.refundableDepositPaise+raw.dailyRentPaise+details.extraUpfrontPaise,
      unenteredCosts:details.dailyExtras===null,exitFeePaise:details.exitFeePaise,
      guidance:result.extraNetPaise<=0?'Do not pay for the upgrade on these assumptions.':details.missing.length?'Incomplete illustration — do not pay until missing costs and limits are confirmed.':result.guidance};
  }
  function rentalGate(raw={}){
    const missing=[],unknown=[];
    if(raw.requiresLicence===true){
      if(raw.licence==='missing')missing.push('Required licence');
      else if(raw.licence!=='verified')unknown.push('Required licence verification');
    }else if(raw.requiresLicence!==false)unknown.push('Licence requirement');
    for(const [key,label] of [['assetAvailableForRent','Current stock'],['workUseVerified','Commercial work-use permission'],['insuranceVerified','Insurance for work use'],['platformCompatible','Platform and vehicle compatibility'],['termsVerified','Full rental and deposit terms']]){
      if(raw[key]===false)missing.push(label);else if(raw[key]!==true)unknown.push(label);
    }
    return {showPaidRentalAsReady:!missing.length&&!unknown.length,showLicencePath:raw.requiresLicence===true&&raw.licence!=='verified',missing,unknown};
  }
  function rentalScenarios(raw={}){
    return Object.fromEntries(['low','base','high'].map(k=>[k,rentalScenario(raw[k])]));
  }
  return Object.freeze({assess,evaluatePath,rentalScenario,rentalScenarios,rentalDetails,detailedRental,rentalGate,paths:Object.freeze(paths),statuses:Object.freeze(statuses)});
});
