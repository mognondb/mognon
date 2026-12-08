package br.com.cmsolucoes.juno;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Três botões: nova despesa, nova receita e a lista "O que falta?". */
public class JunoAtalhosWidget extends JunoWidgetBase {
    @Override
    void atualizar(Context c, AppWidgetManager m, int id, JSONObject d) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_atalhos);
        v.setOnClickPendingIntent(R.id.w_despesa, abrir(c, "despesa"));
        v.setOnClickPendingIntent(R.id.w_receita, abrir(c, "receita"));
        v.setOnClickPendingIntent(R.id.w_falta, abrir(c, "falta"));
        m.updateAppWidget(id, v);
    }
}
