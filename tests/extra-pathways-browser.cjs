'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:360,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.clock.install({time:Date.parse('2026-12-22T12:00:00+05:30')});await p.goto(process.env.TEST_URL);
 await p.click('#mobileNav [data-nav=discover]');await p.click('[data-nav=extraPathways]');
 assert.equal(await p.locator('[data-extra-id]').count(),8);
 assert.match(await p.locator('[data-extra-id=eshram]').innerText(),/Not paid work/);
 assert.match(await p.locator('[data-extra-id=naps]').innerText(),/not the total stipend/);
 await p.check('#extraWeekend');await p.selectOption('#extraPay','hour');await p.fill('#extraFrom','09:00');await p.fill('#extraUntil','16:00');await p.selectOption('#extraCategory','parttime');await p.click('#extraFilterForm .action');
 assert.equal(await p.locator('[data-extra-id]').count(),4);
 assert.match(await p.locator('#content').innerText(),/Verified paid-work matches · 0/);
 assert.match(await p.locator('[data-extra-id=part-time]').innerText(),/Weekend availability is not verified/);
 await p.fill('#extraUntil','');await p.click('#extraFilterForm .action');assert.match(await p.locator('#content').innerText(),/Enter both valid/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
 console.log('PASS mobile weekend/pay/time search filters, benefit and stipend labels, no unknown vendor or actual vacancy');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
