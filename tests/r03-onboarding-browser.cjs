const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TEST_URL||'http://localhost:8080';
const key='income-os-v0.1';
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
  const errors=[],outbound=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(new URL(r.url()).origin!==new URL(url).origin)outbound.push(r.url());});
  await page.addInitScript(()=>{
    window.capCalls=[];
    window.Capacitor={getPlatform:()=> 'android',isNativePlatform:()=>true,Plugins:{IncomeAgent:new Proxy({},{
      get:(_,method)=>()=>{capCalls.push(method);throw Error('Unexpected permission bridge call');}
    })}};
    if(window.Notification)window.Notification.requestPermission=()=>{capCalls.push('browser permission');throw Error('Unexpected permission request');};
  });
  await page.goto(url);
  const stored=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const start=()=>page.getByRole('button',{name:'Set up work platforms'}).click();
  let button=()=>page.getByRole('button',{name:'Continue to setup'});
  await start();
  assert.equal(await page.locator('#pilotPlatformsForm').count(),0);
  await button().click();
  assert.equal(await page.locator('#pilotPlatformsForm').count(),0);
  await page.getByRole('button',{name:'Skip and go back'}).click();
  await page.locator('.mobile-nav [data-nav=compare]').click();
  await page.getByRole('button',{name:'Load examples'}).click();
  assert.match(await page.locator('.offer.best').innerText(),/Example B · Demo/);
  assert.match(await page.locator('main').innerText(),/No gig platforms are connected/);
  await page.locator('.mobile-nav [data-nav=today]').click();
  await start();
  await page.locator('#pilotAdult').check();
  await button().click();
  assert.equal(await page.locator('.pilot-platform').count(),8);
  for(const name of ['Uber','Ola','Rapido','Namma Yatri','Swiggy','Zomato','Porter','Other'])
    assert.equal(await page.locator('legend').getByText(name,{exact:true}).count(),1);
  await page.locator('#pilotVehicle').selectOption('auto');
  await page.locator('#pilotLocality').fill('Jayanagar');
  await page.locator('#pilot-uber-registration').selectOption('approved');
  await page.locator('#pilot-uber-online').selectOption('online');
  await page.locator('#pilot-rapido-registration').selectOption('pending');
  await page.getByRole('button',{name:'Save this role'}).click();
  assert.equal(await page.locator('[data-readable=false][data-permitted=false][data-connected=false]').count(),8);
  assert.equal(await page.locator('[data-nav=readiness]').count(),1);
  let s=await stored();
  assert.deepEqual(s.onboarding.byRole.auto,{vehicle:'auto',locality:'Jayanagar',platforms:{
    uber:{registration:'approved',online:'online'},rapido:{registration:'pending',online:'unknown'}
  }});
  await page.locator('#pilotRole').selectOption('delivery');
  await page.locator('#pilotVehicle').selectOption('bike');
  await page.locator('#pilotLocality').fill('JP Nagar');
  await page.locator('#pilot-swiggy-registration').selectOption('approved');
  await page.getByRole('button',{name:'Save this role'}).click();
  await page.reload();
  await start();
  assert.equal(await page.locator('#pilotRole').inputValue(),'delivery');
  assert.equal(await page.locator('#pilot-swiggy-registration').inputValue(),'approved');
  assert.equal(await page.locator('#pilotLocality').inputValue(),'JP Nagar');
  await page.locator('#pilotRole').selectOption('auto');
  assert.equal(await page.locator('#pilot-uber-registration').inputValue(),'approved');
  assert.equal(await page.locator('#pilot-uber-online').inputValue(),'online');
  assert.equal(await page.locator('#pilot-rapido-registration').inputValue(),'pending');
  assert.equal(await page.locator('#pilot-swiggy-registration').inputValue(),'none');
  await page.getByRole('button',{name:'Save none yet'}).click();
  assert.deepEqual((await stored()).onboarding.byRole.auto.platforms,{});
  assert.deepEqual((await stored()).onboarding.byRole.delivery.platforms.swiggy,{registration:'approved',online:'unknown'});
  assert.equal(await page.locator('#pilotGuide').isVisible(),true);
  await page.getByRole('button',{name:'View the work guide'}).click();
  assert.match(await page.locator('h1').innerText(),/Find work/);
  await page.locator('.mobile-nav [data-nav=profile]').click();
  await start();
  await page.locator('#pilotLanguage').selectOption('kn');
  assert.match(await page.locator('section[lang=kn] h1').innerText(),/ನನ್ನ ಕೆಲಸದ ಆ್ಯಪ್‌ಗಳು/);
  assert.equal(await page.getByRole('button',{name:'ಕೆಲಸದ ಮಾರ್ಗದರ್ಶಿ ನೋಡಿ'}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#pilotLocality').fill('Language draft');
  await page.locator('#pilot-ola-registration').selectOption('pending');
  for(const lang of ['hi','te','kn']){
    await page.locator('#pilotLanguage').selectOption(lang);
    assert.equal(await page.locator('#pilotLocality').inputValue(),'Language draft');
    assert.equal(await page.locator('#pilot-ola-registration').inputValue(),'pending');
    assert.equal(await page.locator('section[lang='+lang+']').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,lang);
  }
  assert.equal((await stored()).onboarding.byRole.auto.locality,'Jayanagar');
  assert.deepEqual(await page.evaluate(()=>window.capCalls),[]);
  assert.deepEqual(outbound,[]);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('PASS R03: age gate, skip/manual demo, all platform choices, role persistence, none guide, source separation, Kannada, no permission or external calls');
})().catch(e=>{console.error(e);process.exit(1)});
