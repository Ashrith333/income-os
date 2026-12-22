package com.incomeos.nativeprobe;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.SystemClock;
import java.lang.reflect.Method;

/** Test-only instrumentation targeting the exact installed debug app. No
 * production hooks; no WebView, real offers, external providers or raw text.
 * Requires a disposable emulator and explicit host-side permission setup.
 * Direct fixture-state setup does not prove the actual consent UI works. */
public final class Probe extends Instrumentation {
    private static final String PREFS="income_agent_pilot";
    private static final String TAG="incomeos_synthetic_test";
    private static final int ID=9124;
    private static final String CHANNEL="incomeos_pilot_test";
    private Bundle args;
    private Context target;
    private SharedPreferences prefs;
    private Method stop,granted,enabled;
    private NotificationManager manager;
    @Override public void onCreate(Bundle arguments) {
        super.onCreate(arguments); args=arguments; start();
    }
    private void require(boolean condition,String description) {
        if(!condition)throw new AssertionError(description);
    }
    private void ok(String line) {
        Bundle status=new Bundle();status.putString("stream", "\nPASS native probe: "+line+"\n");sendStatus(1,status);
    }
    private boolean granted() throws Exception {return (Boolean)granted.invoke(null,target);}
    private boolean enabled() throws Exception {return (Boolean)enabled.invoke(null,prefs);}
    private void stop() throws Exception {stop.invoke(null,target);}
    private int count(){return prefs.getInt("count",0);}
    private void arm() {arm(false);}
    private void arm(boolean background) {prefs.edit().putLong("pending_at",System.currentTimeMillis())
        .putBoolean("pending_background",background).commit();}
    private Notification ownResult() {
        for(android.service.notification.StatusBarNotification entry:manager.getActiveNotifications()){
            if("incomeos_fictional_result".equals(entry.getTag())&&entry.getId()==9125)return entry.getNotification();
        }
        return null;
    }
    private void ownPost() {
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Synthetic probe",NotificationManager.IMPORTANCE_LOW));
        manager.notify(TAG,ID,new Notification.Builder(target,CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("Synthetic test only").build());
    }
    private void waitCount(int expected, long timeout) throws Exception {
        long until=SystemClock.elapsedRealtime()+timeout;
        do {if(count()==expected)return; SystemClock.sleep(250);} while(SystemClock.elapsedRealtime()<until);
        throw new AssertionError("Synthetic count did not reach "+expected);
    }
    private void widgetStage(String stage) throws Exception {
        android.appwidget.AppWidgetManager widgets=android.appwidget.AppWidgetManager.getInstance(target);
        require(widgets!=null,"widget service unavailable");
        int[] ids=widgets.getAppWidgetIds(new android.content.ComponentName(target,"com.incomeos.pilot.IncomeRideWidget"));
        require(ids.length>0,"add actual Income OS widget to disposable launcher first");
        Class<?> widget=Class.forName("com.incomeos.pilot.IncomeRideWidget",true,target.getClassLoader());
        Method publish=widget.getDeclaredMethod("publish",Context.class,String.class,long.class,int.class,long.class,long.class);
        Method clear=widget.getDeclaredMethod("clear",Context.class);
        publish.setAccessible(true);clear.setAccessible(true);
        SharedPreferences snapshot=target.getSharedPreferences("income_widget_snapshot",Context.MODE_PRIVATE);
        clear.invoke(null,target);
        require(snapshot.getAll().isEmpty(),"widget clear failed");
        long now=System.currentTimeMillis();
        require(!(Boolean)publish.invoke(null,target,"Synthetic expired",30000L,5,now-400000L,now-1000L),"expired widget accepted");
        require(snapshot.getAll().isEmpty(),"expired estimate stored");
        if("widget".equals(stage)){
            require((Boolean)publish.invoke(null,target,"Synthetic estimate",30000L,5,now,now+120000L),"valid synthetic widget rejected");
            require(snapshot.getLong("rate",0)==30000L&&snapshot.getInt("pickup",-1)==5&&snapshot.getLong("until",0)==now+120000L,"widget snapshot incorrect");
            ok("actual bound launcher widget received short-lived fictional estimate; inspect launcher screen before deadline");
        }else{
            require(snapshot.getAll().isEmpty(),"widget snapshot not cleared");
            ok("actual bound launcher widget cleared and expired estimate rejected");
        }
    }
    private static final class GuardedIntent extends android.content.Intent {
        private final java.util.concurrent.atomic.AtomicBoolean cleared;
        private final boolean readAllowed;
        int reads;
        GuardedIntent(String action,String mime,String value,java.util.concurrent.atomic.AtomicBoolean cleared,boolean readAllowed) {
            super(action);setType(mime);putExtra(EXTRA_TEXT,value);this.cleared=cleared;this.readAllowed=readAllowed;
        }
        @Override public CharSequence getCharSequenceExtra(String name) {
            if(!readAllowed||!cleared.get())throw new AssertionError("payload read before clearing or outside plain share");
            reads++;
            return super.getCharSequenceExtra(name);
        }
    }
    private void shareStage() throws Exception {
        Class<?> type=Class.forName("com.incomeos.pilot.SharedTextInput",true,target.getClassLoader());
        Method consume=type.getDeclaredMethod("consume",android.content.Intent.class,Runnable.class);
        consume.setAccessible(true);
        java.util.concurrent.atomic.AtomicBoolean clearFlag=new java.util.concurrent.atomic.AtomicBoolean(false);
        java.util.concurrent.atomic.AtomicReference<android.content.Intent> holder=new java.util.concurrent.atomic.AtomicReference<>();
        Runnable clear=()->{clearFlag.set(true);holder.set(new android.content.Intent());};
        String sample="Platform: Fixture\nFare: 180\nCost: 30\nPickup: 5\nWork: 20\nWait: 5";
        GuardedIntent one=new GuardedIntent(android.content.Intent.ACTION_SEND,"text/plain",sample,clearFlag,true);
        holder.set(one);
        require(sample.equals(consume.invoke(null,holder.get(),clear)),"valid explicit text was not returned");
        require(clearFlag.get()&&one.reads==1&&holder.get()!=one,"share not cleared before reading");
        require(consume.invoke(null,holder.get(),clear)==null&&one.reads==1,"share could be read twice");
        ok("real Android plain-text Intent consumes once; payload read only after launch envelope cleared");
        for(String[] bad:new String[][]{
            {android.content.Intent.ACTION_SEND,"image/png"},
            {android.content.Intent.ACTION_SEND_MULTIPLE,"text/plain"},
            {android.content.Intent.ACTION_MAIN,"text/plain"}
        }){
            clearFlag.set(false);
            GuardedIntent invalid=new GuardedIntent(bad[0],bad[1],"Synthetic fixture only",clearFlag,false);
            holder.set(invalid);
            require(consume.invoke(null,holder.get(),clear)==null&&invalid.reads==0,"non-plain or non-explicit share read");
            require(clearFlag.get()!=android.content.Intent.ACTION_MAIN.equals(bad[0]),"share clearing scope mismatch");
        }
        for(int length:new int[]{0,2000,2001}){
            clearFlag.set(false);
            String body=new String(new char[length]).replace('\0','x');
            GuardedIntent sized=new GuardedIntent(android.content.Intent.ACTION_SEND,"text/plain",body,clearFlag,true);
            holder.set(sized);
            Object returned=consume.invoke(null,holder.get(),clear);
            require(clearFlag.get()&&sized.reads==1,"length validation before envelope clear");
            require(length==2000?body.equals(returned):returned==null,"share limit not enforced");
        }
        ok("wrong type, multi-share, unrelated action and empty/oversized text rejected");
    }
    @Override public void onStart() {
        Bundle out=new Bundle(); int result=Activity.RESULT_CANCELED;
        boolean authorized=false;
        try {
            require(args!=null && "yes".equals(args.getString("disposable")),"disposable opt-in absent");
            target=getTargetContext();
            require("com.incomeos.pilot".equals(target.getPackageName()),"unexpected package");
            require(android.os.Build.FINGERPRINT.contains("generic") || android.os.Build.FINGERPRINT.contains("emu"),"not a recognized emulator");
            require(android.provider.Settings.Global.getInt(target.getContentResolver(),android.provider.Settings.Global.AIRPLANE_MODE_ON,0)==1,"offline guard");
            String stage=args.getString("stage");
            if("share".equals(stage)){
                shareStage();
                result=Activity.RESULT_OK;
                out.putString("stream","\nPASS installed share envelope probe\n");
                return;
            }
            if("widget".equals(stage)||"widget-clear".equals(stage)){
                widgetStage(stage);
                result=Activity.RESULT_OK;
                out.putString("stream","\nPASS installed launcher widget probe "+stage+"\n");
                return;
            }
            Class<?> type=Class.forName("com.incomeos.pilot.IncomeAgentPlugin",true,target.getClassLoader());
            stop=type.getDeclaredMethod("stopTest",Context.class);
            granted=type.getDeclaredMethod("granted",Context.class);
            enabled=type.getDeclaredMethod("isEnabled",SharedPreferences.class);
            stop.setAccessible(true);granted.setAccessible(true);enabled.setAccessible(true);
            prefs=target.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
            manager=target.getSystemService(NotificationManager.class);
            require(manager!=null,"notification manager unavailable");
            authorized=true;
            boolean noise="noise".equals(args.getString("stage"));
            boolean revoke="revoke".equals(args.getString("stage"));
            boolean backgroundOutput="background-output".equals(stage);
            boolean expectGrant=noise||revoke||backgroundOutput||"granted".equals(args.getString("stage"));
            require(expectGrant||"denied".equals(args.getString("stage")),"invalid stage");
            require(granted()==expectGrant,"OS permission setup mismatch");
            stop();require(count()==0&&!enabled(),"clear initial state");
            prefs.edit().putBoolean("enabled",true).putInt("consent_version",1).commit();
            require(!enabled(),"obsolete consent accepted");ok("obsolete consent blocked");
            prefs.edit().putInt("consent_version",2).putBoolean("had_grant",expectGrant).commit();
            require(enabled(),"current consent fixture rejected");
            if(noise){
                arm();
                Bundle marker=new Bundle();marker.putString("stream","\nARMED_NOISE "+prefs.getLong("pending_at",0)+"\n");sendStatus(1,marker);
                SystemClock.sleep(30000);
                require(count()==0&&prefs.getLong("pending_at",0)>0,"off-list event consumed armed fixture");
                ok("armed window remained unconsumed; host must verify controlled sender posted in window");
            }else if(!expectGrant){
                arm();ownPost();SystemClock.sleep(4000);
                require(count()==0,"counted without OS permission");
                ok("OS grant absent: actual self notification did not count");
            }else{
                // Normal Android notification dispatch to the packaged listener.
                // Retry only if the initial listener connection was slow; do not
                // reset a successful count or re-arm after receiving one.
                for(int attempt=0;attempt<3&&count()==0;attempt++){
                    arm(backgroundOutput);ownPost();
                    try{waitCount(1,24000);}catch(AssertionError e){if(attempt==2)throw e;}
                }
                require(count()==1,"single notification count");
                require(prefs.getLong("fixture_rate",0)==30000L && "C02".equals(prefs.getString("fixture_case","")),"fictional scoring mismatch");
                ok("actual Android dispatch reached installed listener; C02 rate 30000 paise/hour");
                if(backgroundOutput){
                    long deadline=SystemClock.elapsedRealtime()+30000L;
                    while((!prefs.getBoolean("fixture_result_posted",false)||ownResult()==null)&&SystemClock.elapsedRealtime()<deadline)SystemClock.sleep(250L);
                    Notification visible=ownResult();
                    require(prefs.getBoolean("fixture_result_posted",false)&&visible!=null,"fictional native result not posted");
                    require(visible.visibility==Notification.VISIBILITY_SECRET&&visible.contentIntent==null&&(visible.actions==null||visible.actions.length==0),"unsafe result presentation");
                    require(visible.getTimeoutAfter()==60000L,"result expiry mismatch");
                    ok("installed production listener posted a distinct, secret, expiring fictional output; direct fixture arm only, not WebView proof");
                }
                if(revoke){
                    Bundle marker=new Bundle();marker.putString("stream","\nREVOKE_READY\n");sendStatus(1,marker);
                    long end=SystemClock.elapsedRealtime()+90000L;
                    do {if(!granted()&&!enabled()&&count()==0)break;SystemClock.sleep(250L);}
                    while(SystemClock.elapsedRealtime()<end);
                    require(!granted()&&!enabled()&&count()==0,"actual listener revocation did not clear state");
                    ownPost();SystemClock.sleep(3500L);require(count()==0,"revoked subsequent notification counted");
                    ok("actual OS listener revocation cleared enabled flag and count; subsequent notification ignored");
                    result=Activity.RESULT_OK;out.putString("stream","\nPASS installed listener probe revoke\n");return;
                }
                ownPost();SystemClock.sleep(4000);require(count()==1,"duplicate event counted");
                ok("unarmed repeat ignored");
                stop();require(!enabled()&&count()==0&&granted(),"disable did not clear while OS grant remains");
                if(backgroundOutput){
                    long deadline=SystemClock.elapsedRealtime()+10000L;
                    while(ownResult()!=null&&SystemClock.elapsedRealtime()<deadline)SystemClock.sleep(250L);
                    require(ownResult()==null,"result not removed on disable");
                    ok("distinct output removed by production stop");
                }
                ownPost();SystemClock.sleep(4000);require(count()==0,"disabled event counted");
                ok("production stop clears count and leaves OS grant; subsequent own event ignored");
            }
            result=Activity.RESULT_OK;out.putString("stream","\nPASS installed listener probe "+args.getString("stage")+"\n");
        } catch(Throwable e) {
            out.putString("stream","\nFAIL installed listener probe: "+e.getClass().getSimpleName()+": "+e.getMessage()+"\n");
        } finally {
            if(authorized)try{stop();}catch(Exception ignored){}
            finish(result,out);
        }
    }
}
