'use strict';
const assert=require('node:assert/strict');
const {checkShift,istMs,normalizeShift,normalizeCost,routeCostPaise,rideValue}=require('../www/core.js');
const cases=new Map(require('../agent/decision-cases.json').cases.map(c=>[c.id,c]));
for(const id of ['C01','C02','C03','C04','C09']){
  const {inputs,expected}=cases.get(id),actual=rideValue(inputs);
  assert.equal(actual.netPaise,expected.netPaise);
  assert.equal(Number((actual.ratePaisePerHour/100).toFixed(2)),expected.displayInrPerHour);
  if(expected.cycleMinutes!==undefined)assert.equal(actual.cycleMinutes,expected.cycleMinutes);
}
const single=cases.get('C06');
assert.ok(rideValue(cases.get(single.inputs.cases[0]).inputs).ratePaisePerHour>=single.inputs.floorPaisePerHour);
assert.equal(rideValue(cases.get('C07').inputs).netPaise,null);
assert.equal(rideValue(cases.get('C08').inputs).ratePaisePerHour,null);
for(const id of ['C12','C13']){
  const {inputs,expected}=cases.get(id);
  const shift={appointment:'2026-12-22T'+inputs.anchor,buffer:inputs.bufferMin};
  const offer={pickup:inputs.pickupMin,duration:inputs.workMin,onward:inputs.toAnchorMin,wait:0};
  assert.equal(checkShift(shift,offer,istMs('2026-12-22T'+inputs.now)).state==='fits',expected.fits);
}
const now=istMs('2026-12-22T23:50'),o={pickup:5,duration:10,wait:0,onward:5};
assert.equal(checkShift({appointment:'2026-12-23T00:30',buffer:10},o,now).state,'fits');
assert.equal(checkShift({appointment:'2026-12-23T00:09',buffer:0},o,now).state,'blocked');
assert.equal(checkShift({end:'2026-12-23T00:04'},o,now).state,'blocked');
assert.equal(checkShift({appointment:'2026-12-23T00:30'},{...o,onward:null},now).state,'needs');
assert.equal(checkShift({asset:'Passenger auto'},{...o,category:'cargo'},now).state,'blocked');
assert.equal(checkShift({asset:'Cargo three-wheeler'},{...o,category:'cargo'},now).state,'fits');
assert.equal(checkShift({maxPickup:4},o,now).state,'blocked');
assert.equal(normalizeShift({minRate:'',cost:{energyPerKm:'',rangeKm:''}}).minRate,null);
assert.equal(normalizeCost({energyPerKm:'',rangeKm:''}).rangeKm,null);
assert.equal(routeCostPaise({energyPerKm:'',maintenancePerKm:0},3),null);
assert.equal(routeCostPaise({energyPerKm:2.3,maintenancePerKm:0.7},3),900);
assert.equal(istMs('2026-02-31T02:00'),null);
for(const mode of ['busy','rest','paused','driving','malformed'])assert.equal(checkShift({mode},o,now).state,'paused');
console.log('PASS: paise decision examples, midnight appointments/end, unknown values, costs, cargo eligibility and shift pause');
