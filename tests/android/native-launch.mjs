// Independent UI-automator launch proof on an explicitly disposable AVD.
// Does not use the DevTools WebView socket or any third-party data.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const serial=process.env.ANDROID_SERIAL,name=process.env.INCOME_TEST_AVD;
assert.match(serial??'',/^emulator-\d+$/);assert.ok(name&&process.env.INCOME_DISPOSABLE==='yes');
const app='com.incomeos.pilot';
const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:120000,maxBuffer:512*1024}).trim();
const shell=cmd=>adb('shell',cmd);
assert.equal(shell('getprop ro.kernel.qemu'),'1');
assert.equal(adb('emu','avd','name').split(/\r?\n/)[0].trim(),name);
assert.equal(shell('getprop sys.boot_completed'),'1');
assert.equal(shell('settings get global airplane_mode_on'),'1');
const apk=process.env.PILOT_APK||'android/app/build/outputs/apk/debug/app-debug.apk';
const digest=createHash('sha256').update(readFileSync(apk)).digest('hex');
assert.equal(shell('sha256sum "$(pm path '+app+' | head -1 | cut -d: -f2)"').split(/\s+/)[0],digest);
console.log('Verified installed APK',digest,'API',shell('getprop ro.build.version.sdk'));
function diagnostic(){
 for(const [label,cmd] of [
 ['activity','dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity"'],
 ['exit info','dumpsys activity exit-info '+app],
 ['webview','dumpsys webviewupdate'],
 ['runtime','logcat -d -s AndroidRuntime chromium Capacitor | tail -100']
 ]){
   try{console.log(label,shell(cmd).slice(-5000));}catch(e){console.log(label,'unavailable');}
 }
}
try{
 console.log('Start',shell('am start -W -n '+app+'/.MainActivity'));
 await sleep(10000); // TCG can report top-resumed before the WebView is drawn.
 const until=Date.now()+240000;
 while(Date.now()<until){
  const activity=shell('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" || true');
  if(activity.includes(app)){
   let xml='';try{xml=shell('rm -f /data/local/tmp/income-launch.xml; uiautomator dump /data/local/tmp/income-launch.xml >/dev/null && cat /data/local/tmp/income-launch.xml');}catch{console.log('No accessibility root yet; retrying.');}
   if(/Today.s net income|Make every hour count|Find work that fits your skills/.test(xml)){
    mkdirSync('.tool-cache/device-screens',{recursive:true});
    const png=execFileSync('adb',['-s',serial,'exec-out','screencap','-p'],{timeout:30000,maxBuffer:8*1024*1024});
    assert.ok(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
    writeFileSync('.tool-cache/device-screens/native-home.png',png);
    console.log('PASS native launcher foreground and visible Income OS home; real disposable screenshot saved.');process.exitCode=0;break;
   }
  }
  await sleep(5000);
 }
 if(process.exitCode!==0)throw Error('Home did not become visibly accessible on the authorized device');
}catch(error){diagnostic();throw error;}
