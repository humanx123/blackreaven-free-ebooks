package io.github.humanx123.blackreavenebooks;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Proxy;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Local library files. Books are streamed straight to private storage (filesDir/libros/ID/NAME.EXT),
 * so they never travel through the WebView. Errors are short codes translated by the interface.
 */
@CapacitorPlugin(name = "Libros")
public class LibrosPlugin extends Plugin {
    private static final int SOCKS_PORT = 9050;
    private static final String PARTIAL = ".part";
    private final ExecutorService downloads = Executors.newFixedThreadPool(2);
    private final ExecutorService disk = Executors.newSingleThreadExecutor();
    /** Downloads queued or running, by book id. */
    private final Map<String, Job> active = new ConcurrentHashMap<>();

    private static class Job { volatile boolean cancelled; }

    /** An expected failure with a code the interface knows. */
    private static class Failure extends Exception {
        Failure(String code) { super(code); }
    }

    private File base() { return new File(getContext().getFilesDir(), "libros"); }

    private static String safeId(String id) throws Failure {
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,120}")) throw new Failure("E_LINK");
        return id;
    }

    /** Readable file name that fits in the 255-byte limit of the file system. */
    private static String safeName(String name, String extension) {
        String clean = (name == null ? "" : name).replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]+", "_").replaceAll("^[.\\s]+|[.\\s]+$", "");
        while (clean.getBytes(StandardCharsets.UTF_8).length > 180) clean = clean.substring(0, clean.offsetByCodePoints(clean.length(), -1));
        String ext = extension != null && extension.matches("[A-Za-z0-9]{1,8}") ? extension.toLowerCase(Locale.ROOT) : "bin";
        return (clean.isEmpty() ? "ebook" : clean) + "." + ext;
    }

    private File target(PluginCall call) throws Failure {
        File folder = new File(base(), safeId(call.getString("id")));
        if (!folder.isDirectory() && !folder.mkdirs()) throw new Failure("E_SPACE");
        return new File(folder, safeName(call.getString("nombre"), call.getString("extension")));
    }

    /** Resolves a stored relative path and refuses anything outside the library folder. */
    private File stored(PluginCall call) throws Exception {
        File file = new File(base(), call.getString("archivo", "")).getCanonicalFile();
        if (!file.getPath().startsWith(base().getCanonicalPath() + File.separator) || !file.isFile()) throw new Failure("E_MISSING");
        return file;
    }

    private static JSObject describe(File file) {
        JSObject r = new JSObject();
        r.put("archivo", file.getParentFile().getName() + "/" + file.getName());
        r.put("tamano", file.length());
        return r;
    }

    // ------------------------------------------------------------ downloads

    @PluginMethod
    public void bajar(PluginCall call) {
        final String id = call.getString("id", "");
        final Job job = new Job();
        if (active.putIfAbsent(id, job) != null) { call.reject("E_BUSY"); return; }
        downloads.execute(() -> {
            File part = null;
            boolean tor = call.getBoolean("tor", false);
            try {
                if (job.cancelled) throw new Failure("E_CANCELLED");
                File out = target(call);
                part = new File(out.getParentFile(), out.getName() + PARTIAL);
                download(call, id, part, tor, job);
                checkBook(part, call.getString("extension", ""));
                if (out.exists() && !out.delete()) throw new Failure("E_SPACE");
                if (!part.renameTo(out)) throw new Failure("E_SPACE");
                call.resolve(describe(out));
            } catch (Exception e) {
                if (part != null) {
                    part.delete();
                    part.getParentFile().delete(); // only succeeds when the folder is empty
                }
                call.reject(code(e, tor, job.cancelled));
            } finally {
                active.remove(id);
            }
        });
    }

    @PluginMethod
    public void cancelar(PluginCall call) {
        Job job = active.get(call.getString("id", ""));
        if (job != null) job.cancelled = true;
        call.resolve();
    }

    private static String code(Exception e, boolean tor, boolean cancelled) {
        if (cancelled) return "E_CANCELLED";
        if (e instanceof Failure) return e.getMessage();
        if (String.valueOf(e.getMessage()).contains("ENOSPC")) return "E_SPACE";
        return tor ? "E_TOR" : "E_NET";
    }

    private void download(PluginCall call, String id, File part, boolean tor, Job job) throws Exception {
        String url = call.getString("url", "");
        JSObject headers = call.getObject("cabeceras", new JSObject());
        HttpURLConnection c = null;
        try {
            for (int hops = 0; ; hops++) {
                if (!url.startsWith("https://") && !url.startsWith("http://")) throw new Failure("E_LINK");
                URL u = new URL(url);
                c = (HttpURLConnection) (tor
                    ? u.openConnection(new Proxy(Proxy.Type.SOCKS, new InetSocketAddress("127.0.0.1", SOCKS_PORT)))
                    : u.openConnection());
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(45000);
                c.setReadTimeout(90000);
                c.setRequestProperty("Accept-Encoding", "identity"); // keeps Content-Length meaningful
                Iterator<String> keys = headers.keys();
                while (keys.hasNext()) { String key = keys.next(); c.setRequestProperty(key, headers.getString(key)); }
                int status = c.getResponseCode();
                String location = c.getHeaderField("Location");
                if (status >= 300 && status < 400 && location != null) {
                    if (hops >= 8) throw new Failure("E_LINK");
                    url = new URL(u, location).toString();
                    c.disconnect();
                    continue;
                }
                if (status >= 400) throw new Failure("E_HTTP:" + status);
                break;
            }
            long total = c.getContentLengthLong();
            if (total > 0 && part.getParentFile().getUsableSpace() < total + 5L * 1024 * 1024) throw new Failure("E_SPACE");
            long received = 0, lastNotice = 0;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] chunk = new byte[65536];
                int n;
                while ((n = in.read(chunk)) > 0) {
                    if (job.cancelled) throw new Failure("E_CANCELLED");
                    out.write(chunk, 0, n);
                    received += n;
                    long now = System.currentTimeMillis();
                    if (now - lastNotice > 250) {
                        lastNotice = now;
                        JSObject p = new JSObject();
                        p.put("id", id); p.put("recibido", received); p.put("total", total);
                        notifyListeners("progreso", p);
                    }
                }
            }
            if (job.cancelled) throw new Failure("E_CANCELLED");
            if (total > 0 && received < total) throw new IOException("incomplete");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Servers sometimes answer 200 with an error page: never store that as a book. */
    private static void checkBook(File file, String extension) throws Exception {
        if (file.length() < 64) throw new Failure("E_NOT_BOOK");
        byte[] head = new byte[1024];
        int n;
        try (InputStream in = new FileInputStream(file)) { n = in.read(head); }
        String text = new String(head, 0, Math.max(0, n), StandardCharsets.ISO_8859_1);
        String start = text.replace("ï»¿", "").trim().toLowerCase(Locale.ROOT);
        String ext = extension == null ? "" : extension.toLowerCase(Locale.ROOT);
        boolean html = start.startsWith("<!doctype html") || start.startsWith("<html");
        if (html && !ext.startsWith("htm")) throw new Failure("E_NOT_BOOK");
        if (ext.equals("epub") && !text.startsWith("PK")) throw new Failure("E_NOT_BOOK");
        if (ext.equals("pdf") && !text.contains("%PDF")) throw new Failure("E_NOT_BOOK");
    }

    // ------------------------------------------------------------ files

    /** Writes an imported (or migrated) book in base64 pieces: inicio=true on the first, fin=true on the last. */
    @PluginMethod
    public void escribir(PluginCall call) {
        disk.execute(() -> {
            File part = null;
            try {
                File out = target(call);
                part = new File(out.getParentFile(), out.getName() + PARTIAL);
                boolean first = call.getBoolean("inicio", false);
                try (OutputStream o = new FileOutputStream(part, !first)) { o.write(Base64.decode(call.getString("datos", ""), Base64.DEFAULT)); }
                if (!call.getBoolean("fin", false)) { call.resolve(); return; }
                if (out.exists() && !out.delete()) throw new Failure("E_SPACE");
                if (!part.renameTo(out)) throw new Failure("E_SPACE");
                call.resolve(describe(out));
            } catch (Exception e) {
                if (part != null) part.delete();
                call.reject(e instanceof Failure ? e.getMessage() : "E_SPACE");
            }
        });
    }

    @PluginMethod
    public void borrar(PluginCall call) {
        disk.execute(() -> {
            try {
                File folder = new File(base(), safeId(call.getString("id")));
                File[] files = folder.listFiles();
                if (files != null) for (File f : files) f.delete();
                folder.delete();
                call.resolve();
            } catch (Exception e) { call.reject("E_MISSING"); }
        });
    }

    /** One base64 piece of a library book, from byte `desde`. */
    @PluginMethod
    public void leer(PluginCall call) {
        disk.execute(() -> {
            try (FileInputStream in = new FileInputStream(stored(call))) { call.resolve(CarpetasPlugin.piece(in, call)); }
            catch (Exception e) { call.reject("E_MISSING"); }
        });
    }

    @PluginMethod
    public void exportar(PluginCall call) {
        disk.execute(() -> {
            try { call.resolve(publish(stored(call), call.getString("mime", "application/octet-stream"))); }
            catch (Exception e) { call.reject(e instanceof Failure ? e.getMessage() : "E_SPACE"); }
        });
    }

    /** Saves the notebook of a book as TXT, next to the copies. */
    @PluginMethod
    public void guardarTexto(PluginCall call) {
        disk.execute(() -> {
            File file = new File(getContext().getCacheDir(), safeName(call.getString("nombre"), "txt"));
            try {
                if (CarpetasPlugin.notesExposed(getContext())) throw new Failure("E_FOLDER");
                try (OutputStream o = new FileOutputStream(file)) { o.write(("\ufeff" + call.getString("texto", "")).getBytes(StandardCharsets.UTF_8)); }
                call.resolve(publish(file, "text/plain"));
            } catch (Exception e) { call.reject(e instanceof Failure ? e.getMessage() : "E_SPACE"); }
            finally { file.delete(); }
        });
    }

    /** Copies a file to the chosen folder or, by default, to the public Downloads/Blackreaven folder (Android 10+). */
    private JSObject publish(File file, String mime) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        JSObject r = new JSObject();
        r.put("nombre", file.getName());
        Uri tree = CarpetasPlugin.tree(getContext(), "descargas");
        if (tree != null) {
            Uri folder = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
            Uri copy = DocumentsContract.createDocument(resolver, folder, mime, file.getName());
            if (copy == null) throw new Failure("E_SPACE");
            try { copy(file, resolver.openOutputStream(copy)); }
            catch (Exception e) { DocumentsContract.deleteDocument(resolver, copy); throw e; }
            return r;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw new Failure("E_OLD_ANDROID");
        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, file.getName());
        v.put(MediaStore.Downloads.MIME_TYPE, mime);
        v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Blackreaven");
        v.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (uri == null) throw new Failure("E_SPACE");
        try {
            copy(file, resolver.openOutputStream(uri));
            ContentValues done = new ContentValues();
            done.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
        } catch (Exception e) { resolver.delete(uri, null, null); throw e; }
        return r;
    }

    private static void copy(File from, OutputStream to) throws IOException {
        try (InputStream in = new FileInputStream(from); OutputStream out = to) {
            byte[] chunk = new byte[65536];
            int n;
            while ((n = in.read(chunk)) > 0) out.write(chunk, 0, n);
        }
    }

    @PluginMethod
    public void abrir(PluginCall call) { launch(call, Intent.ACTION_VIEW); }

    @PluginMethod
    public void compartir(PluginCall call) { launch(call, Intent.ACTION_SEND); }

    /** Several downloaded books in one share (Bluetooth, Quick Share, mail, chat…). */
    @PluginMethod
    public void compartirVarios(PluginCall call) {
        try {
            com.getcapacitor.JSArray lista = call.getArray("archivos");
            java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
            ClipData clip = null;
            String autoridad = getContext().getPackageName() + ".fileprovider";
            File raiz = base().getCanonicalFile();
            for (int i = 0; lista != null && i < lista.length(); i++) {
                File file = new File(raiz, lista.getString(i)).getCanonicalFile();
                if (!file.getPath().startsWith(raiz.getPath() + File.separator) || !file.isFile()) continue;
                Uri uri = FileProvider.getUriForFile(getContext(), autoridad, file);
                uris.add(uri);
                if (clip == null) clip = ClipData.newRawUri(file.getName(), uri); else clip.addItem(new ClipData.Item(uri));
            }
            if (uris.isEmpty()) { call.reject("E_MISSING"); return; }
            Intent intent = new Intent(Intent.ACTION_SEND_MULTIPLE).setType("*/*").putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            intent.setClipData(clip);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(intent, null);
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("E_OPEN");
        }
    }

    private void launch(PluginCall call, String action) {
        try {
            File file = stored(call);
            String mime = call.getString("mime", "application/octet-stream");
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(action);
            if (Intent.ACTION_VIEW.equals(action)) {
                intent.setDataAndType(uri, mime);
                if (getContext().getPackageManager().queryIntentActivities(intent, 0).isEmpty()) { call.reject("NO_COMPATIBLE_READER"); return; }
            } else {
                intent.setType(mime);
                intent.putExtra(Intent.EXTRA_STREAM, uri);
            }
            intent.setClipData(ClipData.newRawUri(file.getName(), uri)); // lets the chooser pass on the read grant
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(intent, null);
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject(e instanceof Failure ? e.getMessage() : "E_OPEN");
        }
    }
}
