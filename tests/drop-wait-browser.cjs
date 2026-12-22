'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:360,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);
 const nav=page=>p.click('#mobileNav [data-nav='+page+']');const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')));
 const offer=async(platform)=>{for(const [k,v] of Object.entries({platform,gross:180,cost:30,pickup:5,duration:20,destination:'Expected area',validUntil:'2026-12-22T12:00'}))await p.fill('#'+k,String(v));await p.selectOption('#category','passenger');await p.click('#offerForm [type=submit]')};
 await nav('compare');await p.click('[data-nav=shift]');await p.selectOption('#shift-asset','Passenger auto');await p.click('#shiftForm [type=submit]');
 await p.click('#waitSettings summary');await p.check('#waitOptIn');
 await offer('A');p.once('dialog',d=>d.accept());await p.click('[data-record-active]');
 await p.clock.fastForward(25*60000);
 await p.fill('#actualDropArea','Actual area');await p.check('#finishCommitmentForm input[name=safe]');await p.click('#finishCommitmentForm button[value=completed]');
 let s=await state();assert.equal(s.waitHistory.rows.length,0);
 assert.equal(s.waitHistory.pending.area,'Actual area');assert.equal(s.waitHistory.pending.vehicle,'Passenger auto');assert.equal(s.waitHistory.pending.job,'passenger');const recordedAt=s.waitHistory.pending.when;
 assert.equal(s.ledger.length,0);
 await nav('earn');await p.click('#waitSettings summary');assert.match(await p.locator('#dropWaitForm').innerText(),/Actual area.*Passenger auto/s);
 await p.fill('#dropWaitMinutes','10');await p.click('#dropWaitForm [type=submit]');assert.equal((await state()).waitHistory.rows.length,0,'future observation not accepted');
 await p.clock.fastForward(11*60000);await p.click('#dropWaitForm [type=submit]');
 s=await state();assert.equal(s.waitHistory.rows.length,1);assert.equal(s.waitHistory.pending,undefined);assert.deepEqual(s.waitHistory.rows[0],{area:'Actual area',job:'passenger',vehicle:'Passenger auto',when:recordedAt,minutes:10});
 await p.reload();await nav('earn');await p.click('#waitSettings summary');assert.equal(await p.locator('#dropWaitForm').count(),0);assert.match(await p.locator('#waitSettings summary').innerText(),/1 saved/);
 await p.uncheck('#waitOptIn');assert.equal((await state()).waitHistory,undefined);assert.equal((await state()).lastDrop.status,'completed','safety drop anchor separate from optional history');
 // Cancelling a subsequent job while consented must not invent a completed wait.
 await nav('compare');await p.click('#waitSettings summary');await p.check('#waitOptIn');await p.clock.fastForward(2000);await offer('B');p.once('dialog',d=>d.accept());await p.click('[data-record-active]');
 await p.fill('#actualDropArea','Cancelled area');await p.check('#finishCommitmentForm input[name=safe]');await p.click('#finishCommitmentForm button[value=cancelled]');
 s=await state();assert.equal(s.waitHistory.pending,undefined);assert.equal(s.waitHistory.rows.length,0);assert.equal(s.ledger.length,0);
 assert.deepEqual(errors,[]);console.log('PASS consented completed-drop draft, actual time validation, explicit wait saved once and forgotten; cancellation and no phantom earnings');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
