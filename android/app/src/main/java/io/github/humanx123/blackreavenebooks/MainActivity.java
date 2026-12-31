package io.github.humanx123.blackreavenebooks;

import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(TorHttpPlugin.class);
        registerPlugin(OpenFilePlugin.class);
        registerPlugin(LibrosPlugin.class);
        registerPlugin(CarpetasPlugin.class);
        registerPlugin(VozPlugin.class);
        registerPlugin(KokoroPlugin.class);
        super.onCreate(savedInstanceState);
        // Android 15 dibuja la app bajo las barras del sistema: esta es la franja que queda detrás
        getWindow().getDecorView().setBackgroundColor(android.graphics.Color.parseColor("#101018"));
        androidx.core.view.WindowInsetsControllerCompat barras = androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        barras.setAppearanceLightStatusBars(false);
        barras.setAppearanceLightNavigationBars(false);
        // Back first returns to the search tab; from there it leaves the app without stopping downloads.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("!!(window.blackreavenBack&&window.blackreavenBack())", handled -> {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });
    }
}
