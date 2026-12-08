/* Juno — ponte com o aplicativo nativo (Capacitor). No navegador não faz nada: `JunoNative.is` fica falso. */
(function (root) {
  const C = root.Capacitor,
    P = (C && C.Plugins) || {},
    is = !!(C && C.isNativePlatform && C.isNativePlatform());

  /** Pede permissão para avisos locais (vencimentos). */
  async function pedirAvisos() {
    const LN = P.LocalNotifications;
    if (!LN) return false;
    const r = await LN.requestPermissions();
    return r.display === 'granted';
  }

  /** Troca os avisos agendados pelos novos. itens: [{ title, body, at: Date }] */
  async function agendar(itens) {
    const LN = P.LocalNotifications;
    if (!LN) return;
    const pend = await LN.getPending();
    if (pend.notifications.length) await LN.cancel({ notifications: pend.notifications });
    const agora = Date.now(),
      lista = itens.filter(i => i.at.getTime() > agora).slice(0, 60);
    if (lista.length)
      await LN.schedule({
        notifications: lista.map((i, n) => ({
          id: 1000 + n,
          title: i.title,
          body: i.body,
          schedule: { at: i.at }
        }))
      });
  }

  /** Salva um texto como arquivo e abre o compartilhamento do sistema (Salvar em Arquivos, WhatsApp, e-mail…). */
  async function salvar(nome, texto) {
    const FS = P.Filesystem,
      SH = P.Share;
    if (!FS || !SH) throw new Error('indisponivel');
    await FS.writeFile({ path: nome, data: texto, directory: 'CACHE', encoding: 'utf8' });
    const { uri } = await FS.getUri({ path: nome, directory: 'CACHE' });
    await SH.share({ title: nome, url: uri, dialogTitle: 'Salvar ou enviar' });
  }

  /** Entrega os números dos widgets da tela inicial (Android: plugin próprio; iOS: grupo de apps compartilhado com o widget). */
  const GRUPO = 'group.br.com.cmsolucoes.juno';
  let cfg = false;
  async function widget(dados) {
    const json = JSON.stringify(dados);
    if (P.JunoWidget) return P.JunoWidget.salvar({ json });
    if (P.Preferences) {
      if (!cfg) {
        cfg = true;
        try {
          await P.Preferences.configure({ group: GRUPO });
        } catch (e) {}
      }
      await P.Preferences.set({ key: 'juno.widget', value: json });
    }
  }

  /** Avisa quando o app é aberto por um link juno://… (toque num widget). */
  function aoAbrirUrl(cb) {
    const A = P.App;
    if (!A) return;
    A.addListener('appUrlOpen', e => cb(e && e.url));
    A.getLaunchUrl()
      .then(r => r && r.url && cb(r.url))
      .catch(() => {});
  }

  root.JunoNative = { is, pedirAvisos, agendar, salvar, widget, aoAbrirUrl };
  if (is) document.documentElement.classList.add('native');
})(window);
