  /* ---------- Atualização do app instalado (o iPhone não atualiza sozinho um site na tela de início) ---------- */
  const UPD = { novo: 0, ult: 0, adiou: 0, t: '' };
  const verDe = t => +((/cmf-v(\d+)/.exec(t || '') || [])[1] || 0);
  async function updTexto() {
    const r = await fetch('sw.js?c=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('http');
    return r.text();
  }
  /** Pergunta ao servidor qual é a versão mais nova. Devolve a versão nova (ou 0) e mostra o aviso. */
  async function updChecar(manual) {
    if (JunoNative.is || !/^https?:/.test(location.protocol)) return 0;
    if (!manual && Date.now() - UPD.ult < 60000) return UPD.novo;
    UPD.ult = Date.now();
    try {
      UPD.t = await updTexto();
      const v = verDe(UPD.t);
      UPD.novo = v > APP_V ? v : 0;
    } catch (e) {
      if (manual) throw e;
      return UPD.novo;
    }
    updAviso();
    return UPD.novo;
  }
  function updAviso(forca) {
    const antes = $('#upd');
    if (!UPD.novo) {
      if (antes) antes.remove();
      return;
    }
    // "Depois" esconde por 30 minutos; abrir o app de novo ou tocar em Mais traz o aviso de volta
    if (!forca && Date.now() - UPD.adiou < 30 * 60000) return;
    if (antes) return;
    const el = document.createElement('div');
    el.id = 'upd';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-live', 'assertive');
    el.innerHTML = `<div class="upd-in"><div class="upd-ic">${ICON.upload}</div><div class="upd-tx"><b>Nova versão do Juno disponível!</b><span>Atualize agora para ter as novidades e correções (versão ${UPD.novo}).</span></div></div><div class="upd-btns"><button class="btn" id="upd-go">Atualizar agora</button><button class="btn ghost" id="upd-later">Depois</button></div>`;
    document.body.appendChild(el);
    $('#upd-go').onclick = () => updAplicar();
    $('#upd-later').onclick = () => {
      UPD.adiou = Date.now();
      el.remove();
    };
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
  }
  /** Limpa o que ficou guardado, baixa tudo de novo do servidor e recarrega. Os seus dados não são tocados. */
  async function updAplicar() {
    const b = $('#upd-go');
    if (b) {
      b.disabled = true;
      b.textContent = 'Atualizando…';
    }
    try {
      const txt = UPD.t || (await updTexto()),
        m = /F=\[([^\]]*)\]/.exec(txt),
        files = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
      const regs = (navigator.serviceWorker && (await navigator.serviceWorker.getRegistrations())) || [];
      await Promise.all(regs.map(r => r.unregister()));
      if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
      await Promise.all([...files, 'index.html'].filter(f => f !== './').map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
    } catch (e) {}
    location.reload();
  }
  if (!JunoNative.is && /^https?:/.test(location.protocol)) {
    setTimeout(() => updChecar(), 3000);
    setInterval(() => {
      if (!document.hidden) updChecar();
    }, 15 * 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) updChecar();
    });
    window.addEventListener('online', () => updChecar());
    window.addEventListener('focus', () => updChecar());
  }
  ACT.updcheck = async () => {
    sheet(`<h3>Atualizar o app<button data-act="close">×</button></h3><p id="up-t" class="muted">Verificando se há versão nova…</p><div class="actions" id="up-a"></div>`);
    const t = $('#up-t'),
      ac = $('#up-a');
    try {
      const v = await updChecar(true);
      if (v) {
        t.innerHTML = `Há uma versão nova: <b>${v}</b>. Você está na ${APP_V}. Seus dados não são apagados.`;
        ac.innerHTML = '<button class="btn gold" id="up-go">Atualizar agora</button>';
        $('#up-go').onclick = () => updAplicar();
      } else {
        t.innerHTML = `Você já está na versão mais recente (<b>${APP_V}</b>).`;
        ac.innerHTML = '<button class="btn ghost" id="up-go">Recarregar mesmo assim</button>';
        $('#up-go').onclick = () => updAplicar();
      }
    } catch (e) {
      t.innerHTML = '<span class="neg">Não consegui verificar agora. Confira a conexão e tente de novo.</span>';
    }
  };
  MORE.push([
    1,
    'updcheck',
    '',
    'upload',
    'Atualizar o app',
    () => (UPD.novo ? `<b style="color:var(--gold)">Nova versão ${UPD.novo} disponível</b> · toque para atualizar` : `Versão ${APP_V} · toque para verificar atualizações`),
    () => !JunoNative.is
  ]);

