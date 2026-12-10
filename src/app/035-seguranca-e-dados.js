  /* ---------- Segurança, privacidade e dados ---------- */
  const H = async s => {
    try {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cmf' + s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 5381;
      for (const c of 'cmf' + s) h = (h * 33) ^ c.charCodeAt(0);
      return 'f' + (h >>> 0).toString(16);
    }
  };
  function showLock() {
    let el = $('#lock');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lock';
      el.className = 'lock';
      document.querySelector('.phone').appendChild(el);
    }
    let pin = '';
    const tentaBio = async () => {
      if (await JunoNative.biometria()) el.remove();
    };
    const draw = (msg = '') => {
      el.innerHTML = `<img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><p class="muted small">${msg || 'Digite seu PIN para entrar'}</p><div class="pdots">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="kp">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => (k ? `<button data-k="${k}">${k}</button>` : '<span></span>')).join('')}</div>${JunoNative.is && db.prefs.bio ? '<button class="btn ghost" id="lk-bio" style="margin-top:14px">Usar digital ou rosto</button>' : ''}`;
      if ($('#lk-bio')) $('#lk-bio').onclick = tentaBio;
      el.querySelectorAll('[data-k]').forEach(
        b =>
          (b.onclick = async () => {
            const k = b.dataset.k;
            if (k === '⌫') pin = pin.slice(0, -1);
            else if (pin.length < 4) pin += k;
            if (pin.length === 4) {
              if ((await H(pin)) === db.prefs.pin) {
                el.remove();
                return;
              }
              pin = '';
              draw('PIN incorreto. Tente de novo.');
              return;
            }
            draw(msg && k === '⌫' ? '' : '');
          })
      );
    };
    draw();
    if (JunoNative.is && db.prefs.bio) setTimeout(tentaBio, 250);
  }
  function pinSheet() {
    let pin = '',
      first = null;
    const el = () => $('#sheet .sheet');
    const draw = msg => {
      sheet(
        `<h3>${db.prefs.pin ? 'Novo PIN' : 'Criar PIN'}<button data-act="close">×</button></h3><p class="muted small">${msg || (first ? 'Repita o PIN para confirmar' : 'Escolha um PIN de 4 dígitos')}</p><div class="pdots">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div><div class="kp">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => (k ? `<button data-k="${k}">${k}</button>` : '<span></span>')).join('')}</div>`
      );
      document.querySelectorAll('#sheet [data-k]').forEach(
        b =>
          (b.onclick = async () => {
            const k = b.dataset.k;
            if (k === '⌫') pin = pin.slice(0, -1);
            else if (pin.length < 4) pin += k;
            if (pin.length === 4) {
              if (!first) {
                first = pin;
                pin = '';
                draw();
                return;
              }
              if (pin === first) {
                db.prefs.pin = await H(pin);
                save();
                closeSheet();
                render();
                toast('PIN ativado');
                return;
              }
              first = null;
              pin = '';
              draw('Os PINs não conferem. Comece de novo.');
              return;
            }
            draw();
          })
      );
    };
    draw();
  }
  SUBS.seg = () => `<h3 style="margin-bottom:10px">Segurança e privacidade</h3>
  <div class="card"><h3>Bloqueio do app</h3><div class="item" style="cursor:default"><div class="mid"><b>PIN de 4 dígitos</b><span>${db.prefs.pin ? 'Ativado. O app pede o PIN ao abrir e após 1 minuto em segundo plano.' : 'Desativado'}</span></div></div>
    <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="pinset">${db.prefs.pin ? 'Alterar PIN' : 'Ativar PIN'}</button>${db.prefs.pin ? '<button class="btn ghost" data-act="lockn">Bloquear agora</button><button class="btn danger" data-act="pinoff">Desativar</button>' : ''}</div>
    ${JunoNative.is ? `<label class="chk" style="margin-top:10px"><input type="checkbox" ${db.prefs.bio ? 'checked' : ''} ${db.prefs.pin ? '' : 'disabled'} data-act="biotoggle"> <span><b>Desbloquear com digital ou rosto</b><br><small class="muted">${db.prefs.pin ? 'O PIN continua valendo como alternativa.' : 'Ative o PIN primeiro.'}</small></span></label>` : '<div class="item" style="cursor:default;margin-top:6px"><div class="mid"><b>Biometria (digital ou rosto)</b><span>Disponível no aplicativo instalado pela loja. No navegador, use o PIN.</span></div></div>'}
    <label class="chk" style="margin-top:8px"><input type="checkbox" ${db.prefs.oculto ? 'checked' : ''} data-act="eyetoggle"> Ocultar valores ao abrir o app</label></div>
  <div class="card"><h3>Meus dados (LGPD)</h3><p class="small muted">${REMOTE && SYNC && SYNC.user() ? 'Seus dados ficam na sua conta (servidor) e uma cópia neste aparelho.' : 'Seus dados ficam apenas neste aparelho. Baixe um backup de vez em quando.'} Você pode baixar ou excluir tudo quando quiser.</p>
    <div class="actions" style="margin-bottom:8px"><button class="btn ghost" data-act="backup">Baixar meus dados (JSON)</button></div><div class="field"><label>Restaurar backup</label><input type="file" id="bk-file" accept=".json,application/json"></div>
    <div class="actions"><button class="btn ghost" data-act="obstart">Começar do zero</button><button class="btn danger" data-act="wipe">Excluir todos os dados</button></div>
    ${REMOTE && SYNC && SYNC.user() && !AS ? '<div class="actions" style="margin-top:8px"><button class="btn danger" data-act="delacct">Excluir minha conta</button></div><p class="small muted" style="margin-top:6px">Apaga a sua conta, os dados no servidor e os de todos os seus aparelhos. Não dá para desfazer.</p>' : ''}
    <p class="small" style="margin-top:10px"><a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></p></div>
  <div class="card"><h3>Compartilhamento com a CM</h3>${
    db.consent
      .filter(c => c.status === 'ativo')
      .map(
        c =>
          `<div class="item" style="cursor:default"><div class="mid"><b>${fmtD(c.data)}</b><span>${c.itens.length} bloco(s) compartilhado(s)</span></div><button class="btn sm danger" data-act="revogar" data-id="${c.id}">Revogar</button></div>`
      )
      .join('') || '<div class="small muted">Nada compartilhado no momento.</div>'
  }</div>
  <p class="small muted">Aviso: o PIN desta demonstração protege apenas a tela do app e não substitui a segurança do servidor do produto final.</p>`;
  ACT.biotoggle = async (b, d) => {
    if (!b.checked) {
      db.prefs.bio = false;
      save();
      return;
    }
    if (!(await JunoNative.biometriaDisponivel())) {
      b.checked = false;
      toast('Nenhuma digital ou rosto cadastrado neste aparelho');
      return render();
    }
    if (await JunoNative.biometria('Confirmar para ativar o desbloqueio biométrico')) {
      db.prefs.bio = true;
      save();
      toast('Desbloqueio biométrico ativado');
    } else b.checked = false;
    render();
  };
  ACT.pinset = () => pinSheet();
  ACT.lockn = () => showLock();
  ACT.pinoff = () => {
    db.prefs.pin = null;
    db.prefs.bio = false;
    save();
    toast('PIN desativado');
  };
  ACT.eyetoggle = b => {
    db.prefs.oculto = b.checked;
    HIDE = b.checked;
    save();
  };
  ACT.backup = () => {
    db.prefs.ultBackup = TODAY;
    save();
    exportSheet(
      'Baixar meus dados',
      JSON.stringify(db, null, 1),
      `cm-financas-backup-${TODAY}.json`,
      'application/json'
    );
  };
  ACT.delacct = () => {
    sheet(
      `<h3>Excluir minha conta<button data-act="close">×</button></h3><p class="muted">Isso apaga a sua conta e todos os dados guardados no servidor, em todos os aparelhos. Se você está em uma casa compartilhada, sai dela. Não dá para desfazer.</p><div class="field"><label>Digite EXCLUIR para confirmar</label><input id="da" autocapitalize="characters"></div><div class="actions"><button class="btn danger" id="da-ok">Excluir minha conta</button></div>`
    );
    $('#da-ok').onclick = async () => {
      if ($('#da').value.trim().toUpperCase() !== 'EXCLUIR') return toast('Digite EXCLUIR para confirmar');
      try {
        await SYNC.deleteAccount();
      } catch (e) {
        return toast('Não foi possível excluir agora. Tente de novo em instantes.');
      }
      try {
        await SYNC.logout();
        LS.removeItem(KEY);
      } catch (e) {}
      location.reload();
    };
  };
  ACT.wipe = () => {
    sheet(
      `<h3>Excluir todos os dados<button data-act="close">×</button></h3><p class="muted">Isso apaga contas, cartões, lançamentos, dívidas, investimentos, metas e consentimentos deste aparelho. Não dá para desfazer.</p><div class="field"><label>Digite EXCLUIR para confirmar</label><input id="wp"></div><div class="actions"><button class="btn danger" id="wp-ok">Excluir tudo</button></div>`
    );
    $('#wp-ok').onclick = () => {
      if ($('#wp').value.trim().toUpperCase() !== 'EXCLUIR') return toast('Digite EXCLUIR para confirmar');
      try {
        LS.removeItem(KEY);
      } catch (e) {}
      db = emptyDb({ theme: db.prefs.theme });
      HIDE = false;
      save();
      closeSheet();
      sub = null;
      tab = 'home';
      acc = 'all';
      render();
      obStart();
    };
  };
  document.addEventListener('change', e => {
    if (e.target.id === 'bk-file') {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const j = JSON.parse(r.result);
          if (!j.accounts || !j.tx || !j.cards) throw 0;
          db = j;
          db.prefs = normPrefs(db.prefs);
          ['recorr', 'dividas', 'invest', 'consent', 'agenda'].forEach(k => {
            db[k] = db[k] || [];
          });
          db.pessoas = db.pessoas || [{ id: 'p1', nome: 'Você' }];
          normMei(db);
          db.regras = db.regras || {};
          db.importacoes = db.importacoes || [];
          db.impMap = db.impMap || {};
          ensureCats(db);
          HIDE = !!db.prefs.oculto;
          applyTheme();
          save();
          render();
          toast('Backup restaurado');
        } catch (x) {
          toast('Arquivo de backup inválido');
        }
      };
      r.readAsText(f);
    }
  });
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (db.prefs.pin && hiddenAt && Date.now() - hiddenAt > 60000 && !$('#lock')) showLock();
  });
  MORE.push([
    70,
    'goto',
    'data-to="seg"',
    'reset',
    'Segurança e privacidade',
    'PIN, backup, LGPD e consentimentos'
  ]);

