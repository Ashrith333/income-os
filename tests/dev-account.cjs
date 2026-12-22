'use strict';
const assert=require('node:assert/strict'),D=require('../www/dev-account');
(async()=>{
 const cfg={mode:'disposable-local',authPath:'/auth',restPath:'/rest'};
 assert.equal(D.config(cfg,'https://localhost'),null);
 assert.equal(D.config(cfg,'http://example.com:1234'),null);
 assert.equal(D.config({...cfg,authPath:'https://outside.example'},'http://127.0.0.1:1234'),null);
 assert.equal(D.config(cfg,'http://127.0.0.1:1234').auth,'http://127.0.0.1:1234/auth');
 const entries=D.preview([{id:'a',kind:'Income',amount:500,date:'2026-12-22',source:'ride private name'},{id:'b',kind:'Expense',amount:100,date:'2026-12-22',source:'fuel'},{id:'c',kind:'Payout',amount:500,date:'2026-12-22',source:'receipt'}]);
 assert.equal(entries.length,2);assert.equal(entries[0].category,'ride');assert.equal(JSON.stringify(entries).includes('private name'),false);
 assert.equal(await D.deterministicUuid('x'),await D.deterministicUuid('x'));assert.notEqual(await D.deterministicUuid('x'),await D.deterministicUuid('y'));
 let calls=0;
 const disabled=D.create(null,'http://127.0.0.1:1234',{fetcher:async()=>{calls++;throw Error('Unexpected')}});
 assert.equal(disabled.available,false);assert.equal(disabled.phoneOtpEnabled,false);await assert.rejects(disabled.signIn('a@a.invalid','synthetic'));assert.equal(calls,0);
 const active=D.create(cfg,'http://127.0.0.1:1234',{fetcher:async()=>{calls++;throw Error('Unexpected')}});
 assert.equal((await active.importLedger(entries,false)).declined,true);assert.equal(calls,0);
 await assert.rejects(active.signIn('real@example.com','example'));assert.equal(calls,0);
 console.log('PASS local-only config, coarse preview excludes receipts/descriptions, deterministic mutation IDs, declined sync and real-address refusal');
})().catch(e=>{console.error(e);process.exitCode=1});
