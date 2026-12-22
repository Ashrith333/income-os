'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage();
    await page.goto(process.env.TEST_URL);
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    await page.getByRole('button',{name:'Edit shift'}).click();
    await page.locator('#shift-energyPerKm').fill('2');
    await page.locator('#shift-maintenancePerKm').fill('1');
    await page.locator('#shift-minRate').fill('350');
    await page.getByRole('button',{name:'Save shift'}).click();
    await page.getByText('Distance and itemized costs',{exact:true}).click();
    await page.locator('#costMethod').selectOption('itemized');
    await page.locator('#payBasis').selectOption('worker-payout');
    for(const [k,v] of Object.entries({platform:'Manual example',gross:'170',cost:'99',pickup:'5',duration:'20',wait:'5',
      pickupKm:'1',workKm:'4',repositionKm:'0',deduction:'0',tolls:'5',other:'0'}))await page.locator('#'+k).fill(v);
    await page.getByRole('button',{name:'Compare this offer'}).click();
    const card=page.locator('.offer');
    assert.equal(await page.locator('.offer.best').count(),0);
    assert.match(await card.innerText(),/₹300/);
    assert.match(await card.innerText(),/₹50\/hour below your ₹350\/hour floor/);
    assert.match(await card.innerText(),/1 km unpaid pickup · ₹30\/km net/);
    assert.match(await card.innerText(),/Remaining costs\s+₹20/);
    await page.reload();
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    await page.getByRole('button',{name:'Edit',exact:true}).click();
    assert.equal(await page.locator('#costMethod').inputValue(),'itemized');
    assert.equal(await page.locator('#travel').inputValue(),'');
    await page.locator('#assuredBonus').fill('25');
    await page.getByRole('button',{name:'Compare this offer'}).click();
    await page.getByText('Includes ₹25 assured extra bonus.').waitFor();
    assert.equal(await page.locator('.offer.best').count(),1);
    assert.match(await card.innerText(),/Meets your ₹350\/hour floor/);
    await page.getByRole('button',{name:'Edit',exact:true}).click();
    await page.locator('#tolls').fill('');
    await page.getByRole('button',{name:'Compare this offer'}).click();
    await page.getByText('Needs details: tolls',{exact:true}).waitFor();
    assert.equal(await card.count(),0);
    console.log('PASS: reviewed manual itemized costs, per-km assumptions, payout basis, unknown cost and assured bonus');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
