package app.fold.pocket;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.security.keystore.*;
import android.util.*;
import java.io.*;
import java.security.*;
import java.util.concurrent.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.*;

public class Tasks extends JobService {

  static final ExecutorService queue = Executors.newSingleThreadExecutor();

  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("device", 0);
  }

  static void schedule(Context c) {
    JobScheduler scheduler = c.getSystemService(JobScheduler.class);
    if (scheduler.getPendingJob(12) == null) scheduler.schedule(
      new JobInfo.Builder(12, new ComponentName(c, Tasks.class))
        .setPersisted(true)
        .setPeriodic(6 * 3600000L)
        .build()
    );
  }

  static byte[] decode(String s) {
    return Base64.decode(s, Base64.NO_WRAP);
  }

  static String encode(byte[] bytes) {
    return Base64.encodeToString(bytes, Base64.NO_WRAP);
  }

  static SecretKey master() throws Exception {
    KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
    ks.load(null);
    if (!ks.containsAlias("FoldBackup")) {
      KeyGenerator kg = KeyGenerator.getInstance("AES", "AndroidKeyStore");
      kg.init(
        new KeyGenParameterSpec.Builder(
          "FoldBackup",
          KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
          .setBlockModes("GCM")
          .setEncryptionPaddings("NoPadding")
          .build()
      );
      return kg.generateKey();
    }
    return (SecretKey) ks.getKey("FoldBackup", null);
  }

  static void configure(
    Context c,
    Uri file,
    String raw,
    String salt,
    int days
  ) throws Exception {
    c.getContentResolver().takePersistableUriPermission(
      file,
      Intent.FLAG_GRANT_WRITE_URI_PERMISSION
    );
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.ENCRYPT_MODE, master());
    String wrapped = encode(cipher.doFinal(decode(raw)));
    disable(c);
    prefs(c)
      .edit()
      .putString("wrapped", wrapped)
      .putString("iv", encode(cipher.getIV()))
      .putString("salt", salt)
      .putString("file", file.toString())
      .putInt("days", days)
      .apply();
    schedule(c);
  }

  static AtomicFile snapshot(Context c) {
    return new AtomicFile(new File(c.getFilesDir(), "scheduled.dat"));
  }

  static void disable(Context c) {
    SharedPreferences p = prefs(c);
    if (p.contains("file")) try {
      c.getContentResolver().releasePersistableUriPermission(
        Uri.parse(p.getString("file", "")),
        Intent.FLAG_GRANT_WRITE_URI_PERMISSION
      );
    } catch (Exception ignored) {}
    p.edit()
      .remove("wrapped")
      .remove("iv")
      .remove("salt")
      .remove("file")
      .remove("days")
      .remove("last")
      .remove("dirty")
      .remove("error")
      .apply();
    snapshot(c).delete();
  }

  static void capture(Context c, String json) {
    SharedPreferences p = prefs(c);
    if (!p.contains("file")) return;
    AtomicFile stage = snapshot(c);
    FileOutputStream out = null;
    try {
      Cipher unlock = Cipher.getInstance("AES/GCM/NoPadding");
      unlock.init(
        Cipher.DECRYPT_MODE,
        master(),
        new GCMParameterSpec(128, decode(p.getString("iv", "")))
      );
      byte[] key = unlock.doFinal(decode(p.getString("wrapped", "")));
      Cipher encrypt = Cipher.getInstance("AES/GCM/NoPadding");
      encrypt.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"));
      String data = encode(encrypt.doFinal(json.getBytes("UTF-8")));
      JSONObject payload = new JSONObject()
        .put("format", "fold-encrypted-1")
        .put("salt", p.getString("salt", ""))
        .put("iv", encode(encrypt.getIV()))
        .put("data", data);
      out = stage.startWrite();
      out.write(payload.toString().getBytes("UTF-8"));
      stage.finishWrite(out);
      p.edit().putBoolean("dirty", true).remove("error").apply();
    } catch (Exception e) {
      if (out != null) stage.failWrite(out);
      p.edit()
        .putBoolean("dirty", false)
        .putString("error", "Reconfigure the backup key")
        .apply();
    }
  }

  static void publish(Context c, boolean force) {
    SharedPreferences p = prefs(c);
    if (!p.contains("file") || !p.getBoolean("dirty", false)) return;
    if (
      !force &&
      System.currentTimeMillis() - p.getLong("last", 0) <
        86400000L * p.getInt("days", 1)
    ) return;
    try {
      byte[] data = snapshot(c).readFully();
      try (
        OutputStream out = c
          .getContentResolver()
          .openOutputStream(Uri.parse(p.getString("file", "")), "wt")
      ) {
        out.write(data);
      }
      p.edit()
        .putBoolean("dirty", false)
        .putLong("last", System.currentTimeMillis())
        .remove("error")
        .apply();
    } catch (Exception e) {
      p.edit().putString("error", "Write failed. Check file access").apply();
    }
  }

  private void remind() {
    SharedPreferences p = prefs(this);
    long due = p.getLong("due", 0);
    if (
      !p.getBoolean("alerts", false) ||
      due <= 0 ||
      due > System.currentTimeMillis() + 86400000L ||
      System.currentTimeMillis() - p.getLong("alerted", 0) < 86400000L
    ) return;
    NotificationManager mgr = getSystemService(NotificationManager.class);
    if (!mgr.areNotificationsEnabled()) return;
    mgr.createNotificationChannel(
      new NotificationChannel(
        "payments",
        "Recurring payments",
        NotificationManager.IMPORTANCE_DEFAULT
      )
    );
    PendingIntent open = PendingIntent.getActivity(
      this,
      13,
      new Intent(this, Main.class).setAction("app.fold.RULES"),
      PendingIntent.FLAG_IMMUTABLE
    );
    mgr.notify(
      15,
      new Notification.Builder(this, "payments")
        .setSmallIcon(getApplicationInfo().icon)
        .setContentTitle("Recurring expenses")
        .setContentText("A scheduled payment is due soon or awaiting review.")
        .setAutoCancel(true)
        .setContentIntent(open)
        .build()
    );
    p.edit().putLong("alerted", System.currentTimeMillis()).apply();
  }

  public boolean onStartJob(JobParameters params) {
    queue.execute(() -> {
      try {
        remind();
        publish(this, false);
      } finally {
        jobFinished(params, false);
      }
    });
    return true;
  }

  public boolean onStopJob(JobParameters p) {
    return true;
  }
}
