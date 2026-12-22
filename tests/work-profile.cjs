'use strict';
const assert=require('node:assert/strict'),C=require('../www/core.js');
const w=C.normalizeWorkProfile({lang:'te',skills:[{name:'Driving',level:'expert',years:5,evidence:'verified'},{name:'AC servicing',level:'learning',years:1}],vehicles:['Car','Two-wheeler','Car'],toolsStatus:'have',tools:'Spanner',from:'22:00',until:'02:00',radius:20,area:'Central',preferred:['service','passenger'],goal:30000,urgency:'today',registered:'yes'});
assert.equal(w.skills.length,2);assert.equal(w.skills[0].evidence,'self-declared');assert.deepEqual(w.vehicles,['Car','Two-wheeler']);assert.equal(w.until,'02:00');assert.equal(w.goal,30000);
const cleaner=C.normalizeWorkProfile({vehicles:['None'],toolsStatus:'none',tools:'Unneeded',skills:[{name:'Cleaning'}],lang:'hi'});
assert.deepEqual(cleaner.vehicles,['None']);assert.equal(cleaner.tools,'');assert.equal(cleaner.goal,null);assert.equal(cleaner.skills[0].name,'Cleaning');
assert.equal(C.normalizeWorkProfile({lang:'invalid'}).lang,'en');
assert.deepEqual(C.clean(JSON.stringify({workProfile:w}),{filter:'All'},()=>({})).state.workProfile,w);
console.log('PASS: independent skills, self-declared evidence, multiple/no vehicles, tools, optional goal, overnight availability and persisted language');
