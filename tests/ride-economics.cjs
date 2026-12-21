'use strict';
const assert=require('node:assert/strict');
const {value,shiftTotals}=require('../www/ride-economics.js');
const base={payBasis:'before-fees',quotedPaise:18000,totalDeductionPaise:1000,additionalDeductionPaise:0,
  tollsPaise:500,otherJobCostPaise:0,energyPaisePerKm:200,maintenancePaisePerKm:100,
  pickupMeters:1000,workMeters:4000,repositionMeters:0,pickupMin:5,workMin:20,repositionMin:0,expectedWaitMin:5,
  fixedShiftCostPaise:9000,targetPaise:25000,earnedPaise:5000,remainingHours:2,bonusStatus:'speculative',bonusPaise:3000};
const a=value(base);
assert.equal(a.netPaise,15000);assert.equal(a.paisePerHour,30000);assert.equal(a.paisePerKm,3000);
assert.equal(a.assumedBonusPaise,0);assert.equal(a.remainingTargetPaise,20000);assert.equal(a.requiredPaisePerHour,10000);
assert.equal(value({...base,payBasis:'worker-payout',quotedPaise:17000}).netPaise,15000);
assert.equal(value({...base,bonusStatus:'assured-extra'}).netPaise,18000);
assert.equal(value({...base,travelPaise:1000}).netPaise,a.netPaise);
assert.equal(value({...base,travelPaise:0}).netPaise,a.netPaise+1000);
assert.equal(value({...base,energyPaisePerKm:null}).netPaise,null);
assert.equal(value({...base,expectedWaitMin:null}).paisePerHour,null);
assert.equal(value({...base,knownCommitment:true,commitmentTravelMin:12}).cycleMinutes,37);
assert.equal(value({...base,quotedPaise:1000}).netPaise,-2000);
const zero=value({...base,pickupMeters:0,workMeters:0,pickupMin:0,workMin:0,expectedWaitMin:0});
assert.equal(zero.paisePerHour,null);assert.equal(zero.paisePerKm,null);
assert.deepEqual(shiftTotals({earnedPaise:40000,workExpensesPaise:6000,fixedShiftCostPaise:9000,
  cashReceiptsPaise:25000,cashOutflowsPaise:12000}),{operatingNetPaise:25000,cashNetPaise:13000});
console.log('PASS: integer paise, no double fee/fuel/fixed costs, assured bonus only, unknown and zero denominators, target and cash separation');
