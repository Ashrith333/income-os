'use strict';
const assert=require('node:assert/strict');
const {assess}=require('../www/work-readiness.js');
// Fictional preconditions, not assertions about any Indian platform or licence.
const p={evidence:{current:true,intake:'unknown'},assets:['Cargo three-wheeler'],documents:['Example work permit'],skills:['Lift training'],provider:'example',minHours:4,upfrontCost:500,cities:['Bengaluru']};
const worker={asset:'Cargo three-wheeler',documents:{'Example work permit':true},skills:['Lift training'],registrations:{example:'approved'},hours:5,budget:1000,city:'Bengaluru'};
assert.equal(assess(p,worker).status,'ready');
assert.equal(assess(p,worker).intake,'unknown');
assert.equal(assess({...p,evidence:{current:false}},worker).status,'unknown');
assert.equal(assess({...p,evidence:{current:true,intake:'closed'}},worker).status,'unavailable');
assert.equal(assess(p,{...worker,asset:'Passenger auto'}).status,'needs-resource');
assert.equal(assess(p,{...worker,documents:{'Example work permit':false}}).status,'needs-document');
assert.equal(assess(p,{...worker,skills:[]}).status,'needs-training');
assert.equal(assess(p,{...worker,registrations:{example:'pending'}}).status,'needs-signup');
assert.equal(assess(p,{...worker,documents:{}}).status,'unknown');
assert.equal(assess(p,{...worker,budget:null}).status,'unknown');
assert.equal(assess(p,{...worker,city:'Kurnool'}).status,'unavailable');
assert.equal(assess({...p,upfrontCost:undefined},worker).cost,null);
console.log('PASS: opportunity readiness only when requirements are verified; preparation, intake, unknowns and missing items separated');
