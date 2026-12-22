import fs from 'node:fs';
import path from 'node:path';
const base=process.cwd(), main=path.join(base,'android/app/src/main'), j=path.join(main,'java/com/incomeos/pilot');
if(!fs.existsSync(main)) throw Error('Run npx cap add android first.');
fs.mkdirSync(j,{recursive:true});
for (const file of ['IncomeAgentPlugin.java','IncomeVoicePlugin.java','PilotNotificationListener.java','IncomeRideWidget.java','SyntheticRideDecision.java','SharedTextInput.java']) fs.copyFileSync(path.join(base,'native/android',file),path.join(j,file));
for(const name of ["layout/income_ride_widget.xml","xml/income_ride_widget_info.xml"]){const target=path.join(main,"res",name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(base,"native/android/res",name),target)}
fs.copyFileSync(path.join(base,'native/android/MainActivity.java'),path.join(j,'MainActivity.java'));
const manifest=path.join(main,'AndroidManifest.xml');
let xml=fs.readFileSync(manifest,'utf8');
if(!xml.includes('android.permission.RECORD_AUDIO'))xml=xml.replace('</manifest>','    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n</manifest>');
if(!xml.includes('android.speech.RecognitionService'))xml=xml.replace('</manifest>','    <queries><intent><action android:name="android.speech.RecognitionService" /></intent><intent><action android:name="android.intent.action.TTS_SERVICE" /></intent></queries>\n</manifest>');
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
if(!xml.includes('IncomeRideWidget'))xml=xml.replace('</application>',`<receiver android:name=".IncomeRideWidget" android:label="Income OS review" android:exported="false">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/income_ride_widget_info" />
        </receiver>
    </application>`);
fs.writeFileSync(manifest,xml);
console.log('Installed Android synthetic listener and explicit text-share review scaffold. No other app notifications are read.');
