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
  const RENTAL_REVIEWED='2026-12-22', RENTAL_REVIEW_BY='2027-01-21';
  const rentalEntry=x=>Object.freeze({city:'Bengaluru',stock:'indicative',checked:RENTAL_REVIEWED,reviewBy:RENTAL_REVIEW_BY,
    workUse:'advertised',licence:'unknown',sponsored:false,fee:null,deposit:null,refund:null,range:null,period:null,
    inventoryAt:null,inventoryUntil:null,localTermsVerified:false,reviewedStock:false,...x});
  // Read-only public-source paths, not owner-approved stock, quote or booking.
  // Keep all price/deposit/availability values null until specific verified offer.
  const rentalDirectory=Object.freeze([
    rentalEntry({id:'yulu-dex',name:'Yulu DeX',asset:'Delivery EV',platforms:['Swiggy','Zomato','Zepto'],area:'Bengaluru service advertised; local zone/stock unknown',
      services:'Provider describes flexible rental packs and battery swaps; current inclusions, actual range and costs unknown.',
      sources:['https://www.yulu.bike/blogposts/faqs-about-the-yulu-dex/','https://www.yulu.bike/blogposts/explore-delivery-logistics-in-bengaluru-mumbai-and-delhi-with-yulu-dex-delivery-bike','https://newsroom.yulu.bike/assets/pdf/2023-april-3-yulu-zomato-press_release.pdf','https://newsroom.yulu.bike/assets/pdf/yulu_zepto_partnership.pdf','https://www.swiggy.com/corporate/press-release/swiggy-joins-deliver-e-coalition-to-accelerate-shift-towards-zero-emission-deliveries/'],
      help:'https://www.yulu.bike/',terms:'Confirm exact model and licence, deposit/refund, usage, range, insurance, swap fees and exit terms in official app/support.'}),
    rentalEntry({id:'bounce-daily',name:'Bounce Daily',asset:'Delivery EV',platforms:['Swiggy','Instamart'],area:'Bengaluru deployment announced in August 2025; local stock not verified.',
      services:'2025 Swiggy announcement describes Bounce-managed maintenance and flexible rental; exact current inclusions unknown.',
      sources:['https://www.swiggy.com/corporate/press-release/swiggy-and-bounce-join-forces-to-accelerate-ev-adoption-among-delivery-partners/'],
      help:'https://ride.swiggy.com/',terms:'Confirm current rider plan, licence/insurance, refund, deposit, range, swap and exit terms through official partner support.'}),
    rentalEntry({id:'zypp-ev',name:'Zypp Electric',asset:'Delivery EV',platforms:['Swiggy'],area:'Provider lists a Bengaluru office; local vehicle stock and delivery assignment unknown.',
      services:'Official rental and partnership routes exist; no current rider-specific pricing or included service verified.',
      sources:['https://zypp.app/zypp-rental','https://zypp.app/contact','https://www.swiggy.com/corporate/press-release/swiggy-joins-deliver-e-coalition-to-accelerate-shift-towards-zero-emission-deliveries/'],
      help:'https://zypp.app/contact',terms:'Check model-specific licence, commercial authorization, compatible platform and complete rental/deposit/refund/exit terms.'}),
    rentalEntry({id:'swiggy-vendor',name:'Swiggy onboarding rental route',asset:'Bike / e-bike / cycle',platforms:['Swiggy'],area:'Provider describes vendor referral possibility; neighborhood inventory unknown.',
      services:'Onboarding FAQ describes bike/e-bike/cycle rental options. No named local vendor or current quote verified.',
      sources:['https://ride.swiggy.com/'],help:'https://ride.swiggy.com/',
      terms:'Provider may help locate a vendor; separately confirm exact vehicle permissions, licence, insurance, costs and refund terms.'}),
    rentalEntry({id:'royal-brothers',name:'Royal Brothers',asset:'General bike rental',platforms:[],workUse:'unknown',area:'Bengaluru catalog advertised; delivery/commercial use and stock unverified.',
      services:'General city rental, not a confirmed delivery rental. No platform compatibility verified.',
      sources:['https://www.royalbrothers.com/bangalore/bike-rentals','https://www.royalbrothers.com/terms-and-conditions'],help:'https://www.royalbrothers.com/reach',
      terms:'Do not rent for gig work unless commercial use, insurance, contract and platform permission are confirmed.'})
  ]);
  const rentalDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?Date.parse(s+'T00:00:00+05:30'):NaN;
  function rentalDirectoryMatch(entry,worker={},now=Date.now()){
    if(!entry||!Array.isArray(entry.sources)||!entry.sources.length||entry.sources.some(x=>!/^https:\/\//.test(x))||
      !Number.isFinite(now)||!(rentalDate(entry.checked)<=now&&now<rentalDate(entry.reviewBy)))return {status:'stale',show:false,reasons:['Catalog evidence expired or invalid']};
    if(entry.city!=='Bengaluru'||!['Bengaluru','Bangalore'].includes(worker.city??'Bengaluru'))return {status:'outside',show:false,reasons:['Outside catalog scope']};
    const verified=entry.stock==='verified'&&entry.reviewedStock===true&&Number.isSafeInteger(entry.availableCount)&&entry.availableCount>0&&
      Number.isSafeInteger(entry.inventoryAt)&&Number.isSafeInteger(entry.inventoryUntil)&&entry.inventoryAt<=now&&now<entry.inventoryUntil&&
      entry.inventoryUntil<=entry.inventoryAt+86400000;
    if(entry.stock==='verified'&&!verified)return {status:'stale',show:false,reasons:['Stock review missing or expired']};
    if(entry.stock==='unavailable')return {status:'unavailable',show:false,reasons:['No stock']};
    const reasons=[];
    if(!verified)reasons.push('Inventory not verified');
    if(entry.workUse!=='verified')reasons.push('Commercial work-use not independently verified for this model');
    if(entry.licence!=='verified-exempt'&&worker.licence!=='verified')reasons.push(worker.licence==='missing'?'Required licence missing':'Licence class/requirement not confirmed');
    if(!entry.localTermsVerified||[entry.fee,entry.deposit,entry.refund,entry.range,entry.period].some(v=>v===null||v===undefined||v===''))reasons.push('Exact local fees, deposit, refund, range or term missing');
    if(!worker.platform||!entry.platforms?.includes(worker.platform)||entry.platformCompatibility!=='verified')reasons.push('Platform compatibility not verified for worker');
    if(worker.insurance!=='verified')reasons.push('Work-use insurance not verified');
    return {show:true,stock:verified?'verified':'indicative',status:reasons.length?'check':'ready',reasons,licencePath:entry.licence!=='verified-exempt'&&worker.licence!=='verified',purchaseAllowed:false};
  }
  function rankRentalDirectory(entries,worker={},now=Date.now()){
    const rows=entries.map(entry=>({entry,result:rentalDirectoryMatch(entry,worker,now)})).filter(row=>row.result.show);
    const rank=(a,b)=>Number(b.result.status==='ready')-Number(a.result.status==='ready')||Number(b.result.stock==='verified')-Number(a.result.stock==='verified')||a.entry.name.localeCompare(b.entry.name)||a.entry.id.localeCompare(b.entry.id);
    return {organic:rows.filter(r=>!r.entry.sponsored).sort(rank),sponsored:rows.filter(r=>r.entry.sponsored===true).sort(rank)};
  }
  function rentalScenarios(raw={}){
    return Object.fromEntries(['low','base','high'].map(k=>[k,rentalScenario(raw[k])]));
  }
  return Object.freeze({assess,evaluatePath,rentalScenario,rentalScenarios,rentalDetails,detailedRental,rentalGate,rentalDirectory,rentalDirectoryMatch,rankRentalDirectory,paths:Object.freeze(paths),statuses:Object.freeze(statuses)});
});
