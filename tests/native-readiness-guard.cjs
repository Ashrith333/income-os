'use strict';
// Process-level fixture for the read-only emulator readiness guard. No emulator.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'income-readiness-'));
try{
 const fixture=path.join(tmp,'adb');
 fs.writeFileSync(fixture,`#!/usr/bin/env node
 const fs=require('node:fs');const args=process.argv.slice(2);const cmd=args.at(-1);
 if(cmd==='name')console.log('income-fixture');
 else if(cmd==='getprop ro.kernel.qemu'||cmd==='getprop sys.boot_completed'||cmd==='settings get global airplane_mode_on')console.log('1');
 else if(cmd==='pidof system_server')console.log('123');
 else if(cmd==='am get-started-user-state 0'){
  const f=process.env.FIXTURE_COUNTER;let n=0;try{n=Number(fs.readFileSync(f,'utf8'))}catch{}
  fs.writeFileSync(f,String(n+1));
  console.log(n===0?'BOOTING':'RUNNING_UNLOCKED');
 }else if(cmd.startsWith('cmd package resolve-activity'))console.log('com.incomeos.pilot/.MainActivity');
 else if(cmd==='dumpsys webviewupdate')console.log('Current WebView package (name, version): (...)\\nAny WebView package installed: true');
 else process.exit(1);
 `,{mode:0o755});
 const r=cp.spawnSync(process.execPath,['tests/android/device-ready.mjs'],{encoding:'utf8',timeout:30000,
   env:{...process.env,PATH:tmp+path.delimiter+process.env.PATH,ANDROID_SERIAL:'emulator-5554',INCOME_TEST_AVD:'income-fixture',INCOME_DISPOSABLE:'yes',AVD_READY_TIMEOUT_MS:'25000',FIXTURE_COUNTER:path.join(tmp,'count')}});
 assert.equal(r.status,0,r.stderr+r.stdout);assert.match(r.stdout,/AWAIT .*user=BOOTING/);assert.match(r.stdout,/PASS disposable OS ready/);
 assert.equal(fs.readFileSync(path.join(tmp,'count'),'utf8'),'3');
 console.log('PASS stale boot flag rejected until unlocked user, resolving launcher and stable two-read system_server; synthetic adb fixture only');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
