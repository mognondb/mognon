  /* ---------- Acessibilidade: linhas clicáveis viram botões navegáveis por teclado e leitor de tela ---------- */
  const A11Y_ROT = { close: 'Fechar', fab: 'Adicionar', eye: 'Mostrar ou ocultar valores', notif: 'Notificações', bell: 'Notificações', prev: 'Anterior', next: 'Próximo', mprev: 'Mês anterior', mnext: 'Próximo mês' };
  let a11yT = 0;
  const a11yPass = () => {
    a11yT = 0;
    document.querySelectorAll('[data-act]:not([data-a11y])').forEach(el => {
      el.setAttribute('data-a11y', '1');
      const tag = el.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'LABEL') {
        if (tag === 'BUTTON' && !el.getAttribute('aria-label') && !el.textContent.trim())
          el.setAttribute('aria-label', el.getAttribute('title') || A11Y_ROT[el.dataset.act] || 'Ação');
        return;
      }
      if (!el.getAttribute('role')) el.setAttribute('role', 'button');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    });
  };
  new MutationObserver(() => {
    if (!a11yT) a11yT = requestAnimationFrame(a11yPass);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      e.target.click();
    }
  });
  a11yPass();

  if (AS && REMOTE && SYNC.loggedIn()) {
    document
      .querySelector('.phone')
      .insertAdjacentHTML(
        'beforeend',
        '<div id="asload" class="lock"><p class="muted">Abrindo a conta do cliente…</p></div>'
      );
    SYNC.firstLoad()
      .then(r => {
        if (!r.remote) throw 0;
        adopt(r.remote);
        db.onboarded = true;
        $('#asload').remove();
        render();
        startSync();
      })
      .catch(() => {
        $('#asload').innerHTML =
          '<div class="obi"><p class="muted">Não foi possível abrir esta conta. Ela pode ter encerrado o compartilhamento.</p><button class="btn" data-act="sairdocli">Voltar</button></div>';
      });
  } else if (REMOTE && !SYNC.loggedIn()) authScreen();
  else {
    if (!AS) rendeInvest();
    render();
    if (!db.onboarded) obStart();
    else if (db.prefs.pin && !AS) showLock();
    if (REMOTE) startSync();
    drenaNotif();
    if (db.onboarded && !ob && !db.prefs.pin) setTimeout(avisoInstalar, 1200);
  }
})();
