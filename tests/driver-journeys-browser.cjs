'use strict';
// Three P0 journeys through actual mobile guest UI, offline after shell priming.
// No Android bridge, real offers, source or device claim.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const c=await b.newContext({viewport:{width:360,height:800}}),p=await c.newPage(),errors=[];
  p.on('pageerror',x=>errors.push(x.message));p.setDefaultTimeout(8000);
  const start=Date.parse('2026-12-22T10:00:00+05:30'),at=h=>'2026-12-22T'+h;
  await p.clock.install({time:start-1000});await p.clock.pauseAt(start);
  await p.goto(process.env.TEST_URL);
  await p.evaluate(async()=>{await navigator.serviceWorker.ready});await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await c.setOffline(true);await p.reload();await p.click('#mobileNav [data-nav=compare]');
  const fill=async(data)=>{for(const [k,v] of Object.entries(data))await p.fill('#'+k,String(v))};
  const shift=async (floor)=>{await p.click('[data-nav=shift]');await p.selectOption('#shift-asset','Passenger auto');await fill({'shift-minRate':floor,'shift-rangeKm':9});await p.click('#shiftForm [type=submit]')};
  const offer=async(data)=>{await fill(data);await p.selectOption('#category','passenger');await p.click('#offerForm [type=submit]')};
  const result=()=>p.locator('#offerResults').innerText();
  const winner=()=>p.locator('.offer.best h3').innerText();
  const ledger=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')).ledger.length);
  await shift(250);await offer({platform:'Only ride',gross:180,cost:30,pickup:5,duration:20,wait:5,destination:'New locality',validUntil:at('10:10')});
  assert.equal(await winner(),'Only ride');assert.match(await result(),/₹300/);assert.match(await result(),/₹150/);
  assert.match(await result(),/Destination history unavailable/);assert.match(await result(),/₹250/);assert.equal(await ledger(),0);
  await p.click('#clearOffers');await shift(0);
  await offer({platform:'Higher fare',gross:200,cost:0,pickup:5,duration:30,destination:'West',validUntil:at('10:15')});
  await offer({platform:'Lower fare',gross:160,cost:0,pickup:5,duration:25,destination:'East',validUntil:at('10:02')});
  assert.equal(await winner(),'Higher fare');
  await p.click('#waitSettings summary');await p.check('#waitOptIn');
  for(const [area,minutes] of [['West',25],['East',5]])for(const day of (area==='West'?[15,16,17,18,21]:['08','09',10,11,14])){
   await fill({waitArea:area,waitDate:'2026-12-'+day+'T10:30',waitMinutes:minutes});
   await p.selectOption('#waitJob','passenger');await p.click('#saveWait');
  }
  assert.equal(await winner(),'Lower fare');await p.click('#toggleWait');assert.equal(await winner(),'Higher fare');await p.click('#toggleWait');assert.equal(await winner(),'Lower fare');
  await p.clock.fastForward(121000);
  assert.equal(await winner(),'Higher fare');assert.match(await result(),/Expired at your stated time/);
  assert.equal(await ledger(),0);
  await p.click('#clearOffers');await p.clock.setSystemTime(start);
  // Use original time and explicit timestamp; no predicted second fare enters ledger.
  await offer({platform:'A',gross:180,cost:30,pickup:5,duration:20,destination:'Central',validUntil:at('10:12')});
  await p.click('[data-pair]');
  await fill({pairProvider:'B',pairArea:'Central',pairEarliest:at('10:35'),pairLatest:at('10:38'),pairExpiry:at('10:40'),pairUnload:3,pairTravel:6,pairBuffer:4,pairKm:1,pairAKm:5,pairBKm:3,pairDuration:20,pairNet:140,pairCost:10});
  await p.selectOption('#pairType','passenger');await p.selectOption('#pairStatus','scheduled_available');
  for(const id of ['Rules','Fit','Safe'])await p.check('#pair'+id);
  await p.click('#pairForm .action');assert.match(await p.innerText('#pairResult'),/Conditional pair/);
  await fill({pairLatest:at('10:37')});await p.click('#pairForm .action');assert.match(await p.innerText('#pairResult'),/Too late/);
  await fill({pairLatest:at('10:38')});await p.selectOption('#pairStatus','withdrawn');await p.click('#pairForm .action');assert.match(await p.innerText('#pairResult'),/Second offer withdrawn/);
  await p.click('[data-cancel-plan]');assert.equal(await p.locator('#pairForm').count(),0);assert.equal(await ledger(),0);
  await p.reload();await p.click('#mobileNav [data-nav=compare]');assert.equal(await winner(),'A');
  assert.equal(await p.evaluate(async()=>{try{await fetch('./uncached-offline-verification?fixture=1');return true}catch{return false}}),false);assert.deepEqual(errors,[]);
  console.log('PASS three offline mobile guest journeys: solo floor, personal wait ranking plus expiry, exact conditional pickup boundary, withdrawal and restart without phantom earnings');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
