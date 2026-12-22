package com.incomeos.fixture;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Bundle;

// Standalone emulator fixture. No networking, persistent data or arbitrary input.
public final class Sender extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if ("com.incomeos.fixture.NOISE".equals(getIntent().getAction())) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(new NotificationChannel("test","Test",NotificationManager.IMPORTANCE_LOW));
            manager.notify("incomeos_synthetic_test",9124,new Notification.Builder(this,"test")
                    .setContentTitle("Unrelated test").setSmallIcon(android.R.drawable.ic_dialog_info).build());
        } else {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT,"Platform: Fixture\nFare: 180");
            startActivity(Intent.createChooser(send,"Synthetic share test"));
        }
        finish();
    }
}
