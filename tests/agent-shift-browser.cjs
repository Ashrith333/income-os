'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  let status={enabled:sessionStorage.getItem('test-native-enabled')==='yes',granted:true,count:0,requiredConsentVersion:2};
  window.__agentCalls=[];window.__agentStatus=status;
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{IncomeAgent:{
   getStatus:async()=>({...status}),
   setEnabled:async d=>{window.__agentCalls.push({...d});if(!d.enabled&&window.__failStop)throw Error('mock stop failure');status.enabled=d.enabled===true;status.count=0;sessionStorage.setItem('test-native-enabled',status.enabled?'yes':'no');},
   sendTest:async()=>{if(!status.enabled)throw Error('disabled');status.count++;return {permissionRequired:false};},
   clearWidgetEstimate:async()=>{},discardSharedText:async()=>{}
  }}};
 });
 await p.goto(process.env.TEST_URL);
 const agent=async()=>{await p.click('#mobileNav [data-nav=agent]');await p.locator('#agentConsent').waitFor();};
 const compare=async()=>p.click('#mobileNav [data-nav=compare]');
 await agent();await p.check('#agentConsent');await p.locator('#sendTest:enabled').waitFor();await p.click('#sendTest');
 await p.waitForFunction(()=>window.__agentStatus.count===1);
 await compare();await p.click('#pauseShift');await p.waitForFunction(()=>window.__agentStatus.enabled===false&&window.__agentStatus.count===0);
 await agent();assert.equal(await p.locator('#agentConsent').isDisabled(),true);assert.equal(await p.locator('#sendTest').isDisabled(),true);
 assert.match(await p.locator('#content').innerText(),/Monitoring paused for this shift/);assert.equal(await p.evaluate(()=>window.__agentStatus.granted),true);
 await compare();await p.getByRole('button',{name:'Edit shift'}).click();await p.selectOption('#shift-mode','available');await p.getByRole('button',{name:'Save shift'}).click();await agent();
 assert.equal(await p.locator('#agentConsent').isDisabled(),false);assert.equal(await p.locator('#agentConsent').isChecked(),false);await p.check('#agentConsent');await p.waitForFunction(()=>window.__agentStatus.enabled);
 await compare();await p.click('#endShift');await p.waitForFunction(()=>!window.__agentStatus.enabled);assert.match(await p.locator('#content').innerText(),/shift is ended/);await agent();assert.equal(await p.locator('#agentConsent').isDisabled(),true);assert.equal(await p.evaluate(()=>window.__agentStatus.granted),true);
 await compare();await p.getByRole('button',{name:'Edit shift'}).click();await p.selectOption('#shift-mode','available');await p.getByRole('button',{name:'Save shift'}).click();await agent();await p.check('#agentConsent');await p.waitForFunction(()=>window.__agentStatus.enabled);
 await compare();await p.getByRole('button',{name:'Edit shift'}).click();await p.selectOption('#shift-mode','driving');await p.getByRole('button',{name:'Save shift'}).click();await p.waitForFunction(()=>!window.__agentStatus.enabled);
 await p.evaluate(()=>sessionStorage.setItem('test-native-enabled','yes'));await p.reload();await p.waitForFunction(()=>window.__agentStatus.enabled===false);
 await agent();assert.equal(await p.locator('#agentConsent').isDisabled(),true);
 await p.evaluate(()=>window.__failStop=true);await p.click('#refreshAgent');await p.getByText('Unable to confirm monitoring stopped. Revoke Android notification access in Settings.',{exact:false}).first().waitFor();
 assert.deepEqual(errors,[]);console.log('PASS mocked native bridge stops on pause/end/driving/restart with OS grant retained, clears count, no auto-enable, explicit failure warning');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
