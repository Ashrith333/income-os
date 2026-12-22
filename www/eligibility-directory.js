'use strict';
((root,make)=>{const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomeDirectory=api;})(globalThis,()=>{
  const TYPES=['onboarding','vacancy','shift','service_call','remote_task','training'];
  const labels=Object.freeze({onboarding:'Provider onboarding',vacancy:'Vacancy search',shift:'Shift search',service_call:'Service-work guide',remote_task:'Remote-work search',training:'Training'});
  const CHECKED='2026-12-22',EXPIRES='2027-01-21';
  const transport='https://parivahan.gov.in/';
  const licenceSource='https://parivahan.gov.in/sites/default/files/DownloadForm/cmvr/FORM-2.pdf';
  const motorLaw='https://staging.parivahan.gov.in/delhitrafficpolice/sites/default/files/uploads/2020/Mvact2019.pdf';
  const driverChecks=['Driving licence','Vehicle registration','Vehicle insurance','Licence class confirmed','Commercial use covered','Local permit confirmed','Provider role approved'];
  const allChecks=[...driverChecks,'Government ID (Aadhaar or voter ID)','PAN','Bank details available','Provider KYC completed','Rental vehicle commercially permitted','Rental vehicle arranged','Required training completed'];
  const docChecks=['Government ID (Aadhaar or voter ID)','PAN','Bank details available'];
  const bikeChecks=[...driverChecks,...docChecks];
  const rentalChecks=[...bikeChecks,'Rental vehicle commercially permitted','Rental vehicle arranged'];
  const commonMotor={licence:'Match the vehicle class and permitted use with the licensing authority; exact local class not established here.',
    permit:'Confirm whether the specific vehicle and use require a permit and that its conditions are met.',
    commercial:'Do not infer commercial permission from ownership, a private licence, or a rental. Confirm insurer, owner, transport authority and provider terms.',
    deposits:null,fees:null,kit:null,training:null,age:null,payUnit:'Per completed ride or delivery, subject to provider terms',payout:null};
  const source=(url,scope)=>({url,scope});
  function makeRecord(x){
    return {licence:null,permit:null,commercial:null,deposits:null,fees:null,kit:null,training:null,age:null,payUnit:null,payout:null,...(x.motor?commonMotor:{}),city:'Bengaluru',localCoverage:'unverified',intake:'unknown',checked:CHECKED,expires:EXPIRES,requirementsComplete:false,
      kind:'onboarding',action:'Read official requirements; confirm Bengaluru intake before taking action.',role:null,vehicle:null,
      ...x,
      sources:[...x.sources,...(x.motor?[source(licenceSource,'Official licence class form; does not verify your eligibility'),source(motorLaw,'Official Act compilation; current/local applicability must be confirmed'),source(transport,'Official transport services')]:[])]};
  }
  // All are public information routes, never a confirmed shift, vacancy, slot, referral or vehicle.
  const records=[
    makeRecord({id:'uber-car',provider:'Uber',role:'Cab',vehicle:'Car',motor:true,localCoverage:'service-advertised',required:driverChecks,
      licence:commonMotor.licence,permit:commonMotor.permit,terms:'Provider owner-driver guide lists licence, registration, insurance, permit and commercial car; local requirements vary.',
      sources:[source('https://www.uber.com/in/en/drive/requirements/','India driver guide'),source('https://www.uber.com/in/en/e/drive/bangalore-north-karnataka-in/','Bangalore North opportunity page, not intake confirmation')]}),
    makeRecord({id:'uber-fleet',provider:'Uber',role:'Cab',vehicle:'Partner-owned car',motor:true,localCoverage:'service-advertised',required:[...driverChecks,'Rental vehicle commercially permitted'],
      terms:'Provider describes driving a partner-owned vehicle; vehicle availability, charges, employment terms and local checks unverified.',
      commercial:'Partner ownership does not replace a valid matching licence, appropriate vehicle papers or permission for commercial use.',
      sources:[source('https://www.uber.com/in/en/drive/requirements/','India driver guide'),source('https://www.uber.com/in/en/e/drive/bangalore-north-karnataka-in/','Bangalore North service context')]}),
    makeRecord({id:'ola-auto',provider:'Ola',role:'Auto',vehicle:'Passenger auto',motor:true,required:[...driverChecks,'Government ID (Aadhaar or voter ID)'],
      terms:'Published auto bidding terms list papers, applicable authority and legal operation; software subscription may be charged. Current Bengaluru offer and terms not confirmed.',
      fees:'Subscription fee may apply; current amount unknown.',payUnit:'Fare agreed for a completed ride per published model',payout:'Published auto terms describe driver collecting payment; current method to confirm.',
      sources:[source('https://blog.olacabs.com/driver-partner-bidding-model-tc-auto/','Ola auto model terms'),source('https://play.google.com/store/apps/details?id=com.olacabs.oladriver','Publisher driver app listing')]}),
    makeRecord({id:'ola-cab',provider:'Ola',role:'Cab',vehicle:'Car',motor:true,required:driverChecks,
      terms:'Publisher lists driver registration. Exact Bengaluru cab category, local vehicle age, prices and current required papers not independently established.',
      sources:[source('https://play.google.com/store/apps/details?id=com.olacabs.oladriver','Ola publisher registration listing')]}),
    makeRecord({id:'rapido-auto',provider:'Rapido',role:'Auto',vehicle:'Passenger auto',motor:true,required:driverChecks,
      terms:'Auto/cab captain terms describe platform registration and driver-provided rides, subject to law and approval. Confirm role-specific fees, vehicle conditions and current Bengaluru intake.',
      sources:[source('https://www.rapido.bike/CaptainTerms','Auto and Cab captain terms section'),source('https://www.rapido.bike/become-a-captain','General captain page; role-specific requirements may differ')]}),
    makeRecord({id:'rapido-cab',provider:'Rapido',role:'Cab',vehicle:'Car',motor:true,required:driverChecks,
      terms:'Auto/cab terms are a registration route, not evidence of available passenger work in the city.',
      sources:[source('https://www.rapido.bike/CaptainTerms','Auto and Cab captain terms')]}),
    makeRecord({id:'rapido-bike',provider:'Rapido',role:'Delivery',vehicle:'Two-wheeler',motor:true,required:bikeChecks,fees:'General captain page advertises free joining; parcel-specific terms and other costs unknown.',
      terms:'Bike terms include package services. Passenger bike-taxi legal eligibility and Bengaluru intake not established; this guide is parcel-only.',
      action:'Review parcel onboarding. Do not assume authorization for paid passenger rides or rented bikes.',
      sources:[source('https://www.rapido.bike/CaptainTerms','Bike captain terms'),source('https://www.rapido.bike/become-a-captain','General captain signup and papers')]}),
    makeRecord({id:'namma-auto',provider:'Namma Yatri',role:'Auto',vehicle:'Passenger auto',motor:true,localCoverage:'service-advertised',required:[...driverChecks,'Provider KYC completed'],
      terms:'Provider describes KYC for drivers; plan information describes daily plan choices. Current auto tariff, age, local papers and intake unknown.',
      fees:'Driver plan pricing to confirm.',sources:[source('https://www.nammayatri.in/about/','Provider KYC information'),source('https://nammayatri.in/plans/','Driver plans and Bengaluru context')]}),
    makeRecord({id:'namma-cab',provider:'Namma Yatri',role:'Cab',vehicle:'Car',motor:true,localCoverage:'service-advertised',required:[...driverChecks,'Provider KYC completed'],
      terms:'Provider publishes cab and auto driver plan information. Confirm cab-specific pricing, vehicle rules and intake.',
      fees:'Plan pricing to confirm.',sources:[source('https://www.nammayatri.in/about/','Provider information'),source('https://nammayatri.in/plans/','Driver plans')]}),
    makeRecord({id:'swiggy-bike',provider:'Swiggy',role:'Delivery',vehicle:'Two-wheeler',motor:true,required:bikeChecks,
      terms:'Publisher lists ID, PAN, licence (motor vehicle) and bank details; city-specific onboarding and costs remain to be verified.',
      fees:'Provider advertises about ₹1,500, city dependent and deducted in instalments.',kit:'Bag and T-shirt described; precise charges unknown.',
      training:null,payUnit:'Per completed delivery',payout:'Weekly bank transfer advertised; first transfer date unknown.',
      sources:[source('https://ride.swiggy.com/','Official partner FAQ')]}),
    makeRecord({id:'swiggy-cycle',provider:'Swiggy',role:'Delivery',vehicle:'Bicycle',required:docChecks,licence:'Provider states a driving licence is not required for cycle deliveries; confirm actual vehicle classification.',permit:'Not established for this route.',
      terms:'Cycle delivery option described; location and supplies to confirm.',fees:'About ₹1,500 provider-advertised onboarding fee, city dependent.',kit:'Bag and shirt described.',payUnit:'Per completed delivery',payout:'Weekly bank transfer advertised.',
      sources:[source('https://ride.swiggy.com/','Official partner FAQ')]}),
    makeRecord({id:'swiggy-rental',provider:'Swiggy',role:'Delivery',vehicle:'Rented motorbike/EV',motor:true,required:rentalChecks,
      terms:'Provider mentions rental vendors. No rental, deposit, type approval or commercial permission established. A rented vehicle cannot satisfy a missing licence or insurance.',
      fees:'Approximate provider fee ₹1,500; rental/deposit and all-in cost unknown.',kit:'Bag and shirt described.',payUnit:'Per completed delivery',payout:'Weekly payout advertised.',
      action:'Confirm licence and insurance before considering a rental; read official FAQ.',sources:[source('https://ride.swiggy.com/','Official rental route and papers')]}),
    makeRecord({id:'zomato-bike',provider:'Zomato',role:'Delivery',vehicle:'Two-wheeler',motor:true,localCoverage:'service-advertised',required:[...bikeChecks,'Required training completed'],
      terms:'Publisher app listing names Bengaluru, ID/PAN and onboarding training, optional rental. Precise rental terms, local fees, activation time and availability differ.',
      fees:null,training:'Short in-app training advertised; exact course requirements unknown.',payUnit:'Per delivery advertised',payout:'Daily or weekly options advertised; first payment and fees unknown.',
      sources:[source('https://play.google.com/store/apps/details?id=com.zomato.delivery','Eternal publisher app listing; not a current vacancy')]}),
    makeRecord({id:'zomato-rental',provider:'Zomato',role:'Delivery',vehicle:'Rented motorbike/EV',motor:true,localCoverage:'service-advertised',required:[...rentalChecks,'Required training completed'],
      terms:'Publisher advertises rental through app; vehicle availability, commercial terms and full cost not verified. Do not rent before checking all required documents.',
      training:'In-app training advertised.',payUnit:'Per delivery advertised',payout:'Advertised daily or weekly options, actual timing unknown.',
      sources:[source('https://play.google.com/store/apps/details?id=com.zomato.delivery','Eternal publisher listing with rental mention')]}),
    makeRecord({id:'porter-bike',provider:'Porter',role:'Delivery',vehicle:'Two-wheeler',motor:true,localCoverage:'service-advertised',required:bikeChecks,
      terms:'FAQ describes bike/scooter registration and document verification followed by trial order; Bengaluru customer service is advertised, not partner intake.',
      fees:'Registration fee stated zero; other costs unknown.',training:'Trial order described.',payUnit:'Per completed delivery',payout:'Weekly payout information in driver app described.',
      sources:[source('https://porter.in/partners','Partner FAQ'),source('https://porter.in/two-wheelers/bangalore','Bengaluru customer-service page')]}),
    makeRecord({id:'porter-truck',provider:'Porter',role:'Cargo',vehicle:'Commercial pickup / mini truck',motor:true,required:driverChecks,
      terms:'FAQ describes commercial pickups and trucks. The correct gross-weight class and goods permit must be verified for the specific vehicle.',
      fees:'Registration fee stated zero; vehicle and business costs unknown.',training:'Verification / trial order described.',payUnit:'Per completed goods job',payout:'Weekly payout described.',
      sources:[source('https://porter.in/partners','Partner FAQ for vehicle categories')]}),
    makeRecord({id:'uc-service',provider:'Urban Company',kind:'service_call',role:'Local service',vehicle:'No specific vehicle verified',localCoverage:'service-advertised',required:['Required training completed'],
      terms:'Bengaluru AC service page indicates customer-side coverage; partner training described separately. This is not a service request or partner vacancy.',
      training:'AC skill-specific training described; exact local schedule and fees unknown.',payUnit:'Per service; partner contract amount unknown.',
      action:'Check partner registration and training; do not infer paid work from customer listings.',
      sources:[source('https://www.urbancompany.com/bangalore-ac-service-repair','Bengaluru customer service page'),source('https://www.urbancompany.com/blog/setting-up-service-partners-for-success-upskilling-at-urban-company','Partner training description'),source('https://partner.urbancompany.com/','Provider partner portal')]}),
    makeRecord({id:'ncs-vacancies',provider:'NCS',kind:'vacancy',role:'Jobs',vehicle:'None required to search',required:[],
      terms:'Government job search, not specific verified vacancy; use Bengaluru location and confirm employer terms. NCS does not endorse individual job claims.',
      fees:'NCS registration, applications and interview processing free.',payUnit:'Depends on employer.',
      action:'Search official job portal; never pay unverified recruitment fees.',sources:[source('https://ncs.gov.in/','Government job search portal'),source('https://ncs.gov.in/faq','Official fee FAQ')]}),
    makeRecord({id:'ncs-shifts',provider:'NCS',kind:'shift',role:'Fixed shift',vehicle:'None required to search',required:[],
      terms:'Search and confirm employer shift hours, exact address, pay, identity and vacancy status. No current shift is listed by Income OS.',fees:'NCS search/application free.',
      sources:[source('https://ncs.gov.in/job-listing','Official job search index')]}),
    makeRecord({id:'ncs-remote',provider:'NCS',kind:'remote_task',role:'Remote or home work',vehicle:'None required to search',required:[],
      terms:'Search for work-from-home opportunities; employer identity, equipment, pay unit and real vacancy must be checked. No verified remote task is displayed.',fees:'NCS search/application free.',
      sources:[source('https://ncs.gov.in/job-listing','Official job search index')]}),
    makeRecord({id:'sidh-training',provider:'Skill India',kind:'training',role:'Training',vehicle:'None needed for online course search',required:[],
      terms:'Official course search and free online course directory. Confirm prerequisites, course fees, exam/certificate charges and enrolment directly. Training is not paid work.',
      fees:'Free-course directory available; selected course/certificate terms to check.',payUnit:'Training, not earnings.',
      sources:[source('https://www.skillindiadigital.gov.in/free-online-courses','Official free online course index'),source('https://www.skillindiadigital.gov.in/','Official learning portal')]})
  ].map(r=>Object.freeze(r));
  const dateMs=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?Date.parse(x+'T00:00:00+05:30'):NaN;
  function eligibility(entry,worker={},now=Date.now()){
    const stop=(status,reason)=>({status,reasons:[reason],referral:false});
    if(!entry||!TYPES.includes(entry.kind)||!entry.sources?.length||entry.sources.some(s=>!/^https:\/\//.test(s.url)))return stop('unknown','Source or opportunity type not verified');
    const checked=dateMs(entry.checked),expires=dateMs(entry.expires);
    if(!Number.isFinite(now)||!Number.isFinite(checked)||!Number.isFinite(expires)||now<checked||now>=expires)return stop('stale','Review period expired or evidence date invalid');
    if(!['Bengaluru','Bangalore'].includes(worker.city??'Bengaluru'))return stop('outside','This directory is scoped to Bengaluru');
    if(entry.intake==='closed')return stop('unavailable','Intake closed');
    const missing=[],unknown=[],selfReported=[];
    const vehicle=worker.vehicle;
    if((entry.motor||entry.vehicle==="Bicycle")&&entry.vehicle){
      const vehicleMatches=Array.isArray(entry.compatibleVehicles)?entry.compatibleVehicles.includes(vehicle):entry.vehicle===vehicle;
      if(!vehicle)unknown.push('Matching vehicle');
      else if(!vehicleMatches)missing.push('Matching vehicle');
    }
    for(const key of entry.required??[]){
      const answer=key==='Provider role approved'&&(worker.provider!==entry.provider||worker.role!==entry.role)?undefined:worker.answers?.[key];
      if(answer==='no')missing.push(key);
      else if(answer==='yes')selfReported.push(key);
      else if(answer!=='verified')unknown.push(key);
    }
    // "yes" is useful preparation, never equivalent to verified approval.
    if(missing.length)return {status:'missing',reasons:missing,unknown,selfReported,referral:false};
    if(unknown.length)return {status:'check',reasons:unknown,selfReported,referral:false};
    if(selfReported.length||entry.intake!=='verified-open'||entry.localCoverage!=='verified-intake'||entry.requirementsComplete!==true)
      return {status:'check',reasons:['Local intake and full eligibility are not independently verified'],selfReported,referral:false};
    return {status:'qualified',reasons:[],referral:true};
  }
  const workType=e=>({Cab:'passenger',Auto:'passenger',Delivery:'delivery',Cargo:'cargo','Local service':'service',Jobs:'salary','Fixed shift':'part-time','Remote or home work':'side',Training:'training'})[e.role]||'other';
  const vehicleRequired=e=>e.motor||e.vehicle==='Bicycle';
  const searchKinds=['vacancy','shift','remote_task','training'];
  const isSearch=e=>searchKinds.includes(e.kind);
  const knownZeroSearch=e=>e.provider==='NCS'&&isSearch(e); // portal fee only; employer terms unknown
  const cleanNumber=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
  const toMinute=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):null;
  function fitsTime(w,e){
    const from=toMinute(w.from),until=toMinute(w.until),start=toMinute(e.start),end=toMinute(e.end);
    if([from,until,start,end].some(x=>x===null)||from===until||start===end)return null;
    const wd=(until-from+1440)%1440,es=(start-from+1440)%1440,ed=(end-start+1440)%1440;
    return es+ed<=wd;
  }
  function rank(entries,worker={},filters={},now=Date.now()){
    // Exact vehicle categories only. No matching based on tool/laptop ownership
    // or on a passenger auto's ability to carry goods.
    const vehicles=Array.isArray(worker.vehicles)?worker.vehicles:[];
    const available=vehicles.includes('None')?[]:vehicles;
    const anyVehicle=vehicles.length>0;
    const pref=Array.isArray(worker.preferred)?worker.preferred:[];
    const saved=Array.isArray(filters.saved)?filters.saved:[];
    const registered=Array.isArray(filters.registered)?filters.registered:[];
    const distanceRadius=cleanNumber(worker.radius,0,200);
    const rows=[];
    for(const e of entries){
      const type=workType(e),required=vehicleRequired(e);
      const match=required?available.find(v=>(e.compatibleVehicles??[e.vehicle]).includes(v)):null;
      // An exact separately declared rental/specialized asset can assist preparation,
      // except when a detailed worker profile explicitly says no vehicle.
      const checked=worker.directoryVehicle;
      const rentalMatch=required&&!match&&!vehicles.includes('None')&&(!anyVehicle||String(e.vehicle).includes('Rented')||String(e.vehicle).includes('Partner-owned')||String(e.vehicle).includes('Commercial pickup'))&&checked===e.vehicle?checked:null;
      const declared=match||rentalMatch;
      const result=eligibility(e,{city:worker.city,vehicle:required?(declared||((anyVehicle||checked)?'None or incompatible vehicle':'')):null,provider:worker.provider,role:worker.role,answers:worker.answers},now);
      // Unknown distance or schedule is not evidence of a match. Only structured
      // evidence on the particular route can affect ranking or a paid-today filter.
      const verifiedFacts=e.factsVerified===true&&result.status!=='stale'&&result.status!=='unknown'&&result.status!=='outside';
      const km=verifiedFacts?cleanNumber(e.distanceKm,0,5000):null;
      const time=verifiedFacts?fitsTime(worker,e):null;
      const today=verifiedFacts&&e.paidToday===true&&e.intake==='verified-open'&&result.referral;
      const activation=verifiedFacts?cleanNumber(e.activationDays,0,365):null;
      const feeZero=verifiedFacts&&e.upfrontFeePaise===0;
      const assetFree=verifiedFacts&&e.noAssetRequired===true&&!required;
      if(filters.type&&filters.type!=='all'&&type!==filters.type)continue;
      if(filters.savedOnly&&!saved.includes(e.id))continue;
      if(filters.paidToday&&!today)continue;
      if(filters.noFee&&!feeZero&&!knownZeroSearch(e))continue;
      if(filters.noAsset&&!assetFree&&!(isSearch(e)&&!required))continue;
      if(filters.hideRegistered&&registered.includes(e.id))continue;
      const reasons=[],missing=[],unknown=[];
      const skills=Array.isArray(worker.skills)?worker.skills:[];
      const skillMatch=e.id==='uc-service'&&skills.some(s=>['ac servicing','ac service training','ac repair','air conditioning repair'].includes(String(s?.name??'').trim().toLowerCase()));
      if(skillMatch)reasons.push('Declared AC service skill (training and provider approval still required)');
      if(declared)reasons.push('Matching declared vehicle (not verified)');
      if(required&&!declared)(anyVehicle||checked?missing:unknown).push('Matching vehicle');
      if(pref.includes(type))reasons.push('Preferred work type');
      if(registered.includes(e.id))reasons.push('Already registered (self-reported)');
      if(isSearch(e))reasons.push('Official search or training route, not a job');
      if(km===null)unknown.push('Exact work location and travel distance');
      else if(distanceRadius!==null&&km>distanceRadius)missing.push('Outside your travel radius');
      else reasons.push('Published distance '+km+' km');
      if(time===null)unknown.push('Actual work schedule');
      else if(time===false)missing.push('Outside your available hours');
      else reasons.push('Schedule fits declared hours');
      if(!today)unknown.push('First payout timing');
      if(activation===null)unknown.push('Activation delay');
      if(!feeZero&&!knownZeroSearch(e))unknown.push('Total upfront cost');
      if(knownZeroSearch(e))reasons.push('Official search/application portal is free; employer terms unknown');
      if(e.localCoverage==='service-advertised')reasons.push('Local service advertised; intake unconfirmed');
      const unsafe=['stale','outside','unavailable','unknown'].includes(result.status);
      const gaps=[...new Set([...missing,...(result.status==='missing'?result.reasons:[])])];
      if(filters.paidToday&&gaps.length)continue;
      const checks=[...new Set([...unknown,...(result.status==='check'?result.reasons:[]),...(result.unknown??[])])];
      const rankScore=(unsafe?-10000:0)+(gaps.length?-1000:0)+(result.referral?100:0)+(declared?25:0)+(pref.includes(type)?12:0)+(skillMatch?9:0)+(time===true?8:0)+(km!==null&&distanceRadius!==null&&km<=distanceRadius?5:0)+(today?10:0)+(feeZero||knownZeroSearch(e)?3:0)+(activation!==null?Math.max(0,10-activation):0)+(e.localCoverage==='service-advertised'?2:0)-checks.length;
      rows.push({entry:e,type,status:unsafe?result.status:gaps.length?'missing':result.referral?'qualified':'check',reasons,missing:gaps,unknown:checks,rankScore,registered:registered.includes(e.id),saved:saved.includes(e.id),today,referral:result.referral&&!unsafe&&!gaps.length});
    }
    return rows.sort((a,b)=>b.rankScore-a.rankScore||a.entry.id.localeCompare(b.entry.id));
  }
  const trainingRecords=[
    {id:'uc-ac-training',title:'AC service partner training',provider:'Urban Company',category:'trades',skills:['ac servicing','ac service training','ac repair','air conditioning repair','technician'],kind:'Provider training information',free:false,
      duration:null,cost:null,prerequisites:'Confirm trade skill, provider onboarding and any local requirements.',tools:'Ask for the required tool list, PPE, supervised practical work and any kit charge.',issuer:'Urban Company partner training; individual credential and validity not established.',placement:'Provider onboarding pathway, not a training seat or job guarantee.',expires:null,hazard:true,
      url:'https://www.urbancompany.com/blog/setting-up-service-partners-for-success-upskilling-at-urban-company'},
    {id:'nqr-electrician',title:'Assistant Electrician qualification reference',provider:'National Qualification Register',category:'trades',skills:['electrician','electrical','technician'],kind:'Official qualification reference',free:false,
      duration:'600 notional hours including 60 hours workplace training',cost:null,prerequisites:'One published entry route: class 10 with no experience. Other prior-qualification routes exist; verify with centre.',tools:'Supervised workplace training and role-specific protective equipment; obtain actual centre list.',issuer:'MSME Technology Centre (awarding/certifying body in register)',placement:'Qualification reference only, no training seat or employment promise.',expires:'2027-04-30',hazard:true,
      url:'https://www.nqr.gov.in/qualifications/10741'},
    {id:'pmkvy-training',title:'PMKVY 4.0 approved training search',provider:'National Career Service / Skill India',category:'general',skills:[],kind:'Government scheme information',free:true,
      duration:'Short-term training usually 300–600 hours; actual course varies.',cost:'Government-funded approved training and assessment; confirm current batch and any associated costs.',prerequisites:'Adult pilot only. Indian nationality, age and education for specific track, identity verification in official portal; no ID collected here.',tools:'Depends on job role and training centre.',issuer:'Recognized skill certificate after assessment; specific awarding body and credential expiry depend on course.',placement:'Placement and apprenticeship assistance, no guaranteed job, stipend or seat.',expires:null,hazard:false,
      url:'https://ncs.gov.in/pmKaushalYojna'},
    {id:'sidh-free',title:'Skill India free online course search',provider:'Skill India Digital Hub',category:'general',skills:[],kind:'Training search directory',free:true,
      duration:null,cost:'Free-course directory only; exam, certificate or other charges must be checked for selected course.',prerequisites:'Course-specific eligibility and access, confirm before registration.',tools:'Internet device may be needed; actual course requirements unknown.',issuer:'Course-specific awarding body; check before enrolling.',placement:'Online learning search, not employment.',expires:null,hazard:false,
      url:'https://www.skillindiadigital.gov.in/free-online-courses'},
    {id:'nqr-mobility',title:'Automotive and mobility qualification search',provider:'National Qualification Register',category:'mobility',skills:['driver','driving','mechanic','vehicle'],kind:'Official standards search',free:false,
      duration:null,cost:null,prerequisites:'Check the current automotive qualification, centre and transport licence/permit separately.',tools:'Match the vehicle type, PPE and practical supervision to actual role; not established.',issuer:'Varies by qualification in register.',placement:'Reference search; no approved local class or job verified.',expires:null,hazard:true,url:'https://www.nqr.gov.in/'},
    {id:'nqr-cleaning',title:'Housekeeping and cleaning qualification search',provider:'National Qualification Register',category:'cleaning',skills:['cleaning','cleaner','housekeeping','janitor'],kind:'Official standards search',free:false,
      duration:null,cost:null,prerequisites:'Confirm current domestic work or hospitality role standard and training-centre requirements.',tools:'Ask for safe cleaning equipment, protective supplies and employer training requirements.',issuer:'Varies by qualification in register.',placement:'Reference search only; no current vacancy or training seat.',expires:null,hazard:false,url:'https://www.nqr.gov.in/'},
    {id:'nqr-logistics',title:'Courier, delivery and warehouse qualification search',provider:'National Qualification Register',category:'logistics',skills:['delivery','courier','warehouse','cargo','logistics'],kind:'Official standards search',free:false,
      duration:null,cost:null,prerequisites:'Check specific role, vehicle/use permissions and supervised equipment training separately.',tools:'Depends on courier/warehouse role. Forklift or other equipment requires separate authorization and training.',issuer:'Varies by qualification in register.',placement:'Reference search only; no local batch, vacancy or placement guarantee.',expires:null,hazard:true,url:'https://www.nqr.gov.in/'},
    {id:'ncs-career',title:'Career skills and local training-centre search',provider:'National Career Service',category:'staffing',skills:['retail','security','staffing','customer service','office'],kind:'Official career and training portal',free:true,
      duration:null,cost:'NCS search and job services free; training-provider and course charges must be checked.',prerequisites:'Check specific course and role requirements, not inferred from profile.',tools:'Role and course specific, unknown.',issuer:'Training issuer varies; no individual credential verified.',placement:'Exploration and job search; employment not guaranteed.',expires:null,hazard:false,url:'https://ncs.gov.in/'}
  ].map(r=>Object.freeze({...r,checked:CHECKED,reviewBy:EXPIRES,sponsored:false}));
  function trainingRank(entries,worker={},filter={},now=Date.now()){
    const skills=(Array.isArray(worker.skills)?worker.skills:[]).map(s=>String(s?.name??'').trim().toLowerCase());
    const prefs=Array.isArray(worker.preferred)?worker.preferred:[];
    const categories={passenger:'mobility',delivery:'logistics',cargo:'logistics',service:'trades'};
    const organic=[],sponsored=[];
    for(const e of entries){
      if(!e||!e.url?.startsWith('https://')||!e.checked||!e.reviewBy||filter.category&&filter.category!=='all'&&filter.category!==e.category||filter.freeOnly&&!e.free)continue;
      const stale=!Number.isFinite(now)||now<dateMs(e.checked)||now>=dateMs(e.reviewBy)||(e.expires&&now>=dateMs(e.expires));
      const matched=e.skills.some(s=>skills.includes(s)),pref=prefs.some(p=>categories[p]===e.category);
      const reasons=[],gaps=['Confirm current course/batch, actual costs and eligibility'];
      if(matched)reasons.push('Related to a declared skill (not certified)');
      if(pref)reasons.push('Related to preferred work type');
      if(e.free)reasons.push('Free scheme or search route; confirm actual costs');
      if(worker.toolsStatus==='none')gaps.push('No tools declared; confirm equipment supplied or available before paying');
      if(e.hazard)gaps.push('Training never establishes permission for hazardous work, commercial driving or equipment operation');
      if(stale)gaps.push('Source review due; do not rely on this listing');
      const row={entry:e,reasons,gaps,stale,eligible:false,completion:filter.completed?.includes(e.id)?'self-declared':'not-recorded',score:(stale?-1000:0)+(matched?30:0)+(pref?10:0)+(e.free?2:0)};
      if(e.sponsored){if(!filter.hideSponsored)sponsored.push(row);}else organic.push(row);
    }
    organic.sort((a,b)=>b.score-a.score||a.entry.id.localeCompare(b.entry.id));
    return {organic,sponsored};
  }
  return Object.freeze({records:Object.freeze(records),eligibility,rank,workType,trainingRecords:Object.freeze(trainingRecords),trainingRank,types:Object.freeze(TYPES),labels,allChecks:Object.freeze(allChecks)});
});
