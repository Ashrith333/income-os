package com.incomeos.pilot;
import android.Manifest;
import android.app.Notification;
import android.app.KeyguardManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "IncomeAgent")
public class IncomeAgentPlugin extends Plugin {
    // Plugin and listener run in the same app process.
    static final Object STATE_LOCK = new Object();
    static final String PREFS = "income_agent_pilot";
    static final String CHANNEL = "incomeos_pilot_test";
    static final String TAG = "incomeos_synthetic_test";
    static final int TEST_ID = 9124;
    static final String RESULT_CHANNEL = "incomeos_fictional_result";
    static final String RESULT_TAG = "incomeos_fictional_result";
    static final int RESULT_ID = 9125;
    static final long RESULT_TTL_MS = 60000;

    static final int CONSENT_VERSION = 2;

    static boolean isEnabled(SharedPreferences prefs) {
        return prefs.getBoolean("enabled", false)
                && prefs.getInt("consent_version", 0) == CONSENT_VERSION;
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean granted(Context context) {
        if (Build.VERSION.SDK_INT >= 27) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            return manager != null && manager.isNotificationListenerAccessGranted(
                    new ComponentName(context, PilotNotificationListener.class));
        }
        String setting = Settings.Secure.getString(context.getContentResolver(),
                "enabled_notification_listeners");
        if (setting == null) return false;
        ComponentName expected = new ComponentName(context, PilotNotificationListener.class);
        for (String s : setting.split(":")) {
            if (expected.equals(ComponentName.unflattenFromString(s))) return true;
        }
        return false;
    }

    static void stopTest(Context context) {
        synchronized (STATE_LOCK) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) { manager.cancel(TAG, TEST_ID); manager.cancel(RESULT_TAG, RESULT_ID); }
        }
    }
    /** Output only for the explicitly armed fictional background test. No action
     * or real ride, private fields, overlay, service or platform handoff. */
    static boolean postFictionalResult(Context context,SyntheticRideDecision.Result result) {
        synchronized(STATE_LOCK) {
            SharedPreferences p=context.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
            NotificationManager manager=context.getSystemService(NotificationManager.class);
            KeyguardManager keyguard=context.getSystemService(KeyguardManager.class);
            PowerManager power=context.getSystemService(PowerManager.class);
            if(Build.VERSION.SDK_INT<26||!isEnabled(p)||!granted(context)||manager==null||!manager.areNotificationsEnabled()
                ||keyguard==null||keyguard.isDeviceLocked()||power==null||!power.isInteractive()
                ||(Build.VERSION.SDK_INT>=33&&context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED))return false;
            if(Build.VERSION.SDK_INT>=26){
                manager.createNotificationChannel(new NotificationChannel(RESULT_CHANNEL,"Income OS fictional decision test",NotificationManager.IMPORTANCE_LOW));
                NotificationChannel channel=manager.getNotificationChannel(RESULT_CHANNEL);
                if(channel==null||channel.getImportance()==NotificationManager.IMPORTANCE_NONE)return false;
            }
            Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,RESULT_CHANNEL):new Notification.Builder(context);
            builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Income OS · fictional test")
                .setContentText(result.caseId+" · ₹"+Math.round(result.ratePaisePerHour/100.0)+"/hour · "+result.cycleMinutes+" min · not live")
                .setVisibility(Notification.VISIBILITY_SECRET).setAutoCancel(true);
            if(Build.VERSION.SDK_INT>=26)builder.setTimeoutAfter(RESULT_TTL_MS);
            try{manager.notify(RESULT_TAG,RESULT_ID,builder.build());return true;}
            catch(RuntimeException e){return false;}
        }
    }
    // The Share sheet is an untrusted, explicit input path, not notification access.
    // Nothing is read on launch; the UI requests one review, and consumes the intent.
    @PluginMethod
    public void consumeSharedText(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            JSObject result = new JSObject();
            try {
                String text = SharedTextInput.consume(getActivity().getIntent(),
                        () -> getActivity().setIntent(new Intent(getActivity(), getActivity().getClass())));
                if (text != null) result.put("text", text);
                call.resolve(result);
            } catch (RuntimeException invalidInput) {
                call.reject("Shared text could not be reviewed.");
            }
        });
    }
    @PluginMethod
    public void discardSharedText(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getActivity().setIntent(new Intent(getActivity(), getActivity().getClass()));
            call.resolve();
        });
    }
    @PluginMethod
    public void publishWidgetEstimate(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("explicitReview", false))) {
            call.reject("Review and explicitly share the estimate first."); return;
        }
        boolean valid=IncomeRideWidget.publish(getContext(),call.getString("provider"),
                call.getData().optLong("ratePaise",-1),call.getData().optInt("pickupMin",-1),
                call.getData().optLong("recordedAt",0),call.getData().optLong("reviewUntil",0));
        if (!valid) { IncomeRideWidget.clear(getContext()); call.reject("Estimate is stale or incomplete."); return; }
        call.resolve();
    }
    @PluginMethod
    public void clearWidgetEstimate(PluginCall call) {
        IncomeRideWidget.clear(getContext()); call.resolve();
    }
    @PluginMethod
    public void getStatus(PluginCall call) {
        SharedPreferences p = prefs();
        JSObject r = new JSObject();
        synchronized (STATE_LOCK) {
            boolean access = granted(getContext());
            if (!access && p.getBoolean("had_grant", false)) stopTest(getContext());
            if (access && isEnabled(p)) p.edit().putBoolean("had_grant", true).apply();
            r.put("granted", access);
            r.put("enabled", isEnabled(p));
            r.put("count", isEnabled(p) ? p.getInt("count", 0) : 0);
            r.put("requiredConsentVersion", CONSENT_VERSION);
            if(isEnabled(p)&&access&&p.getInt("fixture_version",0)==SyntheticRideDecision.VERSION){
                JSObject f=new JSObject();
                f.put("version",SyntheticRideDecision.VERSION);
                f.put("caseId",p.getString("fixture_case",""));
                f.put("ratePaisePerHour",p.getLong("fixture_rate",0));
                f.put("backgroundPost",p.getBoolean("fixture_background",false));
                f.put("resultPosted",p.getBoolean("fixture_result_posted",false));
                r.put("fixture",f);
            }
        }
        call.resolve(r);
    }
    @PluginMethod
    public void setEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        if (!enabled) { stopTest(getContext()); call.resolve(); return; }
        if (enabled && !Integer.valueOf(CONSENT_VERSION).equals(call.getInt("consentVersion"))) {
            call.reject("Read the current disclosure before enabling the synthetic test."); return;
        }
        synchronized (STATE_LOCK) {
            SharedPreferences p = prefs();
            SharedPreferences.Editor edit = p.edit().putBoolean("enabled", enabled);
            if (!enabled || !isEnabled(p)) edit.remove("count").remove("pending_at").remove("pending_background")
                .remove("fixture_version").remove("fixture_case").remove("fixture_rate").remove("fixture_background").remove("fixture_result_posted").remove("background_token");
            if (enabled) edit.putInt("consent_version", CONSENT_VERSION);
            else edit.remove("consent_version");
            edit.putBoolean("had_grant", granted(getContext()));
            edit.apply();
        }
        call.resolve();
    }
    @PluginMethod
    public void openSettings(PluginCall call) {
        if (!isEnabled(prefs())) {
            call.reject("Enable the test after reading the permission disclosure."); return;
        }
        try { getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); call.resolve(); }
        catch (Exception e) { call.reject("Notification listener settings are unavailable on this device."); }
    }
    @PluginMethod
    public void sendTest(PluginCall call) {
        if (!granted(getContext()) || !isEnabled(prefs())) {
            call.reject("Enable the synthetic test and grant Android notification access first."); return;
        }
        if (Build.VERSION.SDK_INT >= 33 && getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            getActivity().runOnUiThread(() -> getActivity().requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 9124));
            JSObject r = new JSObject(); r.put("permissionRequired", true); call.resolve(r); return;
        }
        if(!postFixture(false)){call.reject("Test unavailable or already pending."); return;}
        JSObject r = new JSObject(); r.put("permissionRequired", false); call.resolve(r);
    }
    @PluginMethod
    public void sendBackgroundTest(PluginCall call) {
        // Test only: no service, polling, external provider or notification content.
        // The synthetic post is delayed until the operator puts the app in background.
        if(!isEnabled(prefs())||!granted(getContext())||
                (Build.VERSION.SDK_INT>=33&&getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)){
            call.reject("Enable the synthetic test and Android alerts first.");return;
        }
        String token=java.util.UUID.randomUUID().toString();
        synchronized(STATE_LOCK){prefs().edit().putString("background_token",token).apply();}
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            synchronized(STATE_LOCK){
                if(!token.equals(prefs().getString("background_token","")))return;
                prefs().edit().remove("background_token").apply();
                if(getActivity()!=null&&!getActivity().isFinishing()&&!getActivity().hasWindowFocus())postFixture(true);
            }
        },5000);
        call.resolve();
    }
    private boolean postFixture(boolean background) {
        NotificationManager manager=(NotificationManager)getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if(manager==null)return false;
        synchronized(STATE_LOCK){
            SharedPreferences p=prefs();
            if(!granted(getContext())||!isEnabled(p)||!manager.areNotificationsEnabled())return false;
            long now=System.currentTimeMillis(),pending=p.getLong("pending_at",0);
            if(pending>0&&now-pending>=0&&now-pending<30000)return false;
            if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Income OS synthetic test",NotificationManager.IMPORTANCE_LOW));
            Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(getContext(),CHANNEL):new Notification.Builder(getContext());
            Notification notification=builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Income OS test").setContentText("Synthetic permission check — not a real offer")
                .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
            p.edit().putBoolean("had_grant",true).putLong("pending_at",now).putBoolean("pending_background",background).apply();
            try{manager.notify(TAG,TEST_ID,notification);return true;}
            catch(RuntimeException e){p.edit().remove("pending_at").remove("pending_background").apply();return false;}
        }
    }
}
