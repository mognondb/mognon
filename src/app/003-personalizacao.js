  /* ---------- Personalização ---------- */
  const WIDGETS = [
    { id: 'saldo', nome: 'Saldo total' },
    { id: 'foco', nome: 'Seu foco agora: o que merece atenção' },
    { id: 'alertas', nome: 'Alertas e avisos' },
    { id: 'projecao', nome: 'Saldo projetado e quanto posso gastar' },
    { id: 'vale', nome: 'Vale alimentação / refeição' },
    { id: 'casa', nome: 'Casa: gastos compartilhados' },
    { id: 'saldos', nome: 'Saldo por conta bancária' },
    { id: 'cartoes', nome: 'Cartões: limite e faturas' },
    { id: 'resumo', nome: 'Receitas, despesas e resultado do mês' },
    { id: 'evolucao', nome: 'Evolução (receitas × despesas)' },
    { id: 'gastos', nome: 'Gastos por categoria' },
    { id: 'orcamento', nome: 'Resumo do orçamento' },
    { id: 'ultimos', nome: 'Últimos lançamentos' },
    { id: 'contas', nome: 'Próximos vencimentos' },
    { id: 'metas', nome: 'Progresso das metas' },
    { id: 'saude', nome: 'Saúde financeira' },
    { id: 'patrimonio', nome: 'Patrimônio líquido' },
    { id: 'mei', nome: 'Meu MEI: faturamento e DAS (Pro)' },
    { id: 'cm', nome: 'CM: diagnóstico e consultoria' }
  ];
  const DEF_HIDDEN = ['saldos', 'gastos', 'orcamento', 'ultimos', 'contas', 'metas', 'saude', 'patrimonio'];
  const PRESETS = [
    { id: 'juno', nome: 'Juno', p: '#0e7c86', a: '#c97a1e', bg: '#f6f5f2', h: '#10233a' },
    { id: 'oceano', nome: 'Oceano', p: '#1f4e5f', a: '#d08c3c', bg: '#f4f7f8' },
    { id: 'vinho', nome: 'Vinho', p: '#6b2d3c', a: '#b8935a', bg: '#faf6f4' },
    { id: 'violeta', nome: 'Violeta', p: '#4b3f72', a: '#d29a5c', bg: '#f7f5fa' },
    { id: 'grafite', nome: 'Grafite', p: '#2e3440', a: '#c28b4a', bg: '#f5f5f4' },
    { id: 'oliva', nome: 'Oliva (antigo)', p: '#3f4c39', a: '#b18a52', bg: '#f8f6f1' }
  ];
  const COLORS = [
    '#2b8a66',
    '#16405a',
    '#2f6f8f',
    '#6a4c93',
    '#b5838d',
    '#c0433b',
    '#c97a1e',
    '#7d5a3c',
    '#2e3440',
    '#6b7d8a'
  ];
  const themeOf = t => ({ preset: t.id || t.preset, p: t.p, a: t.a, bg: t.bg, h: t.h || null });
  function normPrefs(p) {
    p = p || {};
    const ids = WIDGETS.map(w => w.id);
    const order = (p.order || []).filter(i => ids.includes(i));
    ['vale', 'casa'].forEach(w => {
      if (!order.includes(w) && order.length) {
        const k = order.indexOf('projecao');
        order.splice(k < 0 ? order.length : k + 1, 0, w);
      }
    });
    if (order.length && !order.includes('foco')) {
      const k = order.indexOf('saldo');
      order.splice(k < 0 ? 0 : k + 1, 0, 'foco');
    }
    ids.forEach(i => {
      if (!order.includes(i)) order.push(i);
    });
    return {
      order,
      cc: p.cc || {},
      hidden: (p.hidden || DEF_HIDDEN).filter(i => ids.includes(i)),
      temaJuno: true,
      theme: {
        ...themeOf(PRESETS[0]),
        modo: 'claro',
        ...(!p.temaJuno && p.theme && p.theme.preset === 'oliva'
          ? { modo: p.theme.modo || 'claro' }
          : p.theme || {})
      },
      catColors: p.catColors || {},
      orcAberto: p.orcAberto || {},
      oculto: !!p.oculto,
      familia: false, // o antigo modo "família num só app" foi substituído pela casa compartilhada (cada pessoa com o seu app)
      pin: p.pin || null,
      ultBackup: p.ultBackup || null,
      avisos: !!p.avisos,
      orcOff: !!p.orcOff,
      alertIgn: p.alertIgn || {},
      orcx: p.orcx || {},
      txCen: p.txCen === 'mei' ? 'mei' : 'pessoal',
      contaPad: { out: (p.contaPad && p.contaPad.out) || '', in: (p.contaPad && p.contaPad.in) || '' }
    };
  }
  function applyTheme() {
    const t = db.prefs.theme,
      root = document.documentElement,
      r = root.style;
    const dark =
      t.modo === 'escuro' ||
      (t.modo === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    const v = (k, x) => r.setProperty(k, x);
    v('--gold', t.a);
    v('--hero-a', dark ? `color-mix(in srgb, ${t.h || t.p} 70%, #000000)` : t.h || t.p);
    v('--hero-b', t.h ? t.p : `color-mix(in srgb, ${t.p} 78%, #ffffff)`);
    if (dark) {
      v('--olive-dark', `color-mix(in srgb, ${t.p} 55%, #ffffff)`);
      v('--olive', `color-mix(in srgb, ${t.p} 45%, #ffffff)`);
      v('--bg', '#0d1822');
      v('--bg-alt', '#122130');
      v('--border', '#223446');
      v('--card', '#14212f');
      v('--text', '#e8eef3');
      v('--muted', '#9fb0be');
      v('--heading', '#e3eef3');
      v('--tabbg', 'rgba(13,24,34,.96)');
    } else {
      v('--olive-dark', t.p);
      v('--olive', `color-mix(in srgb, ${t.p} 78%, #ffffff)`);
      v('--bg', t.bg);
      v('--bg-alt', `color-mix(in srgb, ${t.bg} 93%, #000000)`);
      v('--border', `color-mix(in srgb, ${t.bg} 88%, #000000)`);
      v('--card', '#ffffff');
      v('--text', '#17202b');
      v('--muted', '#5b6672');
      v('--heading', t.h || t.p);
      v('--tabbg', 'rgba(255,255,255,.96)');
    }
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = dark ? '#0d1822' : t.h || t.p;
  }

