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
    if(Number.isFinite(path.upfrontCost))check(Number.isFinite(worker.budget),worker.budget>=path.upfrontCost,'needs-resource','Upfront budget');
    if(path.cities?.length)check(typeof worker.city==='string'&&worker.city.length>0,path.cities.includes(worker.city),'unavailable','Covered location');
    const status=['unavailable','needs-resource','needs-document','needs-training','needs-signup'].find(s=>groups.has(s))??(unknown.length?'unknown':'ready');
    return {status,missing,unknown,intake:path.evidence.intake==='open'?'reported open':'unknown',cost:path.upfrontCost??null,activation:path.activation??null,payout:path.payout??null};
  }
  return Object.freeze({assess,statuses:Object.freeze(statuses)});
});
