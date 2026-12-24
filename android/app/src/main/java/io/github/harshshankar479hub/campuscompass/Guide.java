package io.github.harshshankar479hub.campuscompass;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import androidx.core.location.LocationManagerCompat;
import java.util.Locale;

/** Location, compass, vibration and voice, straight from the phone. Everything stops when the app is not on screen. */
final class Guide implements LocationListener, SensorEventListener {
    interface Page { void run(String script); void askForLocation(); }
    private final Activity activity;
    private final Page page;
    private final LocationManager places;
    private final SensorManager sensors;
    private TextToSpeech voice;
    private String waiting;
    private boolean voiceReady, wanted, running;
    private Location last;
    private float shown = -999, north;

    Guide(Activity activity, Page page) {
        this.activity = activity;
        this.page = page;
        places = (LocationManager) activity.getSystemService(Context.LOCATION_SERVICE);
        sensors = (SensorManager) activity.getSystemService(Context.SENSOR_SERVICE);
    }

    boolean allowed() {
        return activity.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    void track() {
        wanted = true;
        if (allowed()) resume(); else page.askForLocation();
    }

    void answered() {
        if (allowed()) resume(); else page.run("nativeApp.fail(1)");
    }

    void rest() { wanted = false; pause(); }

    @SuppressLint("MissingPermission")
    void resume() {
        if (!wanted || running || !allowed()) return;
        if (!LocationManagerCompat.isLocationEnabled(places)) { page.run("nativeApp.fail(2)"); return; }
        running = true;
        activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        for (String source : new String[]{Build.VERSION.SDK_INT >= 31 ? LocationManager.FUSED_PROVIDER : LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER})
            try { if (places.getAllProviders().contains(source)) places.requestLocationUpdates(source, 1000, 0, this, activity.getMainLooper()); } catch (SecurityException onlyApproximate) { }
        Sensor turn = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (turn != null) sensors.registerListener(this, turn, SensorManager.SENSOR_DELAY_UI);
    }

    void pause() {
        if (!running) return;
        running = false;
        activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        places.removeUpdates(this);
        sensors.unregisterListener(this);
    }

    @Override public void onLocationChanged(Location now) {
        // Ignore a much vaguer fix that arrives just after a good one
        if (last != null && now.getTime() - last.getTime() < 10000 && now.getAccuracy() > last.getAccuracy() * 2 + 10) return;
        last = now;
        north = new GeomagneticField((float) now.getLatitude(), (float) now.getLongitude(), (float) now.getAltitude(), now.getTime()).getDeclination();
        page.run(String.format(Locale.ROOT, "nativeApp.at(%.7f,%.7f,%.1f)", now.getLatitude(), now.getLongitude(), now.getAccuracy()));
    }
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }

    @Override public void onSensorChanged(SensorEvent e) {
        float[] m = new float[9], o = new float[3];
        SensorManager.getRotationMatrixFromVector(m, e.values);
        SensorManager.getOrientation(m, o);
        float h = ((float) Math.toDegrees(o[0]) + north + 720) % 360;
        if (Math.abs(h - shown) < 2) return;
        shown = h;
        page.run(String.format(Locale.ROOT, "nativeApp.turn(%.1f)", h));
    }
    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    void buzz() {
        Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 90, 80, 90}, -1)); else v.vibrate(new long[]{0, 90, 80, 90}, -1);
    }

    void speak(String text) {
        if (voice == null) {
            waiting = text;
            voice = new TextToSpeech(activity.getApplicationContext(), ok -> activity.runOnUiThread(() -> {
                voiceReady = ok == TextToSpeech.SUCCESS;
                if (voiceReady) { voice.setLanguage(new Locale("en", "IN")); if (waiting != null) speak(waiting); }
                waiting = null;
            }));
        } else if (voiceReady) voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "step"); else waiting = text;
    }
    void hush() { waiting = null; if (voiceReady) voice.stop(); }
    void close() { pause(); if (voice != null) voice.shutdown(); }
}
