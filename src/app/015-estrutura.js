  /* ---------- Estrutura ---------- */
  function header() {
    const titles = {
      home: 'Painel',
      tx: 'Lançamentos',
      acc: det ? '' : 'Contas',
      plan: 'Planejar',
      more: sub ? '' : 'Mais'
    };
    const showM =
      tab === 'home' || tab === 'tx' || (tab === 'plan' && (planSeg === 'orc' || planSeg === 'agenda'));
    const na = tab === 'home' ? alertas().length : 0;
    const eye = `<button class="iconbtn" data-act="eye" aria-label="${HIDE ? 'Mostrar valores' : 'Ocultar valores'}">${HIDE ? ICON.eyeoff : ICON.eye}</button>`;
    $('#top').innerHTML =
      `<h2>${titles[tab]}</h2><div class="hr">${tab === 'home' ? `<button class="iconbtn" data-act="gsearch" aria-label="Buscar no app">${ICON.search}</button>` : ''}${tab === 'home' || tab === 'acc' ? eye : ''}${tab === 'home' ? `<button class="iconbtn" data-act="bell" aria-label="Alertas" style="position:relative">${ICON.bell}${na ? `<i class="nb">${na}</i>` : ''}</button>` : ''}${showM ? `<div class="month"><button data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><span>${MESES[ym.m].slice(0, 3)} ${ym.y}</span><button data-act="mnext" aria-label="Próximo mês">${ICON.right}</button></div>` : ''}</div>`;
    const T = (k, l, i) =>
      `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${ICON[i]}${l}</button>`;
    $('#fab').innerHTML = ICON.plus;
    $('#fab').style.display = tab === 'more' && sub === 'import' && imp ? 'none' : '';
    $('#tabs').innerHTML =
      T('home', 'Painel', 'home') +
      T('tx', 'Lançamentos', 'list') +
      T('acc', 'Contas', 'wallet') +
      T('plan', 'Planejar', 'pie') +
      T('more', 'Mais', 'more');
  }
  let telaAnterior = '';
  /** Acessibilidade: nomes para botões que só têm símbolo, e janela modal com papel correto. */
  const ROTULOS = {
    '×': 'Fechar',
    '⋯': 'Mais opções',
    '⌫': 'Apagar',
    '+': 'Adicionar',
    '‹': 'Anterior',
    '›': 'Próximo'
  };
  function a11y(raiz) {
    (raiz || document)
      .querySelectorAll('button:not([aria-label]), [data-act]:not([aria-label])')
      .forEach(b => {
        const t = (b.textContent || '').trim();
        if (ROTULOS[t] && !b.querySelector('svg')) b.setAttribute('aria-label', ROTULOS[t]);
        else if (!t && !b.getAttribute('title') && b.querySelector('svg') && b.dataset.act)
          b.setAttribute('aria-label', b.dataset.act);
      });
    const s = $('#sheet');
    if (s && !s.hidden) {
      s.setAttribute('role', 'dialog');
      s.setAttribute('aria-modal', 'true');
    }
  }
  let a11yPend = false;
  new MutationObserver(() => {
    if (a11yPend) return;
    a11yPend = true;
    requestAnimationFrame(() => {
      a11yPend = false;
      a11y();
    });
  }).observe(document.body, { childList: true, subtree: true });
  let skipRender = false; /* ação que já atualizou a tela no lugar (sem redesenhar tudo) */
  function render() {
    if (db.cats) rebuildCats(db.cats);
    header();
    const v = { home: vHome, tx: vTx, acc: vAcc, plan: vPlan, more: vMore }[tab]();
    const el = $('#view'),
      st = el.scrollTop,
      tela = [tab, sub, planSeg, det && det.id].join('/');
    if (el._h !== v) {
      el.innerHTML = v;
      el._h = v;
    }
    if (tela !== telaAnterior) {
      telaAnterior = tela;
      el.classList.remove('enter');
      void el.offsetWidth;
      el.classList.add('enter');
    }
    el.scrollTop = goTop ? 0 : st;
    goTop = false;
    const q = $('#q');
    if (q)
      q.oninput = e => {
        busca = e.target.value;
        /* espera a pessoa parar de digitar um instante e troca só a lista: o campo não é recriado, então o teclado e o cursor ficam quietos */
        clearTimeout(buscaT);
        buscaT = setTimeout(() => {
          const vw = $('#view'),
            hd = vw && vw.querySelector('.txhead');
          if (tab !== 'tx' || sub || !hd) return render();
          const tmp = document.createElement('div');
          tmp.innerHTML = vTx();
          const nh = tmp.querySelector('.txhead');
          if (!nh) return render();
          while (hd.nextSibling) hd.nextSibling.remove();
          while (nh.nextSibling) vw.appendChild(nh.nextSibling);
          vw._h = null;
        }, 140);
      };
    fitCars();
    setTimeout(fitCars, 350);
    const mq = $('#mq');
    if (mq)
      mq.oninput = e => {
        const t = e.target.value.trim().toLowerCase();
        let n = 0;
        document.querySelectorAll('#mlistas .mrow').forEach(r => {
          const ok = !t || r.dataset.q.includes(t);
          r.hidden = !ok;
          if (ok) n++;
        });
        document.querySelectorAll('#mlistas .mgrp').forEach(g => (g.hidden = !g.querySelector('.mrow:not([hidden])')));
        $('#mvazio').hidden = n > 0;
      };
    impBind();
    if (sub === 'conta' && $('#aparelhos') && REMOTE) loadAparelhos();
  }

