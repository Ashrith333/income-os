// Guard against a stale boot-completed property after a system_server restart.
// Read-only checks of an explicitly disposable emulator; never touches a phone.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
const serial=process.env.ANDROID_SERIAL,name=process.env.INCOME_TEST_AVD;
assert.match(serial??'',/^emulator-\d+$/);
assert.ok(name&&process.env.INCOME_DISPOSABLE==='yes');
const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']}).trim();
const shell=cmd=>adb('shell',cmd);
assert.equal(adb('emu','avd','name').split(/\r?\n/)[0].trim(),name);
assert.equal(shell('getprop ro.kernel.qemu'),'1');
const app='com.incomeos.pilot',limit=Number(process.env.AVD_READY_TIMEOUT_MS||300000);
assert.ok(Number.isSafeInteger(limit)&&limit>=10000&&limit<=900000);
const end=Date.now()+limit;let lastPid='';
while(Date.now()<end){
 let reason='service unavailable';
 try{
  const pid=shell('pidof system_server');
  const boot=shell('getprop sys.boot_completed');
  const user=shell('am get-started-user-state 0');
  reason='boot='+boot+' system_server='+pid+' user='+user;
  if(/^\d+$/.test(pid)&&boot==='1'&&user==='RUNNING_UNLOCKED'){
   assert.equal(shell('settings get global airplane_mode_on'),'1');
   const activity=shell('cmd package resolve-activity --brief --user 0 -n '+app+'/.MainActivity');
   const webview=shell('dumpsys webviewupdate');
   if(activity.includes(app+'/.MainActivity')&&/Current WebView package \(name, version\):/.test(webview)&&/Any WebView package installed: true/.test(webview)){
    if(lastPid===pid){console.log('PASS disposable OS ready: user unlocked, launcher resolved, WebView available, stable system_server, airplane mode on');process.exit(0);}
    lastPid=pid;
   }else{lastPid='';reason+='; launcher or WebView not ready';}
  }else lastPid='';
 }catch{lastPid='';}
 console.log('AWAIT',reason);
 await sleep(5000);
}
throw Error('OS readiness not established; application launch is untested');
