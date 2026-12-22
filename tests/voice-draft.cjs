'use strict';
const assert=require('node:assert/strict'),C=require('../www/core');
assert.deepEqual(C.voiceDraft('₹250 CNG, ₹180 cash ride'),{kind:'ledger',entries:[
 {kind:'Expense',amount:250,source:'cng',method:'Unknown'},
 {kind:'Income',amount:180,source:'ride',method:'Cash'}
]});
assert.equal(C.voiceDraft('180 rupees UPI delivery').entries[0].method,'UPI');
for(const s of ['250 CNG, 180 ride','₹250 180 cash ride','₹250.123 CNG','₹250 CNG ₹180 ride','₹250 CNG, two hundred ride','250','₹0 cash ride','₹250 CNG,','₹250 cash ride and अस्पष्ट','₹250 petrol maybe','1 lakh rupees ride','available 9 to 5'])assert.equal(C.voiceDraft(s),null,s);
assert.deepEqual(C.voiceDraft('monthly goal ₹ 39000'),{kind:'goal',amount:39000});
assert.deepEqual(C.voiceDraft('available 20:00 to 03:00'),{kind:'availability',from:'20:00',until:'03:00'});
assert.deepEqual(C.voiceDraft('skill driving'),{kind:'skill',value:'driving'});
assert.deepEqual(C.voiceDraft('city Bengaluru'),{kind:'city',value:'Bengaluru'});
assert.deepEqual(C.voiceDraft('application help'),{kind:'help'});
assert.equal(C.normalizeWorkProfile({lang:'ta'}).lang,'ta');
console.log('PASS strict two-entry rupee grammar, no assumed payment, unknown/ambiguous/code-switched fallback, profile/goal/time/help preview and Tamil locale');
