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
            // A single request is armed immediately before posting a self notification.
            // Duplicate callbacks, stale self notifications and reconnect replay are ignored.
            long posted=prefs.getLong("pending_at",0);
            if(posted<=0||sbn.getPostTime()<posted||sbn.getPostTime()>posted+30000)return;
            SyntheticRideDecision.Result result=SyntheticRideDecision.fixture();
            boolean background=prefs.getBoolean("pending_background",false);
            prefs.edit().remove("pending_at").remove("pending_background")
                .putInt("count", prefs.getInt("count", 0) + 1)
                .putInt("fixture_version",SyntheticRideDecision.VERSION)
                .putString("fixture_case",result.caseId)
                .putLong("fixture_rate",Math.round(result.ratePaisePerHour))
                .putBoolean("fixture_background",background)
                .putBoolean("fixture_result_posted",false).apply();
            // A distinct output notification cannot be consumed as a new input.
            if(background&&IncomeAgentPlugin.postFictionalResult(this,result))
                prefs.edit().putBoolean("fixture_result_posted",true).apply();
        }
    }
}
