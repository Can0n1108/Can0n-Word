package com.canword.app;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.content.Context;
import android.content.ContentValues;
import android.content.Intent;
import android.os.Environment;
import android.provider.MediaStore;
import android.net.Uri;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.BridgeActivity;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService downloadPool = Executors.newSingleThreadExecutor();
    private String pendingSaveContent;
    private String pendingSaveCallbackId;
    private ActivityResultLauncher<Intent> saveFileLauncher;

    private void initTTS() {
        if (tts != null) return;
        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                tts.setLanguage(Locale.US);
                mainHandler.post(() -> {
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String utteranceId) {}
                        @Override
                        public void onDone(String utteranceId) {
                            webView.evaluateJavascript(
                                "window.__nativeTTSResolve && window.__nativeTTSResolve('" + utteranceId + "')",
                                null
                            );
                        }
                        @Override
                        public void onError(String utteranceId) {
                            webView.evaluateJavascript(
                                "window.__nativeTTSResolve && window.__nativeTTSResolve('" + utteranceId + "')",
                                null
                            );
                        }
                    });
                    ttsReady = true;
                });
            }
        });
    }

    public class TTSBridge {
        @JavascriptInterface
        public void speak(String text, String lang, String callbackId) {
            mainHandler.post(() -> {
                initTTS();
                waitForTTS(text, lang, callbackId, 0);
            });
        }

        @JavascriptInterface
        public void stop() {
            mainHandler.post(() -> {
                if (ttsReady && tts != null) tts.stop();
            });
        }

        @JavascriptInterface
        public void fetchAudio(String url, String callbackId) {
            downloadPool.execute(() -> {
                String result = "null";
                try {
                    HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(8000);
                    conn.setReadTimeout(8000);
                    conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36");
                    int code = conn.getResponseCode();
                    if (code == 200) {
                        InputStream is = conn.getInputStream();
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            baos.write(buf, 0, n);
                        }
                        is.close();
                        byte[] bytes = baos.toByteArray();
                        if (bytes.length > 0) {
                            result = "'" + Base64.encodeToString(bytes, Base64.NO_WRAP) + "'";
                        }
                    }
                    conn.disconnect();
                } catch (Exception e) {
                    // fall through
                }
                final String finalResult = result;
                mainHandler.post(() -> {
                    webView.evaluateJavascript(
                        "window.__nativeFetchResolve && window.__nativeFetchResolve('" + callbackId + "', " + finalResult + ")",
                        null
                    );
                });
            });
        }

        @JavascriptInterface
        public void copyToClipboard(String text) {
            mainHandler.post(() -> {
                ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData clip = ClipData.newPlainText("backup", text);
                clipboard.setPrimaryClip(clip);
            });
        }

        @JavascriptInterface
        public void ttsEdge(String text, String lang, String callbackId) {
            downloadPool.execute(() -> {
                String result = "null";
                try {
                    String voice = lang.equals("en-GB") ? "en-GB-SoniaNeural" : "en-US-JennyNeural";
                    String ssml = "<speak version='1.0' xml:lang='" + lang + "'>"
                        + "<voice xml:lang='" + lang + "' xml:gender='Female' name='" + voice + "'>"
                        + text + "</voice></speak>";

                    // Public token from Microsoft Edge browser client
                    final String edgeToken = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
                    URL url = new URL("https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=" + edgeToken);
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setDoOutput(true);
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(15000);
                    conn.setRequestProperty("Content-Type", "application/x-ssml+xml");
                    conn.setRequestProperty("X-Microsoft-OutputFormat", "audio-24khz-48kbitrate-mono-mp3");
                    conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36");

                    OutputStream os = conn.getOutputStream();
                    os.write(ssml.getBytes(StandardCharsets.UTF_8));
                    os.flush();
                    os.close();

                    if (conn.getResponseCode() == 200) {
                        InputStream is = conn.getInputStream();
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) != -1) baos.write(buf, 0, n);
                        is.close();
                        byte[] bytes = baos.toByteArray();
                        if (bytes.length > 0) result = "'" + Base64.encodeToString(bytes, Base64.NO_WRAP) + "'";
                    }
                    conn.disconnect();
                } catch (Exception e) { /* silent */ }
                final String r = result;
                mainHandler.post(() -> webView.evaluateJavascript(
                    "window.__nativeFetchResolve && window.__nativeFetchResolve('" + callbackId + "', " + r + ")", null));
            });
        }

        @JavascriptInterface
        public void ttsBaidu(String text, String callbackId) {
            downloadPool.execute(() -> {
                String result = "null";
                try {
                    String encoded = java.net.URLEncoder.encode(text, "UTF-8");
                    URL url = new URL("https://fanyi.baidu.com/gettts?lan=en&text=" + encoded + "&spd=3");
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(8000);
                    conn.setReadTimeout(12000);
                    conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36");
                    conn.setRequestProperty("Referer", "https://fanyi.baidu.com/");

                    if (conn.getResponseCode() == 200) {
                        InputStream is = conn.getInputStream();
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) != -1) baos.write(buf, 0, n);
                        is.close();
                        byte[] bytes = baos.toByteArray();
                        if (bytes.length > 0) result = "'" + Base64.encodeToString(bytes, Base64.NO_WRAP) + "'";
                    }
                    conn.disconnect();
                } catch (Exception e) { /* silent */ }
                final String r = result;
                mainHandler.post(() -> webView.evaluateJavascript(
                    "window.__nativeFetchResolve && window.__nativeFetchResolve('" + callbackId + "', " + r + ")", null));
            });
        }

        @JavascriptInterface
        public void saveFileDialog(String filename, String content, String callbackId) {
            pendingSaveContent = content;
            pendingSaveCallbackId = callbackId;
            mainHandler.post(() -> {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                saveFileLauncher.launch(intent);
            });
        }

        @JavascriptInterface
        public void saveToFile(String filename, String content, String callbackId) {
            downloadPool.execute(() -> {
                String result = "false";
                try {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        OutputStream os = getContentResolver().openOutputStream(uri);
                        if (os != null) {
                            os.write(content.getBytes(StandardCharsets.UTF_8));
                            os.close();
                            result = "true";
                        }
                    }
                } catch (Exception e) { /* silent */ }
                final String r = result;
                mainHandler.post(() -> webView.evaluateJavascript(
                    "window.__nativeSaveResolve && window.__nativeSaveResolve('" + callbackId + "', " + r + ")", null));
            });
        }
    }

    private void waitForTTS(String text, String lang, String callbackId, int attempts) {
        if (ttsReady && tts != null) {
            doSpeak(text, lang, callbackId);
        } else if (attempts < 50) {
            mainHandler.postDelayed(() -> waitForTTS(text, lang, callbackId, attempts + 1), 100);
        } else {
            webView.evaluateJavascript(
                "window.__nativeTTSResolve && window.__nativeTTSResolve('" + callbackId + "')",
                null
            );
        }
    }

    private void doSpeak(String text, String lang, String callbackId) {
        try {
            int result = tts.setLanguage(Locale.forLanguageTag(lang));
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                webView.evaluateJavascript(
                    "window.__nativeTTSResolve && window.__nativeTTSResolve('" + callbackId + "')", null);
                return;
            }
            tts.setSpeechRate(0.8f);
            Bundle params = new Bundle();
            params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, callbackId);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, callbackId);
        } catch (Exception e) {
            webView.evaluateJavascript(
                "window.__nativeTTSResolve && window.__nativeTTSResolve('" + callbackId + "')", null);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        WebView.setWebContentsDebuggingEnabled(true);
        super.onCreate(savedInstanceState);

        var window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(android.graphics.Color.TRANSPARENT);
        window.setNavigationBarColor(android.graphics.Color.TRANSPARENT);
        var controller = WindowCompat.getInsetsController(window, window.getDecorView());
        controller.setAppearanceLightStatusBars(true);

        saveFileLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (result.getResultCode() == RESULT_OK && result.getData() != null && result.getData().getData() != null) {
                    Uri uri = result.getData().getData();
                    try {
                        OutputStream os = getContentResolver().openOutputStream(uri);
                        if (os != null) {
                            os.write(pendingSaveContent.getBytes(StandardCharsets.UTF_8));
                            os.close();
                            final String cid = pendingSaveCallbackId;
                            pendingSaveContent = null;
                            pendingSaveCallbackId = null;
                            mainHandler.post(() -> webView.evaluateJavascript(
                                "window.__nativeSaveResolve && window.__nativeSaveResolve('" + cid + "', true)", null));
                            return;
                        }
                    } catch (Exception e) { /* silent */ }
                }
                final String cid = pendingSaveCallbackId;
                pendingSaveContent = null;
                pendingSaveCallbackId = null;
                if (cid != null) {
                    mainHandler.post(() -> webView.evaluateJavascript(
                        "window.__nativeSaveResolve && window.__nativeSaveResolve('" + cid + "', false)", null));
                }
            }
        );
    }

    @Override
    public void onStart() {
        super.onStart();

        webView = (WebView) getBridge().getWebView();
        var settings = webView.getSettings();
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setJavaScriptEnabled(true);

        webView.addJavascriptInterface(new TTSBridge(), "NativeTTS");
    }

    @Override
    public void onStop() {
        super.onStop();
        ttsReady = false;
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
    }
}
