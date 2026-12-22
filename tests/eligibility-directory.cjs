'use strict';
const assert=require('node:assert/strict'),D=require('../www/eligibility-directory.js'),C=require('../www/core.js');
const now=Date.parse('2026-12-22T12:00:00+05:30');
for(const name of ['Uber','Ola','Rapido','Namma Yatri','Swiggy','Zomato','Porter','Urban Company','NCS','Skill India'])assert.ok(D.records.some(r=>r.provider===name),name);
assert.deepEqual([...new Set(D.records.map(x=>x.kind))].sort(),[...D.types].sort());
for(const entry of D.records){
  const answers=Object.fromEntries(entry.required.map(k=>[k,'verified']));
  assert.equal(D.eligibility(entry,{city:'Bengaluru',vehicle:entry.vehicle,provider:entry.provider,role:entry.role,answers},now).referral,false,entry.id);
  assert.equal(D.eligibility(entry,{city:'Bengaluru'},Date.parse('2027-02-01')).status,'stale');
  assert.ok(entry.sources.every(s=>/^https:\/\//.test(s.url)));
}
const r=D.records.find(x=>x.id==='swiggy-rental'),options={city:'Bengaluru',vehicle:r.vehicle,provider:r.provider,role:r.role};
const verified=Object.fromEntries(r.required.map(k=>[k,'verified']));
const open={...r,intake:'verified-open',localCoverage:'verified-intake',requirementsComplete:true};
assert.equal(D.eligibility(open,{...options,answers:verified},now).referral,true); // fictional only
for(const key of ['Driving licence','Vehicle insurance','Provider role approved','Rental vehicle commercially permitted','Licence class confirmed']){
 const result=D.eligibility(open,{...options,answers:{...verified,[key]:'no'}},now);
 assert.equal(result.status,'missing');assert.equal(result.referral,false);assert.ok(result.reasons.includes(key));
}
assert.equal(D.eligibility(open,{...options,provider:'Different provider',answers:verified},now).referral,false);
assert.equal(D.eligibility(open,{...options,role:'Cab',answers:verified},now).referral,false);
assert.equal(D.eligibility(open,{...options,city:'Mysuru',answers:verified},now).status,'outside');
assert.equal(D.eligibility(open,{...options,answers:Object.fromEntries(r.required.map(k=>[k,'yes']))},now).referral,false);
assert.equal(D.eligibility({...open,sources:[]},{...options,answers:verified},now).status,'unknown');
assert.equal(D.eligibility({...open,kind:'bad'},{...options,answers:verified},now).status,'unknown');
assert.deepEqual(C.normalizeDirectory({city:'Bengaluru',vehicle:'Car',provider:'Uber',role:'Cab',answers:{'Driving licence':'verified','Vehicle insurance':'yes','made-up':'yes'}}).answers,{'Vehicle insurance':'yes'});
assert.ok(D.records.some(r=>r.provider==='NCS'&&r.fees.includes('free')));
assert.ok(D.records.some(r=>r.kind==='training'&&r.vehicle.includes('None')));
console.log('PASS directory shortlist and all types, evidence expiry, rented motorbike cannot substitute for licence/insurance/permission, scoped self-report and free alternatives');
