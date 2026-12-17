package dk.nkragbak.touchline;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public final class Game extends Activity {
    private static final String HOME = "https://touchline.invalid/";
    private WebView game;
    private ValueCallback<Uri[]> chooser;
    private String backup;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(0xff10201a);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setBlockNetworkLoads(true);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                String url = r.getUrl().toString();
                if (url.startsWith(HOME)) {
                    String path = url.substring(HOME.length());
                    if (path.equals("index.html")) {
                        try {
                            return new WebResourceResponse("text/html", "UTF-8", getAssets().open(path));
                        } catch (IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 1);
                return true;
            }
        });
        game.addJavascriptInterface(new Backup(), "TouchlineFiles");
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(game);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((v, i) -> {
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(),
                i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            return i;
        });
        game.loadUrl(HOME + "index.html");
    }

    public final class Backup {
        @JavascriptInterface public void quit() {
            runOnUiThread(() -> Game.this.finish());
        }
        @JavascriptInterface public void save(String name, String json) {
            runOnUiThread(() -> {
                if (backup != null) return;
                backup = json;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE, name), 2);
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == 1 && chooser != null) {
            chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        } else if (request == 2) {
            String text = backup;
            backup = null;
            if (uri == null || text == null) return;
            final Uri dest = uri;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(dest,"wt")) {
                    if (out == null) throw new IOException();
                    out.write(text.getBytes("UTF-8"));
                } catch (IOException | RuntimeException e) {
                    runOnUiThread(() -> Toast.makeText(this,"Filen kunne ikke gemmes.",Toast.LENGTH_LONG).show());
                }
            }).start();
        }
    }
    @Override protected void onPause() { game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); game.onResume(); }
    @Override protected void onDestroy() { game.destroy(); super.onDestroy(); }
}
