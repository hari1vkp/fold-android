package app.fold.pocket;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;

public class Quick extends AppWidgetProvider {

  public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
    String pkg = c.getPackageName();
    RemoteViews v = new RemoteViews(
      pkg,
      c.getResources().getIdentifier("quick", "layout", pkg)
    );
    Intent open = new Intent(c, Main.class).setAction("app.fold.ADD");
    v.setOnClickPendingIntent(
      c.getResources().getIdentifier("add", "id", pkg),
      PendingIntent.getActivity(
        c,
        11,
        open,
        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
      )
    );
    mgr.updateAppWidget(ids, v);
  }
}
