package io.github.humanx123.blackreavenebooks;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import android.util.Base64;

/** Writes a private temporary copy and opens Android's native app chooser for the selected ebook. */
@CapacitorPlugin(name = "OpenFile")
public class OpenFilePlugin extends Plugin {
    /** Opens a vetted HTTPS link in Android's browser or the matching native app. */
    @PluginMethod
    public void abrirEnlace(PluginCall call) {
        String raw = call.getString("url", "");
        Uri uri = Uri.parse(raw);
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null) {
            call.reject("El enlace debe usar HTTPS.");
            return;
        }
        try {
            Intent view = new Intent(Intent.ACTION_VIEW, uri);
            getActivity().startActivity(view);
            JSObject result = new JSObject(); result.put("opened", true); call.resolve(result);
        } catch (Exception e) {
            call.reject("No se pudo abrir el enlace.", e);
        }
    }

    /** Opens a standard wallet payment URI through Android's app chooser. */
    @PluginMethod
    public void abrirBilletera(PluginCall call) {
        String raw = call.getString("uri", "");
        Uri uri = Uri.parse(raw);
        String scheme = uri.getScheme();
        if (raw.isEmpty() || !("bitcoin".equals(scheme) || "monero".equals(scheme) || "ethereum".equals(scheme))) {
            call.reject("El enlace de billetera no es válido.");
            return;
        }
        try {
            Intent view = new Intent(Intent.ACTION_VIEW, uri);
            view.addCategory(Intent.CATEGORY_BROWSABLE);
            getActivity().startActivity(Intent.createChooser(view, "Elegir billetera"));
            JSObject result = new JSObject(); result.put("opened", true); call.resolve(result);
        } catch (Exception e) {
            call.reject("No se encontró una billetera compatible.", e);
        }
    }

    @PluginMethod
    public void abrir(PluginCall call) {
        String name = call.getString("name", "ebook.bin");
        String mime = call.getString("mime", "application/octet-stream");
        String encoded = call.getString("base64", "");
        if (encoded.isEmpty()) { call.reject("El archivo está vacío."); return; }
        new Thread(() -> {
            try {
                String safeName = name.replaceAll("[^A-Za-z0-9._-]", "_");
                File folder = new File(getContext().getCacheDir(), "blackreaven-open");
                if (!folder.exists() && !folder.mkdirs()) throw new Exception("No se pudo preparar el archivo.");
                File file = new File(folder, safeName);
                byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                try (FileOutputStream out = new FileOutputStream(file)) { out.write(bytes); }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
                getActivity().runOnUiThread(() -> {
                    try {
                        Intent view = new Intent(Intent.ACTION_VIEW);
                        view.setDataAndType(uri, mime);
                        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        if (getContext().getPackageManager().queryIntentActivities(view, 0).isEmpty()) {
                            call.reject("NO_COMPATIBLE_READER");
                            return;
                        }
                        Intent chooser = Intent.createChooser(view, "Abrir con");
                        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        getActivity().startActivity(chooser);
                        JSObject result = new JSObject(); result.put("opened", true); call.resolve(result);
                    } catch (Exception e) { call.reject("No hay una aplicación disponible para abrir este formato.", e); }
                });
            } catch (Exception e) { call.reject("No se pudo preparar el libro para abrirlo.", e); }
        }).start();
    }
}
