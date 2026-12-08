package br.com.cmsolucoes.juno;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(JunoWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
