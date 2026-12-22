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
    {id:'ncs',title:'National Career Service · job search',category:'Fixed shifts / no owned vehicle',provider:'ncs',
      evidence,upfrontCost:0,costScope:'NCS search and application services only',url:'https://ncs.gov.in/',
      context:'Government job-search and career resources. Each employer sets its own eligibility, location, hours and payment terms.'}
  ];
  function evaluatePath(path,worker,now=Date.now()){
    const stamp=Date.parse(path.evidence?.checked+'T00:00:00+05:30');
    const fresh=Number.isFinite(stamp)&&Number.isFinite(now)&&now>=stamp&&now-stamp<=90*86400000;
    return assess({...path,evidence:{...path.evidence,current:!!path.evidence.current&&fresh}},worker);
  }
  return Object.freeze({assess,evaluatePath,paths:Object.freeze(paths),statuses:Object.freeze(statuses)});
});
