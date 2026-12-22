'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:360,height:800}});const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(process.env.TEST_URL))requests.push(r.url());});
await p.clock.install({time:Date.parse('2026-12-22T10:00:00+05:30')});await p.goto(process.env.TEST_URL);await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=document]');
const img=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=800;c.height=600;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,800,600);return c.toDataURL('image/png').split(',')[1]});
await p.fill('#docExpiry','2027-01-15');await p.selectOption('#docMatch','mismatch');await p.locator('#docImage').setInputFiles({name:'PRIVATE-ID.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});await p.click('#documentCheckForm .action');
await p.locator('#docResult').waitFor();assert.match(await p.innerText('#docResult'),/Retake suggested/);assert.match(await p.innerText('#docResult'),/Mismatch found/);assert.match(await p.innerText('#docResult'),/Issuer verification: unknown/);assert.equal(await p.locator('#docImage').inputValue(),'');
const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')||'{}'));
assert.doesNotMatch(JSON.stringify(await state()),/PRIVATE-ID|documentResult|data:image/);
await p.click('#docReminder');assert.match(await p.innerText('#docMessage'),/Generic local renewal reminder saved/);assert.equal((await state()).reminders.rows[0].target,'Driving licence renewal');assert.equal((await state()).reminders.rows[0].at,'2027-01-08T09:00');
await p.clock.fastForward(121000);assert.equal(await p.locator('#docResult').count(),0);assert.match(await p.innerText('#docMessage'),/expired and cleared/);
await p.fill('#docExpiry','2026-12-21');await p.selectOption('#docMatch','matches');await p.click('#documentCheckForm .action');await p.locator('#docResult').waitFor();assert.match(await p.innerText('#docResult'),/Past date reported/);assert.match(await p.innerText('#docResult'),/quality unknown/);
await p.click('#clearDocumentCheck');assert.equal(await p.locator('#docResult').count(),0);
await p.locator('#docImage').setInputFiles({name:'fake.png',mimeType:'image/png',buffer:Buffer.from('not an image')});await p.click('#documentCheckForm .action');await p.getByText('Unsupported or unreadable image.',{exact:false}).waitFor();
await p.click('#mobileNav [data-nav=today]');await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=document]');assert.equal(await p.locator('#docResult').count(),0);
assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log('PASS mobile local synthetic image quality/mismatch/expiry, generic reminder, temporary timeout/cancel, unsupported image, no raw file/state/network or verification');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
