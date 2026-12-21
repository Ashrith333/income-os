'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-22T23:50:00+05:30'));
    await page.goto(process.env.TEST_URL);
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    await page.getByRole('button',{name:'Edit shift'}).click();
    await page.locator('#shift-asset').selectOption('Passenger auto');
    await page.locator('#shift-appointment').fill('2026-12-23T00:30');
    await page.locator('#shift-buffer').fill('10');
    await page.getByRole('button',{name:'Save shift'}).click();
    const add=async (platform,category,onward)=>{
      const data={platform,gross:'150',cost:'30',pickup:'5',duration:'10',wait:'0',onward}; 
      for(const [name,v] of Object.entries(data))await page.locator('#'+name).fill(v);
      await page.locator('#category').selectOption(category);
      await page.getByRole('button',{name:'Compare this offer'}).click();
    };
    await add('Cargo only','cargo','5');
    await add('Unknown onward','passenger','');
    await add('Late return','passenger','19');
    await add('Fits after midnight','passenger','5');
    await page.getByText('Highest estimated net/hour').waitFor();
    assert.equal(await page.locator('.offer.best h3').innerText(),'Fits after midnight');
    for(const reason of ['Selected vehicle does not fit this work','Add travel time to the appointment','Conflicts with next appointment'])await page.getByText(reason,{exact:true}).waitFor();
    await page.getByRole('button',{name:'Pause recommendations'}).click();
    await page.getByText('Recommendations are off while your shift is paused.').waitFor();
    assert.equal(await page.locator('.offer').count(),0);
    await page.reload();
    await page.locator('#mobileNav button[data-nav="compare"]').click();
    await page.getByText('Recommendations are off while your shift is paused.').waitFor();
    await page.getByRole('button',{name:'Edit shift'}).click();
    assert.equal(await page.locator('#shift-appointment').inputValue(),'2026-12-23T00:30');
    assert.equal(await page.locator('#shift-energyPerKm').inputValue(),'');
    assert.equal(await page.locator('#shift-minRate').inputValue(),'');
    await page.locator('#shift-mode').selectOption('driving');
    await page.getByRole('button',{name:'Save shift'}).click();
    await page.getByText('Recommendations are off while your shift is driving.').waitFor();
    assert.equal(await page.locator('.offer').count(),0);
    console.log('PASS: mobile manual shift planning, cargo and midnight blocks, persistent pause and no driving prompts');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
