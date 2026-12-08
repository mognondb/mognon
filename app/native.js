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

  /** Login nativo com Google/Apple (plugin SocialLogin). Devolve o ID token que o servidor confere. */
  let socialPronto = false;
  const plataforma = () => (C && C.getPlatform ? C.getPlatform() : 'web');
  async function entrarSocial(prov, cfg) {
    const S = P.SocialLogin;
    if (!S) throw new Error('indisponivel');
    if (!socialPronto) {
      await S.initialize({
        google: {
          webClientId: cfg.google,
          iOSClientId: cfg.googleIos,
          iOSServerClientId: cfg.google,
          mode: 'online'
        },
        apple: {}
      });
      socialPronto = true;
    }
    const r = await S.login({
      provider: prov,
      options: prov === 'google' ? { scopes: ['email', 'profile'] } : { scopes: ['email', 'name'] }
    });
    const t = r && r.result && r.result.idToken;
    if (!t) throw new Error('sem_token');
    return t;
  }

  /** Digital ou rosto (plugin BiometricAuth). Sem plugin ou sem biometria cadastrada: indisponível. */
  async function biometriaDisponivel() {
    const B = P.BiometricAuth;
    if (!B) return false;
    try {
      return !!(await B.checkBiometry()).isAvailable;
    } catch (e) {
      return false;
    }
  }
  async function biometria(motivo) {
    const B = P.BiometricAuth;
    if (!B) return false;
    try {
      await B.authenticate({
        reason: motivo || 'Desbloquear o Juno',
        cancelTitle: 'Usar PIN',
        allowDeviceCredential: false
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  root.JunoNative = {
    biometriaDisponivel,
    biometria,
    plataforma,
    entrarSocial,
    is,
    pedirAvisos,
    agendar,
    salvar,
    widget,
    aoAbrirUrl
  };
  if (is) document.documentElement.classList.add('native');
})(window);
