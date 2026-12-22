'use strict';
const assert=require('node:assert/strict'),A=require('../www/activation'),C=require('../www/core');
const t=Date.parse('2026-12-22T12:00:00+05:30');let r=A.start(t);
assert.equal(r.status,'started');assert.equal(r.source,'self-reported');assert.equal(A.change(r,'first_paid_job',null,t+1,true),null);
r=A.change(r,'submitted',null,t+1);r=A.change(r,'pending',null,t+2);
assert.equal(A.change(r,'rejected','password',t+3),null);
r=A.change(r,'rejected','insurance',t+3);assert.equal(r.reason,'insurance');
assert.equal(A.change(r,'approved',null,t+4),null);
r=A.change(r,'corrected',null,t+4);r=A.change(r,'approved',null,t+5);
assert.equal(A.change(r,'first_paid_job',null,t+6,false),null);
r=A.change(r,'first_paid_job',null,t+6,true);assert.equal(r.status,'first_paid_job');assert.equal(r.source,'self-reported');
assert.equal(A.remind(r,'2026-02-30'),null);r=A.remind(r,'2026-12-23');assert.equal(r.remindOn,'2026-12-23');assert.equal(A.remind(r,'').remindOn,'');
assert.deepEqual(C.normalizeActivation({'uber-car':{...r,source:'verified',password:'do-not-store',otp:'1',photo:'something'}}),{'uber-car':r});
assert.deepEqual(C.normalizeActivation({spam:{status:'verified',updatedAt:t}}),{});
for(const l of ['en','kn','hi','te']){const c=A.copy(l);assert.equal(c.status.length,A.statuses.length);assert.equal(c.reasons.length,A.reasons.length);assert.equal(c.fixes.length,A.reasons.length);}
console.log('PASS activation transitions, rejection recovery, first-paid explicit receipt, reminder validation and no credential storage');
