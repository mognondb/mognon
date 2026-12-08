package br.com.cmsolucoes.juno;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import org.json.JSONObject;

/** Base dos widgets: lê o último resumo salvo pelo app e abre o Juno em juno://acao/... ao tocar. */
public abstract class JunoWidgetBase extends AppWidgetProvider {
    static final String PREFS = "juno_widget";
    static final String KEY = "json";

    static JSONObject dados(Context c) {
        try {
            return new JSONObject(c.getSharedPreferences(PREFS, 0).getString(KEY, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static PendingIntent abrir(Context c, String acao) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("juno://acao/" + acao));
        i.setClass(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, acao.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    abstract void atualizar(Context c, AppWidgetManager m, int id, JSONObject d);

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = dados(c);
        for (int id : ids) atualizar(c, m, id, d);
    }

    static void atualizarTodos(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        JunoWidgetBase[] todos = { new JunoFaltaWidget(), new JunoVencerWidget() };
        for (JunoWidgetBase w : todos) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, w.getClass()));
            if (ids.length > 0) w.onUpdate(c, m, ids);
        }
    }
}
