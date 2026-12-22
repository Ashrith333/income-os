package com.incomeos.pilot;

import android.content.Intent;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/** Fail closed when the OS WebView renderer dies. Keep the saved local ledger,
 * but never leave a stale widget, synthetic listener or pending share active.
 * Recovery is a native notice, not a substitute ride-decision surface. */
public class MainActivity extends BridgeActivity {
    private boolean recovering;

    @Override public void onCreate(Bundle savedInstanceState) {
        IncomeRideWidget.clear(this);
        registerPlugin(IncomeAgentPlugin.class);
        registerPlugin(IncomeVoicePlugin.class);
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                rendererGone(view);
                return true;
            }
        });
        super.onCreate(savedInstanceState);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(recovering ? new Intent(this, MainActivity.class) : intent);
        IncomeRideWidget.clear(this);
    }

    private void rendererGone(WebView view) {
        if (recovering) return;
        recovering = true;
        // Clear only transient/native test state, not WebView local storage or the ledger.
        IncomeAgentPlugin.stopTest(this);
        IncomeRideWidget.clear(this);
        setIntent(new Intent(this, MainActivity.class));
        Bridge old = bridge;
        bridge = null; // No future lifecycle/intent call may reach the dead renderer.
        if (old != null) {
            try { old.onDestroy(); } catch (RuntimeException ignored) { /* broken renderer already unusable */ }
        }
        if (view.getParent() instanceof ViewGroup) ((ViewGroup)view.getParent()).removeView(view);
        view.destroy();

        LinearLayout notice = new LinearLayout(this);
        notice.setOrientation(LinearLayout.VERTICAL);
        int pad = Math.round(24 * getResources().getDisplayMetrics().density);
        notice.setPadding(pad, pad, pad, pad);
        TextView title = new TextView(this);
        title.setTextSize(24);
        title.setText("Income OS display stopped");
        notice.addView(title);
        TextView message = new TextView(this);
        message.setTextSize(16);
        message.setText("The Android WebView stopped. Review is paused and any shared estimate is cleared. Saved local records have not been erased. Stop somewhere safe before retrying.");
        message.setPadding(0, pad, 0, pad);
        notice.addView(message);
        Button retry = new Button(this);
        retry.setText("Retry display");
        retry.setOnClickListener(v -> recreate()); // explicit retry only; no crash loop.
        notice.addView(retry);
        Button close = new Button(this);
        close.setText("Close");
        close.setOnClickListener(v -> finish());
        notice.addView(close);
        setContentView(notice);
    }
}
