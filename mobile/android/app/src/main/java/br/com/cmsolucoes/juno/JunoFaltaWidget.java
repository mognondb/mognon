package br.com.cmsolucoes.juno;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** A lista "O que falta?": quantos itens e os primeiros nomes. */
public class JunoFaltaWidget extends JunoWidgetBase {
    private static final int[] LINHAS = { R.id.w_i1, R.id.w_i2, R.id.w_i3, R.id.w_i4, R.id.w_i5, R.id.w_i6 };

    @Override
    void atualizar(Context c, AppWidgetManager m, int id, JSONObject d) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_falta);
        JSONObject f = d.optJSONObject("falta");
        int n = f == null ? 0 : f.optInt("n");
        JSONArray itens = f == null ? new JSONArray() : f.optJSONArray("itens");
        v.setTextViewText(R.id.w_total, n == 0 ? "" : String.valueOf(n));
        v.setViewVisibility(R.id.w_vazio, n == 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.w_vazio, f == null ? "Abra o Juno para começar" : "Nada faltando");
        for (int i = 0; i < LINHAS.length; i++) {
            String t = itens != null && i < itens.length() ? itens.optString(i) : null;
            v.setViewVisibility(LINHAS[i], t == null ? View.GONE : View.VISIBLE);
            if (t != null) v.setTextViewText(LINHAS[i], "•  " + t);
        }
        int mais = n - LINHAS.length;
        v.setViewVisibility(R.id.w_mais, mais > 0 ? View.VISIBLE : View.GONE);
        if (mais > 0) v.setTextViewText(R.id.w_mais, "+" + mais + " itens");
        v.setOnClickPendingIntent(R.id.w_raiz, abrir(c, "falta"));
        m.updateAppWidget(id, v);
    }
}
