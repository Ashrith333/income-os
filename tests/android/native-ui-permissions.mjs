// Real Android UI automation alternative to WebView DevTools. Only a disposable
// emulator, own synthetic count/preferences and controlled second sender.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const serial=process.env.ANDROID_SERIAL,name=process.env.INCOME_TEST_AVD;
assert.match(serial??'',/^emulator-\d+$/);assert.ok(name&&process.env.INCOME_DISPOSABLE==='yes');
const app='com.incomeos.pilot',listener=app+'/.PilotNotificationListener',sender='com.incomeos.fixture';
const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:120000,maxBuffer:1024*1024}).trim();
const shell=cmd=>adb('shell',cmd);
assert.equal(shell('getprop ro.kernel.qemu'),'1');assert.equal(adb('emu','avd','name').split(/\r?\n/)[0].trim(),name);
assert.equal(shell('getprop sys.boot_completed'),'1');assert.equal(shell('settings get global airplane_mode_on'),'1');
const apk=process.env.PILOT_APK||'android/app/build/outputs/apk/debug/app-debug.apk',digest=createHash('sha256').update(readFileSync(apk)).digest('hex');
assert.equal(shell('sha256sum "$(pm path '+app+' | head -1 | cut -d: -f2)"').split(/\s+/)[0],digest);
console.log('UI permissions installed APK',digest);
const testPrefs=()=>{try{return shell('run-as '+app+' cat shared_prefs/income_agent_pilot.xml')}catch{return ''}};
const state=()=>{const x=testPrefs();return {enabled:/name="enabled" value="true"/.test(x)&&/name="consent_version" value="2"/.test(x),count:Number(/name="count" value="(\d+)"/.exec(x)?.[1]??0),background:/name="fixture_background" value="true"/.test(x),rate:Number(/name="fixture_rate" value="(\d+)"/.exec(x)?.[1]??0)}};
const wait=async(fn,label,ms=120000)=>{
 const deadline=Date.now()+ms;let last;
 do{try{last=await fn();if(last)return last;}catch{}await sleep(2500)}while(Date.now()<deadline);
 throw Error('Timed out: '+label);
};
const xml=()=>{try{return shell('rm -f /data/local/tmp/income-ui-permissions.xml; uiautomator dump /data/local/tmp/income-ui-permissions.xml >/dev/null && cat /data/local/tmp/income-ui-permissions.xml')}catch{return ''}};
const find=(body,name)=>body.split('<node ').find(n=>n.includes('text="'+name+'"')||n.includes('content-desc="'+name+'"')||n.includes('text="'+name+' ')||n.includes('content-desc="'+name+' '));
async function tap(name,{scroll=false,disabled=false}={}){
 const node=await wait(()=>{const n=find(xml(),name);if(n&&(!n.includes('enabled="false"')||disabled))return n;if(scroll)shell('input swipe 180 680 180 350 350');return null;},name);
 if(disabled){assert.ok(node.includes('enabled="false"'));return;}
 const m=node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);assert.ok(m,name);
 const [x1,y1,x2,y2]=m.slice(1).map(Number);assert.ok(x2>x1&&y2>y1,name);
 shell('input tap '+Math.floor((x1+x2)/2)+' '+Math.floor((y1+y2)/2));await sleep(500);
}
async function openAgent(){
 shell('am start -W -n '+app+'/.MainActivity');await wait(()=>shell('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" || true').includes(app),'app foreground');
 await wait(()=>xml().length>0,'accessible foreground');if(!xml().includes('Phone-side agent'))await tap('Agent');
 await wait(()=>xml().includes('Phone-side agent'),'agent UI');
}
const permission=on=>shell('cmd notification '+(on?'allow_listener ':'disallow_listener ')+listener);
const granted=()=>shell('settings get secure enabled_notification_listeners').includes(listener);
const gate=(fn,label)=>wait(()=>fn(state()),label);
const refresh=()=>tap('Refresh status',{scroll:true});
function screenshot(n){mkdirSync('.tool-cache/device-screens',{recursive:true});const png=execFileSync('adb',['-s',serial,'exec-out','screencap','-p'],{timeout:30000,maxBuffer:8*1024*1024});assert.ok(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));writeFileSync('.tool-cache/device-screens/'+n+'.png',png);}
try{
 permission(false);try{shell('pm revoke '+app+' android.permission.POST_NOTIFICATIONS')}catch{}
 await openAgent();await gate(s=>!s.enabled&&s.count===0,'initial clear');
 await tap('Enable local synthetic test; I understand the permission scope.',{scroll:true});
 await gate(s=>s.enabled&&s.count===0,'explicit consent');
 await tap('Send test notification',{scroll:true,disabled:true});assert.equal(granted(),false);
 console.log('PASS denied OS access leaves synthetic send disabled');
 permission(true);await wait(granted,'OS grant');await refresh();
 assert.equal(shell('pm path '+sender).startsWith('package:'),true);
 shell('am start -n '+sender+'/.Sender -a com.incomeos.fixture.NOISE');
 await wait(()=>shell('cmd notification list').includes(sender),'controlled noise notification');
 await gate(s=>s.count===0,'noise ignored');await openAgent();await refresh();
 shell('pm grant '+app+' android.permission.POST_NOTIFICATIONS');
 await tap('Send test notification',{scroll:true});await gate(s=>s.count===1,'one synthetic received');await sleep(2500);assert.equal(state().count,1);await refresh();screenshot('native-agent-count-one');
 console.log('PASS own fixture counted once and off-list matching ID ignored');
 await tap('Enable local synthetic test; I understand the permission scope.',{scroll:true});await gate(s=>!s.enabled&&s.count===0,'disable clears count');assert.equal(granted(),true);
 console.log('PASS disabled while OS access still granted');
 // New explicit consent, demonstrate background fixture without CDP.
 await refresh();await tap('Enable local synthetic test; I understand the permission scope.',{scroll:true});await gate(s=>s.enabled,'re-enable');
 await tap('Test background fixture',{scroll:true});shell('input keyevent HOME');
 await gate(s=>s.count===1&&s.background&&s.rate===30000,'background synthetic decision',180000);
 console.log('PASS fictional decision received while outside app');
 await openAgent();await refresh();permission(false);await refresh();await gate(s=>!s.enabled&&s.count===0,'revoke clears result');
 console.log('PASS native permission revocation clears result');
 permission(true);await wait(granted,'OS grant on next explicit test');await refresh();await tap('Enable local synthetic test; I understand the permission scope.',{scroll:true});await gate(s=>s.enabled,'explicit consent before shift end');
 await tap('Send test notification',{scroll:true});await gate(s=>s.count===1,'fixture before shift end');
 await tap('Compare');await tap('End shift',{scroll:true});await gate(s=>!s.enabled&&s.count===0,'shift end clears native test');assert.equal(granted(),true);
 console.log('PASS explicit shift end clears synthetic result while OS access remains granted');
}catch(e){console.error('UI permissions failed:',String(e.message||e));try{console.error(shell('dumpsys activity exit-info '+app).slice(-4000));}catch{}throw e;}
finally{try{permission(false)}catch{}}
