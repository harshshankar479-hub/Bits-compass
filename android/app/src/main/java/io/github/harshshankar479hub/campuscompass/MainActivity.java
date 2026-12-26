package io.github.harshshankar479hub.campuscompass;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

public final class MainActivity extends ComponentActivity implements Guide.Page {
    // Reserved by Google for content inside an app. Nothing is ever downloaded from it.
    private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/";
    private MapFiles files;
    private Guide guide;
    private FrameLayout frame;
    private WebView web;
    private ActivityResultLauncher<String[]> ask;
    private long crashed;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        files = new MapFiles(this);
        guide = new Guide(this, this);
        ask = registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), r -> guide.answered());
        frame = new FrameLayout(this);
        frame.setBackgroundColor(0xFF17191C);
        setContentView(frame);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowCompat.getInsetsController(getWindow(), frame).setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), frame).setAppearanceLightNavigationBars(false);
        ViewCompat.setOnApplyWindowInsetsListener(frame, (v, all) -> {
            Insets i = all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                web.evaluateJavascript("!!window.nativeApp?.back?.()", done -> {
                    if ("true".equals(done)) return;
                    if (web.canGoBack()) web.goBack(); else finish();
                });
            }
        });
        show(address(getIntent()));
    }

    /** A shared link carries the campus and route in its query, which the stored map understands. */
    private String address(Intent intent) {
        Uri link = intent == null ? null : intent.getData();
        String query = link == null ? null : link.getEncodedQuery();
        return query == null ? HOME : HOME + "?" + query;
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getData() != null) web.loadUrl(address(intent));
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void show(String url) {
        if (web != null) { frame.removeView(web); web.destroy(); }
        web = new WebView(this);
        web.setBackgroundColor(0xFFFFC91F);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        java.util.regex.Matcher version = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(s.getUserAgentString());
        if (version.find() && Integer.parseInt(version.group(1)) < 85) { tooOld(); return; }
        s.setUserAgentString(s.getUserAgentString() + " CampusCompass/1.1 (https://bits-compass.vercel.app)");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return HOST.equals(r.getUrl().getHost()) ? files.open(r.getUrl().getPath()) : null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                outside(r.getUrl());
                return true;
            }
            @Override public void onPageStarted(WebView v, String u, android.graphics.Bitmap icon) { guide.rest(); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { again(v.getUrl()); return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean tapped, Message result) {
                if (!tapped) return false;
                WebView link = new WebView(MainActivity.this);
                link.setWebViewClient(new WebViewClient() {
                    @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { outside(r.getUrl()); w.destroy(); return true; }
                });
                ((WebView.WebViewTransport) result.obj).setWebView(link);
                result.sendToTarget();
                return true;
            }
        });
        frame.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(url);
    }

    /** The map page was closed by the phone. Open it again, and without 3D if that happens twice in two minutes. */
    private void again(String url) {
        long now = android.os.SystemClock.elapsedRealtime();
        boolean twice = crashed != 0 && now - crashed < 120000;
        crashed = now;
        Uri.Builder to = Uri.parse(HOME).buildUpon();
        Uri was = url == null ? Uri.parse(HOME) : Uri.parse(url);
        if (was.isHierarchical()) for (String k : was.getQueryParameterNames()) if (!twice || !k.equals("view")) to.appendQueryParameter(k, was.getQueryParameter(k));
        if (twice) to.appendQueryParameter("view", "2d");
        show(to.build().toString());
    }

    /** Phones whose built-in browser is several years old can't run the map. Say what to do instead of showing an empty screen. */
    private void tooOld() {
        int edge = Math.round(24 * getResources().getDisplayMetrics().density);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setPadding(edge, edge, edge, edge);
        box.setBackgroundColor(0xFFFFC91F);
        TextView text = new TextView(this);
        text.setText(R.string.too_old);
        text.setTextColor(0xFF17191C);
        text.setTextSize(20);
        text.setPadding(0, 0, 0, edge);
        Button update = new Button(this);
        update.setText(R.string.update);
        update.setOnClickListener(b -> outside(Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview")));
        box.addView(text);
        box.addView(update);
        frame.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private void outside(Uri link) {
        if (!"https".equals(link.getScheme()) && !"http".equals(link.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, link).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException noBrowser) { }
    }

    @Override public void run(String script) { if (web != null) web.evaluateJavascript(script, null); }
    @Override public void askForLocation() { ask.launch(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}); }

    @Override protected void onStart() { super.onStart(); web.onResume(); guide.resume(); }
    @Override protected void onStop() { guide.pause(); web.onPause(); super.onStop(); }
    @Override protected void onDestroy() { guide.close(); web.destroy(); super.onDestroy(); }

    /** What the map page may ask the phone to do. Only pages stored inside the app are ever shown, so nothing else can call it. */
    private final class Bridge {
        @JavascriptInterface public void track() { runOnUiThread(guide::track); }
        @JavascriptInterface public void rest() { runOnUiThread(guide::rest); }
        @JavascriptInterface public void buzz() { runOnUiThread(guide::buzz); }
        @JavascriptInterface public void speak(String text) { runOnUiThread(() -> guide.speak(text)); }
        @JavascriptInterface public void hush() { runOnUiThread(guide::hush); }
        @JavascriptInterface public void share(String url) {
            runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, url), null)));
        }
    }
}
