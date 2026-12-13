package io.github.humanx123.blackreavenebooks;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Opens vetted web links and wallet payment links in the matching Android app. */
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
            getActivity().startActivity(Intent.createChooser(view, null));
            JSObject result = new JSObject(); result.put("opened", true); call.resolve(result);
        } catch (Exception e) {
            call.reject("No se encontró una billetera compatible.", e);
        }
    }
}
