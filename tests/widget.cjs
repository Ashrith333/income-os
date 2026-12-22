'use strict';
const assert=require('node:assert/strict'),D=require('../www/decisions.js');
const now=Date.parse('2026-12-22T10:00:00+05:30');
const row={o:{platform:'Synthetic review'},recordedAt:now-60000,pickup:5,rate:30000,recommend:true};
const snap=D.widgetSnapshot(row,'timed','available',false,now,now+2*60000);
assert.deepEqual(snap,{provider:'Synthetic review',recordedAt:now-60000,pickupMin:5,ratePaise:30000,reviewUntil:now+120000,explicitReview:true});
assert.equal(D.widgetSnapshot(row,'timed','available',false,now,now+30*60000).reviewUntil,now+240000);
for(const [r,g,m,a,deadline] of [[{...row,o:{...row.o,demo:true}},'timed','available',false,now+1000],[row,'demo','available',false,now+1000],[row,'estimate','available',false,now+1000],[row,'timed','driving',false,now+1000],[row,'timed','available',true,now+1000],[row,'timed','available',false,now],[{...row,recordedAt:now-6*60000},'timed','available',false,now+1000],[{...row,recommend:false},'timed','available',false,now+1000]])assert.equal(D.widgetSnapshot(r,g,m,a,now,deadline),null);
console.log('PASS: explicit bounded widget snapshot, no untimed/demo/expired/driving/active-ride content');
