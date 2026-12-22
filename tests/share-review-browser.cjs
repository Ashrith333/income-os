'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const ctx=await browser.newContext({viewport:{width:390,height:844}});
    await ctx.addInitScript(()=>{
      window.shareCalls=0;window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{IncomeAgent:{
        consumeSharedText:async()=>{window.shareCalls++;return window.shareCalls===1?{text:'Platform: Sample\nFare: 180\nPhone: ignored'}:window.shareCalls===2?{text:'Platform: Shared fixture\nFare: 180\nCost: 30\nPickup: 5 min\nWork: 20 minutes\nWait: 5\nPay basis: worker-payout'}:{};},
        discardSharedText:async()=>{}
      }}};
    });
    const page=await ctx.newPage();
    await page.goto(process.env.TEST_URL);
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    assert.equal(await page.evaluate(()=>window.shareCalls),0);
    await page.getByRole('button',{name:'Review text shared to Income OS'}).click();
    assert.equal(await page.locator('#gross').inputValue(),'180');
    assert.equal(await page.locator('#cost').inputValue(),'');
    assert.equal(await page.evaluate(()=>window.shareCalls),1);
    assert.equal(await page.locator('.offer').count(),0);
    assert.doesNotMatch(await page.evaluate(()=>localStorage.getItem('income-os-v0.1')||''),/ignored|Sample/);
    await page.getByRole('button',{name:'Cancel review'}).click();
    await page.getByRole('button',{name:'Review text shared to Income OS'}).click();
    assert.equal(await page.locator('#gross').inputValue(),'180');assert.equal(await page.locator('#cost').inputValue(),'30');
    await page.getByRole('button',{name:'Compare this offer'}).click();
    assert.match(await page.locator('.offer.best').innerText(),/Android share \/ self-reported/);assert.match(await page.locator('.offer.best').innerText(),/₹300/);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')).offers.find(x=>x.platform==='Shared fixture').inputSource),'share');
    await page.getByRole('button',{name:'Pause recommendations'}).click();
    assert.equal(await page.locator('#reviewSharedText').count(),0);
    assert.equal(await page.evaluate(()=>window.shareCalls),2);
    console.log('PASS: mocked Android share review is explicit, unranked until confirmed, unknown data stays unknown, paused mode suppresses review');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
