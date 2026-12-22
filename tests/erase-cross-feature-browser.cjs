'use strict';
// Exercise deletion through the visible mobile settings; Android calls are mocked,
// so this test does not establish actual device deletion.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:360,height:800}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.nativeErase=[];
   window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',Plugins:{IncomeAgent:{
    clearWidgetEstimate:async()=>nativeErase.push('widget'),
    discardSharedText:async()=>nativeErase.push('share'),
    setEnabled:async({enabled})=>nativeErase.push(enabled?'on':'off'),
    getStatus:async()=>({enabled:false,granted:false,count:0})
   }}};
  });
  await p.clock.setFixedTime(new Date('2026-12-22T12:00:00+05:30'));
  await p.goto(process.env.TEST_URL);
  const nav=page=>p.click('#mobileNav [data-nav='+page+']');
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('income-os-v0.1')));
  await nav('earn');
  await p.fill('#amount','500');await p.fill('#source','Synthetic completed job');await p.click('#ledgerForm .action');
  await nav('compare');
  await p.click('#waitSettings summary');await p.check('#waitOptIn');
  await p.fill('#waitArea','Central');await p.selectOption('#waitJob','passenger');
  await p.fill('#waitDate','2026-12-21T11:00');await p.fill('#waitMinutes','15');await p.click('#saveWait');
  await nav('discover');await p.click('[data-nav=reminders]');
  await p.selectOption('#reminderKind','document');await p.fill('#reminderTarget','Synthetic expiry');
  await p.fill('#reminderAt','2026-12-22T11:30');await p.click('#reminderCreate .action');
  const before=await state();
  assert.equal(before.ledger.length,1);
  assert.equal(before.waitHistory.rows.length,1);
  assert.equal(await p.locator('[data-reminder-review]').count(),1);
  await p.evaluate(()=>nativeErase.length=0);
  await nav('profile');p.once('dialog',d=>d.accept());
  await p.getByRole('button',{name:'Erase all Income OS data'}).click();
  await p.getByRole('heading',{name:'Make every hour count'}).waitFor();
  assert.equal(await state(),null);
  const effects=await p.evaluate(()=>nativeErase);
  for(const effect of ['widget','share','off'])assert.ok(effects.includes(effect),effect);
  await p.reload();await nav('discover');await p.click('[data-nav=reminders]');
  assert.equal(await p.locator('[data-reminder-review]').count(),0);
  assert.doesNotMatch(await p.locator('#content').innerText(),/Synthetic expiry/);
  await nav('earn');assert.equal(await p.locator('[data-delete-entry]').count(),0);
  await nav('compare');await p.click('#waitSettings summary');assert.equal(await p.locator('#waitOptIn').isChecked(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS local erase removes earnings, consented wait history, scheduled reminder and native mock widget/share/agent state; no actual native deletion claimed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
