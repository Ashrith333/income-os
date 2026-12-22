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
const details=R.rentalDetails({extraMinutes:180,minutesPerJob:30,chargeMinutes:30,downMinutes:30,metersPerJob:10000,distanceBasis:'limited',distanceLimitMetres:30000,fixedOperatingPaise:2000,upfrontFeePaise:10000,exitFeePaise:6000,plannedDays:10});
assert.deepEqual(details.missing,[]);assert.equal(details.timeCap,4);assert.equal(details.distanceCap,3);assert.equal(details.capJobs,3);assert.equal(details.dailyExtras,3600);
const expanded=R.detailedRental({jobs:5,payPerJobPaise:10000,costPerJobPaise:4000,dailyRentPaise:18000,displacedIncomePaise:6000,refundableDepositPaise:100000},details);
assert.equal(expanded.jobs,3);assert.equal(expanded.requestedJobs,5);assert.equal(expanded.extraNetPaise,-9600);assert.equal(expanded.breakEvenJobs,5);assert.equal(expanded.cashNeededStartPaise,130000);assert.equal(expanded.exitFeePaise,6000);
assert.equal(R.rentalDetails({...details,minutesPerJob:0}).capJobs,null);
const unknown=R.detailedRental(cases.C26.inputs,R.rentalDetails({}));
assert.equal(unknown.unenteredCosts,true);assert.match(unknown.guidance,/Incomplete illustration/);
console.log('PASS explicit time/distance caps, charging/downtime, fixed operating, amortized upfront/exit, deposit and unknowns');
