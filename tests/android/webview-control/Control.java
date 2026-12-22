package com.incomeos.webviewcontrol;
import android.app.Activity;
import android.os.Bundle;
import android.widget.TextView;
import android.webkit.WebView;

// Diagnostic fixture: a native label or a minimal offline WebView, no network
// permission, no third-party code, no external data, no JavaScript bridge.
public final class Control extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if ("com.incomeos.webviewcontrol.WEBVIEW".equals(getIntent().getAction())) {
            WebView view=new WebView(this);
            setContentView(view);
            view.loadDataWithBaseURL(null,"<!doctype html><meta name='viewport' content='width=device-width'><h1>Offline WebView control</h1>","text/html","UTF-8",null);
        } else {
            TextView label=new TextView(this);
            label.setText("Native offline control");
            label.setTextSize(28);
            setContentView(label);
        }
    }
}
