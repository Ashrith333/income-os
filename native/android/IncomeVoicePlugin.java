package com.incomeos.pilot;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Locale;

/** One explicit foreground utterance. No remote recognizer, recording file, logs,
 * microphone service, or background listening. A transcript is only a draft. */
@CapacitorPlugin(name="IncomeVoice",permissions={@Permission(alias="microphone",strings={Manifest.permission.RECORD_AUDIO})})
public class IncomeVoicePlugin extends Plugin {
    private final Handler handler=new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private PluginCall active;
    private boolean foreground;
    private TextToSpeech speaker;
    private PluginCall pendingSpeaker;
    private int speakVersion=0;
    private final Runnable timeout=()->finish("timeout",null);
    private static final String[] LANGS={"en-IN","kn-IN","hi-IN","te-IN","ta-IN"};
    private void result(PluginCall call,String status,String text){
        if(call==null)return;
        JSObject value=new JSObject();value.put("status",status);
        if(text!=null)value.put("text",text);
        call.resolve(value);
    }
    @Override protected void handleOnResume(){foreground=true;}
    @Override protected void handleOnPause(){foreground=false;finish("cancelled",null);stopSpeaker();}
    @Override protected void handleOnDestroy(){foreground=false;finish("cancelled",null);stopSpeaker();}
    private void finish(String status,String text){
        handler.removeCallbacks(timeout);
        PluginCall call=active;active=null;
        SpeechRecognizer old=recognizer;recognizer=null;
        if(old!=null){try{old.cancel();old.destroy();}catch(RuntimeException ignored){}}
        result(call,status,text);
    }
    @PluginMethod public void listen(PluginCall call){
        getActivity().runOnUiThread(()->{
            foreground=getActivity().hasWindowFocus()&&!getActivity().isFinishing();
            if(!foreground||active!=null||!Boolean.TRUE.equals(call.getBoolean("confirmed",false))){result(call,"cancelled",null);return;}
            try {
                if(Build.VERSION.SDK_INT<31||!SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())){result(call,"unsupported",null);return;}
                if(getPermissionState("microphone")!=PermissionState.GRANTED){
                    requestPermissionForAlias("microphone",call,"microphoneResult");return;
                }
            }catch(RuntimeException e){result(call,"unsupported",null);return;}
            String lang=call.getString("language","en-IN");
            if(!Arrays.asList(LANGS).contains(lang)){result(call,"unsupported",null);return;}
            try{
                stopSpeaker();
                SpeechRecognizer sr=SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                recognizer=sr;active=call;
                sr.setRecognitionListener(new RecognitionListener(){
                    private boolean current(){return foreground&&recognizer==sr&&active==call;}
                    @Override public void onResults(Bundle data){
                        if(!current())return;
                        ArrayList<String> values=data==null?null:data.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        float[] scores=data==null?null:data.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
                        String text=values==null||values.isEmpty()?null:values.get(0);
                        // Mismatched alternatives or low-confidence audio demand typed clarification.
                        boolean ambiguous=text==null||text.trim().isEmpty()||text.length()>220
                            ||(scores!=null&&scores.length>0&&scores[0]>=0&&scores[0]<0.75f);
                        if(!ambiguous&&values.size()>1&&values.get(1)!=null&&!text.equalsIgnoreCase(values.get(1)))ambiguous=true;
                        finish(ambiguous?"clarify":"draft",ambiguous?null:text);
                    }
                    @Override public void onError(int error){if(current())finish("clarify",null);}
                    @Override public void onReadyForSpeech(Bundle b){}
                    @Override public void onBeginningOfSpeech(){}
                    @Override public void onRmsChanged(float v){}
                    @Override public void onBufferReceived(byte[] b){} // Never retain audio.
                    @Override public void onEndOfSpeech(){}
                    @Override public void onPartialResults(Bundle b){} // Never forward partial audio/text.
                    @Override public void onEvent(int type,Bundle b){}
                });
                Intent input=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                input.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                input.putExtra(RecognizerIntent.EXTRA_LANGUAGE,lang);
                input.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
                input.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,false);
                input.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,2);
                handler.postDelayed(timeout,12000);
                sr.startListening(input);
            }catch(RuntimeException error){if(active==call)finish("unsupported",null);else result(call,"unsupported",null);}
        });
    }
    @PermissionCallback private void microphoneResult(PluginCall call){
        // Permission approval alone never begins audio capture; a fresh tap is required.
        result(call,getPermissionState("microphone")==PermissionState.GRANTED?"tap-again":"denied",null);
    }
    @PluginMethod public void cancel(PluginCall call){
        getActivity().runOnUiThread(()->{finish("cancelled",null);stopSpeaker();result(call,"cancelled",null);});
    }
    private void stopSpeaker(){
        speakVersion++;PluginCall pending=pendingSpeaker;pendingSpeaker=null;result(pending,"cancelled",null);
        if(speaker!=null){try{speaker.stop();speaker.shutdown();}catch(RuntimeException ignored){}speaker=null;}
    }
    @PluginMethod public void speakReview(PluginCall call){
        getActivity().runOnUiThread(()->{
            foreground=getActivity().hasWindowFocus()&&!getActivity().isFinishing();
            if(!foreground||active!=null||!Boolean.TRUE.equals(call.getBoolean("confirmed",false))){result(call,"cancelled",null);return;}
            stopSpeaker();final int version=speakVersion;pendingSpeaker=call;
            // Fixed generic prompt only. No amount, worker, or transcript gets sent to a TTS engine.
            try{
                speaker=new TextToSpeech(getContext(),status->handler.post(()->{
                    if(pendingSpeaker!=call||version!=speakVersion)return;
                    pendingSpeaker=null;
                    if(!foreground||speaker==null||status!=TextToSpeech.SUCCESS){stopSpeaker();result(call,"unsupported",null);return;}
                    try{
                        Voice local=null;
                        if(speaker.getVoices()!=null)for(Voice voice:speaker.getVoices())if(!voice.isNetworkConnectionRequired()&&voice.getLocale().getLanguage().equals("en")){local=voice;break;}
                        if(local==null||speaker.setVoice(local)!=TextToSpeech.SUCCESS){stopSpeaker();result(call,"unsupported",null);return;}
                        int outcome=speaker.speak("Review the draft before saving.",TextToSpeech.QUEUE_FLUSH,null,"income-review");
                        result(call,outcome==TextToSpeech.SUCCESS?"spoken":"unsupported",null);
                    }catch(RuntimeException e){stopSpeaker();result(call,"unsupported",null);}
                }));
                handler.postDelayed(()->{if(pendingSpeaker==call&&version==speakVersion){pendingSpeaker=null;stopSpeaker();result(call,"unsupported",null);}},5000);
            }catch(RuntimeException e){pendingSpeaker=null;stopSpeaker();result(call,"unsupported",null);}
        });
    }
}
