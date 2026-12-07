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
        notifications: lista.map((i, n) => ({ id: 1000 + n, title: i.title, body: i.body, schedule: { at: i.at } }))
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

  root.JunoNative = { is, pedirAvisos, agendar, salvar };
  if (is) document.documentElement.classList.add('native');
})(window);
