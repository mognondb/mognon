  /* ---------- Menu "Mais" ---------- */
  const SUBS = {},
    MORE = [];
  /** Grupos do menu "Mais": cada entrada cai no primeiro grupo que a reconhece (por destino ou ação). */
  const MORE_GRUPOS = [
    ['Meu dinheiro', ['rel', 'pat', 'saude', 'ir']],
    ['Dia a dia', ['ritmo', 'assin', 'saldia', 'acerto', 'lista']],
    ['Organizar', ['cats', 'regras', 'notif', 'import', 'checagem']],
    ['Casa e família', ['pessoas', 'casa']],
    ['Meu negócio', ['mei', 'biz']],
    ['Com a CM', ['cm', 'plano', 'clientes']],
    ['Aplicativo', ['conta', 'updcheck', 'seg', 'install']]
  ];
  const MORE_DEMO = ['histsim', 'reset'];
  const MORE_IC = {
    ritmo: 'cal', rel: 'chart', pat: 'wallet', saude: 'heart', ir: 'ir', assin: 'repeat', saldia: 'cal', acerto: 'swap', lista: 'cart',
    checagem: 'heart', cats: 'tag', regras: 'sliders', notif: 'bell', import: 'upload', pessoas: 'people', casa: 'home', mei: 'brief', biz: 'link',
    cm: 'chat', plano: 'star', clientes: 'people', conta: 'user', updcheck: 'refresh', seg: 'lock', install: 'phone'
  };
  const MORE_SUB = {
    rel: 'Por mês, categoria, conta e tag',
    ir: 'Rendimentos, saúde, educação e bens',
    assin: 'Cobranças mensais nos seus gastos',
    lista: 'Marque o que acabou e reponha',
    pessoas: 'Vincule outra pessoa e compartilhe'
  };
  const moreKey = m => (/data-to="(\w+)"/.exec(m[2]) || [])[1] || m[1];
  const moreBadge = k => {
    if (k === 'notif') return nPend().length || 0;
    if (k === 'updcheck') return UPD.novo ? 1 : 0;
    if (k === 'seg') return db.tx.length >= 30 && (!db.prefs.ultBackup || diffDays(db.prefs.ultBackup, TODAY) > 30) ? 1 : 0;
    if (k === 'acerto') return 0;
    return 0;
  };
  const moreRow = m => {
    const [, act, extra, icon, t, s] = m,
      k = moreKey(m),
      sub = MORE_SUB[k] || (typeof s === 'function' ? s() : s),
      b = moreBadge(k);
    return `<button class="mrow${/data-to="(pessoas|casa)"/.test(extra) ? ' iris' : /data-to="(mei|biz)"/.test(extra) ? ' neg2' : ''}" data-act="${act}" ${extra} data-q="${esc((t + ' ' + String(sub).replace(/<[^>]+>/g, '')).toLowerCase())}"><span class="ic">${ICON[MORE_IC[k]] || ICON[icon] || ICON.more}</span><span class="tx"><b>${t}${PRO_SUBS[k] && !isPro() ? ' <small class="pro">PRO</small>' : ''}</b><small>${sub}</small></span>${b ? `<span class="mbd">${b > 1 ? b : ''}</span>` : ''}<span class="go">${ICON.right}</span></button>`;
  };
  function vMore() {
    if (sub && SUBS[sub])
      return `<button class="back" data-act="back">${ICON.left} Voltar</button>${PRO_SUBS[sub] && !isPro() ? proGate(PRO_SUBS[sub]) : SUBS[sub]()}`;
    const instalado = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone || JunoNative.is,
      OCULTOS = ['saldia'].concat(instalado ? ['updcheck', 'install'] : [], db.pessoas.length < 2 ? ['acerto'] : []);
    const itens = MORE.filter(m => (!m[6] || m[6]()) && !OCULTOS.includes(moreKey(m))).sort((x, y) => x[0] - y[0]),
      usados = new Set();
    const grupos = MORE_GRUPOS.map(([nome, chaves]) => {
      const l = itens.filter(m => chaves.includes(moreKey(m)) && !usados.has(m));
      l.forEach(m => usados.add(m));
      return [nome, l];
    });
    const demo = itens.filter(m => MORE_DEMO.includes(moreKey(m)));
    demo.forEach(m => usados.add(m));
    const resto = itens.filter(m => !usados.has(m));
    if (resto.length) grupos.push(['Outros', resto]);
    const u = SYNC && SYNC.user ? SYNC.user() : null,
      nome = u && u.email ? u.email : 'Visitante',
      pro = isPro(),
      atalho = (to, ic, t) => `<button class="mtile" data-act="goto" data-to="${to}"><span>${ICON[ic]}</span>${t}</button>`;
    const perfil = `<div class="card mperfil"><div class="mav">${esc(nome.charAt(0).toUpperCase())}</div><div class="mid"><b>${esc(nome)}</b><span>${pro ? 'Plano Pro' : 'Plano gratuito'}</span></div>${pro ? '<span class="orc-pill ok">Pro</span>' : '<button class="btn sm gold" data-act="goto" data-to="plano">Conhecer o Pro</button>'}</div>`;
    const tiles = `<div class="mtiles">${atalho('import', 'upload', 'Importar extrato')}${atalho('rel', 'chart', 'Relatórios')}${meiOn() ? atalho('mei', 'brief', 'Meu MEI') : atalho('saude', 'heart', 'Saúde financeira')}</div>`;
    const busca = `<label class="txsearch mq">${ICON.search}<input id="mq" type="search" placeholder="Buscar no menu" autocomplete="off"></label>`;
    return `${perfil}${tiles}${busca}<div id="mlistas">${grupos
      .filter(([, l]) => l.length)
      .map(([nome, l]) => `<section class="mgrp"><h4>${nome}</h4><div class="mlist">${l.map(moreRow).join('')}</div></section>`)
      .join('')}</div><div class="empty" id="mvazio" hidden>Nada encontrado no menu.</div>
    <div class="mfoot"><div>Juno · versão ${APP_V}</div>${demo.length ? `<div class="mdemo">Opções de demonstração: ${demo.map(m => `<a data-act="${m[1]}" ${m[2]} role="button">${m[4]}</a>`).join(' · ')}</div>` : ''}</div>`;
  }
  MORE.push([21, 'goto', 'data-to="ritmo"', 'chart', 'Gastos diários e projeção', 'Quanto você gasta por dia e como o mês fecha']);
  MORE.push(
    [60, 'goto', 'data-to="import"', 'upload', 'Importar extrato', 'OFX, CSV ou PDF, por conta'],
    [95, 'histsim', '', 'wallet', 'Tamanho do histórico (demo)', 'Veja como o painel se adapta'],
    [99, 'reset', '', 'reset', 'Restaurar dados de exemplo', 'Apaga suas alterações neste protótipo']
  );

