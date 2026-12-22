'use strict';
const assert=require('node:assert/strict');
const {pairWindow,pairValue,link}=require('../www/decisions');
const ms=clock=>Date.parse('2026-12-22T'+clock+':00+05:30');
const convert=v=>typeof v==='string'&&/^\d\d:\d\d$/.test(v)?ms(v):v;
const cases=require('../agent/decision-cases.json').cases.filter(c=>+c.id.slice(1)>=14&&+c.id.slice(1)<=24);
assert.equal(cases.length,11);
let window;
for(const {id,inputs,expected} of cases){
  const data=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,convert(v)]));
  if(id==='C16')window=data;
  const result=id==='C24'?pairValue(data):pairWindow(data);
  if(id==='C24')result.displayInrPerHour=Number((result.rate/100).toFixed(2));
  for(const [k,v] of Object.entries(expected))assert.equal(result[k],convert(v),id+' '+k);
  assert.ok(!result.autoAccept&&!result.postToLedger);
}
const p={...window,startA:ms('10:00'),durationB:20,connectorMetres:1000,netAPaise:15000,netBBeforeConnectorPaise:14000,
  unaccountedConnectorPaise:1000,singleRate:36000,distanceA:5000,distanceB:3000,rangeMetres:9000};
const result=link(p);
assert.equal(result.netPaise,28000);assert.equal(result.minutes,65);assert.equal(result.better,false);
assert.equal(link({...p,singleRate:17000}).better,true);
assert.equal(link({...p,singleRate:17000,floor:28000}).better,false);
for(const patch of [{rangeMetres:8999},{distanceA:null},{endShift:ms('11:05')-1},
 {offerExpiry:p.decisionAt},{status:'instant'},{status:'cancelled'},{compatible:null},
 {decisionAt:p.decisionAt-1},{decisionAt:ms('10:39')},{unaccountedConnectorPaise:null},
 {status:'confirmed'},{appointment:ms('11:10'),onwardMin:3,anchorBufferMin:3}]){
  const r=link({...p,...patch});assert.ok(!r.countSecondFare&&!r.netPaise,JSON.stringify(patch));
}
assert.equal(link({...p,status:'confirmed',confirmedByWorker:true,offerExpiry:null}).suggestion,'confirmed');
assert.equal(link({...p,endShift:ms('11:05')}).countSecondFare,true);
assert.equal(link({...p,appointment:ms('11:10'),onwardMin:3,anchorBufferMin:2}).minutes,68);
assert.equal(pairValue({...p,endB:p.startA}),null);
console.log('PASS C14–C24, exclusive deadline, no overlap, range, floor, late cancellation, shift, appointment and cost checks');
