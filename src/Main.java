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
              .setType("*/*"),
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
    if (ready) handleShare(intent);
  }

  private void handleShare(Intent intent) {
    if (
      !Intent.ACTION_SEND.equals(intent.getAction()) ||
      !"text/plain".equals(intent.getType())
    ) return;
    String text = intent.getStringExtra(Intent.EXTRA_TEXT);
    setIntent(new Intent(this, Main.class));
    if (text == null || text.isEmpty() || text.length() > 8192) return;
    web.evaluateJavascript("sharedSms(" + JSONObject.quote(text) + ")", null);
  }

  public class Bridge {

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
