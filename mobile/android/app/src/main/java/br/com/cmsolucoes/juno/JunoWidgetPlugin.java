package br.com.cmsolucoes.juno;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Recebe do app os números dos widgets (já formatados) e atualiza os que estão na tela inicial. */
@CapacitorPlugin(name = "JunoWidget")
public class JunoWidgetPlugin extends Plugin {
    @PluginMethod
    public void salvar(PluginCall call) {
        String json = call.getString("json", "{}");
        getContext().getSharedPreferences(JunoWidgetBase.PREFS, 0).edit().putString(JunoWidgetBase.KEY, json).apply();
        JunoWidgetBase.atualizarTodos(getContext());
        call.resolve();
    }
}
