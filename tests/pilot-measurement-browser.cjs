'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const p=await b.newPage({viewport:{width:360,height:800}});const errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(process.env.TEST_URL))external.push(r.url())});
 await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);
 const open=async()=>{await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=pilotOps]');};
 const store=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1:pilot-ops-v1')||'null'));
 const offer=async()=>{await p.click('#mobileNav [data-nav=compare]');for(const [k,v] of Object.entries({platform:'PRIVATE_PROVIDER',gross:'250',cost:'50',pickup:'5',duration:'20',wait:'5',destination:'PRIVATE_ROUTE'}))await p.fill('#'+k,v);await p.click('#offerForm [type=submit]');};
 await offer();assert.equal(await store(),null);await open();assert.match(await p.innerText('#content'),/OFF \(default\)/);
 p.once('dialog',x=>x.accept());await p.click('[data-ops-consent=on]');assert.equal((await store()).enabled,true);
 await offer();await open();let s=await store();assert.equal(s.days[0].counts['offer-added'],1);assert.equal(s.days[0].counts['offer-usable-estimate'],1);assert.doesNotMatch(JSON.stringify(s),/PRIVATE_PROVIDER|PRIVATE_ROUTE|250/);
 await p.reload();await open();assert.equal((await store()).days[0].counts['offer-added'],1);
 await p.click('#previewOpsUsage');let preview=JSON.parse(await p.locator('#opsReport pre').innerText());assert.equal(preview.byDevice[0].counts['offer-added'],1);assert.equal(preview.kind,'local-optional-usage-counts-only');assert.doesNotMatch(JSON.stringify(preview),/PRIVATE_PROVIDER|PRIVATE_ROUTE|250/);
 let download=p.waitForEvent('download');await p.click('#downloadOpsReport');let dl=await download;assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path(),'utf8')),preview);
 await p.click('[data-ops-support=needs-review]');assert.match(await p.innerText('#content'),/needs-review/);
 p.once('dialog',x=>x.accept());await p.click('[data-ops-consent=off]');assert.equal((await store()).enabled,false);assert.deepEqual((await store()).days,[]);
 await offer();await open();assert.deepEqual((await store()).days,[]);assert.equal(await p.locator('#previewOpsUsage').isDisabled(),true);
 await p.click('[data-ops-fixture=on]');await p.click('#previewOpsFixture');preview=JSON.parse(await p.locator('#opsReport pre').innerText());assert.equal(preview.offers.uniqueReferenceOffers,7);assert.equal(preview.outcomes.comparablePairCoverage.denominator,3);assert.match(preview.kind,/fabricated/);
 download=p.waitForEvent('download');await p.click('#downloadOpsReport');dl=await download;assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path(),'utf8')),preview);
 await p.click('[data-ops-fixture=off]');assert.equal(await p.locator('#opsReport').count(),0);assert.equal((await store()).fixture,false);
 await p.click('#mobileNav [data-nav=profile]');p.once('dialog',x=>x.accept());await p.getByRole('button',{name:'Erase guest data'}).click();assert.equal(await store(),null);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual mobile opt-in explicit actions, no data default/opt-out, redacted JSON download, fixture reviewer numerator and denominator, local support status and full erase; no network');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
