// UIAutomator-based actual chooser + explicit review + offline persisted estimate.
// Disposable AVD and fictional inputs only. No live apps, customer data or DevTools.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const serial=process.env.ANDROID_SERIAL,name=process.env.INCOME_TEST_AVD;
assert.match(serial??'',/^emulator-\d+$/);assert.ok(name&&process.env.INCOME_DISPOSABLE==='yes');
const app='com.incomeos.pilot';
const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:120000,maxBuffer:1024*1024}).trim();
const shell=cmd=>adb('shell',cmd);
assert.equal(shell('getprop ro.kernel.qemu'),'1');assert.equal(adb('emu','avd','name').split(/\r?\n/)[0].trim(),name);
assert.equal(shell('getprop sys.boot_completed'),'1');assert.equal(shell('settings get global airplane_mode_on'),'1');
const apk=process.env.PILOT_APK||'android/app/build/outputs/apk/debug/app-debug.apk',digest=createHash('sha256').update(readFileSync(apk)).digest('hex');
assert.equal(shell('sha256sum "$(pm path '+app+' | head -1 | cut -d: -f2)"').split(/\s+/)[0],digest);
console.log('UI share installed APK',digest);
const xml=()=>{try{return shell('rm -f /data/local/tmp/income-ui-share.xml; uiautomator dump /data/local/tmp/income-ui-share.xml >/dev/null && cat /data/local/tmp/income-ui-share.xml')}catch{return ''}};
async function wait(fn,label,ms=180000){const deadline=Date.now()+ms;do{try{const r=fn();if(r)return r}catch{}await sleep(3000)}while(Date.now()<deadline);throw Error('Timed out: '+label);}
const find=(body,name)=>body.split('<node ').find(n=>n.includes('text="'+name+'"')||n.includes('content-desc="'+name+'"')||n.includes('text="'+name+' ')||n.includes('content-desc="'+name+' '));
async function tap(name,scroll=false){
 const node=await wait(()=>{const n=find(xml(),name);if(n&&!n.includes('enabled="false"'))return n;if(scroll)shell('input swipe 180 680 180 350 350');return null;},name);
 const m=node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);assert.ok(m,name);
 const [x1,y1,x2,y2]=m.slice(1).map(Number);assert.ok(x2>x1&&y2>y1,name);
 shell('input tap '+Math.floor((x1+x2)/2)+' '+Math.floor((y1+y2)/2));await sleep(500);
}
async function openCompare(start=true){
 if(start)shell('am start -W -n '+app+'/.MainActivity');
 await wait(()=>shell('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" || true').includes(app),'app foreground');
 await wait(()=>xml().length>0,'accessible foreground');
 if(!xml().includes('Review text shared to Income OS'))await tap('Compare');
 await wait(()=>xml().includes('Review text shared to Income OS'),'compare page');
}
function screenshot(n){mkdirSync('.tool-cache/device-screens',{recursive:true});const png=execFileSync('adb',['-s',serial,'exec-out','screencap','-p'],{timeout:30000,maxBuffer:8*1024*1024});assert.ok(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));writeFileSync('.tool-cache/device-screens/'+n+'.png',png);}
try{
 await openCompare();
 assert.ok(shell('pm path com.incomeos.fixture').startsWith('package:'));
 shell('am start -n com.incomeos.fixture/.Sender');
 await tap('Income OS',true);
 await wait(()=>shell('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" || true').includes(app),'chooser delivered');
 await openCompare(false);await tap('Review text shared to Income OS',true);
 const partial=await wait(()=>{const v=xml();return v.includes('Fixture')&&v.includes('180')?v:null;},'explicit partial review');
 assert.ok(partial.includes('Fixture')&&partial.includes('180'));
 assert.ok(!partial.includes('Highest estimated net/hour'));
 screenshot('native-shared-review');
 await tap('Cancel review',true);
 console.log('PASS actual Android chooser delivered a fictional partial draft, no competing offer prior to review');
 shell("am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Platform: Offline native fixture\nFare: 180\nCost: 30\nPickup: 5\nWork: 20\nWait: 5\nPay basis: worker-payout' -p "+app);
 await openCompare(false);await tap('Review text shared to Income OS',true);
 await wait(()=>xml().includes('Offline native fixture'),'explicit offline full draft');
 await tap('Compare this offer',true);
 // Scroll the WebView to the top to inspect the result after submitting the draft.
 shell('input swipe 180 240 180 780 350');shell('input swipe 180 240 180 780 350');
 await wait(()=>{const v=xml();return v.includes('Offline native fixture')&&v.includes('300');},'offline computed rate');
 screenshot('native-offline-comparison');
 shell('am force-stop '+app);await openCompare();
 await wait(()=>{const v=xml();return v.includes('Offline native fixture')&&v.includes('300');},'persisted rate after force-stop');
 assert.equal(shell('settings get global airplane_mode_on'),'1');
 console.log('PASS actual explicit native share, offline calculation and restart with persisted self-reported offer');
}catch(e){console.error('UI share failed:',String(e.message||e));try{console.error(shell('dumpsys activity exit-info '+app).slice(-4000));}catch{}throw e;}
