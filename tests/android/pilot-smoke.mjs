// Explicitly opted-in disposable emulator only. This touches the pilot's synthetic
// notification permissions and one fictional estimate. No external providers.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const serial=process.env.ANDROID_SERIAL, name=process.env.INCOME_TEST_AVD;
assert.match(serial??'',/^emulator-\d+$/);
assert.ok(name && process.env.INCOME_DISPOSABLE==='yes','Opt in to a disposable AVD');
const app='com.incomeos.pilot',listener=app+'/.PilotNotificationListener';
const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:120000}).trim();
const shell=command=>adb('shell',command);
assert.equal(shell('getprop ro.kernel.qemu'),'1');
assert.equal(adb('emu','avd','name').split(/\r?\n/)[0].trim(),name);
assert.equal(shell('getprop sys.boot_completed'),'1');
const apk=process.env.PILOT_APK||'android/app/build/outputs/apk/debug/app-debug.apk';
const digest=createHash('sha256').update(readFileSync(apk)).digest('hex');
assert.equal(shell('sha256sum "$(pm path '+app+' | head -1 |cut -d: -f2)"').split(/\s+/)[0],digest);
console.log('Installed',digest,'on',name,'API',shell('getprop ro.build.version.sdk'));
const deadline=Number(process.env.AVD_TIMEOUT_MS)||180000;
async function until(fn,label){
  const end=Date.now()+deadline;
  do{const result=await fn();if(result)return result;await sleep(1500)}while(Date.now()<end);
  throw Error('Timed out waiting for '+label);
}
let ws,port,number=0;
function disconnect(){
  if(ws)ws.close();
  if(port)adb('forward','--remove','tcp:'+port);
  ws=null;port=null;
}
async function attach(){
  const pid=await until(()=>shell('pidof '+app+' || true'),'pilot PID');
  assert.match(pid,/^\d+$/);
  port=adb('forward','tcp:0','localabstract:webview_devtools_remote_'+pid);
  const url='http://127.0.0.1:'+port;
  const tab=await until(async()=>{
    try{
      const pages=await (await fetch(url+'/json/list',{signal:AbortSignal.timeout(8000)})).json();
      return pages.find(p=>p.url.startsWith('https://localhost/')&&p.webSocketDebuggerUrl);
    }catch{return false}
  },'Income OS WebView');
  const endpoint=new URL(tab.webSocketDebuggerUrl);
  ws=new WebSocket('ws://127.0.0.1:'+port+endpoint.pathname);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=()=>reject(Error('WebView connection'))});
  await until(()=>evaluate("!!document.querySelector('#content h1')"),'home render');
}
async function evaluate(expression){
  const id=++number;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('WebView timeout')),deadline);
    ws.onmessage=({data})=>{
      const reply=JSON.parse(data); if(reply.id!==id)return;
      clearTimeout(timer);
      if(reply.error||reply.result.exceptionDetails)return reject(Error('Pilot WebView script failed at step '+id));
      resolve(reply.result.result.value);
    };
    ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}));
  });
}
const click=sel=>evaluate('document.querySelector('+JSON.stringify(sel)+').click()');
const nav=page=>click('#mobileNav [data-nav='+page+']');
const status=()=>evaluate('window.Capacitor.Plugins.IncomeAgent.getStatus()');
const permission=enabled=>shell('cmd notification '+(enabled?'allow_listener ':'disallow_listener ')+listener);
const gate=async expected=>until(async()=>{const s=await status();return Object.entries(expected).every(([k,v])=>s[k]===v)},'status '+JSON.stringify(expected));
const open=()=>shell('am start -n '+app+'/.MainActivity');
const review=async()=>{
  await nav('compare');
  assert.equal(await evaluate("document.querySelector('#gross').value"),'');
  await click('#reviewSharedText');
  await until(()=>evaluate("document.querySelector('#platform').value==='Fixture'"),'shared draft');
  assert.equal(await evaluate("document.querySelector('#gross').value"),'180');
  assert.equal(await evaluate("document.querySelector('#cost').value"),'');
  assert.equal(await evaluate("JSON.stringify(localStorage).includes('Fixture')"),false);
  await click('#cancelOfferEdit');
  assert.deepEqual(await evaluate('window.Capacitor.Plugins.IncomeAgent.consumeSharedText()'),{});
  console.log('PASS shared text entered review once, missing cost stayed blank, no automatic save');
};
async function permissions(){
  permission(false);
  shell('pm revoke '+app+' android.permission.POST_NOTIFICATIONS');
  open();await attach();await nav('agent');
  await gate({granted:false});
  await evaluate('window.Capacitor.Plugins.IncomeAgent.setEnabled({enabled:false})');
  await evaluate('refreshAgent()');
  await click('#agentConsent');
  await gate({enabled:true,granted:false,count:0});
  assert.equal(await evaluate("document.querySelector('#sendTest').disabled"),true);
  console.log('PASS denied access keeps test off');
  permission(true);
  await gate({enabled:true,granted:true,count:0});
  // Matching tag and numeric ID from an off-list package must not pass the listener.
  assert.equal(shell('pm path com.incomeos.fixture').startsWith('package:'),true);
  shell('am start -n com.incomeos.fixture/.Sender -a com.incomeos.fixture.NOISE');
  await until(()=>shell('cmd notification list').includes('com.incomeos.fixture'),'fixture notification posted');
  await gate({enabled:true,count:0});
  console.log('PASS matching tag and ID from another app ignored');
  await evaluate('refreshAgent()');
  await click('#sendTest');
  await until(()=>shell('dumpsys window |grep mCurrentFocus || true').includes('permissioncontroller'),'Android alert permission prompt');
  shell('input keyevent BACK');
  await gate({count:0});
  shell('pm grant '+app+' android.permission.POST_NOTIFICATIONS');
  await evaluate('refreshAgent()');await click('#sendTest');
  await gate({count:1});await sleep(2500);await gate({count:1});
  console.log('PASS synthetic notification counted exactly once');
  await click('#agentConsent');
  await gate({enabled:false,granted:true,count:0});
  await evaluate('refreshAgent()');await click('#agentConsent');await gate({enabled:true,granted:true});
  await click('#sendTest');await gate({count:1});
  permission(false);await gate({granted:false,enabled:false,count:0});
  console.log('PASS local disable and OS revocation clear the synthetic count');
}
async function offline(){
  if(!ws){open();await attach()}
  await nav('compare');
  assert.equal(await evaluate('navigator.onLine'),false);
  await evaluate(`(()=>{const f=document.querySelector('#offerForm');
    for(const [k,v] of Object.entries({platform:'Offline pilot',gross:180,cost:30,pickup:5,duration:20,wait:5}))f.elements[k].value=v;
    f.requestSubmit()})()`);
  assert.match(await evaluate("document.querySelector('.offer.best').innerText"),/₹300/);
  disconnect();shell('am force-stop '+app);open();await attach();await nav('compare');
  const card=await evaluate("document.querySelector('.offer.best').innerText");
  assert.match(card,/Offline pilot/);assert.match(card,/Expiry unknown/);
  console.log('PASS offline manual comparison and persisted restart');
}
// Exercise the actual guest forms in this debug WebView. Restore the synthetic
// shift and offers afterwards so this stage can run before or after offline.
async function decisions(){
  if(!ws){open();await attach()}
  const result=await evaluate(`(()=>{
    const original=state,stored=localStorage.getItem(key),realNow=Date.now;
    try{
      let clock=Date.parse('2026-12-22T12:50:00+05:30');
      Date.now=()=>clock;
      state=structuredClone(DEFAULT);
      const fill=(selector,values)=>{
        const form=document.querySelector(selector);
        for(const [k,v] of Object.entries(values))form.elements[k].value=v;
        form.requestSubmit();
      };
      const winner=()=>document.querySelector('.offer.best h3')?.innerText;
      const show=()=>document.querySelector('#offerResults').innerText;
      go('compare');
      document.querySelector('#demoOffers').click();
      fill('#offerForm',{platform:'Estimate',gross:80,cost:30,pickup:10,duration:20,wait:25,onward:20});
      const demoSeparated=winner()==='Estimate'&&show().includes('Expiry unknown');
      const first=state.offers[0].recordedAt;
      fill('#offerForm',{platform:'Timed',gross:50,cost:30,pickup:10,duration:20,wait:25,onward:20,validUntil:'2026-12-22T12:51'});
      const dated=winner()==='Timed'&&document.querySelectorAll('.offer').length===1;
      clock+=62000;
      state=loadState();
      render();
      const expired=winner()==='Estimate'&&show().includes('Expired at your stated time');
      document.querySelector('.offer [data-edit-offer]').click();
      fill('#offerForm',{gross:180});
      const entry=loadState().offers.find(x=>x.platform==='Estimate');
      const preserved=first===clock-62000&&entry.recordedAt===first&&entry.reviewedAt===clock;
      go('shift');
      fill('#shiftForm',{appointment:'2026-12-22T13:57',buffer:15});
      const onward=show().includes('50 min total')&&show().includes('₹180');
      clock+=62000;
      updateOfferResults();
      return {demoSeparated,dated,expired,preserved,onward,blocked:show().includes('Conflicts with next appointment')};
    }finally{
      Date.now=realNow;
      state=original;
      if(stored===null)localStorage.removeItem(key);else localStorage.setItem(key,stored);
      draftOffer=null;editingOffer=null;go('compare');
    }
  })()`);
  assert.deepEqual(result,{demoSeparated:true,dated:true,expired:true,preserved:true,onward:true,blocked:true});
  console.log('PASS WebView capture time on edit, demo and undated separation, expiry and appointment denominator');
}
async function backgroundFixture(){
  open();await attach();await nav('agent');
  await evaluate('window.Capacitor.Plugins.IncomeAgent.setEnabled({enabled:false})');
  permission(true);shell('pm grant '+app+' android.permission.POST_NOTIFICATIONS');
  await evaluate('window.Capacitor.Plugins.IncomeAgent.setEnabled({enabled:true,consentVersion:2})');
  await gate({granted:true,enabled:true,count:0});
  await evaluate('window.Capacitor.Plugins.IncomeAgent.sendBackgroundTest()');
  disconnect();shell('input keyevent HOME');
  await until(()=>!shell('dumpsys window |grep mCurrentFocus || true').includes(app),'launcher focus');
  await until(()=>{
    // Debug-only, disposable own-app preferences: verify receipt while WebView is not foregrounded.
    const x=shell('run-as '+app+' cat shared_prefs/income_agent_pilot.xml');
    return /name="fixture_background" value="true"/.test(x)&&/name="fixture_rate" value="30000"/.test(x)&&x.includes('>C02<')&&/name="fixture_result_posted" value="true"/.test(x);
  },'background fixture decision');
  await until(()=>shell('cmd notification list').includes('incomeos_fictional_result'),'distinct fictional output notification while launcher focused');
  // Only the own synthetic output in the isolated emulator, never a worker's shade.
  shell('cmd statusbar expand-notifications');
  await until(()=>{
    const xml=shell('uiautomator dump /data/local/tmp/income-shade.xml >/dev/null && cat /data/local/tmp/income-shade.xml');
    return xml.includes('Income OS · fictional test')&&xml.includes('₹300/hour')&&xml.includes('not live');
  },'actual fictional result visible in notification shade');
  shell('cmd statusbar collapse');
  open();await attach();
  assert.deepEqual((await status()).fixture,{version:1,caseId:'C02',ratePaisePerHour:30000,backgroundPost:true,resultPosted:true});
  await evaluate('window.Capacitor.Plugins.IncomeAgent.setEnabled({enabled:false})');
  assert.equal((await status()).fixture,undefined);
  await until(()=>!shell('cmd notification list').includes('incomeos_fictional_result'),'fictional output removed on disable');
  console.log('PASS background self-notification produces isolated fictional decision and disable clears it');
}
const stage=process.argv[2]||'all';
try{
  if(stage==='all'||stage==='permissions')await permissions();
  if(stage==='all'||stage==='decisions')await decisions();
  if(stage==='background'){if(ws)disconnect();await backgroundFixture();}
  if(stage==='all'||stage==='offline')await offline();
  if(stage==='all'||stage==='share'){
    shell("am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Platform: Fixture\nFare: 180' -p "+app);
    if(!ws)await attach();await sleep(2500);await review();
  }
  if(stage==='chooser'){
    open();await attach();await nav('compare');
    shell('am start -n com.incomeos.fixture/.Sender');
    const point=await until(()=>{
      const xml=shell('uiautomator dump /data/local/tmp/income-fixture.xml >/dev/null && cat /data/local/tmp/income-fixture.xml');
      const row=xml.split('<node ').find(node=>/text="Income OS"/.test(node));
      return row?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    },'Income OS share target');
    const [,x1,y1,x2,y2]=point.map(Number);
    shell('input tap '+Math.floor((x1+x2)/2)+' '+Math.floor((y1+y2)/2));
    await until(()=>shell('dumpsys window |grep mCurrentFocus || true').includes(app),'chooser returned');
    await review();
    console.log('PASS separate app → system chooser → Income OS');
  }
  assert.ok(['permissions','offline','share','all','chooser','decisions','background'].includes(stage));
  // Screenshot is real device output, only this explicitly authorized disposable fixture.
  try{
    mkdirSync('.tool-cache/device-screens',{recursive:true});
    const png=execFileSync('adb',['-s',serial,'exec-out','screencap','-p'],{timeout:20000,maxBuffer:8*1024*1024});
    if(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))writeFileSync('.tool-cache/device-screens/'+stage+'.png',png);
  }catch{}
}catch(error){
  console.error('Stage failed:',String(error.message||error));
  for(const [label,cmd] of [['activity','dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity"'],['webview','dumpsys webviewupdate'],['runtime','logcat -d -t 80 -s AndroidRuntime chromium Capacitor']]){
    try{console.error(label,execFileSync('adb',['-s',serial,'shell',cmd],{encoding:'utf8',timeout:15000,maxBuffer:256*1024}).slice(-3500));}catch{}
  }
  throw error;
}finally{
  disconnect();
  if(['permissions','all','background'].includes(stage))permission(false);
}
