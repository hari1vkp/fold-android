package app.fold.pocket;

import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.os.*;
import android.provider.Telephony;
import android.view.*;
import android.webkit.*;
import java.io.*;
import org.json.*;

public class Main extends Activity {

  WebView web;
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

  void reply(String data) {
    runOnUiThread(() -> web.evaluateJavascript("receive(" + data + ")", null));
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
    public void scan() {
      runOnUiThread(() -> {
        if (
          checkSelfPermission("android.permission.READ_SMS") != 0
        ) requestPermissions(new String[] { "android.permission.READ_SMS" }, 2);
        else read();
      });
    }

    @JavascriptInterface
    public void save(String csv) {
      runOnUiThread(() -> {
        export = csv;
        startActivityForResult(
          new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("text/csv")
            .putExtra(Intent.EXTRA_TITLE, "Fold.csv"),
          3
        );
      });
    }
  }

  public void onRequestPermissionsResult(int r, String[] p, int[] g) {
    if (g.length > 0 && g[0] == 0) read();
    else reply("null");
  }

  void read() {
    new Thread(() -> {
      JSONArray rows = new JSONArray();
      try (
        Cursor c = getContentResolver().query(
          Telephony.Sms.Inbox.CONTENT_URI,
          new String[] { "date", "body" },
          "date >= ?",
          new String[] {
            String.valueOf(System.currentTimeMillis() - 90L * 86400000),
          },
          "date DESC"
        )
      ) {
        while (c.moveToNext() && rows.length() < 1000) {
          String s = c.getString(1);
          if (
            s != null &&
            s.matches("(?is).*(INR|Rs|₹).*") &&
            !s.matches("(?is).*(otp|one.time.password|verification code).*")
          ) rows.put(new JSONArray().put(c.getLong(0)).put(s));
        }
        reply(rows.toString());
      } catch (Exception e) {
        reply("null");
      }
    }).start();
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
    if (result != RESULT_OK || data == null) return;
    try (
      OutputStream out = getContentResolver().openOutputStream(data.getData())
    ) {
      out.write(export.getBytes("UTF-8"));
      web.evaluateJavascript("toast('Export saved')", null);
    } catch (Exception e) {
      web.evaluateJavascript("toast('Could not save file')", null);
    }
    export = null;
  }
}
