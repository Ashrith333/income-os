'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:360,height:800}});const errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(process.env.TEST_URL))external.push(r.url())});
await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);
await p.click('#mobileNav [data-nav=earn]');await p.fill('#amount','400');await p.fill('#source','source A');await p.click('#ledgerForm .action');await p.fill('#amount','100');await p.fill('#source','source B');await p.click('#ledgerForm .action');
await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=growth]');
assert.match(await p.innerText('#content'),/80% of recorded income/);assert.match(await p.innerText('#content'),/Unknown — no authorized representative data/);assert.match(await p.innerText('#content'),/No payback or income increase estimated/);assert.equal(await p.locator('#growthForm').count(),0);
assert.match(await p.locator('[data-growth-route]').first().innerText(),/Free scheme or search route/);
await p.selectOption('#growthCategory','trades');assert.match(await p.innerText('#content'),/600 notional hours/);assert.match(await p.innerText('#content'),/prerequisites|Prerequisites/);
await p.click('#toggleGrowthFixture');assert.match(await p.innerText('#content'),/24 fabricated eligible openings/);assert.match(await p.innerText('#content'),/Average fictional net ₹258\/hour/);
await p.click('#growthForm .action');assert.match(await p.locator('[data-growth-case=base]').innerText(),/₹3,380 incremental net\/month/);assert.match(await p.locator('[data-growth-case=base]').innerText(),/2 months illustrative payback/);
await p.fill('#growth-baseline','288');assert.equal((await p.locator('#growthResult').innerText()).trim(),'');
await p.fill('#growth-recurring','0');await p.click('#growthForm .action');assert.match(await p.locator('[data-growth-case=high]').innerText(),/No positive payback/);
await p.click('#toggleGrowthFixture');assert.equal(await p.locator('#growthForm').count(),0);
await p.reload();await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=growth]');assert.equal(await p.locator('#growthForm').count(),0);
assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS mobile income mix, unknown actual local demand/pay, cheap routes and prerequisites, clearly fictional scenario costs/time, negative/zero benefit, temporary scenario state; no network');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
