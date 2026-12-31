package io.github.humanx123.blackreavenebooks;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Reads aloud with the voices installed on the phone. Voices that send the text to a server are left out. */
@CapacitorPlugin(name = "Voz")
public class VozPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ready, failed;
    private final List<Runnable> waiting = new ArrayList<>();
    /** Sentences being spoken, by utterance id. */
    private final Map<String, PluginCall> speaking = new ConcurrentHashMap<>();
    private int count;

    /** Runs the task once the engine has started (or failed to). */
    private synchronized void withEngine(Runnable task) {
        if (ready || failed) { task.run(); return; }
        waiting.add(task);
        if (tts == null) tts = new TextToSpeech(getContext(), status -> started(status == TextToSpeech.SUCCESS));
    }

    private synchronized void started(boolean ok) {
        ready = ok;
        failed = !ok;
        if (ok) tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { finish(id, null); }
            @Override public void onStop(String id, boolean interrupted) { finish(id, "E_CANCELLED"); }
            @Override public void onError(String id) { finish(id, "E_SPEECH"); }
        });
        for (Runnable r : waiting) r.run();
        waiting.clear();
    }

    private void finish(String id, String error) {
        PluginCall call = speaking.remove(id);
        if (call == null) return;
        if (error == null) call.resolve(); else call.reject(error);
    }

    private List<Voice> installed() {
        List<Voice> list = new ArrayList<>();
        try {
            for (Voice v : tts.getVoices()) if (!v.isNetworkConnectionRequired() && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) list.add(v);
        } catch (Exception e) { /* engine without a voice list */ }
        String own = Locale.getDefault().toLanguageTag();
        Collections.sort(list, (a, b) -> {
            boolean x = a.getLocale().toLanguageTag().equals(own), y = b.getLocale().toLanguageTag().equals(own);
            if (x != y) return x ? -1 : 1;
            int byLanguage = a.getLocale().getDisplayName().compareTo(b.getLocale().getDisplayName());
            return byLanguage != 0 ? byLanguage : a.getName().compareTo(b.getName());
        });
        return list;
    }

    @PluginMethod
    public void voces(PluginCall call) {
        withEngine(() -> {
            JSArray voices = new JSArray();
            Map<String, Integer> perLanguage = new HashMap<>();
            if (ready) for (Voice v : installed()) {
                String language = v.getLocale().getDisplayName();
                int n = perLanguage.containsKey(language) ? perLanguage.get(language) + 1 : 1;
                perLanguage.put(language, n);
                JSObject o = new JSObject();
                o.put("id", v.getName());
                o.put("nombre", language + " · " + n);
                o.put("idioma", v.getLocale().toLanguageTag());
                voices.put(o);
            }
            JSObject r = new JSObject();
            r.put("voces", voices);
            call.resolve(r);
        });
    }

    /** Resolves when the sentence has been spoken. */
    @PluginMethod
    public void hablar(PluginCall call) {
        withEngine(() -> {
            if (!ready) { call.reject("E_SPEECH"); return; }
            String id = "f" + (++count);
            speaking.put(id, call);
            try {
                for (Voice v : installed()) if (v.getName().equals(call.getString("voz"))) { tts.setVoice(v); break; }
                tts.setSpeechRate(call.getFloat("vel", 1f));
                if (tts.speak(call.getString("texto", ""), TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) finish(id, "E_SPEECH");
            } catch (Exception e) { finish(id, "E_SPEECH"); }
        });
    }

    @PluginMethod
    public void parar(PluginCall call) {
        if (ready) tts.stop();
        for (String id : speaking.keySet()) finish(id, "E_CANCELLED"); // some engines do not report the stop
        call.resolve();
    }

    /** Keeps the screen on while reading aloud: with it off, Android ends up pausing the app. */
    @PluginMethod
    public void pantalla(PluginCall call) {
        boolean on = call.getBoolean("encendida", false);
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    @Override protected void handleOnDestroy() { if (tts != null) tts.shutdown(); }
}
