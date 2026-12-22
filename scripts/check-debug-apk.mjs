// Run after sync and :app:assembleDebug. This verifies packaging only, never device behavior.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {join} from 'node:path';
const apk=process.argv[2]||'android/app/build/outputs/apk/debug/app-debug.apk';
const bin=process.env.ANDROID_BUILD_TOOLS||'';
const exec=(file,...args)=>execFileSync(file,args,{maxBuffer:16*1024*1024});
const read=path=>exec('unzip','-p',apk,path);
exec(join(bin,'apksigner'),'verify',apk);
const manifest=exec(join(bin,'aapt'),'dump','xmltree',apk,'AndroidManifest.xml').toString();
for(const required of [/package="com\.incomeos\.pilot"/,/android:allowBackup.*\)0x0$/, /android:debuggable.*\)0xffffffff$/,
 /android\.permission\.BIND_NOTIFICATION_LISTENER_SERVICE/,/android\.permission\.POST_NOTIFICATIONS/,/android\.permission\.RECORD_AUDIO/,
 /android\.intent\.action\.SEND"/,/mimeType.*"text\/plain"/]){
  assert.ok(manifest.split('\n').some(line=>required.test(line)),String(required));
}
assert.match(manifest, /IncomeRideWidget"[^\n]*\n[^\n]*android:exported.*\)0x0/);
assert.match(manifest,/android\.appwidget\.action\.APPWIDGET_UPDATE/);
assert.doesNotMatch(manifest,/android\.permission\.(SYSTEM_ALERT_WINDOW|SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM)/);
for (const resource of ['res/layout/income_ride_widget.xml','res/xml/income_ride_widget_info.xml']) {
  assert.ok(read(resource).length>0,'Widget resource missing');
}
const all=exec('unzip','-Z1',apk).toString().trim().split('\n');
assert.equal(all.length,new Set(all).size,'Duplicate APK entry');
const files=readdirSync('www',{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name).slice(4));
for(const path of files){
  assert.ok(read('assets/public/'+path).equals(readFileSync(join('www',path))),'Stale public asset '+path);
}
const extras=['cordova.js','cordova_plugins.js'];
const safeFile=path=>!/(^|\/)(\.env|.*\.(?:jks|p12|keystore|pem|key|sql|log))($|\.)/i.test(path);
for(const entry of all){
  assert.ok(safeFile(entry),'Unexpected private file');
  if(entry.startsWith('assets/public/'))assert.ok([...files,...extras].includes(entry.slice(14)),'Unexpected web content');
  if(/\.(js|json|html|xml|txt|properties)$/.test(entry)&&entry.startsWith('assets/')){
    assert.doesNotMatch(read(entry).toString(),/sb_secret_|ghp_[A-Za-z0-9]{20,}|-----BEGIN .*PRIVATE KEY|postgres(?:ql)?:\/\/|SUPABASE_DB_PASSWORD|SUPABASE_SERVICE_ROLE_KEY/);
  }
}
assert.equal(JSON.parse(read('assets/capacitor.config.json')).loggingBehavior,'none');
console.log('PASS: signed debug APK, backup off, Android text share and synthetic listener declarations,',files.length,'exact source assets, private file and credential checks');
console.log('APK SHA-256',createHash('sha256').update(readFileSync(apk)).digest('hex'));
