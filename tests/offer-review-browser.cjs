'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage();
    await page.clock.install({time:new Date('2026-12-22T23:50:00+05:30')});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.env.TEST_URL);
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    await page.getByText('Paste offer details for review').click();
    await page.locator('#pasteOfferText').fill('Platform: Example ride\nFare: 180\nPickup: 5\nPhone: discard-me-unrecognised');
    await page.getByRole('button',{name:'Review pasted details'}).click();
    assert.equal(await page.locator('#gross').inputValue(),'180');
    assert.equal(await page.locator('#cost').inputValue(),'');
    assert.equal(await page.locator('#payBasis').inputValue(),'unknown');
    await page.getByRole('button',{name:'Compare this offer'}).click();
    await page.getByText('Needs details: remaining cost, work time, wait time, pay basis').waitFor();
    assert.equal(await page.locator('.offer.best').count(),0);
    const snapshot=()=>page.evaluate(()=>localStorage.getItem('income-os-v0.1'));
    const original=JSON.parse(await snapshot()).offers[0];
    assert.equal(original.cost,null);
    assert.equal(original.inputSource,'paste');
    assert.doesNotMatch(await snapshot(),/discard-me/);
    await page.getByRole('button',{name:'Edit',exact:true}).click();
    await page.locator('#cost').fill('30');
    await page.locator('#duration').fill('20');
    await page.locator('#wait').fill('5');
    await page.locator('#payBasis').selectOption('worker-payout');
    await page.locator('#validUntil').fill('2026-12-22T23:51');
    await page.getByRole('button',{name:'Compare this offer'}).click();
    await page.getByText('Pasted / self-reported').waitFor();
    assert.equal((await page.locator('.offer.best .stat').innerText()).trim(),'₹300');
    const corrected=JSON.parse(await snapshot()).offers;
    assert.equal(corrected.length,1);
    assert.equal(corrected[0].id,original.id);
    await page.locator('#platform').fill('Unsaved draft');
    await page.clock.fastForward(70000);
    await page.getByText('Expired at your stated time').waitFor();
    assert.equal(await page.locator('#platform').inputValue(),'Unsaved draft');
    for(const label of ['New offer','Updated pay (older update ignored)','Offer withdrawn','Offer expired']){
      await page.locator('#stepReplay').click();
      await page.getByText(label,{exact:true}).waitFor();
    }
    assert.equal(JSON.parse(await snapshot()).offers.length,1);
    assert.equal(JSON.parse(await snapshot()).ledger.length,0);
    assert.deepEqual(errors,[]);
    console.log('PASS: paste/review without raw storage, partial/offline edit, timed expiry preserves draft, fictional replay isolated');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
