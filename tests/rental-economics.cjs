'use strict';
const assert=require('node:assert/strict'),R=require('../www/work-readiness');
const cases=Object.fromEntries(require('../agent/decision-cases.json').cases.map(x=>[x.id,x]));
for(const id of ['C26','C27','C28']){
 const c=cases[id],r=R.rentalScenario(c.inputs);
 for(const key of ['extraNetPaise','breakEvenJobs','cashNeededStartPaise'])assert.equal(r[key],c.expected[key]);
 assert.equal(r.depositExpensePaise,0);assert.equal(r.status,'scenario-only');
}
assert.match(R.rentalScenario(cases.C28.inputs).guidance,/Do not pay/);
assert.equal(R.rentalScenario({...cases.C26.inputs,refundableDepositPaise:0}).extraNetPaise,cases.C26.expected.extraNetPaise);
assert.equal(R.rentalScenario({...cases.C26.inputs,costPerJobPaise:9000}).breakEvenJobs,null);
assert.equal(R.rentalScenario({...cases.C26.inputs,displacedIncomePaise:null}).status,'needs-details');
assert.equal(R.rentalScenario({...cases.C26.inputs,jobs:-1}).status,'needs-details');
const g=R.rentalGate(cases.C29.inputs);assert.equal(g.showPaidRentalAsReady,cases.C29.expected.showPaidRentalAsReady);assert.equal(g.showLicencePath,cases.C29.expected.showLicencePath);
assert.equal(R.rentalGate({requiresLicence:false,assetAvailableForRent:true}).showPaidRentalAsReady,false);
assert.equal(R.rentalGate({requiresLicence:false,assetAvailableForRent:true,workUseVerified:true,insuranceVerified:true,platformCompatible:true,termsVerified:true}).showPaidRentalAsReady,true);
assert.equal(R.rentalGate({requiresLicence:true,licence:'verified',assetAvailableForRent:true,workUseVerified:true,insuranceVerified:false,platformCompatible:true,termsVerified:true}).showPaidRentalAsReady,false);
const scenarios=R.rentalScenarios({low:cases.C28.inputs,base:cases.C27.inputs,high:cases.C26.inputs});assert.equal(scenarios.low.extraNetPaise,-6000);assert.equal(scenarios.base.extraNetPaise,0);assert.equal(scenarios.high.extraNetPaise,6000);
console.log('PASS C26–C29 rental scenario math, deposit cash only, displacement cost, no paid upgrade on negative, licence/insurance/terms gates');
