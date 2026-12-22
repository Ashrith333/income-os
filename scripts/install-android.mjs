import fs from 'node:fs';
import path from 'node:path';
const base=process.cwd(), main=path.join(base,'android/app/src/main'), j=path.join(main,'java/com/incomeos/pilot');
if(!fs.existsSync(main)) throw Error('Run npx cap add android first.');
fs.mkdirSync(j,{recursive:true});
for (const file of ['IncomeAgentPlugin.java','PilotNotificationListener.java']) fs.copyFileSync(path.join(base,'native/android',file),path.join(j,file));
const activity=path.join(j,'MainActivity.java');
fs.writeFileSync(activity,`package com.incomeos.pilot;
import android.os.Bundle;
import android.content.Intent;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(IncomeAgentPlugin.class);
        super.onCreate(savedInstanceState);
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }
}
`);
const manifest=path.join(main,'AndroidManifest.xml');
let xml=fs.readFileSync(manifest,'utf8');
if(!xml.includes('android.permission.POST_NOTIFICATIONS'))xml=xml.replace('</manifest>','    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>');
if (!xml.includes('android.intent.action.SEND"')) {
    xml=xml.replace('</activity>',`    <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
            </intent-filter>
        </activity>`);
}
xml=xml.replace('android:allowBackup="true"','android:allowBackup="false"');
if(!xml.includes('PilotNotificationListener'))xml=xml.replace('</application>',`  <service
            android:name=".PilotNotificationListener"
            android:label="Income OS synthetic notification test"
            android:exported="false"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter><action android:name="android.service.notification.NotificationListenerService" /></intent-filter>
        </service>
    </application>`);
fs.writeFileSync(manifest,xml);
console.log('Installed Android synthetic listener and explicit text-share review scaffold. No other app notifications are read.');
