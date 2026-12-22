package com.incomeos.pilot;

import android.content.Context;
import android.content.SharedPreferences;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Synthetic smoke test only. Reject all external app packages without reading notification text.
 * Do not expand beyond this without source permission, security review and platform-policy review.
 */
public class PilotNotificationListener extends NotificationListenerService {
    @Override public void onListenerDisconnected() {
        IncomeAgentPlugin.stopTest(this);
        super.onListenerDisconnected();
    }
    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || !getPackageName().equals(sbn.getPackageName())) return;
        if (!IncomeAgentPlugin.TAG.equals(sbn.getTag()) || sbn.getId() != IncomeAgentPlugin.TEST_ID) return;
        synchronized (IncomeAgentPlugin.STATE_LOCK) {
            SharedPreferences prefs = getSharedPreferences(IncomeAgentPlugin.PREFS, Context.MODE_PRIVATE);
            if (!IncomeAgentPlugin.isEnabled(prefs) || !IncomeAgentPlugin.granted(this)) return;
            // No notification body, title, customer identifiers or other app data are accessed.
            prefs.edit().putInt("count", prefs.getInt("count", 0) + 1).apply();
        }
    }
}
