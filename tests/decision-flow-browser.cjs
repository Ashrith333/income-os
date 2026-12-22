'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:360,height:790}});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-22T10:00:00+05:30'));
  await page.goto(process.env.TEST_URL);
  await page.evaluate(()=>localStorage.setItem('income-os-v0.1',JSON.stringify({
    onboarding:{adult:true,language:'en',activeRole:'auto',byRole:{auto:{vehicle:'auto',locality:'Central',platforms:{
      uber:{registration:'approved',online:'online'},ola:{registration:'approved',online:'online'},rapido:{registration:'pending',online:'online'}
    }}}},profile:{asset:'Passenger auto'}
  })));
  const compare=()=>page.click('#mobileNav [data-nav=compare]');
  await page.reload();await compare();
  const add=async (platform,gross,duration,destination)=>{
    for(const [k,v] of Object.entries({platform,gross,cost:'0',pickup:'5',duration,destination,validUntil:'2026-12-22T10:15'}))await page.fill('#'+k,v);
    await page.selectOption('#category','passenger');
    await page.click('#offerForm [type=submit]');
  };
  await add('Uber','200','30','West');
  await add('Ola','160','25','East');
  await add('Rapido','900','15','North');
  await add('Unselected','990','15','North');
  assert.match(await page.innerText('#offerResults'),/Not selected for your current role/);
  const winner=()=>page.locator('.offer.best h3').innerText();
  assert.equal(await winner(),'Uber');
  assert.match(await page.innerText('#offerResults'),/Registration not approved/);
  assert.match(await page.innerText('#offerResults'),/Destination history unavailable/);
  await page.click('#waitSettings summary');
  await page.check('#waitOptIn');
  for(const [area,minutes] of [['West','25'],['East','5']]){
   for(const day of (area==='West'?[15,16,17,18,21]:['08','09',10,11,14])){
    await page.fill('#waitArea',area);
    await page.selectOption('#waitJob','passenger');
    await page.fill('#waitDate','2026-12-'+day+'T10:30');
    await page.fill('#waitMinutes',minutes);
    await page.click('#saveWait');
   }
   if(area==='West')assert.equal(await winner(),'Uber');
  }
  assert.equal(await winner(),'Ola');
  assert.match(await page.innerText('#offerResults'),/5 completed/);
  assert.match(await page.innerText('#offerResults'),/₹274/);
  await page.click('#toggleWait');assert.equal(await winner(),'Uber');
  await page.reload();await compare();
  assert.equal(await winner(),'Uber');
  await page.click('#toggleWait');assert.equal(await winner(),'Ola');
  await page.click('#waitSettings summary');await page.uncheck('#waitOptIn');
  assert.equal(await winner(),'Uber');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')).waitHistory?.rows?.length??0),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.click('[data-nav=shift]');
  await page.fill('#shift-minRate','500');
  await page.locator('#shiftForm [type=submit]').click();
  assert.match(await page.innerText('#offerResults'),/below your floor/);
  assert.equal(await page.locator('.offer.best').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: selected sources only, sparse wait, consented history reverses ranking, ignore and forget');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
