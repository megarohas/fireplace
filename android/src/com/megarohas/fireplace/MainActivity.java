package com.megarohas.fireplace;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.util.Collections;

/**
 * Камин на Android: та же страница, что и на компьютере, открытая во весь экран.
 * Файлы лежат внутри APK (папка assets) и отдаются странице как сайт https://appassets.androidplatform.net —
 * этот адрес Google отвёл как раз для таких приложений, в интернет он не ведёт.
 */
public class MainActivity extends Activity {
    private static final String TAG = "fireplace", HOST = "appassets.androidplatform.net";
    private static long lastFall;       // когда страница падала в прошлый раз
    private static int falls;           // и сколько раз подряд
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // камин горит — экран не гаснет
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        open();
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                       // здесь страница хранит настройки
        s.setMediaPlaybackRequiresUserGesture(false);       // огонь и треск включаются сами
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(files);
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, m.message() + " (" + m.lineNumber() + ")");
                return true;
            }
        });
        setContentView(web);
        // телевизору страница показывает меню крупнее и рисует меньше точек
        boolean tv = getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK);
        web.loadUrl("https://" + HOST + "/index.html" + (tv ? "?tv" : ""));
        web.requestFocus();
    }

    private final WebViewClient files = new WebViewClient() {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            if (!HOST.equals(r.getUrl().getHost())) return null;
            String path = r.getUrl().getPath().substring(1);
            try {
                WebResourceResponse a = new WebResourceResponse(type(path), "utf-8", getAssets().open(path));
                a.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));
                return a;
            } catch (IOException e) {
                WebResourceResponse a = new WebResourceResponse("text/plain", "utf-8", null);
                a.setStatusCodeAndReasonPhrase(404, "Not Found");
                return a;
            }
        }

        /** Странице не хватило памяти, и система её закрыла: начинаем заново, а не падаем вместе с ней. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            long now = SystemClock.elapsedRealtime();
            falls = now - lastFall < 60000 ? falls + 1 : 1;
            lastFall = now;
            Log.w(TAG, "страница упала, раз подряд: " + falls);
            if (falls > 3) finish(); else recreate();       // четвёртый раз за пару минут — значит, не судьба
            return true;
        }
    };

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webp": return "image/webp";
            case "jpg": return "image/jpeg";
            case "mp4": return "video/mp4";
            case "ogg": return "audio/ogg";
            case "flac": return "audio/flac";
            default: return "application/octet-stream";
        }
    }

    /** Пульт: круглая кнопка — это Enter, «Назад» сначала закрывает меню, а потом уже приложение. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled())
                web.evaluateJavascript("!!(window.goBack && window.goBack())", closed -> { if (!"true".equals(closed)) finish(); });
            return true;
        }
        if (e.getKeyCode() == KeyEvent.KEYCODE_DPAD_CENTER)
            return web.dispatchKeyEvent(new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(), KeyEvent.KEYCODE_ENTER, e.getRepeatCount()));
        return super.dispatchKeyEvent(e);
    }

    /** Прячем кнопки и строку состояния. После свайпа от края они покажутся и уйдут сами. */
    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    // свернули — огонь и звук останавливаются, батарею не тратим
    @Override protected void onStop() { super.onStop(); web.onPause(); }
    @Override protected void onStart() { super.onStart(); web.onResume(); }
    @Override protected void onDestroy() { super.onDestroy(); web.destroy(); }
}
