#!/usr/bin/env node
// Run from the app root. Read-only inventory. Does not request, read or print secrets.
import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const flag=(tag,ready)=>console.log((ready?'SEEN     ':'CHECK    ')+tag);
const available=program=>{
  const paths=(process.env.PATH||'').split(process.platform==='win32'?';':':');
  return paths.some(p=>[program,...(process.platform==='win32'?[program+'.exe',program+'.cmd']:[])].some(ex=>existsSync(p+'/'+ex)));
};
const git=(...args)=>spawnSync('git',args,{encoding:'utf8',timeout:4000,stdio:['ignore','pipe','ignore']});
console.log('Local project inventory only. No proof of authorization, service availability or background runtime.');
flag('Node 22 or newer',Number(process.versions.node.split('.')[0])>=22);
for (const b of ['git','npm','java','adb','docker','python3','gh']) flag(b+' on PATH',available(b));
const head=git('rev-parse','HEAD');
if(head.status===0&&/^[a-f0-9]{40,64}$/.test(head.stdout.trim()))console.log('Current commit',head.stdout.trim());
else console.log('CHECK    Git worktree');
for (const f of ['package.json','www/index.html','capacitor.config.json','native/android/IncomeAgentPlugin.java','tests/logic-test.cjs','package-lock.json','node_modules/.bin/supabase','android/gradlew','supabase/migrations']) flag(f,existsSync(f));
if(existsSync('package.json')) {
  try {flag('Expected project name',JSON.parse(readFileSync('package.json','utf8')).name==='income-os');}
  catch {console.log('CHECK    Could not parse package metadata');}
}
console.log('Human/host checks: repository scope, branch and CI permission, dev-only database scope, real device availability, persistent runner, quota and expiry. Leave unavailable optional services off.');
