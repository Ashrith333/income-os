'use strict';
// Real local mobile UI: actual daily fee is recorded once, offer economics
// use incremental cost, no quote contributes revenue or extra fixed costs.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:360,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);
 const nav=page=>p.click('#mobileNav [data-nav='+page+']');
 const fill=async data=>{for(const [k,v] of Object.entries(data))await p.fill('#'+k,String(v))};
 await nav('earn');await p.selectOption('#kind','Income');await p.selectOption('#method','Cash');await fill({amount:500,source:'Actual earned'});await p.click('#ledgerForm .action');
 await p.selectOption('#kind','Expense');await p.selectOption('#method','Cash');await fill({amount:100,source:'Daily subscription'});await p.click('#ledgerForm .action');
 assert.match(await p.locator('.cards3').innerText(),/₹400/);
 await nav('compare');assert.match(await p.locator('#content').innerText(),/already-paid daily subscription once/);
 for(const [platform,gross,cost,pickup,duration,wait] of [['A',250,60,10,35,25],['B',180,30,5,20,5]]){
  await fill({platform,gross,cost,pickup,duration,wait,validUntil:'2026-12-22T10:30'});
  await p.click('#offerForm [type=submit]');
 }
 assert.equal(await p.locator('.offer.best h3').innerText(),'B');
 assert.match(await p.locator('.offer.best').innerText(),/₹300/);
 await nav('earn');assert.match(await p.locator('.cards3').innerText(),/₹400/);
 const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')));
 assert.equal(state.ledger.length,2);assert.equal(state.ledger.filter(x=>x.source==='Daily subscription').length,1);
 assert.equal(state.offers.length,2);assert.deepEqual(errors,[]);
 console.log('PASS fixed subscription once in actual shift ledger, incremental comparison unchanged, lower fare wins, no phantom entries');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
