package br.com.cmsolucoes.juno;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Contas e faturas dos próximos 7 dias (e as atrasadas). */
public class JunoVencerWidget extends JunoWidgetBase {
    private static final int[] LINHAS = { R.id.w_v1, R.id.w_v2, R.id.w_v3, R.id.w_v4 };

    @Override
    void atualizar(Context c, AppWidgetManager m, int id, JSONObject d) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_vencer);
        JSONObject o = d.optJSONObject("vencer");
        int n = o == null ? 0 : o.optInt("n");
        JSONArray itens = o == null ? new JSONArray() : o.optJSONArray("itens");
        v.setTextViewText(R.id.w_valor, n == 0 ? "" : o.optString("total"));
        int atr = o == null ? 0 : o.optInt("atrasadas");
        v.setTextViewText(R.id.w_sub, n == 0 ? "" : n + (n == 1 ? " conta" : " contas") + (atr > 0 ? " · " + atr + " atrasada" + (atr > 1 ? "s" : "") : ""));
        v.setViewVisibility(R.id.w_vazio, n == 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.w_vazio, o == null ? "Abra o Juno para começar" : "Nada a vencer nesta semana");
        for (int i = 0; i < LINHAS.length; i++) {
            JSONObject it = itens != null && i < itens.length() ? itens.optJSONObject(i) : null;
            v.setViewVisibility(LINHAS[i], it == null ? View.GONE : View.VISIBLE);
            if (it != null) v.setTextViewText(LINHAS[i], it.optString("d") + "  " + it.optString("n") + "  " + it.optString("v"));
        }
        v.setOnClickPendingIntent(R.id.w_raiz, abrir(c, "vencer"));
        m.updateAppWidget(id, v);
    }
}
