package io.github.harshshankar479hub.campuscompass;

import android.content.Context;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONTokener;

/** Serves the campus maps stored inside the app. When there is internet, newer maps are fetched quietly for next time. */
final class MapFiles {
    private static final String SITE = "https://bits-compass.vercel.app/campuses/";
    private static final long DAY = 24 * 60 * 60 * 1000L;
    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css",
            "json", "application/json", "png", "image/png", "woff2", "font/woff2", "txt", "text/plain");
    private final Context context;
    private final File updates;
    private final ExecutorService background = Executors.newSingleThreadExecutor();

    MapFiles(Context context) {
        this.context = context.getApplicationContext();
        // Maps fetched for an older version of the app are ignored, because the newer app brings its own.
        long version = 0;
        try { version = this.context.getPackageManager().getPackageInfo(this.context.getPackageName(), 0).lastUpdateTime; } catch (Exception ignored) { }
        updates = new File(this.context.getCacheDir(), "maps-" + version);
    }

    WebResourceResponse open(String path) {
        if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
        String type = TYPES.getOrDefault(path.substring(path.lastIndexOf('.') + 1), "application/octet-stream");
        try {
            InputStream in = null;
            if (path.matches("/campuses/[a-z0-9-]+(\\.3d)?\\.json")) {
                String name = path.substring("/campuses/".length());
                File newer = new File(updates, name);
                if (newer.isFile()) in = new FileInputStream(newer);
                background.execute(() -> refresh(name, newer));
            }
            if (in == null) in = context.getAssets().open("www" + path);
            return new WebResourceResponse(type, "UTF-8", 200, "OK", Map.of("Cache-Control", "no-cache"), in);
        } catch (IOException missing) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private void refresh(String name, File target) {
        if (System.currentTimeMillis() - target.lastModified() < DAY) return;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(SITE + name).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(20000);
            if (c.getResponseCode() != 200) return;
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            byte[] part = new byte[16384];
            try (InputStream in = c.getInputStream()) { for (int n; (n = in.read(part)) > 0; ) all.write(part, 0, n); }
            // Never replace a good map with a broken or empty one
            Object parsed = new JSONTokener(new String(all.toByteArray(), StandardCharsets.UTF_8)).nextValue();
            if (all.size() < 100 || parsed instanceof String) return;
            if (!updates.isDirectory() && !updates.mkdirs()) return;
            File draft = new File(updates, name + ".part");
            try (FileOutputStream out = new FileOutputStream(draft)) { all.writeTo(out); }
            if (!draft.renameTo(target)) draft.delete();
        } catch (IOException | JSONException offline) {
            // The stored map keeps working
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
