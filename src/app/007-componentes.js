  /* ---------- Componentes ---------- */
  const dot = c => catIc(c, 38);
  const dotc = cor => `<i class="cd" style="background:${cor}"></i>`;
  const ini = s => esc(s.trim().slice(0, 2));
  const TIPOS = {
    corrente: 'Conta corrente',
    poupanca: 'Poupança',
    carteira: 'Carteira',
    investimento: 'Investimentos',
    beneficio: 'Vale alimentação / refeição'
  };
  const fmtDay = d => {
    const dt = new Date(d + 'T12:00:00');
    return d === TODAY ? 'Hoje' : `${DIAS[dt.getDay()]}, ${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`;
  };
  const origemOf = t => (t.cartao ? cardOf(t.cartao) : accOf(t.conta));
  const txItem = t => {
    const o = origemOf(t),
      org =
        (o ? `${dotc(o.cor)}${esc(o.nome)}` : '') + (meiOn() && empOf(t) && tab !== 'tx' ? ' <b class="meib">MEI</b>' : ''),
      sg = t.valor > 0 ? '+' : '−';
    let av,
      sub,
      cls = '',
      act = `data-act="edit" data-id="${t.id}"`,
      extra = '';
    if (t.previsto) {
      const c = catOf(t.cat),
        atras = t.data < TODAY;
      av = `<div class="dot ghost" style="border-color:${c.cor};color:${c.cor}">${esc(c.nome.slice(0, 2))}</div>`;
      sub = `<b class="pv ${atras ? 'late' : ''}">${atras ? 'Atrasado' : t.estimado ? 'Fixa estimada' : 'Previsto'}</b>${org ? ' · ' + org : ''}`;
      act = `data-act="confirmrec" data-id="${t.id}"`;
      extra = `<button class="btn sm" data-act="confirmrec" data-id="${t.id}">${t.valor > 0 ? 'Receber' : 'Pagar'}</button>`;
    } else if (t.transf) {
      av = `<div class="dot" style="background:#6b7d8a">${ICON.swap}</div>`;
      sub = `Transferência · ${org}`;
      cls = 'muted';
    } else if (t.fatura) {
      av = `<div class="dot" style="background:#9c8f7a">${ICON.card}</div>`;
      sub = `Pagamento de fatura · ${org}`;
      cls = 'muted';
    } else if (t.invest) {
      av = `<div class="dot" style="background:#2f6f8f">${ICON.swap}</div>`;
      sub = `Aplicação · ${org}`;
      cls = 'muted';
    } else if (t.reemb) {
      av = `<div class="dot" style="background:#7d9a6b">${ICON.swap}</div>`;
      sub = `Reembolso recebido · ${org}`;
      cls = 'pos';
    } else {
      const c = catOf(t.cat);
      av = dot(c);
      sub = `${esc(c.nome)}${t.estorno ? ' · estorno' : ''} · ${org}`;
      cls = t.valor > 0 ? 'pos' : '';
    }
    if (selMode && tab === 'tx' && !t.previsto && db.tx.some(x => x.id === t.id)) {
      act = `data-act="txpick" data-id="${t.id}"`;
      av = `<div class="selbox ${selIds.has(t.id) ? 'on' : ''}"></div>` + av;
    }
    const quem = db.prefs.familia && !t.previsto ? ` · ${esc(pessoaNome(quemOf(t)))}` : '';
    const tg =
      (t.rachar > 1
        ? `<u>dividido por ${t.rachar}${racFrac(t) > 0 ? ' · aguardando reembolso' : ''}</u>`
        : '') +
      (t.parts ? '<u>dividido em categorias</u>' : '') +
      (t.conc ? '<u>quebrado</u>' : '') +
      (t.parc ? `<u>parcela ${t.parc.n}/${t.parc.m}</u>` : '') +
      (t.recq ? `<u>mensal ${t.recq === 'fixo' ? 'fixo' : 'variável'}</u>` : '') +
      (t.comp && t.comp !== t.data.slice(0, 7) ? `<u>competência ${mesAno(t.comp)}</u>` : '') +
      (t.venc ? `<u>vence ${fmtD(t.venc)}</u>` : '') +
      (t.portador
        ? `<u>adicional ${esc(((cardOf(t.cartao) || { adicionais: [] }).adicionais.find(x => x.id === t.portador) || {}).nome || '')}</u>`
        : '') +
      (t.tags || []).map(x => `<u>#${esc(x)}</u>`).join('') +
      (t.contrato ? `<u>contrato: ${esc(((db.mei.contratos || []).find(x => x.id === t.contrato) || { desc: '' }).desc)}</u>` : '') +
      (t.anexo ? `<u>${ICON.clip} comprovante</u>` : '');
    const v =
      t.rachar > 1 && t.valor < 0
        ? `<div class="val">${sg}${brl(Math.abs(t.valor))}${racFrac(t) > 0 ? `<small class="neg">a receber ${brl((Math.abs(t.valor) - minhaParte(t, Math.abs(t.valor))) * racFrac(t))}</small>` : `<small>sua parte ${brl(minhaParte(t, Math.abs(t.valor)))}</small>`}</div>`
        : `<div class="val ${cls}">${sg}${brl(Math.abs(t.valor))}</div>`;
    return `<div class="item" ${act}>${av}<div class="mid"><b>${esc(t.desc)}</b><span>${sub}${quem}</span>${tg ? `<span class="tags">${tg}</span>` : ''}</div>${v}${extra}</div>`;
  };
  /* lançamento quebrado: uma linha com o total e o fornecedor; os pedaços podem ser recolhidos */
  const qFechados = new Set();
  ACT.qtoggle = (b, d) => {
    if (qFechados.has(d.q)) qFechados.delete(d.q);
    else qFechados.add(d.q);
  };
  const itensDoDia = itens => {
    const vistos = new Set(),
      out = [];
    itens.forEach(t => {
      if (!t.conc || t.previsto) return out.push(txItem(t));
      if (vistos.has(t.conc)) return;
      vistos.add(t.conc);
      const todos = db.tx.filter(x => x.conc === t.conc && x.data === t.data),
        vis = itens.filter(x => x.conc === t.conc),
        tot = sum(todos),
        fechado = qFechados.has(t.conc),
        o = origemOf(t);
      out.push(
        `<div class="item qhead" data-act="qtoggle" data-q="${t.conc}" role="button" aria-expanded="${!fechado}"><div class="dot" style="background:#9c8f7a">${fechado ? '▸' : '▾'}</div><div class="mid"><b>${esc(t.concDesc || t.desc)}</b><span>Quebrado em ${todos.length}${o ? ' · ' + dotc(o.cor) + esc(o.nome) : ''} · ${fechado ? 'toque para ver as partes' : 'toque para recolher'}</span></div><div class="val ${tot > 0 ? 'pos' : ''}">${tot > 0 ? '+' : '−'}${brl(Math.abs(tot))}</div></div>`
      );
      if (!fechado) out.push(`<div class="qfilhos">${vis.map(txItem).join('')}</div>`);
    });
    return out.join('');
  };
  const chipsFiltro = () => {
    if (acc !== 'all' && !(acc.startsWith('a:') ? accOf(acc.slice(2)) : cardOf(acc.slice(2)))) acc = 'all';
    const fam = db.prefs.familia
      ? `<div class="chips scroll"><button class="chip ${pessoa === 'all' ? 'on' : ''}" data-act="pessoa" data-v="all">Todos</button>${db.pessoas.map(p => `<button class="chip ${pessoa === p.id ? 'on' : ''}" data-act="pessoa" data-v="${p.id}">${esc(p.nome)}</button>`).join('')}<button class="chip ${pessoa === 'comum' ? 'on' : ''}" data-act="pessoa" data-v="comum">Compartilhado</button></div>`
      : '';
    return `${fam}<div class="chips scroll"><button class="chip ${acc === 'all' ? 'on' : ''}" data-act="acc" data-v="all">Tudo</button>${db.accounts.map(a => `<button class="chip ${acc === 'a:' + a.id ? 'on' : ''}" data-act="acc" data-v="a:${a.id}">${dotc(a.cor)}${esc(a.nome)}</button>`).join('')}${db.cards.map(c => `<button class="chip ${acc === 'c:' + c.id ? 'on' : ''}" data-act="acc" data-v="c:${c.id}">${dotc(c.cor)}${esc(c.nome)}</button>`).join('')}</div>`;
  };

  /** Rosca limpa: data = [[cor, valor]], com total no centro e pequenos espaços entre as fatias. */
  function donutG(data, total, rotulo) {
    const R = 74,
      C = 2 * Math.PI * R;
    let off = 0,
      txt = brl(total).replace(/\s/g, ' ');
    const segs = data
      .filter(d => d[1] > 0)
      .map(([cor, v]) => {
        const len = (v / total) * C,
          g = len > 4 ? 1.6 : 0;
        const s = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${cor}" stroke-width="26" stroke-dasharray="${Math.max(len - g, 0.5)} ${C - Math.max(len - g, 0.5)}" stroke-dashoffset="${-off - g / 2}" transform="rotate(-90 100 100)"/>`;
        off += len;
        return s;
      })
      .join('');
    return `<svg viewBox="0 0 200 200" class="donutg" style="stroke-linecap:butt"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--bg-alt)" stroke-width="26"/>${segs}<text x="100" y="92" text-anchor="middle" style="fill:var(--muted);stroke:none;font:12px Inter">${rotulo || 'Total gasto'}</text><text x="100" y="116" text-anchor="middle" style="fill:var(--heading);stroke:none;font:600 ${txt.length > 11 ? 16 : 19}px Inter">${txt}</text></svg>`;
  }
  const kfmt = v =>
    v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',') + 'k' : String(Math.round(v));
  function donut(data, total) {
    const R = 52,
      C = 2 * Math.PI * R;
    let off = 0;
    const segs = data
      .map(([id, v]) => {
        const len = (v / total) * C;
        const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${catOf(id).cor}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
        off += len;
        return s;
      })
      .join('');
    return `<svg viewBox="0 0 140 140" width="132" height="132" style="stroke-width:20;stroke-linecap:butt;flex:none">${segs}<text x="70" y="66" text-anchor="middle" style="fill:var(--muted);stroke:none;font:11px Inter">Gastos</text><text x="70" y="84" text-anchor="middle" style="fill:var(--olive-dark);stroke:none;font:600 14px Inter">${brl(total).replace(/\s/g, ' ')}</text></svg>`;
  }
  const D1 = 864e5,
    noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12),
    isoD = d => iso(d.getFullYear(), d.getMonth(), d.getDate()),
    ddmm = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  function periodo() {
    const base = scope().filter(isFlux);
    if (!base.length) return null;
    const first = base.reduce((m, t) => (t.data < m ? t.data : m), '9999-99-99'),
      start = new Date(first + 'T12:00:00');
    const eom = new Date(ym.y, ym.m + 1, 0, 12),
      end = eom > noon(today) ? noon(today) : eom;
    const span = Math.round((end - start) / D1) + 1;
    if (span < 1) return null;
    const b = [];
    let titulo;
    if (span >= 60) {
      const meses = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1,
        n = Math.min(6, meses);
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(end.getFullYear(), end.getMonth() - i, 1),
          y = d.getFullYear(),
          m = d.getMonth();
        b.push({ label: MESES[m].slice(0, 3), de: iso(y, m, 1), ate: iso(y, m, dim(y, m)) });
      }
      titulo = `Últimos ${n} meses`;
    } else if (span >= 21) {
      const n = Math.min(4, Math.floor(span / 7));
      for (let i = n - 1; i >= 0; i--) {
        const to = new Date(end.getTime() - i * 7 * D1),
          from = new Date(to.getTime() - 6 * D1);
        b.push({ label: ddmm(from), de: isoD(from), ate: isoD(to) });
      }
      titulo = `Últimas ${n} semanas`;
    } else if (span >= 8) {
      for (let i = 1; i >= 0; i--) {
        const to = new Date(end.getTime() - i * 7 * D1),
          from = new Date(to.getTime() - 6 * D1);
        b.push({ label: i ? 'Semana anterior' : 'Últimos 7 dias', de: isoD(from), ate: isoD(to) });
      }
      titulo = 'Últimos 7 dias × semana anterior';
    } else {
      const n = Math.min(span, 7);
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(end.getTime() - i * D1);
        b.push({ label: DIAS[d.getDay()].slice(0, 3), de: isoD(d), ate: isoD(d) });
      }
      titulo = n === 1 ? 'Hoje' : `Últimos ${n} dias`;
    }
    b.forEach(x => {
      x.parcial = x.ate > isoD(end);
      const q = rd(base.filter(t => t.data >= x.de && t.data <= x.ate));
      x.r = q.r;
      x.d = q.d;
    });
    return { b, titulo, span };
  }
  function bars() {
    const P = periodo();
    if (!P) return { titulo: 'Evolução', html: '<div class="empty">Sem dados neste período.</div>' };
    const { b } = P,
      n = b.length,
      max = Math.max(...b.map(x => Math.max(x.r, x.d)), 1),
      H = 110,
      OFF = 20,
      slot = 320 / n,
      bw = Math.min(20, slot / 3),
      mediaD = b.reduce((s, x) => s + x.d, 0) / n;
    const hh = v => Math.max((v / max) * H, v > 0 ? 3 : 0);
    const svg = b
      .map((x, i) => {
        const cx = slot * (i + 0.5),
          res = x.r - x.d,
          top = OFF + H - Math.max(hh(x.r), hh(x.d)),
          op = x.parcial ? 0.55 : 1,
          sinal = res < 0 ? '−' : '+';
        return `<g data-act="barinfo" data-i="${i}" style="cursor:pointer"><rect x="${cx - slot / 2}" y="0" width="${slot}" height="${OFF + H + 24}" fill="transparent"/><text x="${cx}" y="${top - 6}" text-anchor="middle" style="fill:${res < 0 ? 'var(--red)' : 'var(--green)'};font:700 10.5px Inter;opacity:${op}">${x.r || x.d ? sinal + kfmt(Math.abs(res)) : ''}</text><rect x="${cx - bw - 1.5}" y="${OFF + H - hh(x.r)}" width="${bw}" height="${hh(x.r)}" rx="5" style="fill:var(--olive);opacity:${op}"/><rect x="${cx + 1.5}" y="${OFF + H - hh(x.d)}" width="${bw}" height="${hh(x.d)}" rx="5" style="fill:var(--gold);opacity:${op}"/><text x="${cx}" y="${OFF + H + 17}" text-anchor="middle" style="fill:${i === n - 1 ? 'var(--olive-dark)' : 'var(--muted)'};font:${i === n - 1 ? 700 : 500} 11px Inter;text-transform:capitalize">${esc(x.label)}${x.parcial ? '*' : ''}</text></g>`;
      })
      .join('');
    const ym0 = OFF + H - (mediaD / max) * H,
      linha =
        n >= 3 && mediaD > 0
          ? `<line x1="0" x2="320" y1="${ym0}" y2="${ym0}" stroke="var(--gold)" stroke-width="1" stroke-dasharray="3 4" opacity=".6"/>`
          : '';
    let delta = '';
    if (n >= 2 && b[n - 2].d > 0) {
      const pc = Math.round(((b[n - 1].d - b[n - 2].d) / b[n - 2].d) * 100);
      delta = `<span class="${pc > 0 ? 'neg' : 'pos'}">Despesas ${pc > 0 ? '+' : ''}${pc}% vs. anterior${b[n - 1].parcial ? ' (parcial)' : ''}</span>`;
    }
    const mel = b.filter(x => !x.parcial && x.r + x.d > 0).sort((p, q) => q.r - q.d - (p.r - p.d))[0];
    return {
      titulo: P.titulo,
      html: `<svg viewBox="0 0 320 ${OFF + H + 28}" width="100%" style="stroke:none">${linha}${svg}</svg>
    <div class="small muted" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:2px;align-items:center"><span><span style="color:var(--olive)">●</span> Receitas</span><span><span style="color:var(--gold)">●</span> Despesas</span>${linha ? '<span><span style="color:var(--gold)">┄</span> média</span>' : ''}</div>
    <div class="small" style="margin-top:8px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">${delta}${mel ? `<span class="muted">Melhor: <b>${esc(mel.label)}</b></span>` : ''}</div>
    <div class="small muted" style="margin-top:4px;font-size:.72rem">Sobra (+) ou falta (−) sobre cada barra. Toque para ver os valores.${b[n - 1].parcial ? ' * em andamento.' : ''}</div>`
    };
  }

