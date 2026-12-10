  /* ---------- Teto de gastos: quanto cortar, onde e em quantos meses ---------- */
  /** o que já está comprometido no mês por categoria: contas fixas, parcelas de dívida, de cartão e de compras parceladas */
  const ehFixo = t => !!(t.rec || t.divida || t.parc || t.recq || (t.parcela && t.n > 1 && !t.sintetico));
  let _fxm = { v: -1, m: {} };
  function fixoMes(key) {
    if (_fxm.v !== ver) _fxm = { v: ver, m: {} };
    if (_fxm.m[key]) return _fxm.m[key];
    const o = {};
    allTx().forEach(t => {
      if (!isFlux(t) || t.valor >= 0 || t.data.slice(0, 7) !== key) return;
      if (!ehFixo(t)) return;
      const g = gastosPorCat([t]);
      Object.keys(g).forEach(c => (o[c] = (o[c] || 0) + g[c]));
    });
    const cm = comprometidoMes(key);
    Object.keys(cm).forEach(c => (o[c] = (o[c] || 0) + cm[c]));
    return (_fxm.m[key] = o);
  }
  function tetoPlano(T, N, trava) {
    const c0 = curKey(),
      fd = firstDate().slice(0, 7),
      hist = [1, 2, 3].map(k => keyAdd(c0, -k)).filter(k => k >= fd),
      mesesBase = hist.length ? hist : [c0],
      fx = [];
    for (let k = 0; k < N; k++) fx.push(fixoMes(keyAdd(c0, k)));
    const fx0 = fixoMes(c0);
    const rows = catsAtivas('out')
      .filter(c => !c.mei)
      .map(c => {
        const avg = mesesBase.reduce((s, k) => s + (gastoMes(k)[c.id] || 0), 0) / mesesBase.length,
          f0 = fx0[c.id] || 0,
          vari = Math.max(0, avg - f0),
          des = !NEC.includes(c.g || grupoBase(c.id));
        return {
          c,
          avg,
          f0,
          vari,
          des,
          trava: !!trava[c.id],
          cap: trava[c.id] ? 0 : vari * (des ? 0.8 : 0.25),
          corte: 0
        };
      })
      .filter(r => r.avg > 0 || r.f0 > 0);
    const fimN = k => rows.reduce((s, r) => s + (fx[N - 1][r.c.id] || 0) + r.vari, 0);
    const base0 = rows.reduce((s, r) => s + r.f0 + r.vari, 0),
      baseFim = fimN(),
      D = baseFim - T;
    let falta = Math.max(0, D);
    [true, false].forEach(des => {
      const g = rows.filter(r => r.des === des && r.cap > 0),
        capT = g.reduce((s, r) => s + r.cap, 0);
      if (!g.length || falta <= 0) return;
      const t = Math.min(falta, capT);
      g.forEach(r => (r.corte = Math.min(r.cap, Math.ceil(((r.cap / capT) * t) / 10) * 10)));
      falta -= g.reduce((s, r) => s + r.corte, 0);
    });
    rows.forEach(r => (r.corte = Math.min(r.corte, r.cap)));
    const meses = [];
    for (let k = 0; k < N; k++) {
      const key = keyAdd(c0, k),
        pl = {};
      rows.forEach(
        r => (pl[r.c.id] = Math.round((fx[k][r.c.id] || 0) + r.vari - r.corte * Math.min(1, (k + 1) / N)))
      );
      meses.push({ key, pl, total: Object.values(pl).reduce((s, v) => s + v, 0) });
    }
    const cortado = rows.reduce((s, r) => s + r.corte, 0);
    return {
      rows,
      meses,
      base0,
      baseFim,
      D,
      falta: Math.max(0, D - cortado),
      minimo: baseFim - rows.reduce((s, r) => s + r.cap, 0),
      fx0: Object.values(fx0).reduce((s, v) => s + v, 0),
      fxFim: Object.values(fx[N - 1]).reduce((s, v) => s + v, 0)
    };
  }
  function tetoSheet() {
    const x = orcx(),
      tt = (x.teto = x.teto || { v: 0, n: 3, trava: {} });
    tt.trava = tt.trava || {};
    sheet(`<h3>Teto de gastos<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">Diga quanto quer gastar por mês. O app mostra onde cortar, respeitando parcelas e contas fixas, e distribui o corte mês a mês.</p>
    <div class="field"><label>Teto de gastos por mês</label><input class="amount" id="tt-v" inputmode="decimal" placeholder="0,00" value="${tt.v ? String(tt.v).replace('.', ',') : ''}"></div>
    <div class="field"><label>Chegar ao teto em</label><div class="chips" id="tt-n" style="flex-wrap:wrap;gap:6px">${[1, 2, 3, 4, 6].map(n => `<button type="button" class="chip ${tt.n === n ? 'on' : ''}" data-n="${n}">${n === 1 ? 'Este mês' : n + ' meses'}</button>`).join('')}</div></div>
    <div id="tt-res"></div>`);
    calcPlugAll($('#sheet'));
    const res = () => {
      const T = num($('#tt-v').value),
        box = $('#tt-res');
      if (!(T > 0)) {
        box.innerHTML = '<div class="empty">Informe o teto para ver o plano.</div>';
        return;
      }
      const p = tetoPlano(T, tt.n, tt.trava),
        cortes = p.rows.filter(r => r.corte > 0).sort((a, b) => b.corte - a.corte),
        travadas = p.rows.filter(r => r.trava || r.cap > 0).sort((a, b) => b.vari - a.vari),
        mn = k => MESES[+k.slice(5) - 1].slice(0, 3);
      const topo =
        p.D <= 0
          ? `<div class="card"><b class="pos">Seu gasto já cabe no teto.</b><div class="small muted" style="margin-top:4px">Média de ${brl(p.base0)} por mês hoje, ${brl(p.baseFim)} ${tt.n > 1 ? `em ${mn(p.meses[tt.n - 1].key)}` : 'neste mês'} com o fim de parcelas e contas.</div></div>`
          : `<div class="card"><div class="small muted">Gasto mensal hoje (média de 3 meses)</div><div class="numbig">${brl(p.base0)}</div><div class="small" style="margin-top:6px">Para chegar a <b>${brl(T)}</b>, o corte final é de <b class="neg">${brl(p.D)}</b> por mês.</div>${p.fx0 > 0 ? `<div class="small muted" style="margin-top:6px">Já comprometido em parcelas e contas fixas: ${brl(p.fx0)} neste mês${p.fxFim < p.fx0 ? `, caindo para ${brl(p.fxFim)} em ${mn(p.meses[tt.n - 1].key)}` : ''}. Isso não dá para cortar agora.</div>` : ''}${p.falta > 0.5 ? `<div class="small neg" style="margin-top:6px"><b>Mesmo cortando o máximo recomendado, faltam ${brl(p.falta)}.</b> O menor teto possível em ${tt.n} ${tt.n === 1 ? 'mês' : 'meses'} é cerca de ${brl(p.minimo)}. Tente mais meses ou libere categorias travadas.</div>` : ''}</div>`;
      const linhaCat = r =>
        `<div class="orc-r"><div class="orc-t"><span class="orc-n">${catIc(catOf(r.c.id), 26)}${esc(r.c.nome)}</span><em class="${r.corte > 0 ? 'neg' : 'muted'}">${r.corte > 0 ? '−' + brl(r.corte) : r.trava ? 'travada' : 'sem corte'}</em></div><div class="small muted">${p.meses.map(m => brl(m.pl[r.c.id])).join(' → ')}${r.f0 > 0 ? ` · ${brl(r.f0)} fixos/parcelas` : ''}</div><label class="small" style="display:flex;gap:6px;align-items:center;margin-top:4px"><input type="checkbox" data-ttlock="${r.c.id}" ${r.trava ? 'checked' : ''}> Não mexer nesta categoria</label></div>`;
      box.innerHTML = `${topo}
      ${cortes.length ? `<h4 style="margin:12px 0 6px">Onde cortar</h4><p class="small muted" style="margin:0 0 6px">Os valores mostram o gasto planejado em cada mês, começando por ${mn(p.meses[0].key)}. O corte é gradual e vai até ${tt.n === 1 ? 'o fim deste mês' : mn(p.meses[tt.n - 1].key)}.</p>${cortes.map(linhaCat).join('')}` : ''}
      ${p.meses.length > 1 ? `<h4 style="margin:12px 0 6px">Mês a mês</h4>${p.meses.map(m => `<div class="mini" style="grid-template-columns:70px 1fr auto"><span>${mn(m.key)}</span><div class="bar"><i class="${m.total > T * 1.001 ? 'warn' : ''}" style="width:${Math.min(100, (m.total / Math.max(p.base0, T)) * 100)}%"></i></div><em class="${m.total > T * 1.001 ? 'neg' : 'pos'}">${brl(m.total)}</em></div>`).join('')}<div class="small muted">Teto: ${brl(T)}</div>` : ''}
      ${
        p.rows.some(r => r.cap > 0 && r.corte === 0) && p.D > 0
          ? `<details style="margin-top:10px"><summary class="small">Categorias que ficaram de fora do corte</summary>${p.rows
              .filter(r => r.corte === 0 && r.avg > 0)
              .map(linhaCat)
              .join('')}</details>`
          : ''
      }
      ${cortes.length ? `<div class="actions" style="margin-top:12px"><button class="btn" id="tt-ap">Aplicar como limites do orçamento</button></div><p class="small muted" style="margin:6px 0 0">Cria um limite para cada mês do plano e mantém o último como limite padrão.</p>` : ''}`;
      box.querySelectorAll('[data-ttlock]').forEach(
        c =>
          (c.onchange = () => {
            if (c.checked) tt.trava[c.dataset.ttlock] = true;
            else delete tt.trava[c.dataset.ttlock];
            save();
            res();
          })
      );
      const ap = $('#tt-ap');
      if (ap)
        ap.onclick = () => {
          p.meses.forEach(m => {
            const o = (x.mes = x.mes || {});
            const d = (o[m.key] = o[m.key] || {});
            cortes.forEach(r => (d[r.c.id] = Math.ceil(m.pl[r.c.id] / 10) * 10));
          });
          const ult = p.meses[p.meses.length - 1];
          cortes.forEach(r => (db.budgets[r.c.id] = Math.ceil(ult.pl[r.c.id] / 10) * 10));
          db.prefs.orcOff = false;
          save();
          closeSheet();
          render();
          toast(`Plano aplicado em ${cortes.length} categoria${cortes.length > 1 ? 's' : ''}`);
        };
    };
    $('#tt-v').oninput = () => {
      tt.v = num($('#tt-v').value) || 0;
      res();
    };
    $('#tt-v').onchange = () => save();
    $('#tt-n').onclick = e => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      tt.n = +b.dataset.n;
      save();
      document.querySelectorAll('#tt-n .chip').forEach(c => c.classList.toggle('on', c === b));
      res();
    };
    res();
  }
  ACT.orcteto = () =>
    isPro()
      ? tetoSheet()
      : proSheet(
          'Teto de gastos',
          'Defina quanto quer gastar por mês e veja onde cortar, respeitando parcelas e contas fixas, com o corte distribuído mês a mês. ' +
            PRO_ORC
        );
  function vBud() {
    if (!orcOn())
      return `<div class="card orc-vazio"><h3>Orçamento desligado</h3><p class="small muted" style="margin:4px 0 12px">Sem orçamento por enquanto: nenhum alerta de limite aparece e o painel não mostra esse card. ${Object.keys(db.budgets).length ? 'Os limites que você já definiu ficam guardados.' : 'Quando quiser, é só ligar e definir os limites.'}</p><div class="actions"><button class="btn" data-act="orcon">Ligar orçamento</button></div></div>`;
    const an = orcAnalise(ym.y, ym.m),
      pro = an.pro,
      outs = catsAtivas('out'),
      gp = gastoMes(an.key),
      LM = {};
    an.rows.forEach(r => (LM[r.c.id] = r));
    const rows = an.rows,
      lim = rows.reduce((s, r) => s + r.L, 0),
      gas = rows.reduce((s, r) => s + r.g, 0),
      cmp = rows.reduce((s, r) => s + r.cmp, 0),
      fxTot = rows.reduce((s, r) => s + r.fx, 0),
      fut = an.fut,
      esperado = rows.reduce((s, r) => s + r.esp, 0),
      p = lim ? Math.min(100, (gas / lim) * 100) : 0,
      pcm = lim ? Math.max(0, Math.min(100 - p, (cmp / lim) * 100)) : 0,
      { cur, dia, diasMes } = an,
      resta = lim - gas,
      livre = lim - gas - cmp,
      estourou = rows.length > 0 && gas > lim,
      acima = pro && cur && !estourou && gas > esperado * 1.1 && gas > 0,
      risco = rows.filter(r => r.pr && r.pr.estoura),
      pill = estourou
        ? ['over', 'Estourou']
        : acima
          ? ['warn', 'Acima do ritmo']
          : risco.length
            ? ['warn', 'Pode estourar']
            : ['ok', pro && cur ? 'No ritmo' : 'Dentro do limite'],
      porDia = pro && cur && livre > 0 ? livre / (diasMes - dia + 1) : 0;
    const topo = rows.length
      ? plHero(
          estourou ? 'Passou do orçamento' : 'Restam no orçamento',
          brl(Math.abs(resta)),
          estourou
            ? `Você gastou ${brl(gas)} de ${brl(lim)} em ${rows.length} categoria${rows.length > 1 ? 's' : ''}.`
            : porDia
              ? `Dá para gastar cerca de <b>${brl(porDia)}</b> por dia até o fim do mês${cmp > 0 ? `, já descontando ${brl(cmp)} a vencer` : ''}.`
              : `Gasto de ${brl(gas)} em ${brl(lim)} de limite${fxTot > 0 ? `, ${Math.round((fxTot / lim) * 100)}% já comprometido em parcelas e contas fixas` : ''}.`,
          estourou ? 'over' : acima || risco.length ? 'warn' : 'ok',
          `<div class="plbar ${pcm ? 'stk' : ''}"><i style="width:${p}%"></i>${pcm ? `<i class="cm" style="width:${pcm}%"></i>` : ''}${pro && cur && !estourou ? `<b class="orc-tick" style="left:${Math.min(100, (esperado / lim) * 100)}%" title="Onde você deveria estar hoje"></b>` : ''}</div><div class="plh-f"><span>${pill[1]}</span><span>${Math.round(p)}% de ${brl(lim)}</span></div>`
        )
      : `<div class="card orc-vazio"><h3>Monte seu orçamento</h3><p class="small muted" style="margin:4px 0 12px">Defina um teto mensal para as categorias em que você quer controlar os gastos. Toque em uma categoria para colocar o limite.</p><div class="actions" style="flex-direction:column;gap:8px"><button class="btn" data-act="sugorc">Sugerir com base no meu histórico${pro ? '' : ' <small class="pro">PRO</small>'}</button><button class="btn ghost" data-act="orcoff">Não vou usar orçamento agora</button></div></div>`;
    const crit = rows
      .map(r => ({ r, pc: r.L ? (r.g / r.L) * 100 : 0 }))
      .filter(x => x.pc > 85 || (x.r.pr && x.r.pr.estoura))
      .sort((x, y) => y.pc - x.pc)
      .slice(0, 3);
    const alerta = crit.length
      ? `<div class="acalerts">${crit
          .map(({ r, pc }) => {
            const est = r.g > r.L,
              prev = !est && r.pr && r.pr.estoura;
            return `<div class="acal ${est ? 'bad' : 'warn'}" data-act="catdet" data-id="${r.c.id}" role="button"><i></i><span><b>${esc(r.c.nome)}</b> ${est ? `passou ${brl(r.g - r.L)} do limite` : prev ? `deve fechar em ${brl(r.pr.projFim)}, acima do limite de ${brl(r.L)}` : `já usou ${Math.round(pc)}% do limite`}</span><em>Ver ›</em></div>`;
          })
          .join('')}</div>`
      : '';
    const grupos = [];
    outs.forEach(c => {
      const g = c.g || grupoBase(c.id);
      let o = grupos.find(x => x.g === g);
      if (!o) grupos.push((o = { g, cats: [] }));
      o.cats.push(c);
    });
    const riscoG = o => {
      const cl = o.cats.filter(c => LM[c.id]),
        L = cl.reduce((x, c) => x + LM[c.id].L, 0);
      return L ? cl.reduce((x, c) => x + LM[c.id].g, 0) / L : -1;
    };
    grupos.sort((x, y) => riscoG(y) - riscoG(x));
    const total = outs.length;
    /** barra da categoria: com parcelas/contas fixas, separa o fixo já pago, o variável gasto e o fixo a vencer */
    const barraCat = (r, est, cls, pc) => {
      if (!(r.fx > 0)) return `<div class="bar thin"><i class="${cls}" style="width:${Math.min(100, pc)}%"></i></div>`;
      const vv = Math.max(0, r.g - r.fp),
        esc2 = Math.max(r.L, r.g + r.ap),
        w = x => `${Math.min(100, (x / esc2) * 100).toFixed(2)}%`;
      return `<div class="bar thin stk" title="Fixas e parcelas, gasto variável e o que ainda vai vencer"><i class="fixo" style="width:${w(r.fp)}"></i><i class="${est ? 'over' : cls}" style="width:${w(vv)}"></i>${r.ap > 0 ? `<i class="cm" style="width:${w(r.ap)}"></i>` : ''}</div>`;
    };
    const linhaCat = c => {
      const r = LM[c.id],
        v = r.g,
        L = r.L,
        cc = catOf(c.id),
        pc = (v / L) * 100,
        est = v > L,
        cls = est ? 'over' : pc > 85 ? 'warn' : '',
        prev = r.pr && r.pr.estoura;
      return `<div class="orc-r" data-act="catdet" data-id="${c.id}"><div class="orc-t"><span class="orc-n">${catIc(cc, 26)}${esc(c.nome)}</span><em class="${est ? 'neg' : v ? '' : 'muted'}">${brl(v)} <small>/ ${brl(L)}</small></em></div>${barraCat(r, est, cls, pc)}<div class="orc-s ${est || prev ? 'neg' : ''}">${r.fx > 0 ? `<span class="orc-badge" title="Parcelas e contas fixas deste mês">${brl(r.fx)} comprometido</span> ` : ''}${est ? `Passou ${brl(v - L)}` : prev ? `Previsão de fechar em ${brl(r.pr.projFim)}` : `Restam ${brl(L - v)}`}${r.cmp > 0 && !est && an.cur ? ` <span class="muted">· ${brl(r.cmp)} a vencer</span>` : ''}${r.fx > 0 ? ' <span class="muted">· toque para ver as parcelas</span>' : ''}${r.carry > 0 ? ` <span class="muted">· inclui ${brl(r.carry)} de sobra</span>` : ''}</div></div>`;
    };
    const bloco = o => {
      const aberto = grupoAberto(o.g, total),
        cl = o.cats.filter(c => LM[c.id]),
        sl = o.cats.filter(c => !LM[c.id]);
      const L = cl.reduce((s, c) => s + LM[c.id].L, 0),
        Gl = cl.reduce((s, c) => s + LM[c.id].g, 0),
        G = o.cats.reduce((s, c) => s + (gp[c.id] || 0), 0),
        pc = L ? (Gl / L) * 100 : 0,
        estoura = cl.some(c => LM[c.id].g > LM[c.id].L);
      const cor = catOf(o.cats[0].id).cor;
      return `<div class="orcg ${aberto ? 'open' : ''}"><div class="orcg-h" data-act="orcgrp" data-g="${esc(o.g)}" role="button" aria-expanded="${aberto}">${GRUPO_IC[o.g] ? grpIc(o.g, cor, 36) : catIc(catOf(o.cats[0].id), 36)}<div class="mid"><b>${esc(o.g)}</b><span class="small muted">${o.cats.length} categoria${o.cats.length > 1 ? 's' : ''}${estoura ? ' · <b class="neg">acima do limite</b>' : ''}</span></div><div class="val"><b class="${estoura ? 'neg' : ''}">${brl(G)}</b>${L ? `<span class="small muted">de ${brl(L)} · ${Math.round(pc)}%</span>` : ''}</div><span class="chev">›</span></div>
      ${L ? `<div class="bar orcg-bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div>` : ''}
      <div class="orcg-b">${cl.map(linhaCat).join('')}${sl.length ? `<div class="orc-sem"><span class="small muted">Sem limite</span>${sl.map(c => `<button class="chipb" data-act="limit" data-id="${c.id}">${esc(c.nome)}${gp[c.id] || 0 ? ` · ${brl(gp[c.id])}` : ''}</button>`).join('')}</div>` : ''}</div></div>`;
    };
    const ferr = (act, t, s) =>
      `<button class="sugbar solid" data-act="${act}"><span class="ic">${ICON.sliders}</span><span><b>${t}</b><small>${s}</small></span><span class="go">${ICON.right}</span></button>`;
    const proBloco = pro
      ? `<h4 class="orc-sec">Planejamento avançado</h4>${orcx().renda > 0 ? cardRenda(an) : ferr('orcrenda', 'Orçamento pela renda', 'Compare seus limites com a regra 50-30-20')}${pj().length ? cardProj() : ferr('projnew', 'Projetos com teto', 'Reforma, viagem, festa: um teto para cada tag')}${ferr('orcfech', 'Fechamento do mês', 'O que passou, o que sobrou e o ajuste do mês seguinte')}${ferr('orchist', 'Histórico e tendência', 'Seis meses de orçamento contra gasto')}`
      : `<div class="card cm" style="margin-top:18px"><h3>Orçamento avançado <small class="pro">PRO</small></h3><ul class="small" style="padding-left:18px;line-height:1.7;margin:6px 0 10px"><li>Ritmo do mês pelo seu padrão de gastos e previsão de estouro</li><li>Quanto está livre depois das contas a vencer</li><li>Limites por mês, sobra acumulada e mover limite entre categorias</li><li>Teto de gastos com plano de corte, orçamento pela renda, projetos, fechamento e histórico</li></ul><button class="btn gold" data-act="proplano">Conhecer o plano Pro</button></div>`;
    const fixoPago = rows.reduce((t, r) => t + r.fp, 0),
      aVencer = rows.reduce((t, r) => t + r.ap, 0),
      varGasto = rows.reduce((t, r) => t + Math.max(0, r.g - r.fp), 0),
      livreVar = lim - gas - aVencer,
      escP = Math.max(lim, gas + aVencer),
      wp = x => `${Math.max(0, Math.min(100, (x / (escP || 1)) * 100)).toFixed(2)}%`,
      painel =
        rows.length && fixoPago + aVencer > 0
          ? `<div class="card orc-pn"><h4 style="margin:0 0 8px">Para onde vai o orçamento</h4>
      <div class="bar stk" style="height:12px"><i class="fixo" style="width:${wp(fixoPago)}"></i><i class="${estourou ? 'over' : ''}" style="width:${wp(varGasto)}"></i>${aVencer > 0 ? `<i class="cm" style="width:${wp(aVencer)}"></i>` : ''}</div>
      <div class="orc-lgd">
        <div><span class="orc-lg fixo"></span>Fixas e parcelas já pagas<b>${brl(fixoPago)}</b></div>
        <div><span class="orc-lg vari"></span>Gasto variável<b>${brl(varGasto)}</b></div>
        ${aVencer > 0 ? `<div><span class="orc-lg cm"></span>Fixas e parcelas a vencer<b>${brl(aVencer)}</b></div>` : ''}
        <div class="orc-lgl"><span class="orc-lg liv"></span>${livreVar >= 0 ? 'Livre para gastar' : 'Acima do limite'}<b class="${livreVar < 0 ? 'neg' : ''}">${brl(Math.abs(livreVar))}</b></div>
      </div>
      <div class="small muted" style="margin-top:8px">As fixas e parcelas somam <b>${brl(fixoPago + aVencer)}</b>${lim ? `, ${Math.round(((fixoPago + aVencer) / lim) * 100)}% do orçamento de ${brl(lim)}` : ''}.${livreVar < 0 && fixoPago + aVencer > lim ? ' Só elas já passam do limite: vale rever os limites ou essas contas.' : ''}</div></div>`
          : '';
    return `${topo}${painel}${alerta}
    <div class="orc-ferr"><button class="chipb" data-act="orcteto">Teto de gastos${pro ? '' : ' <small class="pro">PRO</small>'}</button><button class="chipb" data-act="sugorc">Sugerir orçamento${pro ? '' : ' <small class="pro">PRO</small>'}</button></div>
    ${grupos.length > 1 ? `<div class="orc-exp"><span>${grupos.length} grupos</span><span><a data-act="orcall" data-v="1" role="button">Expandir tudo</a> · <a data-act="orcall" data-v="0" role="button">Recolher tudo</a></span></div>` : ''}
    ${grupos.map(bloco).join('') || '<div class="empty">Nenhuma categoria de despesa ativa.</div>'}
    <div class="actions orc-acts"><button class="btn ghost" data-act="goto" data-to="cats">Escolher categorias</button><button class="btn" data-act="catnew" data-t="out">+ Nova categoria</button></div>
    ${orcPesCard()}
    ${proBloco}
    <button class="btn ghost sm" data-act="orcoff" style="width:100%;margin-top:10px">Desligar orçamento (não vou usar agora)</button>
    <button class="btn ghost sm danger" data-act="orcapagar" style="width:100%;margin-top:8px">Apagar orçamento e refazer do zero</button>`;
  }

