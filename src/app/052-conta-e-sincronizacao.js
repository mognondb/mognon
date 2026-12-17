  /* ---------- Conta, login e sincronização com o servidor ---------- */
  const CFG = window.CM_CONFIG || {},
    REMOTE = !!(CFG.api && window.CMSync && window.CMModel);
  const OWNER = 'cm-owner';
  if (REMOTE) {
    document.body.classList.add('remote');
    SYNC = CMSync.create({
      api: CFG.api,
      model: CMModel,
      storage: LS,
      actingAs: AS,
      getDb: () => db,
      setDb: adopt,
      version: () => ver,
      device: (navigator.userAgent || '').slice(0, 100)
    });
    for (let i = MORE.length - 1; i >= 0; i--)
      if (['histsim', 'reset'].includes(MORE[i][1])) MORE.splice(i, 1);
    MORE.push([
      5,
      'goto',
      'data-to="conta"',
      'user',
      'Conta e sincronização',
      () => (SYNC.user() ? SYNC.user().email + ' · ' : '') + syncTexto(true)
    ]);
    ACT.proon = () => toast('O plano Pro é liberado pela CM na sua conta.');
    ACT.prooff = () => toast('O plano é definido pela sua conta.');
  }
  const normDb = d => {
    d.prefs = normPrefs(d.prefs);
    [
      'recorr',
      'dividas',
      'invest',
      'consent',
      'agenda',
      'accounts',
      'cards',
      'compras',
      'tx',
      'goals'
    ].forEach(k => {
      d[k] = d[k] || [];
    });
    d.faturas = d.faturas || {};
    d.budgets = d.budgets || {};
    d.pessoas = d.pessoas && d.pessoas.length ? d.pessoas : [{ id: 'p1', nome: 'Você' }];
    normMei(d);
    d.regras = d.regras || {};
    d.importacoes = d.importacoes || [];
    d.impMap = d.impMap || {};
    d.revisoes = d.revisoes || {};
    d.acertos = d.acertos || [];
    d.notifs = d.notifs || [];
    d.listas = d.listas || [];
    d.listaHist = d.listaHist || {};
    return ensureCats(d);
  };
  function adopt(d) {
    db = normDb(d);
    HIDE = !!db.prefs.oculto;
    try {
      LS.setItem(KEY, JSON.stringify(db));
    } catch (e) {}
    applyTheme();
    if (!$('#auth')) render();
  }

  function syncTexto(curto) {
    const s = SYNC.status(),
      p = SYNC.pending();
    return s === 'syncing'
      ? 'Sincronizando…'
      : s === 'offline'
        ? 'Sem conexão' +
          (curto ? '' : ' — as alterações ficam neste aparelho e são enviadas quando a internet voltar')
        : s === 'auth'
          ? 'Sessão expirada'
          : s === 'plan'
            ? 'Plano Pro necessário para o MEI'
            : s === 'error'
              ? 'Erro ao sincronizar'
              : p
                ? 'Enviando ' + p + ' alteração(ões)…'
                : 'Tudo salvo no servidor';
  }
  const AUTH_ERR = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    invalid_promo: 'Código inválido. Confira com quem te indicou.',
    totp_required: 'Digite o código do app autenticador.',
    invalid_totp: 'Código incorreto ou já usado. Espere o próximo código.',
    signup_closed: 'Este e-mail não está autorizado a criar conta.',
    weak_password:
      'Senha fraca: use 8 ou mais caracteres com letras e números, sem ser uma senha comum nem conter seu e-mail.',
    invalid_handle: 'Usuário inválido: use 3 a 24 letras minúsculas, números, ponto ou _.',
    handle_taken: 'Este nome de usuário já está em uso.',
    email_taken: 'Este e-mail já tem conta. Use “Entrar”.',
    too_many_attempts: 'Muitas tentativas erradas. Aguarde 15 minutos.',
    offline: 'Sem conexão com o servidor. Verifique a internet.',
    invalid_email: 'E-mail inválido.',
    invalid_input: 'Preencha e-mail e senha.',
    invalid_token: 'Não consegui confirmar o login. Tente de novo.',
    email_not_verified: 'O e-mail dessa conta ainda não foi verificado pelo provedor.',
    social_not_configured: 'Esse tipo de login ainda não está ativo.',
    invalid_code: 'Código incorreto ou vencido. Peça um novo.',
    too_many_signups: 'Muitos cadastros deste aparelho em pouco tempo. Tente de novo mais tarde.',
    too_many_requests: 'Muitos pedidos de código. Aguarde alguns minutos.'
  };
  let authTipo = 'independente',
    authPromo = false,
    authProv = null;
  const G_SVG =
    '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  const A_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';
  const forcaSenha = p => {
    let n = 0;
    if (p.length >= 8) n++;
    if (p.length >= 12) n++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
    if (/\d/.test(p) && /[^\w\s]|_/.test(p)) n++;
    return Math.min(n, 4);
  };
  const carregaScript = src =>
    new Promise((ok, no) => {
      if (document.querySelector(`script[src="${src}"]`)) return ok();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = ok;
      s.onerror = () => no(new Error('script'));
      document.head.appendChild(s);
    });
  /** Botões "Continuar com Apple/Google": só aparecem se o servidor tiver os provedores configurados. */
  async function authSocialInit(ov, err) {
    try {
      authProv = authProv || (await SYNC.req('GET', '/v1/auth/providers', null, false));
    } catch (e) {
      return;
    }
    const nat = JunoNative.is,
      ios = nat && JunoNative.plataforma() === 'ios',
      // no app nativo: Apple só no iPhone (no Android exigiria um site de retorno); Google no iPhone só com o ID do iOS
      temApple = !!authProv.apple && (!nat || ios),
      temGoogle = !!authProv.google && (!nat || !ios || !!authProv.googleIos);
    const box = ov.querySelector('#au-social');
    if (!box || !(temApple || temGoogle)) return;
    const entra = async (prov, idToken) => {
      err('');
      try {
        await depoisDoLogin(await SYNC.social(prov, idToken, authTipo));
      } catch (x) {
        err(
          AUTH_ERR[x.code] ||
            'Não foi possível entrar com ' + (prov === 'apple' ? 'a Apple' : 'o Google') + '.'
        );
      }
    };
    const nativo = async prov => {
      try {
        entra(prov, await JunoNative.entrarSocial(prov, authProv));
      } catch (e) {
        const m = String((e && e.message) || e);
        if (!/cancel|dismiss|1001|12501/i.test(m))
          err('Não foi possível entrar com ' + (prov === 'apple' ? 'a Apple' : 'o Google') + ' agora.');
      }
    };
    box.innerHTML = `${temApple ? `<button type="button" class="btn-soc apple" id="au-apple">${A_SVG}<span>Continuar com a Apple</span></button>` : ''}${temGoogle ? (nat ? `<button type="button" class="btn-soc google" id="au-gbtn">${G_SVG}<span>Continuar com o Google</span></button>` : '<div id="au-google" class="g-wrap"></div>') : ''}<div class="au-or"><span>ou com e-mail</span></div>`;
    if (temApple)
      box.querySelector('#au-apple').onclick = async () => {
        if (nat) return nativo('apple');
        try {
          await carregaScript(
            'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/pt_BR/appleid.auth.js'
          );
          AppleID.auth.init({
            clientId: authProv.apple,
            scope: 'name email',
            redirectURI: location.origin + location.pathname,
            usePopup: true
          });
          const r = await AppleID.auth.signIn();
          if (r && r.authorization) entra('apple', r.authorization.id_token);
        } catch (e) {
          if (!e || (e.error !== 'popup_closed_by_user' && e.error !== 'user_cancelled_authorize'))
            err('Não foi possível abrir o login da Apple agora.');
        }
      };
    if (!temGoogle) return;
    if (nat) {
      box.querySelector('#au-gbtn').onclick = () => nativo('google');
      return;
    }
    carregaScript('https://accounts.google.com/gsi/client')
      .then(() => {
        google.accounts.id.initialize({
          client_id: authProv.google,
          callback: r => r && r.credential && entra('google', r.credential)
        });
        const g = box.querySelector('#au-google');
        google.accounts.id.renderButton(g, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          locale: 'pt-BR',
          width: Math.min(340, Math.max(220, g.clientWidth || 300))
        });
      })
      .catch(() => {});
  }
  /** Esqueci minha senha: 1) e-mail, 2) código recebido + senha nova. */
  function authReset(ov, email, passo) {
    passo = passo || 1;
    ov.innerHTML = `<div class="obi au-card"><img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><h2>Redefinir senha</h2>
    ${
      passo === 1
        ? `<p class="muted small" style="text-align:center">Informe o e-mail da sua conta. Vamos enviar um código de 6 dígitos para criar uma senha nova.</p>
    <form id="rs-f" novalidate><div class="field"><label>E-mail</label><input id="rs-e" type="email" autocomplete="username" inputmode="email" autocapitalize="none" value="${esc(email || '')}" required></div>`
        : `<p class="muted small" style="text-align:center">Se existir uma conta para <b>${esc(email)}</b>, enviamos um código de 6 dígitos. Ele vale por 10 minutos.</p>
    <form id="rs-f" novalidate><div class="field"><label>Código</label><input id="rs-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" required></div>
    <div class="field"><label>Nova senha</label><div class="pw"><input id="rs-p" type="password" autocomplete="new-password" placeholder="Mínimo de 8 caracteres" required></div><div class="small muted" style="margin-top:4px">8 ou mais caracteres, com letras e números.</div></div>
    <div class="field"><label>Confirmar nova senha</label><div class="pw"><input id="rs-p2" type="password" autocomplete="new-password" required></div></div>`
    }
    <p class="neg small" id="rs-err" role="alert" hidden></p><div class="actions"><button class="btn" id="rs-ok" type="submit">${passo === 1 ? 'Enviar código' : 'Salvar nova senha'}</button></div></form>
    <p class="small" style="text-align:center;margin-top:12px"><a href="#" id="rs-back">Voltar para entrar</a></p></div>`;
    const err = m => {
      const e = $('#rs-err');
      e.textContent = m;
      e.hidden = !m;
    };
    $('#rs-back').onclick = e => {
      e.preventDefault();
      authScreen('login');
    };
    $('#rs-f').onsubmit = async e => {
      e.preventDefault();
      const b = $('#rs-ok');
      err('');
      try {
        if (passo === 1) {
          const em = $('#rs-e').value.trim();
          if (!em) return err(AUTH_ERR.invalid_email);
          b.disabled = true;
          await SYNC.pedeCodigo(em);
          return authReset(ov, em, 2);
        }
        const code = $('#rs-c').value.trim(),
          p = $('#rs-p').value;
        if (!/^\d{6}$/.test(code)) return err('Digite o código de 6 dígitos.');
        if (p !== $('#rs-p2').value) return err('As senhas não são iguais.');
        b.disabled = true;
        await depoisDoLogin(await SYNC.redefine(email, code, p));
      } catch (x) {
        err(AUTH_ERR[x.code] || 'Não foi possível concluir (' + (x.code || 'erro') + ').');
        b.disabled = false;
      }
    };
  }
  function authScreen(modo) {
    modo = modo || 'login';
    let ov = $('#auth');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'auth';
      ov.className = 'lock auth';
      document.querySelector('.phone').appendChild(ov);
    }
    const reg = modo === 'register';
    ov.innerHTML = `<div class="obi au-card"><img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><p class="au-tag">Suas finanças, em ordem.</p>
    <div class="au-tabs" role="tablist"><button type="button" role="tab" aria-selected="${!reg}" class="${reg ? '' : 'on'}" ${reg ? 'id="au-sw"' : ''}>Entrar</button><button type="button" role="tab" aria-selected="${reg}" class="${reg ? 'on' : ''}" ${reg ? '' : 'id="au-sw"'}>Criar conta</button></div>
    <p class="muted small au-sub">${reg ? 'Leva menos de um minuto.' : 'Seus dados ficam guardados com segurança e aparecem em qualquer aparelho.'}</p>
    <div class="au-opts">${reg ? `<label class="au-opt"><input type="checkbox" id="au-cm" ${authTipo === 'acompanhada' ? 'checked' : ''}><span>Conta assessorada <small>(clientes da CM)</small></span></label>` : ''}<label class="au-opt"><input type="checkbox" id="au-promo" ${authPromo ? 'checked' : ''}><span>Sou parceiro, cliente ou tenho um código</span></label></div>
    <div class="field au-promo-f" id="au-promo-f" ${authPromo ? '' : 'hidden'}><label>Código</label><input id="au-code" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="Digite o código recebido"></div>
    <div id="au-social" class="au-social"></div>
    <form id="au-f" novalidate>
    <div class="field"><label>E-mail</label><input id="au-e" type="email" autocomplete="username" inputmode="email" autocapitalize="none" placeholder="voce@email.com" required></div>${reg ? '<div class="field"><label>Nome de usuário <em>(opcional)</em></label><input id="au-u" autocapitalize="none" autocomplete="off" placeholder="ana.silva" maxlength="24"><div class="small muted" style="margin-top:2px">Letras, números, ponto e _. Serve para outra pessoa te encontrar e vincular a casa.</div></div>' : ''}
    <div class="field"><label>Senha</label><div class="pw"><input id="au-p" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="${reg ? 'Mínimo de 8 caracteres' : 'Sua senha'}" required><button type="button" class="pw-eye" id="au-eye" aria-label="Mostrar senha">${ICON.eye || 'ver'}</button></div>${reg ? '<div class="pw-meter" id="au-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div><ul class="pw-req" id="au-req"><li data-r="len">8 ou mais caracteres</li><li data-r="mix">Letras e números</li><li data-r="ok">Não é uma senha comum nem contém seu e-mail</li></ul>' : ''}</div>
    ${reg ? '<div class="field"><label>Confirmar senha</label><div class="pw"><input id="au-p2" type="password" autocomplete="new-password" placeholder="Digite a senha de novo" required></div><div class="small" id="au-match" style="margin-top:4px" aria-live="polite"></div></div>' : ''}
    <p class="neg small" id="au-err" role="alert" hidden></p><div class="actions"><button class="btn" id="au-ok" type="submit">${reg ? 'Criar conta e entrar' : 'Entrar'}</button></div></form>
    ${reg ? '' : '<p class="small" style="text-align:center;margin-top:12px"><a href="#" id="au-forgot">Esqueci minha senha</a></p>'}
    ${reg ? '<p class="small muted au-lgpd">Ao criar a conta, você concorda com o uso dos seus dados descrito na <a href="privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p>' : ''}</div>`;
    const err = m => {
      const e = $('#au-err');
      e.textContent = m;
      e.hidden = !m;
    };
    if (reg)
      $('#au-cm').onchange = () => {
        authTipo = $('#au-cm').checked ? 'acompanhada' : 'independente';
      };
    $('#au-promo').onchange = () => {
      authPromo = $('#au-promo').checked;
      $('#au-promo-f').hidden = !authPromo;
      if (authPromo) $('#au-code').focus();
    };
    $('#au-sw').onclick = e => {
      e.preventDefault();
      authScreen(reg ? 'login' : 'register');
    };
    $('#au-eye').onclick = () => {
      const p = $('#au-p'),
        ver = p.type === 'password';
      p.type = ver ? 'text' : 'password';
      $('#au-eye').setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
      $('#au-eye').classList.toggle('on', ver);
    };
    const COMUNS = [
      '12345678',
      '123456789',
      '1234567890',
      '12341234',
      '11111111',
      '00000000',
      'password',
      'password1',
      'senha123',
      'senha1234',
      'senhasenha',
      'qwerty123',
      'abc12345',
      'abcd1234',
      'brasil123',
      'mudar123',
      'juno1234',
      'admin123',
      'iloveyou1',
      'senha@123',
      'q1w2e3r4'
    ];
    const reqs = () => {
      const p = $('#au-p').value,
        l = ($('#au-e').value.split('@')[0] || '').toLowerCase();
      return {
        len: p.length >= 8,
        mix: /[a-z]/i.test(p) && /\d/.test(p),
        ok: !!p && !COMUNS.includes(p.toLowerCase()) && !(l.length >= 4 && p.toLowerCase().includes(l))
      };
    };
    const confere = () => {
      const r = reqs(),
        p = $('#au-p').value,
        p2 = $('#au-p2').value;
      ov.querySelectorAll('#au-req li').forEach(li => li.classList.toggle('ok', !!p && r[li.dataset.r]));
      $('#au-meter').dataset.n = p ? forcaSenha(p) : 0;
      const m = $('#au-match');
      m.textContent = !p2 ? '' : p === p2 ? 'As senhas conferem.' : 'As senhas não são iguais.';
      m.className = 'small ' + (!p2 ? '' : p === p2 ? 'pos' : 'neg');
      return r.len && r.mix && r.ok && p === p2;
    };
    if (reg) {
      ['#au-p', '#au-p2', '#au-e'].forEach(s => ($(s).oninput = confere));
      $('#au-eye').addEventListener('click', () => ($('#au-p2').type = $('#au-p').type));
    }
    if ($('#au-forgot'))
      $('#au-forgot').onclick = e => {
        e.preventDefault();
        authReset(ov, $('#au-e').value.trim());
      };
    authSocialInit(ov, err);
    $('#au-f').onsubmit = async e => {
      e.preventDefault();
      const em = $('#au-e').value.trim(),
        pw = $('#au-p').value;
      if (!em || !pw) return err(AUTH_ERR.invalid_input);
      if (reg && !confere())
        return err($('#au-p2').value !== pw ? 'As senhas não são iguais.' : AUTH_ERR.weak_password);
      const code = $('#au-promo').checked ? $('#au-code').value.trim() : '';
      if ($('#au-promo').checked && !code) return err('Digite o código ou desmarque a opção.');
      const b = $('#au-ok');
      b.disabled = true;
      b.textContent = reg ? 'Criando…' : 'Entrando…';
      err('');
      try {
        let u = await (reg
          ? SYNC.register(em, pw, authTipo, ($('#au-u') || {}).value, code)
          : SYNC.login(em, pw, ($('#au-t') || {}).value));
        if (!reg && code) {
          // conta que já existe: entrou, agora aplica o código (se estiver errado, segue sem o Pro e avisa)
          try {
            u = await SYNC.req('POST', '/v1/me/promo', { code });
          } catch (x2) {
            setTimeout(() => toast(AUTH_ERR[x2.code] || 'Não foi possível aplicar o código.'), 1200);
          }
        }
        await depoisDoLogin(u);
      } catch (x) {
        if (!reg && (x.code === 'totp_required' || x.code === 'invalid_totp') && !$('#au-t')) {
          $('#au-p').closest('.field').insertAdjacentHTML('afterend', '<div class="field"><label>Código do app autenticador</label><input id="au-t" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="6 dígitos ou código de recuperação"></div>');
          $('#au-t').focus();
        }
        err(AUTH_ERR[x.code] || 'Não foi possível entrar (' + (x.code || 'erro') + ').');
        b.disabled = false;
        b.textContent = reg ? 'Criar conta e entrar' : 'Entrar';
      }
    };
  }
  async function depoisDoLogin(u) {
    setPro(u.plan === 'pro');
    const dono = LS.getItem(OWNER),
      ov = $('#auth');
    let r;
    try {
      r = await SYNC.firstLoad();
    } catch (x) {
      ov.querySelector('#au-err').textContent = AUTH_ERR[x.code] || 'Falha ao carregar seus dados.';
      ov.querySelector('#au-err').hidden = false;
      return;
    }
    LS.setItem(OWNER, u.id);
    const fim = () => {
      const a = $('#auth');
      if (a) a.remove();
      render();
      startSync();
      drenaNotif();
    };
    if (r.remote) {
      adopt(r.remote);
      fim();
      toast('Dados carregados do servidor');
      if (!db.onboarded) obStart();
      return;
    }
    adopt(emptyDb(db.prefs));
    db.onboarded = true;
    save();
    fim();
  }
  let syncOn = false;
  function startSync() {
    if (syncOn) return;
    syncOn = true;
    SYNC.me()
      .then(u => {
        const p = u.plan === 'pro';
        if (p !== isPro()) {
          setPro(p);
          render();
        }
      })
      .catch(() => {});
    SYNC.sync();
    setInterval(() => {
      if (!document.hidden) SYNC.sync();
    }, 60000);
    window.addEventListener('online', () => SYNC.sync());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) SYNC.sync();
    });
  }
  if (REMOTE)
    SYNC.onStatus((s, x) => {
      if (s === 'auth' && !$('#auth')) {
        syncOn = false;
        authScreen();
      }
      if (s === 'remote')
        toast(
          `${x} ${x > 1 ? 'itens foram atualizados' : 'item foi atualizado'} em outro aparelho ou pela CM`
        );
      document.querySelectorAll('.sync-line').forEach(el => {
        el.textContent = syncTexto();
      });
      const n = $('#im-sync');
      if (n)
        n.textContent =
          s === 'syncing'
            ? 'Enviando ao banco de dados…'
            : s === 'idle'
              ? '✓ Importação salva no banco de dados'
              : s === 'offline'
                ? 'Sem conexão: a importação está neste aparelho e será enviada quando a internet voltar.'
                : 'Não foi possível enviar agora; vamos tentar de novo.';
    });
  function syncNote() {
    if (!REMOTE) return;
    const sh = document.querySelector('#sheet h3');
    if (!sh) return;
    const p = document.createElement('p');
    p.id = 'im-sync';
    p.className = 'small muted';
    p.textContent = 'Enviando ao banco de dados…';
    sh.after(p);
    SYNC.sync();
  }

  SUBS.conta = () => {
    const u = SYNC.user() || {};
    return `<h3 style="margin-bottom:10px">Conta e sincronização</h3>
  <div class="card"><div class="item" style="cursor:default"><div class="mid"><b>${esc(u.email || '')}</b><span>${u.handle ? '@' + esc(u.handle) + ' · ' : ''}${u.kind === 'acompanhada' ? 'Conta assessorada · ' : ''}Plano ${u.plan === 'pro' ? 'Pro' : 'Gratuito'}</span></div><button class="btn sm ghost" data-act="handleset">${u.handle ? 'Trocar usuário' : 'Criar usuário'}</button></div>
    <p class="small sync-line" style="margin:8px 0">${syncTexto()}</p>
    <div class="actions"><button class="btn" data-act="syncnow">Sincronizar agora</button></div></div>
  <div class="card"><h3>Acesso da CM à sua conta</h3><p class="small muted">${u.cm_access ? 'A equipe da CM pode abrir os seus dados para acompanhar e ajudar. Cada acesso fica registrado. Você pode encerrar quando quiser.' : 'Hoje só você acessa os seus dados. Se quiser que a CM acompanhe a sua conta, ative o compartilhamento.'}</p>
    <div class="actions"><button class="btn ${u.cm_access ? 'danger' : ''}" data-act="shareset" data-id="${u.cm_access ? 0 : 1}">${u.cm_access ? 'Encerrar compartilhamento com a CM' : 'Compartilhar minha conta com a CM'}</button></div></div>
  <div class="card"><h3>Segurança da conta</h3><div id="aparelhos"></div><div class="actions"><button class="btn ghost" data-act="pwsheet">Trocar senha</button><button class="btn danger" data-act="logout">Sair deste aparelho</button></div>
    <p class="small muted" style="margin-top:8px">Ao sair, os dados são removidos deste aparelho (continuam no servidor).</p></div>`;
  };
  const quando = t => {
    const m = Math.round((Date.now() - t) / 6e4);
    return m < 2
      ? 'agora'
      : m < 60
        ? m + ' min atrás'
        : m < 1440
          ? Math.round(m / 60) + ' h atrás'
          : Math.round(m / 1440) + ' dia(s) atrás';
  };
  async function loadAparelhos() {
    const el = $('#aparelhos');
    if (!el) return;
    try {
      const r = await SYNC.req('GET', '/v1/sessions');
      el.innerHTML =
        '<div class="small muted" style="margin:6px 0 4px">Aparelhos conectados</div>' +
        r.sessions
          .map(
            s =>
              `<div class="item" style="cursor:default"><div class="mid"><b>${esc((s.device || 'Aparelho').replace(/Mozilla\/5.0 \(([^)]*)\).*/, '$1').slice(0, 40))}${s.current ? ' (este)' : ''}</b><span>Último acesso ${quando(s.last_seen)}</span></div>${s.current ? '' : `<button class="btn sm danger" data-act="sessout" data-id="${esc(s.id)}">Sair</button>`}</div>`
          )
          .join('') +
        (r.sessions.length > 1
          ? '<div class="actions" style="margin:6px 0"><button class="btn ghost" data-act="sessall">Sair de todos os outros</button></div>'
          : '');
    } catch (e) {
      el.innerHTML = '';
    }
  }
  ACT.sessout = async (b, d) => {
    try {
      await SYNC.req('DELETE', '/v1/sessions/' + encodeURIComponent(d.id));
      toast('Aparelho desconectado');
    } catch (x) {
      toast('Não foi possível desconectar');
    }
    loadAparelhos();
  };
  ACT.sessall = async () => {
    if (!confirm('Sair de todos os outros aparelhos?')) return;
    try {
      await SYNC.req('DELETE', '/v1/sessions/others');
      toast('Outros aparelhos desconectados');
    } catch (x) {
      toast('Não foi possível agora');
    }
    loadAparelhos();
  };
  ACT.shareset = async (b, d) => {
    const on = d.id === '1';
    if (!on && !confirm('Encerrar o compartilhamento? A CM deixa de ver os seus dados.')) return;
    try {
      const r = await SYNC.req('POST', '/v1/account/share', { enabled: on });
      SYNC.setUser({ ...SYNC.user(), kind: r.kind, cm_access: r.cm_access });
      toast(on ? 'Compartilhamento ativado' : 'Compartilhamento encerrado');
    } catch (x) {
      toast('Não foi possível alterar agora');
    }
  };
