package io.github.humanx123.blackreavenebooks;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Folders chosen with the system picker: where copies are saved and what is shared on the Blackreaven network. */
@CapacitorPlugin(name = "Carpetas")
public class CarpetasPlugin extends Plugin {
    static final int MAX_PIECE = 3 * 1024 * 1024;
    private static final int MAX_BOOKS = 5000;
    private static final Set<String> FORMATS = new HashSet<>(Arrays.asList("pdf", "epub", "mobi", "azw", "azw3", "fb2", "djvu", "cbz", "cbr", "txt"));
    private final ExecutorService disk = Executors.newSingleThreadExecutor();
    /** Hash of files already read, by location, size and date. */
    private final Map<String, String> hashes = new HashMap<>();

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("carpetas", Context.MODE_PRIVATE); }

    /** Chosen folder, or null when there is none. */
    static Uri tree(Context c, String which) {
        String raw = prefs(c).getString(which, "");
        return raw.isEmpty() ? null : Uri.parse(raw);
    }

    /** Comparable location of a folder; without one, the public folder where copies go by default. */
    private static String place(Uri tree) {
        String id = tree == null ? "primary:Download/Blackreaven" : DocumentsContract.getTreeDocumentId(tree).replaceFirst("^raw:/storage/emulated/0/", "primary:").replaceFirst("^downloads$", "primary:Download");
        return (id.endsWith(":") ? id : id + "/").toLowerCase(Locale.ROOT);
    }

    /** One folder is the other or is inside it: the notebooks would be shared with everyone. */
    private static boolean overlap(Uri downloads, Uri shared) {
        return shared != null && (place(downloads).startsWith(place(shared)) || place(shared).startsWith(place(downloads)));
    }
    static boolean notesExposed(Context c) { return overlap(tree(c, "descargas"), tree(c, "compartida")); }

    private String label(String which, String fallback) {
        Uri uri = tree(getContext(), which);
        return uri == null ? fallback : DocumentsContract.getTreeDocumentId(uri).replaceFirst("^primary:", "");
    }

    private JSObject state() {
        JSObject r = new JSObject();
        r.put("descargas", label("descargas", "Download/Blackreaven"));
        r.put("compartida", label("compartida", ""));
        return r;
    }

    private static boolean valid(String which) { return "descargas".equals(which) || "compartida".equals(which); }

    @PluginMethod public void estado(PluginCall call) { call.resolve(state()); }

    @PluginMethod
    public void elegir(PluginCall call) {
        if (!valid(call.getString("cual"))) { call.reject("E_FOLDER"); return; }
        try { startActivityForResult(call, new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), "chosen"); }
        catch (Exception e) { call.reject("E_OPEN"); }
    }

    @ActivityCallback
    private void chosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        if (uri == null) { call.resolve(state()); return; }
        String which = call.getString("cual");
        boolean shared = "compartida".equals(which);
        // Older Android versions let you pick the whole storage: never share that.
        if (shared && DocumentsContract.getTreeDocumentId(uri).endsWith(":")) { call.reject("E_FOLDER"); return; }
        if (shared ? overlap(tree(getContext(), "descargas"), uri) : overlap(uri, tree(getContext(), "compartida"))) { call.reject("E_FOLDER"); return; }
        try {
            getContext().getContentResolver().takePersistableUriPermission(uri, shared ? Intent.FLAG_GRANT_READ_URI_PERMISSION : Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            prefs(getContext()).edit().putString(which, uri.toString()).apply();
            call.resolve(state());
        } catch (Exception e) { call.reject("E_OPEN"); }
    }

    @PluginMethod
    public void restaurar(PluginCall call) {
        String which = call.getString("cual");
        if (!valid(which)) { call.reject("E_FOLDER"); return; }
        prefs(getContext()).edit().remove(which).apply();
        call.resolve(state());
    }

    static String hex(byte[] bytes) {
        StringBuilder s = new StringBuilder();
        for (byte b : bytes) s.append(String.format(Locale.ROOT, "%02x", b));
        return s.toString();
    }

    private String hash(Uri uri, long size, long date) throws Exception {
        String key = uri + "|" + size + "|" + date;
        String known = hashes.get(key);
        if (known != null) return known;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            byte[] chunk = new byte[65536];
            int n;
            while ((n = in.read(chunk)) > 0) md.update(chunk, 0, n);
        }
        String h = hex(md.digest());
        hashes.put(key, h);
        return h;
    }

    /** Books in the shared folder and its subfolders, leaving out copies of the library books in `excluidos` even if renamed. */
    @PluginMethod
    public void listar(PluginCall call) {
        disk.execute(() -> {
            try {
                JSArray books = new JSArray();
                Uri tree = tree(getContext(), "compartida");
                if (tree != null) {
                    File base = new File(getContext().getFilesDir(), "libros").getCanonicalFile();
                    Map<Long, List<File>> banned = new HashMap<>();
                    JSArray excluded = call.getArray("excluidos", new JSArray());
                    for (int i = 0; i < excluded.length(); i++) {
                        File f = new File(base, excluded.getString(i)).getCanonicalFile();
                        if (!f.getPath().startsWith(base.getPath() + File.separator)) throw new Exception("outside");
                        if (!f.isFile()) continue;
                        if (!banned.containsKey(f.length())) banned.put(f.length(), new ArrayList<>());
                        banned.get(f.length()).add(f);
                    }
                    ArrayDeque<String> pending = new ArrayDeque<>();
                    pending.add(DocumentsContract.getTreeDocumentId(tree));
                    while (!pending.isEmpty() && books.length() < MAX_BOOKS) walk(tree, pending.poll(), pending, banned, books);
                }
                JSObject r = new JSObject();
                r.put("libros", books);
                call.resolve(r);
            } catch (Exception e) { call.reject("E_OPEN"); }
        });
    }

    private void walk(Uri tree, String folder, ArrayDeque<String> pending, Map<Long, List<File>> banned, JSArray books) {
        ContentResolver resolver = getContext().getContentResolver();
        String[] columns = { Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED };
        try (Cursor c = resolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, folder), columns, null, null, null)) {
            while (c != null && c.moveToNext()) {
                String id = c.getString(0), name = c.getString(1);
                if (Document.MIME_TYPE_DIR.equals(c.getString(2))) { pending.add(id); continue; }
                int dot = name == null ? -1 : name.lastIndexOf('.');
                if (dot < 1) continue;
                String ext = name.substring(dot + 1).toLowerCase(Locale.ROOT);
                long size = c.getLong(3);
                if (!FORMATS.contains(ext) || size <= 0) continue;
                try {
                    boolean skip = false;
                    if (banned.containsKey(size)) {
                        String own = hash(DocumentsContract.buildDocumentUriUsingTree(tree, id), size, c.getLong(4));
                        for (File f : banned.get(size)) skip |= own.equals(hash(Uri.fromFile(f), size, f.lastModified()));
                    }
                    if (skip) continue;
                    JSObject b = new JSObject();
                    // The id does not reveal folder names to other people.
                    b.put("id", "c-" + hex(MessageDigest.getInstance("SHA-256").digest(id.getBytes("UTF-8"))).substring(0, 24));
                    b.put("titulo", name.substring(0, dot));
                    b.put("autor", "");
                    b.put("extension", ext);
                    b.put("tamano", size);
                    b.put("archivo", id);
                    books.put(b);
                } catch (Exception e) { /* unreadable file: leave it out */ }
            }
        } catch (Exception e) { /* folder gone or without permission */ }
    }

    /** One base64 piece of a shared book, from byte `desde`. */
    @PluginMethod
    public void leer(PluginCall call) {
        disk.execute(() -> {
            try {
                Uri uri = DocumentsContract.buildDocumentUriUsingTree(tree(getContext(), "compartida"), call.getString("archivo"));
                try (ParcelFileDescriptor fd = getContext().getContentResolver().openFileDescriptor(uri, "r"); FileInputStream in = new FileInputStream(fd.getFileDescriptor())) {
                    call.resolve(piece(in, call));
                }
            } catch (Exception e) { call.reject("E_MISSING"); }
        });
    }

    static JSObject piece(FileInputStream in, PluginCall call) throws Exception {
        ByteBuffer buffer = ByteBuffer.allocate(MAX_PIECE);
        in.getChannel().position(call.getInt("desde", 0));
        while (buffer.hasRemaining() && in.getChannel().read(buffer) > 0) { /* fills the piece */ }
        JSObject r = new JSObject();
        r.put("datos", Base64.encodeToString(buffer.array(), 0, buffer.position(), Base64.NO_WRAP));
        return r;
    }
}
