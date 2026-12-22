'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const testUrl=process.env.TEST_URL;
const key='income-os-v0.1',recoveryKey=key+':recovery';
const badId='historic" data-unwanted="yes';
const first={id:badId,kind:'Income',amount:350,source:'Repair',date:'2026-12-21'};
const second={...first,kind:'Expense',amount:20,source:'Fuel'};
const data={
  profile:{name:'Ravi',city:'Bengaluru',skills:'Repair',asset:'Bicycle',target:35000,days:26,hours:8},
  ledger:[first,first,second,{...first,id:'other',date:'2026-02-31'},null],
  offers:{incorrect:true},saved:['service','service'],filter:'Saved',
  onboarding:{adult:true,language:'kn',activeRole:'delivery',byRole:{delivery:{locality:'JP Nagar',vehicle:'bike',platforms:{swiggy:{registration:'approved',online:'unknown'}}}}}
};
const raw=JSON.stringify(data);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(testUrl);
    await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,raw]);
    await page.reload();
    await page.getByText('Some older data needed repair.',{exact:false}).waitFor();
    await page.locator('#mobileNav button[data-nav="earn"]').click();
    assert.equal(await page.locator('[data-delete-entry]').count(),2);
    assert.equal(await page.locator('[data-unwanted]').count(),0);
    assert.equal(await page.locator('[data-delete-entry]').first().getAttribute('data-delete-entry'),badId);
    await page.locator('#mobileNav button[data-nav="profile"]').click();
    assert.equal(await page.locator('#name').inputValue(),'Ravi');
    const saved=page.waitForEvent('download');
    await page.getByRole('button',{name:'Download original local data'}).click();
    assert.deepEqual(JSON.parse(await fs.readFile(await (await saved).path(),'utf8')).originalSnapshots,[raw]);
    await page.getByRole('button',{name:'Save profile'}).click();
    const before=await page.evaluate(([k,r])=>[JSON.parse(localStorage.getItem(k)),JSON.parse(localStorage.getItem(r))],[key,recoveryKey]);
    assert.equal(before[0].ledger.length,2);
    assert.equal(before[0].ledger[1].source,'Fuel');
    assert.notEqual(before[0].ledger[1].id,before[0].ledger[0].id);
    assert.equal(before[0].onboarding.byRole.delivery.locality,'JP Nagar');
    assert.deepEqual(before[0].saved,['service']);
    assert.deepEqual(before[1],[raw]);
    await page.reload();
    await page.locator('#mobileNav button[data-nav="profile"]').click();
    const portable=page.waitForEvent('download');
    await page.getByRole('button',{name:'Export local data (JSON)'}).click();
    assert.deepEqual(JSON.parse(await fs.readFile(await (await portable).path(),'utf8')),before[0]);
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'Erase guest data'}).click();
    assert.deepEqual(await page.evaluate(([k,r])=>[localStorage.getItem(k),localStorage.getItem(r)],[key,recoveryKey]),[null,null]);
    await page.evaluate(k=>localStorage.setItem(k,'{broken: x'),key);
    await page.reload();
    await page.getByText('Some older data needed repair.',{exact:false}).waitFor();
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    const urls=await page.evaluate(async()=>{
      await fetch('./core.js?signature=synthetic');
      await fetch('./fake-private-api');
      const keys=await caches.keys();
      const cache=await caches.open(keys.find(k=>k.startsWith('income-os-public-shell:'+location.origin+'/:')));
      return (await cache.keys()).map(r=>new URL(r.url).pathname+new URL(r.url).search);
    });
    assert.equal(urls.length,17);
    assert.ok(urls.includes("/financial-sandbox.js"));
    assert.ok(urls.includes("/work-passport.js"));
    assert.ok(urls.includes("/income-growth.js"));
    assert.ok(urls.includes("/pilot-measurement.js"));
    assert.ok(urls.includes('/core.js'));
    assert.ok(urls.every(x=>!x.includes('?')&&!x.includes('private')));
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('heading',{name:'Make every hour count'}).waitFor();
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    await page.getByRole('button',{name:'Load examples'}).click();
    await page.getByText('Highest estimated net/hour').waitFor();
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('PASS: mobile recovery, conflicting ledger rows, portable export, complete local erasure, malformed JSON warning, offline offer ranking');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
