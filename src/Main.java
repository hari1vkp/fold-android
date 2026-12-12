package app.fold.pocket;

import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import org.json.*;

public class Main extends Activity {

  WebView web;
  boolean ready;
  String export;
  ValueCallback<android.net.Uri[]> chooser;

  public void onCreate(Bundle state) {
    super.onCreate(state);
    web = new WebView(this);
    if (protectedApp()) {
      web.setVisibility(View.INVISIBLE);
      getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
    web.setBackgroundColor(0xff151519);
    android.widget.FrameLayout root = new android.widget.FrameLayout(this);
    root.addView(web);
    root.setOnApplyWindowInsetsListener((v, i) -> {
      v.setPadding(
        i.getSystemWindowInsetLeft(),
        i.getSystemWindowInsetTop(),
        i.getSystemWindowInsetRight(),
        i.getSystemWindowInsetBottom()
      );
      return i.consumeSystemWindowInsets();
    });
    if (Build.VERSION.SDK_INT < 35) getWindow()
      .getDecorView()
      .setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
          View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
          View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
      );
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setDomStorageEnabled(true);
    web.getSettings().setAllowFileAccess(false);
    web.getSettings().setAllowContentAccess(true);
    web.setWebViewClient(
      new WebViewClient() {
        @Override
        public void onPageFinished(WebView view, String url) {
          if ("file:///android_asset/index.html".equals(url)) {
            ready = true;
            handleShare(getIntent());
          }
        }

        public boolean shouldOverrideUrlLoading(
          WebView v,
          WebResourceRequest r
        ) {
          return true;
        }
      }
    );
    web.setWebChromeClient(
      new WebChromeClient() {
        public boolean onShowFileChooser(
          WebView v,
          ValueCallback<android.net.Uri[]> cb,
          FileChooserParams params
        ) {
          chooser = cb;
          startActivityForResult(
            new Intent(Intent.ACTION_OPEN_DOCUMENT)
              .addCategory(Intent.CATEGORY_OPENABLE)
              .setType(
                java.util.Arrays.asList(params.getAcceptTypes()).contains(
                  "image/*"
                )
                  ? "image/*"
                  : "*/*"
              ),
            4
          );
          return true;
        }
      }
    );
    web.addJavascriptInterface(new Bridge(), "Phone");
    setContentView(root);
    web.loadUrl("file:///android_asset/index.html");
  }

  public void onBackPressed() {
    web.evaluateJavascript("window.goBack && goBack()", v -> {
      if (!"true".equals(v)) finish();
    });
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    if (ready && unlocked) handleShare(intent);
  }

  private void handleShare(Intent intent) {
    if (!unlocked) return;
    if (
      "app.fold.ADD".equals(intent.getAction()) ||
      "app.fold.RULES".equals(intent.getAction())
    ) {
      setIntent(new Intent(this, Main.class));
      web.evaluateJavascript(
        "db=real;month=today().slice(0,7);go(0);" +
          ("app.fold.ADD".equals(intent.getAction()) ? "edit()" : "rules()"),
        null
      );
      return;
    }
    if (
      !Intent.ACTION_SEND.equals(intent.getAction()) ||
      !"text/plain".equals(intent.getType())
    ) return;
    String text = intent.getStringExtra(Intent.EXTRA_TEXT);
    setIntent(new Intent(this, Main.class));
    if (text == null || text.isEmpty() || text.length() > 8192) return;
    web.evaluateJavascript("sharedSms(" + JSONObject.quote(text) + ")", null);
  }

  boolean prompting, unlocked;
  String pendingKey, pendingSalt;
  int pendingDays;

  boolean protectedApp() {
    return Tasks.prefs(this).getBoolean("locked", false);
  }

  void showLedger() {
    prompting = false;
    unlocked = true;
    web.setVisibility(View.VISIBLE);
    if (ready) {
      web.evaluateJavascript("resumeFold()", null);
      handleShare(getIntent());
    }
  }

  protected void onStop() {
    super.onStop();
    if (protectedApp()) {
      unlocked = false;
      web.setVisibility(View.INVISIBLE);
    }
  }

  protected void onResume() {
    super.onResume();
    if (prompting) return;
    if (!protectedApp() || unlocked) {
      showLedger();
      return;
    }
    prompting = true;
    if (Build.VERSION.SDK_INT >= 30) {
      new android.hardware.biometrics.BiometricPrompt.Builder(this)
        .setTitle("Unlock Fold")
        .setAllowedAuthenticators(
          android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG |
            android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL
        )
        .build()
        .authenticate(
          new CancellationSignal(),
          getMainExecutor(),
          new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
            public void onAuthenticationSucceeded(
              android.hardware.biometrics.BiometricPrompt.AuthenticationResult r
            ) {
              showLedger();
            }

            public void onAuthenticationError(int code, CharSequence msg) {
              finish();
            }
          }
        );
    } else {
      Intent auth = getSystemService(
        KeyguardManager.class
      ).createConfirmDeviceCredentialIntent("Unlock Fold", null);
      if (auth != null) startActivityForResult(auth, 30);
      else finish();
    }
  }

  public void onRequestPermissionsResult(
    int req,
    String[] permissions,
    int[] results
  ) {
    if (req == 28) {
      boolean granted = results.length > 0 && results[0] == 0;
      Tasks.prefs(this).edit().putBoolean("alerts", granted).apply();
      web.evaluateJavascript("rules()", null);
      showStatus(
        granted
          ? "Reminders enabled"
          : "Allow notifications in Android settings"
      );
    }
  }

  public class Bridge {

    @JavascriptInterface
    public boolean locked() {
      return protectedApp();
    }

    @JavascriptInterface
    public void lock(boolean on) {
      runOnUiThread(() -> {
        if (on && !getSystemService(KeyguardManager.class).isDeviceSecure()) {
          showStatus("Set an Android PIN or password first");
          return;
        }
        Tasks.prefs(Main.this).edit().putBoolean("locked", on).apply();
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        web.evaluateJavascript("settings()", null);
      });
    }

    @JavascriptInterface
    public boolean alerts() {
      return Tasks.prefs(Main.this).getBoolean("alerts", false);
    }

    @JavascriptInterface
    public void remind() {
      runOnUiThread(() -> {
        Tasks.schedule(Main.this);
        if (
          !alerts() &&
          Build.VERSION.SDK_INT >= 33 &&
          checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0
        ) {
          requestPermissions(
            new String[] { "android.permission.POST_NOTIFICATIONS" },
            28
          );
          return;
        }
        boolean enabled = !alerts();
        Tasks.prefs(Main.this).edit().putBoolean("alerts", enabled).apply();
        web.evaluateJavascript("rules()", null);
        showStatus(enabled ? "Reminders enabled" : "Reminders off");
      });
    }

    @JavascriptInterface
    public void due(long millis) {
      Tasks.prefs(Main.this).edit().putLong("due", millis).apply();
    }

    @JavascriptInterface
    public void chooseSchedule(String raw, String salt, int days) {
      runOnUiThread(() -> {
        pendingKey = raw;
        pendingSalt = salt;
        pendingDays = days;
        startActivityForResult(
          new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .addFlags(
              Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION |
                Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            )
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, "Fold-scheduled.json"),
          29
        );
      });
    }

    @JavascriptInterface
    public int cadence() {
      return Tasks.prefs(Main.this).getInt("days", 0);
    }

    @JavascriptInterface
    public String lastSaved() {
      SharedPreferences p = Tasks.prefs(Main.this);
      long last = p.getLong("last", 0);
      return p.getString(
        "error",
        last == 0
          ? "Awaiting first backup"
          : "Last saved " +
              java.text.DateFormat.getDateTimeInstance().format(
                new java.util.Date(last)
              )
      );
    }

    @JavascriptInterface
    public void stage(String json, boolean now) {
      Tasks.queue.execute(() -> {
        Tasks.capture(Main.this, json);
        if (now) {
          Tasks.publish(Main.this, true);
          showStatus(lastSaved());
        }
      });
    }

    @JavascriptInterface
    public void unschedule() {
      Tasks.queue.execute(() -> {
        Tasks.disable(Main.this);
        showStatus("Scheduled backups disabled");
      });
    }

    @JavascriptInterface
    public void theme(boolean light) {
      runOnUiThread(() -> {
        int color = light ? 0xfffcfcfd : 0xff151519;
        web.setBackgroundColor(color);
        ((View) web.getParent()).setBackgroundColor(color);
        Window w = getWindow();
        w.setStatusBarColor(color);
        w.setNavigationBarColor(color);
        View d = w.getDecorView();
        int flags =
          View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
          View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        d.setSystemUiVisibility(
          (d.getSystemUiVisibility() & ~flags) | (light ? flags : 0)
        );
      });
    }

    @JavascriptInterface
    public void save(String csv) {
      createFile(csv, false);
    }

    @JavascriptInterface
    public void backup(String encrypted) {
      createFile(encrypted, true);
    }
  }

  private void createFile(String contents, boolean backup) {
    runOnUiThread(() -> {
      if (export != null) return;
      export = contents;
      String stamp = new java.text.SimpleDateFormat(
        "yyyy-MM-dd-HHmmss",
        java.util.Locale.US
      ).format(new java.util.Date());
      try {
        startActivityForResult(
          new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(backup ? "application/json" : "text/csv")
            .putExtra(
              Intent.EXTRA_TITLE,
              backup ? "Fold-" + stamp + ".json" : "Fold.csv"
            ),
          backup ? 5 : 3
        );
      } catch (ActivityNotFoundException e) {
        export = null;
        web.evaluateJavascript("toast('File picker unavailable')", null);
      }
    });
  }

  protected void onActivityResult(int request, int result, Intent data) {
    if (request == 30) {
      if (result == RESULT_OK) showLedger();
      else finish();
      return;
    }
    if (request == 29) {
      String raw = pendingKey,
        salt = pendingSalt;
      int days = pendingDays;
      pendingKey = null;
      pendingSalt = null;
      if (result != RESULT_OK || data == null || raw == null) return;
      Tasks.queue.execute(() -> {
        try {
          Tasks.configure(this, data.getData(), raw, salt, days);
          runOnUiThread(() -> web.evaluateJavascript("syncDevice(true)", null));
        } catch (Exception e) {
          showStatus("Choose a file provider with persistent write access");
        }
      });
      return;
    }
    if (request == 4) {
      if (chooser != null) chooser.onReceiveValue(
        result == RESULT_OK &&
          data != null &&
          data.getData() != null &&
          "content".equals(data.getData().getScheme())
          ? new android.net.Uri[] { data.getData() }
          : null
      );
      chooser = null;
      return;
    }
    if (request != 3 && request != 5) return;
    final String contents = export;
    export = null;
    if (result != RESULT_OK || data == null) return;
    final android.net.Uri target = data.getData();
    if (
      contents == null ||
      target == null ||
      !"content".equals(target.getScheme())
    ) {
      web.evaluateJavascript("toast('Please save again')", null);
      return;
    }
    // Cloud providers may block on network I/O. Report success only after close.
    new Thread(() -> {
      try {
        try (
          OutputStream out = getContentResolver().openOutputStream(target, "w")
        ) {
          out.write(contents.getBytes("UTF-8"));
        }
        showStatus(request == 5 ? "Backup saved" : "Export saved");
      } catch (Exception e) {
        showStatus("Save failed. Please try again.");
      }
    }).start();
  }

  private void showStatus(String message) {
    runOnUiThread(() -> {
      if (!isFinishing() && !isDestroyed()) web.evaluateJavascript(
        "toast(" + JSONObject.quote(message) + ")",
        null
      );
    });
  }
}
