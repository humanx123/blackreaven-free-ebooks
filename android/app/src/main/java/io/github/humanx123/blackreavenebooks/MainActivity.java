package io.github.humanx123.blackreavenebooks;

import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(TorHttpPlugin.class);
        registerPlugin(OpenFilePlugin.class);
        registerPlugin(LibrosPlugin.class);
        super.onCreate(savedInstanceState);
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
