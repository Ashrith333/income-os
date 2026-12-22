'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:360,height:800}});const errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(process.env.TEST_URL))external.push(r.url())});
await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);
const open=async()=>{await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=directJobs]');};
const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')||'{}'));
await open();
async function schedule(start,service='Cleaning',repeat='once',alias='Private client'){
 await p.selectOption('#direct-service',service);await p.fill('#direct-start',start);await p.fill('#direct-duration','60');await p.fill('#direct-quote','500');await p.fill('#direct-alias',alias);await p.selectOption('#direct-repeat',repeat);await p.click('#directScheduleForm .action');
}
await schedule('2026-12-22T11:00','Cleaning','weekly','Private client A');const a=(await state()).directJobs[0].id;assert.equal((await state()).ledger.length,0);
await schedule('2026-12-22T11:30','Carpentry','once','Private client B');assert.match(await p.locator('#directMessage').innerText(),/overlap/);
await p.locator('[data-direct-row="'+a+'"] [data-direct-edit]').click();await p.fill('#direct-start','2026-12-22T13:00');await p.click('#directScheduleForm .action');assert.match(await p.locator('#directMessage').innerText(),/Local slot saved/);
await schedule('2026-12-22T11:30','Carpentry','once','Private client B');const bid=(await state()).directJobs.find(j=>j.id!==a).id;
assert.equal((await state()).directJobs.length,2);
p.once('dialog',x=>x.accept());await p.locator('[data-direct-row="'+a+'"] [data-direct-repeat]').click();
assert.equal((await state()).directJobs.length,3);assert.equal((await state()).directJobs.find(j=>j.start==='2026-12-29T13:00').alias,'');
p.once('dialog',x=>x.accept());await p.locator('[data-direct-row="'+a+'"] [data-direct-remove-alias]').click();
assert.equal((await state()).directJobs.find(j=>j.id===a).alias,'');assert.equal((await state()).ledger.length,0);
await p.click('#mobileNav [data-nav=compare]');await p.click('[data-nav=shift]');assert.equal(await p.inputValue('#shift-appointment'),'');await p.click('#shiftForm .action');
assert.match(await p.innerText('#content'),/appointment|Compare offers/);
await p.clock.fastForward(91*60000);await p.getByText('A local direct-job slot is reserved.',{exact:false}).waitFor();assert.equal(await p.locator('#offerResults').count(),0);
await p.clock.fastForward(60*60000);await p.locator('#offerResults').waitFor();
await open();await p.locator('[data-direct-row="'+bid+'"] [data-direct-complete]').click();await p.fill('#direct-pay','500');await p.selectOption('#direct-method','Cash');await p.fill('#direct-cost','50');await p.selectOption('#direct-costMethod','Cash');await p.check('#directCompleteForm input[name=confirmed]');await p.click('#directCompleteForm .action');
assert.equal((await state()).ledger.length,2);assert.match(await p.locator('#directShare').innerText(),/Actual agreed work pay: ₹500/);assert.doesNotMatch(await p.locator('#directShare pre').innerText(),/Private client/);
const download=p.waitForEvent('download');await p.click('#downloadDirectShare');const dl=await download;assert.doesNotMatch(fs.readFileSync(await dl.path(),'utf8'),/Private client/);
await p.click('#mobileNav [data-nav=earn]');assert.match(await p.innerText('.cards3'),/₹450/);await p.reload();await p.click('#mobileNav [data-nav=earn]');assert.match(await p.innerText('.cards3'),/₹450/);
await p.clock.fastForward(90*60000);await open();await p.locator('[data-direct-row="'+a+'"] [data-direct-complete]').click();await p.fill('#direct-pay','500');await p.selectOption('#direct-method','Pending');await p.check('#directCompleteForm input[name=confirmed]');await p.click('#directCompleteForm .action');
assert.equal((await state()).ledger.length,3);p.once('dialog',x=>x.accept());await p.locator('[data-direct-row="'+a+'"] [data-direct-reminder]').click();assert.match(await p.locator('#directMessage').innerText(),/reminder saved/);
await p.click('#mobileNav [data-nav=earn]');await p.fill('#payoutAmount','200');await p.selectOption('#payoutMethod','Bank');await p.click('#payoutForm .action');
await open();assert.match(await p.locator('[data-direct-row="'+a+'"]').innerText(),/received ₹200 · due ₹300/);
assert.equal((await state()).ledger.filter(x=>x.kind==='Income').length,2);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual mobile direct quote/reschedule releases slot, weekly copy, alias deletion, compare paused at reserved slot, actual cash once, private downloaded receipt, pending reminder and partial payment; no network');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
