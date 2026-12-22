'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{execFileSync}=require('node:child_process');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:360,height:800}});const errs=[],external=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>{if(!r.url().startsWith(process.env.TEST_URL))external.push(r.url())});
await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);
await p.click('#mobileNav [data-nav=earn]');await p.fill('#amount','500');await p.fill('#source','PRIVATE CUSTOMER');await p.selectOption('#method','Cash');await p.click('#ledgerForm .action');await p.locator('[data-edit-entry]').click();await p.fill('#amount','450');await p.click('#ledgerForm .action');
await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=passport]');assert.match(await p.innerText('#content'),/Offline export needs no recipient/);
await p.check('#passportForm input[value=corrections]');await p.click('#passportForm .action');const review=await p.locator('#passportPreview pre').innerText();assert.match(review,/INR 450.00/);assert.match(review,/ledger-edit: 1/);assert.match(review,/independently verified: 0/);assert.doesNotMatch(review,/PRIVATE CUSTOMER/);
const dl=p.waitForEvent('download');await p.click('#downloadPassport');const file=await dl;assert.equal(file.suggestedFilename(),'income-os-private-work-passport.pdf');const text=execFileSync('pdftotext',[await file.path(),'-'],{encoding:'utf8'});assert.match(text,/INR 450.00/);assert.doesNotMatch(text,/PRIVATE CUSTOMER/);
await p.uncheck('#passportForm input[value=finance]');assert.equal(await p.locator('#downloadPassport').isDisabled(),true);
await p.click('#passportForm .action');assert.doesNotMatch(await p.locator('#passportPreview pre').innerText(),/INR 450.00/);
await p.click('#mobileNav [data-nav=today]');await p.click('#mobileNav [data-nav=profile]');await p.click('[data-nav=passport]');assert.equal(await p.locator('#passportPreview').count(),0);
assert.deepEqual(errs,[]);assert.deepEqual(external,[]);console.log('PASS actual mobile offline PDF download, field selection and stale preview invalidated, real local correction counts, no recipient or network, no private source');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
