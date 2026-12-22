'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:360,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:Date.parse('2026-12-22T12:00:00+05:30')});
  await page.goto(process.env.TEST_URL);await page.click('#mobileNav [data-nav=discover]');await page.click('[data-nav=readiness]');
  const owner=page.locator('[data-readiness=uber-owner]');
  assert.match(await owner.innerText(),/Needs details/);
  await page.selectOption('#readyAsset','None');await page.selectOption('#readyRental','no');await page.selectOption('#readyDoc0','no');await page.selectOption('#readyTraining','no');await page.selectOption('#readyReg-ncs','none');await page.click('#readinessForm .action');
  assert.match(await owner.innerText(),/Needs vehicle or resource/);
  assert.match(await page.innerText('[data-readiness=uber-partner]'),/Needs document/);
  assert.match(await page.innerText('[data-readiness=uc-ac]'),/Needs training/);
  assert.match(await page.innerText('[data-readiness=ncs]'),/Needs signup \/ approval/);
  assert.match(await page.innerText('[data-readiness=ncs]'),/Published fee: ₹0/);
  assert.match(await page.innerText('[data-readiness=swiggy-rent]'),/Needs vehicle or resource/);assert.match(await page.innerText('[data-readiness=swiggy-bike]'),/₹1,500/);assert.match(await page.innerText('[data-readiness=swiggy-bike]'),/first transfer date unknown/);
  await page.selectOption('#readyAsset','Car');for(let i=0;i<4;i++)await page.selectOption('#readyDoc'+i,'yes');
  await page.selectOption('#readyReg-uber-cab','approved');await page.click('#readinessForm .action');
  assert.match(await owner.innerText(),/Prepared to explore, not verified work/);
  assert.equal(await page.getByText('Intake / city: unknown.',{exact:false}).count(),9);
  await page.reload();await page.click('#mobileNav [data-nav=earn]');await page.click('[data-nav=readiness]');
  assert.match(await owner.innerText(),/Prepared to explore/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.click('#forgetReadiness');assert.match(await owner.innerText(),/Needs details/);
  assert.equal(await page.evaluate(()=>Object.hasOwn(JSON.parse(localStorage.getItem('income-os-v0.1')),'readiness')),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: public requirements, self-reported checklist, no intake assertion, reset and mobile launch links');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
