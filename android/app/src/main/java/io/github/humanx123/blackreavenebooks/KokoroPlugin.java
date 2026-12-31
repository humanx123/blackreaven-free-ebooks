package io.github.humanx123.blackreavenebooks;

import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.GenerationConfig;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Kokoro voices on the phone, offline. Same model and voices as windows/kokoro.cjs; the model is downloaded once from Settings. */
@CapacitorPlugin(name = "Kokoro")
public class KokoroPlugin extends Plugin {
    private static final String SOURCE = "https://huggingface.co/csukuangfj/kokoro-multi-lang-v1_0/resolve/8da34122463e59320677a45b8b86ff182ba07c82/";
    private static final String[] NAMES = { "model.onnx", "voices.bin", "lexicon-us-en.txt", "tokens.txt" };
    private static final long[] SIZES = { 325560556L, 28200960L, 5956885L, 687L };
    private static final String[] SHA256 = {
        "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11", "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29",
        "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14", "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425",
    };
    private static final String[][] VOICES = { { "ef_dora", "Dora (español)", "28" }, { "em_alex", "Alex (español)", "29" }, { "em_santa", "Santa (español)", "53" }, { "af_heart", "Heart (English)", "3" }, { "am_michael", "Michael (English)", "16" } };

    private final ExecutorService network = Executors.newSingleThreadExecutor();
    /** The only thread that touches the engine. */
    private final ExecutorService engine = Executors.newSingleThreadExecutor();
    private final ArrayDeque<PluginCall> queue = new ArrayDeque<>();
    private OfflineTts tts;
    /** Calls waiting for the running download; null when there is none. */
    private List<PluginCall> installing;
    private volatile boolean cancelled;
    private volatile HttpURLConnection connection;

    private File file(String name) { return new File(new File(getContext().getFilesDir(), "kokoro"), name); }

    private boolean installed() {
        for (int i = 0; i < NAMES.length; i++) if (file(NAMES[i]).length() != SIZES[i]) return false;
        return true;
    }

    private static long total() { long n = 0; for (long s : SIZES) n += s; return n; }

    @PluginMethod
    public synchronized void estado(PluginCall call) {
        JSObject r = new JSObject();
        r.put("instalado", installed());
        r.put("bajando", installing != null);
        r.put("bytes", total());
        call.resolve(r);
    }

    @PluginMethod
    public void voces(PluginCall call) {
        JSArray voices = new JSArray();
        if (installed()) for (String[] v : VOICES) {
            JSObject o = new JSObject();
            o.put("id", v[0]);
            o.put("nombre", v[1]);
            voices.put(o);
        }
        JSObject r = new JSObject();
        r.put("voces", voices);
        call.resolve(r);
    }

    // ------------------------------------------------------------ download

    /** If it is already downloading (the person left Settings and came back), waits for the same download. */
    @PluginMethod
    public synchronized void instalar(PluginCall call) {
        if (installing != null) { installing.add(call); return; }
        installing = new ArrayList<>();
        installing.add(call);
        cancelled = false;
        network.execute(() -> {
            String error = null;
            try { downloadAll(); } catch (Exception e) {
                String m = String.valueOf(e.getMessage());
                error = cancelled ? "E_CANCELLED" : m.startsWith("E_") ? m : m.contains("ENOSPC") ? "E_SPACE" : "E_NET";
            }
            // A dropped connection keeps the partial file to continue later; cancelling frees the space.
            if (cancelled) for (String name : NAMES) file(name + ".part").delete();
            List<PluginCall> done;
            synchronized (this) { done = installing; installing = null; }
            for (PluginCall c : done) if (error == null) c.resolve(); else c.reject(error);
        });
    }

    @PluginMethod
    public void cancelar(PluginCall call) {
        cancelled = true;
        HttpURLConnection c = connection;
        if (c != null) new Thread(c::disconnect).start(); // unblocks a stalled read
        call.resolve();
    }

    

    private void downloadAll() throws Exception {
        File folder = file("x").getParentFile();
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("E_SPACE");
        long before = 0;
        for (int i = 0; i < NAMES.length; i++) {
            File out = file(NAMES[i]), part = file(NAMES[i] + ".part");
            if (out.length() != SIZES[i]) {
                download(NAMES[i], part, SIZES[i], before);
                if (!sha256(part).equals(SHA256[i])) { part.delete(); throw new IOException("E_KOKORO_FILE"); }
                out.delete();
                if (!part.renameTo(out)) throw new IOException("E_SPACE");
            }
            before += SIZES[i];
        }
    }

    private void download(String name, File part, long size, long before) throws Exception {
        long have = part.length();
        if (have == size) return;
        if (have > size) { part.delete(); have = 0; }
        if (part.getParentFile().getUsableSpace() < size - have + 20L * 1024 * 1024) throw new IOException("E_SPACE");
        HttpURLConnection c = (HttpURLConnection) new URL(SOURCE + name).openConnection();
        connection = c;
        try {
            c.setConnectTimeout(45000);
            c.setReadTimeout(60000);
            c.setRequestProperty("Accept-Encoding", "identity");
            if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
            int status = c.getResponseCode();
            if (status != 200 && status != 206) throw new IOException("HTTP " + status);
            if (status == 200) have = 0; // the server ignored the range: start again
            long lastNotice = 0;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part, have > 0)) {
                byte[] chunk = new byte[65536];
                int n;
                while ((n = in.read(chunk)) > 0) {
                    if (cancelled) throw new IOException("cancelled");
                    out.write(chunk, 0, n);
                    have += n;
                    if (have > size) throw new IOException("E_KOKORO_FILE");
                    long now = System.currentTimeMillis();
                    if (now - lastNotice > 250) {
                        lastNotice = now;
                        JSObject p = new JSObject();
                        p.put("id", "kokoro"); p.put("recibido", before + have); p.put("total", total());
                        notifyListeners("progreso", p);
                    }
                }
            }
            if (have < size) throw new IOException("incomplete");
        } finally {
            connection = null;
            c.disconnect();
        }
    }

    private static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] chunk = new byte[65536];
            int n;
            while ((n = in.read(chunk)) > 0) md.update(chunk, 0, n);
        }
        return CarpetasPlugin.hex(md.digest());
    }

    // ------------------------------------------------------------ speech

    /** One sentence → WAV in base64. After jumping to another page only the latest sentences matter: older ones are dropped. */
    @PluginMethod
    public void hablar(PluginCall call) {
        synchronized (queue) {
            queue.add(call);
            while (queue.size() > 3) queue.poll().reject("E_CANCELLED");
        }
        engine.execute(() -> {
            PluginCall next;
            synchronized (queue) { next = queue.poll(); }
            if (next == null) return;
            try { next.resolve(speak(next)); } catch (Throwable e) { next.reject("E_KOKORO_MISSING".equals(e.getMessage()) ? "E_KOKORO_MISSING" : "E_KOKORO"); }
        });
    }

    private JSObject speak(PluginCall call) throws Exception {
        String[] voice = null;
        for (String[] v : VOICES) if (v[0].equals(call.getString("voz"))) voice = v;
        if (voice == null || !installed()) throw new Exception("E_KOKORO_MISSING");
        GenerationConfig options = new GenerationConfig();
        options.setSid(Integer.parseInt(voice[2]));
        String phonemes = call.getString("fonemas"); // Spanish: src/fonetica.js
        if (phonemes != null) options.setPhonemeCodepoints(new int[][] { codepoints(phonemes) });
        if (tts == null) {
            OfflineTtsConfig config = new OfflineTtsConfig();
            config.getModel().getKokoro().setModel(file("model.onnx").getPath());
            config.getModel().getKokoro().setVoices(file("voices.bin").getPath());
            config.getModel().getKokoro().setLexicon(file("lexicon-us-en.txt").getPath());
            config.getModel().getKokoro().setTokens(file("tokens.txt").getPath());
            config.getModel().setNumThreads(Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
            config.getModel().setDebug(false);
            config.setMaxNumSentences(1);
            tts = new OfflineTts(null, config);
        }
        GeneratedAudio audio = tts.generateWithConfig(call.getString("texto", ""), options);
        JSObject r = new JSObject();
        r.put("datos", Base64.encodeToString(wav(audio.getSamples(), audio.getSampleRate()), Base64.NO_WRAP));
        return r;
    }

    private static int[] codepoints(String s) {
        int[] r = new int[s.codePointCount(0, s.length())];
        for (int i = 0, at = 0; i < r.length; i++, at += Character.charCount(r[i - 1])) r[i] = s.codePointAt(at);
        return r;
    }

    private static byte[] wav(float[] samples, int rate) {
        ByteBuffer b = ByteBuffer.allocate(44 + samples.length * 2).order(ByteOrder.LITTLE_ENDIAN);
        b.put("RIFF".getBytes(StandardCharsets.US_ASCII)).putInt(36 + samples.length * 2).put("WAVEfmt ".getBytes(StandardCharsets.US_ASCII));
        b.putInt(16).putShort((short) 1).putShort((short) 1).putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16);
        b.put("data".getBytes(StandardCharsets.US_ASCII)).putInt(samples.length * 2);
        for (float s : samples) b.putShort((short) Math.round(Math.max(-1, Math.min(1, s)) * 32767));
        return b.array();
    }

    private void unload() { if (tts != null) { tts.release(); tts = null; } }

    /** Frees the memory of the model when the reader is closed. */
    @PluginMethod
    public void soltar(PluginCall call) { engine.execute(() -> { unload(); call.resolve(); }); }

    @PluginMethod
    public void quitar(PluginCall call) {
        engine.execute(() -> {
            unload();
            for (String name : NAMES) { file(name).delete(); file(name + ".part").delete(); }
            call.resolve();
        });
    }
}
