'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../www/core.js');
const now=core.istMs('2026-12-22T12:50');
const ride={platform:'Test',gross:180,cost:30,wait:25,pickup:10,duration:20,onward:20,
  inputSource:'manual',payBasis:'worker-payout',recordedAt:now,reviewedAt:now};
test('R08 persists the original capture time and never invents one during migration',()=>{
  assert.equal(core.offer(ride,'a').recordedAt,now);
  assert.equal(core.offer({...ride,recordedAt:undefined},'a').recordedAt,undefined);
});
test('R07/R09 onward replaces uncertain wait in the appointment window and hourly denominator',()=>{
  const shift={appointment:'2026-12-22T13:55',buffer:15};
  assert.equal(core.checkShift(shift,ride,now).state,'fits');
  assert.equal(core.checkShift(shift,ride,now+1).state,'blocked');
  assert.equal(core.checkShift(shift,{...ride,onward:null},now).state,'needs');
  assert.equal(core.checkShift(shift,{...ride,wait:null},now).state,'fits');
  assert.equal(core.checkShift({...shift,end:'2026-12-22T13:39'},ride,now).state,'blocked');
});
test('R08/R10 examples, dated entries and estimates never compete in one pool',()=>{
  const demo={...ride,demo:true}, dated={...ride,validUntil:'2026-12-22T13:00'};
  assert.equal(core.offerPool(demo,now),'demo');
  assert.equal(core.offerPool(ride,now),'estimate');
  assert.equal(core.offerPool(dated,now),'timed');
  assert.equal(core.offerPool({...dated,recordedAt:undefined},now),'estimate');
  assert.equal(core.offerPool({...dated,recordedAt:now+1},now),'invalid');
  assert.equal(core.offerPool(dated,now+600000),'expired');
});
