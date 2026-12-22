'use strict';
const assert=require('node:assert/strict');
const {createBook,normalize}=require('../www/offer-events.js');
const make=(x={})=>({kind:'upsert',candidateId:'c-123',revision:1,eventTime:1000,expiresAt:60000,
  pickupMin:5,workMin:20,unpaidMin:5,payPaise:18000,remainingCostPaise:3000,
  payBasis:'worker-payout',provider:'Fictional',title:'not approved',live:true,...x});
const replay=createBook();
assert.equal(replay.ingest(make(),'adapter').status,'invalid');
assert.equal(replay.ingest(make(),'replay').status,'applied');
assert.equal(replay.ingest(make(),'replay').status,'duplicate');
assert.equal(replay.snapshot(999).rankable.length,0);
assert.equal(replay.snapshot(59999).rankable[0].certainty,'fictional');
assert.equal(replay.snapshot(60000).rankable.length,0);
assert.equal(replay.ingest(make({revision:3,payPaise:20000}),'replay').status,'applied');
assert.equal(replay.ingest(make({revision:2,payPaise:22000}),'replay').status,'out-of-order');
assert.equal(replay.snapshot(10000).rankable[0].payPaise,20000);
assert.equal(replay.ingest(make({revision:3,payPaise:21000}),'replay').status,'conflict');
assert.deepEqual(replay.snapshot(10000).needsDetails[0].missing,['conflicting revision']);
assert.equal(replay.ingest(make({revision:3,kind:'withdraw'}),'replay').status,'applied');
assert.equal(replay.ingest(make({revision:3,payPaise:20000}),'replay').status,'out-of-order');
assert.equal(replay.snapshot(10000).needsDetails.length,0);
assert.equal(replay.ingest(make({revision:4,expiresAt:null,payPaise:null,pickupMin:'5',provider:''}),'replay').status,'applied');
assert.deepEqual(replay.snapshot(10000).needsDetails[0].missing,['payPaise','pickupMin','provider','expiry']);
assert.equal(replay.ingest(make({revision:4,payPaise:0,expiresAt:null}),'manual').status,'applied');
assert.equal(replay.snapshot(10000).rankable[0].payPaise,0);
assert.equal(replay.snapshot(10000).rankable[0].certainty,'self-reported');
assert.equal(replay.snapshot(10000).rankable[0].live,undefined);
assert.equal(replay.snapshot(10000).rankable[0].title,undefined);
assert.equal(normalize(make({eventTime:12,expiresAt:12}),'paste'),null);
assert.equal(normalize(make({candidateId:'unsafe id'}),'paste'),null);
assert.equal(replay.ingest(make({revision:5,eligibility:'ineligible'}),'manual').status,'applied');
assert.equal(replay.snapshot(10000).rankable.length,0);
console.log('PASS: simulated/manual event boundaries, corrections, duplicate/conflict ordering, tombstones, expiry, partial data, provider and zero pay');
const {parseShared}=require('../www/offer-events.js');
assert.deepEqual(parseShared('Fare: ₹180.50\nPickup: 0\nPlatform: Sample\nPhone: 123\nWork: not sure'),{gross:180.5,pickup:0,platform:'Sample'});
assert.deepEqual(parseShared('Fare: 1\nFare: 9\nFare: 20\nWait: 5'),{wait:5});
assert.deepEqual(parseShared('Offer: ₹900 right now; 7 min'),{});

assert.deepEqual(parseShared('Fare: ₹180.50\nPickup: ₹5\nWork: 20 min\nWait: 1.5\nCost: 30'),{gross:180.5,duration:20,cost:30});
assert.deepEqual(parseShared('Pickup: 5 km\nWait: 10 minutes\nPlatform: bad\u0001value'),{wait:10});
const demoBook=createBook();assert.equal(demoBook.ingest(make({expiresAt:null}),'demo').status,'applied');assert.equal(demoBook.snapshot(10000).rankable[0].certainty,'fictional');assert.equal(demoBook.snapshot(10000).rankable[0].live,undefined);

assert.equal(normalize(make(),'share').certainty,'self-reported');
