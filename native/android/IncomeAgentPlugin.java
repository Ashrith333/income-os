package com.incomeos.pilot;
import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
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

    static final int CONSENT_VERSION = 1;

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
            if (manager != null) manager.cancel(TAG, TEST_ID);
        }
    }
    // The Share sheet is an untrusted, explicit input path, not notification access.
    // Nothing is read on launch; the UI requests one review, and consumes the intent.
    @PluginMethod
    public void consumeSharedText(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            JSObject result = new JSObject();
            try {
                Intent incoming = getActivity().getIntent();
                if (incoming != null && Intent.ACTION_SEND.equals(incoming.getAction())
                        && "text/plain".equals(incoming.getType())) {
                    // Remove the launch payload before looking at its text. Do not retain or log it.
                    getActivity().setIntent(new Intent(getActivity(), getActivity().getClass()));
                    CharSequence payload = incoming.getCharSequenceExtra(Intent.EXTRA_TEXT);
                    if (payload != null && payload.length() > 0 && payload.length() <= 2000) {
                        result.put("text", payload.toString());
                    }
                }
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
            if (!enabled || !isEnabled(p)) edit.remove("count");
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
        NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) { call.reject("Notifications unavailable."); return; }
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(
                new NotificationChannel(CHANNEL, "Income OS synthetic test", NotificationManager.IMPORTANCE_LOW));
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(getContext(), CHANNEL) : new Notification.Builder(getContext());
        Notification notification = builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Income OS test").setContentText("Synthetic permission check — not a real offer")
                .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        synchronized (STATE_LOCK) {
            if (!granted(getContext()) || !isEnabled(prefs()) || !manager.areNotificationsEnabled()) {
                call.reject("Notification access or alerts are off."); return;
            }
            prefs().edit().putBoolean("had_grant", true).apply();
            manager.notify(TAG, TEST_ID, notification);
        }
        JSObject r = new JSObject(); r.put("permissionRequired", false); call.resolve(r);
    }
}
