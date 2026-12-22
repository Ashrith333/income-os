package com.incomeos.pilot;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** Explicitly shared, short-lived manual estimate. Never reads provider apps. */
public final class IncomeRideWidget extends AppWidgetProvider {
    static final String PREFS = "income_widget_snapshot";
    static final String REFRESH = "com.incomeos.pilot.WIDGET_REFRESH";
    static final long MAX_AGE_MS = 5 * 60 * 1000L;
    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    static PendingIntent alarm(Context context) {
        return PendingIntent.getBroadcast(context, 28,
                new Intent(context, IncomeRideWidget.class).setAction(REFRESH),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void schedule(Context context, long until) {
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        if (manager == null) return;
        manager.cancel(alarm(context));
        if (until > System.currentTimeMillis()) {
            // Inexact, no special permission. The visible absolute deadline remains mandatory.
            manager.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime()+until-System.currentTimeMillis(), alarm(context));
        }
    }
    static String ist(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("d MMM HH:mm", Locale.ENGLISH);
        f.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
        return f.format(new Date(ms)) + " IST";
    }
    static void clear(Context context) {
        prefs(context).edit().clear().apply();
        schedule(context,0);
        refresh(context);
    }
    static boolean publish(Context context, String provider,long rate,int pickup,long recorded,long until) {
        long now=System.currentTimeMillis();
        if(provider==null||provider.trim().isEmpty()||provider.length()>48||provider.chars().anyMatch(ch -> ch < 32)
                ||rate<=0||rate>100000000L||pickup<0||pickup>1440||recorded<=0||recorded>now+2000
                ||until<=now||until>now+MAX_AGE_MS+2000||until<=recorded||until>recorded+MAX_AGE_MS) return false;
        prefs(context).edit().putString("provider",provider.trim()).putLong("rate",rate)
                .putInt("pickup",pickup).putLong("recorded",recorded).putLong("until",until).putLong("posted",now).apply();
        schedule(context,until);
        refresh(context);
        return true;
    }
    static void refresh(Context context) {
        AppWidgetManager manager=AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids=manager.getAppWidgetIds(new ComponentName(context,IncomeRideWidget.class));
        update(context,manager,ids);
    }
    static void update(Context context,AppWidgetManager manager,int[] ids) {
        SharedPreferences p=prefs(context);
        long now=System.currentTimeMillis(),until=p.getLong("until",0),recorded=p.getLong("recorded",0),posted=p.getLong("posted",0);
        boolean valid=posted>0&&now>=posted&&until>now&&now-posted<=MAX_AGE_MS&&p.getLong("rate",0)>0;
        if(!valid && posted>0)p.edit().clear().apply();
        for(int id:ids) {
            RemoteViews rv=new RemoteViews(context.getPackageName(),R.layout.income_ride_widget);
            rv.setTextViewText(R.id.widget_title,valid?"Last reviewed estimate":"Income OS");
            rv.setTextViewText(R.id.widget_value,valid?"₹"+String.format(Locale.ENGLISH,"%.0f",p.getLong("rate",0)/100.0)+"/hr · "+p.getString("provider",""):"Tap to review offers");
            rv.setTextViewText(R.id.widget_detail,valid?"Pickup "+p.getInt("pickup",0)+" min · review by "+ist(until):"No current shared estimate");
            rv.setTextViewText(R.id.widget_footer,valid?"Recorded "+ist(recorded)+" • Not live. Verify in app.":"Only review while parked");
            PendingIntent open=PendingIntent.getActivity(context,33,new Intent(context,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            rv.setOnClickPendingIntent(R.id.widget_root,open);
            manager.updateAppWidget(id,rv);
        }
    }
    @Override public void onUpdate(Context context,AppWidgetManager manager,int[] ids) {
        update(context,manager,ids);
    }
    @Override public void onReceive(Context context, Intent intent) {
        if(REFRESH.equals(intent.getAction()))refresh(context);else super.onReceive(context,intent);
    }
    @Override public void onDisabled(Context context){clear(context);}
}
