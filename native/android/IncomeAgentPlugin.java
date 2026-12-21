package com.incomeos.pilot;
import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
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

    private boolean granted() {
        String setting = Settings.Secure.getString(getContext().getContentResolver(),
                "enabled_notification_listeners");
        if (setting == null) return false;
        ComponentName expected = new ComponentName(getContext(), PilotNotificationListener.class);
        for (String s : setting.split(":")) {
            if (expected.equals(ComponentName.unflattenFromString(s))) return true;
        }
        return false;
    }
    @PluginMethod
    public void getStatus(PluginCall call) {
        android.content.SharedPreferences p = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        synchronized (STATE_LOCK) {
            r.put("enabled", p.getBoolean("enabled", false));
            r.put("count", p.getInt("count", 0));
        }
        r.put("granted", granted());
        call.resolve(r);
    }
    @PluginMethod
    public void setEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        synchronized (STATE_LOCK) {
            android.content.SharedPreferences.Editor edit = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit().putBoolean("enabled", enabled);
            if (!enabled) edit.remove("count");
            edit.apply();
        }
        call.resolve();
    }
    @PluginMethod
    public void openSettings(PluginCall call) {
        if (!getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("enabled", false)) {
            call.reject("Enable the test after reading the permission disclosure."); return;
        }
        try { getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); call.resolve(); }
        catch (Exception e) { call.reject("Notification listener settings are unavailable on this device."); }
    }
    @PluginMethod
    public void sendTest(PluginCall call) {
        if (!granted() || !getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("enabled", false)) {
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
        manager.notify(TAG, TEST_ID, notification);
        JSObject r = new JSObject(); r.put("permissionRequired", false); call.resolve(r);
    }
}
