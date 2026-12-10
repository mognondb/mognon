  /* ---------- Parcelado / recorrente (usado no lançamento normal e na quebra) ---------- */
  const RC0 = () => ({ parc: false, pn: '', pm: '', rep: false, fixo: true, dia: '' });
  const rcDeTx = t => {
    const c = RC0();
    if (t.parc) {
      c.parc = true;
      c.pn = t.parc.n;
      c.pm = t.parc.m;
    }
    if (t.recq) {
      c.rep = true;
      c.fixo = t.recq === 'fixo';
    }
    const src =
      (t.divida && db.dividas.find(d => d.id === t.divida)) || (t.rec && db.recorr.find(r => r.id === t.rec));
    if (src && src.dia) c.dia = src.dia;
    return c;
  };
  const rcDica = (c, v) =>
    c.parc
      ? +c.pm > +c.pn && +c.pn >= 1
        ? `As ${+c.pm - +c.pn} parcelas restantes (${+c.pn + 1}/${+c.pm} a ${+c.pm}/${+c.pm}) serão lançadas como pagamentos futuros de ${brl(v || 0)}, mês a mês.`
        : +c.pm && +c.pm === +c.pn
          ? 'Última parcela: não há parcelas futuras.'
          : 'Informe a parcela atual e o total.'
      : c.rep
        ? c.fixo
          ? 'Os próximos meses ficam previstos com este mesmo valor.'
          : 'Os próximos meses ficam previstos com este valor como estimativa; ao pagar, você informa o valor real.'
        : '';
  function rcHtml(p, c, out, dataIso, v) {
    const dia = +c.dia || parseISO(dataIso || TODAY).d,
      tem = c.parc || c.rep;
    return `<div class="rcbox">${out ? `<label class="chk"><input type="checkbox" id="${p}-parc" ${c.parc ? 'checked' : ''}> Parcelado (este valor é uma parcela)</label>` : ''}
    ${c.parc ? `<div class="two"><div class="field"><label>Parcela atual</label><input id="${p}-n" type="number" min="1" inputmode="numeric" value="${esc(c.pn)}" placeholder="4"></div><div class="field"><label>Total de parcelas</label><input id="${p}-t" type="number" min="1" inputmode="numeric" value="${esc(c.pm)}" placeholder="16"></div></div>` : `<label class="chk"><input type="checkbox" id="${p}-rep" ${c.rep ? 'checked' : ''}> Repete todo mês</label>${c.rep ? `<label class="chk"><input type="checkbox" id="${p}-fixo" ${c.fixo ? 'checked' : ''}> Valor fixo (o mesmo todo mês)</label>` : ''}`}
    ${
      tem
        ? `<div class="field"><label>Dia do vencimento nos meses seguintes</label><select id="${p}-dia">${opts(
            Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
            dia
          )}</select></div>`
        : ''
    }
    <div class="small muted" id="${p}-h">${rcDica(c, v)}</div></div>`;
  }
  function rcLer(p, c) {
    const g = id => $('#' + p + '-' + id),
      ck = id => {
        const e = g(id);
        return e ? e.checked : undefined;
      };
    if (g('parc')) c.parc = g('parc').checked;
    if (g('rep')) c.rep = g('rep').checked;
    else if (c.parc) c.rep = false;
    if (g('fixo')) c.fixo = g('fixo').checked;
    if (g('n')) c.pn = g('n').value;
    if (g('t')) c.pm = g('t').value;
    if (g('dia')) c.dia = +g('dia').value;
    return c;
  }
  /** redraw: refaz a tela quando uma caixa muda; dica: atualiza só o texto de ajuda. */
  function rcBind(p, c, redraw, valor) {
    ['parc', 'rep'].forEach(k => {
      const e = $('#' + p + '-' + k);
      if (e)
        e.onchange = () => {
          rcLer(p, c);
          if (k === 'rep' && c.rep && !c.fixo && !c._tocou) c.fixo = true;
          redraw();
        };
    });
    const fx = $('#' + p + '-fixo');
    if (fx)
      fx.onchange = () => {
        c._tocou = true;
        rcLer(p, c);
        const h = $('#' + p + '-h');
        if (h) h.textContent = rcDica(c, valor());
      };
    ['n', 't'].forEach(k => {
      const e = $('#' + p + '-' + k);
      if (e)
        e.oninput = () => {
          rcLer(p, c);
          const h = $('#' + p + '-h');
          if (h) h.textContent = rcDica(c, valor());
        };
    });
    const d = $('#' + p + '-dia');
    if (d) d.onchange = () => rcLer(p, c);
  }
  const rcErro = c =>
    c.parc && !(+c.pn >= 1 && +c.pm >= +c.pn && +c.pm <= 480)
      ? 'Parcelamento: informe a parcela atual e o total (atual não pode passar do total)'
      : null;
  /** Cria a dívida (parcelamento) ou a recorrência pedida e devolve os campos a gravar no lançamento. */
  function rcCriar(c, o) {
    const f = {};
    let futuras = 0;
    const venc = o.venc || o.data,
      dia = +c.dia || parseISO(venc).d,
      n = +c.pn,
      m = +c.pm,
      uid = Date.now().toString(36) + (o.i || 0);
    if (c.parc) {
      f.parc = { n, m };
      if (m > n) {
        const dv = {
          id: 'dq' + uid,
          nome: o.desc,
          tipo: 'Outra',
          credor: '—',
          parcelas: m,
          valorParcela: o.v,
          taxa: 0,
          dia,
          conta: o.conta,
          pagasAntes: n - 1,
          cat: o.cat,
          origem: o.origem
        };
        db.dividas.push(dv);
        f.divida = dv.id;
        f.recMes = venc.slice(0, 7);
        futuras = m - n;
      }
    } else if (c.rep) {
      const rc = {
        id: 'rq' + uid,
        nome: o.desc,
        tipo: o.tipo,
        valor: o.v,
        dia,
        cat: o.cat,
        conta: o.conta,
        inicio: o.comp || venc.slice(0, 7),
        fim: null,
        variavel: !c.fixo,
        origem: o.origem
      };
      db.recorr.push(rc);
      f.rec = rc.id;
      f.recMes = rc.inicio;
      f.recq = c.fixo ? 'fixo' : 'variavel';
    }
    return { f, futuras };
  }
  /** Remove os parcelamentos/recorrências criados antes por estes lançamentos (se nada mais foi lançado neles). */
  function quebraLimpaDiv(grupo) {
    const ids = new Set(grupo.map(x => x.id));
    new Set(grupo.filter(x => x.recq).map(x => x.rec)).forEach(rid => {
      if (!db.tx.some(x => x.rec === rid && !ids.has(x.id))) db.recorr = db.recorr.filter(r => r.id !== rid);
    });
    new Set(
      grupo
        .filter(x => x.parc)
        .map(x => x.divida)
        .filter(Boolean)
    ).forEach(did => {
      if (!db.tx.some(x => x.divida === did && !ids.has(x.id)))
        db.dividas = db.dividas.filter(d => d.id !== did);
    });
  }
  /** Parcelas de meses anteriores ao que foi lançado: se a 4/10 está lançada em dezembro, em novembro é a 3/10, em outubro a 2/10. */
  function parcelasAnteriores(mk) {
    const out = [],
      ym12 = k => {
        const p = keyParts(k);
        return p.y * 12 + p.m;
      };
    db.dividas.forEach(dv => {
      const an = db.tx.filter(x => x.divida === dv.id && x.parc).sort((x, y) => x.parc.n - y.parc.n)[0];
      let n0, m0;
      if (an) {
        n0 = an.parc.n;
        m0 = an.recMes || an.comp || an.data.slice(0, 7);
      } else {
        /* sem lançamento da parcela: parte da próxima parcela em aberto */
        const c0 = curKey();
        m0 = db.tx.some(x => x.divida === dv.id && x.recMes === c0) ? keyAdd(c0, 1) : c0;
        n0 = divPagas(dv) + 1;
      }
      const n = n0 - (ym12(m0) - ym12(mk));
      if (!(n >= 1 && n < n0 && n <= dv.parcelas)) return;
      if (db.tx.some(x => x.parc && x.parc.n === n && x.parc.m === dv.parcelas && x.desc.startsWith(dv.nome)))
        return;
      out.push({
        id: `ant|${dv.id}|${n}`,
        key: mk,
        data: mk + '-' + String(Math.min(dv.dia || 1, 28)).padStart(2, '0'),
        nome: dv.nome,
        valor: dv.valorParcela,
        tipo: 'out',
        cat: dv.cat || 'divida',
        link: null,
        ant: { n, m: dv.parcelas }
      });
    });
    return out;
  }
  /** Contas fixas (aluguel, internet…) do mês da quebra que ainda não têm lançamento, mesmo que tenham sido cadastradas depois. */
  function fixasDoMes(mk, want, jaTem) {
    const out = [];
    db.recorr.forEach(r => {
      if ((r.tipo === 'in' ? 'in' : 'out') !== want) return;
      if (r.fim && r.fim.slice(0, 7) < mk) return;
      const id = `rec|${r.id}|${mk}`;
      if (jaTem.has(id)) return;
      if (recReal(r, mk)) return;
      const antes = r.inicio && mk < r.inicio.slice(0, 7);
      if (
        db.tx.some(
          x =>
            (x.comp || x.data.slice(0, 7)) === mk &&
            !x.transf &&
            (x.desc || '').toLowerCase().startsWith(r.nome.toLowerCase())
        )
      )
        return;
      out.push({
        id,
        key: mk,
        data: mk + '-' + String(Math.min(r.dia || 1, 28)).padStart(2, '0'),
        nome: r.nome,
        valor: r.valor,
        tipo: want,
        cat: r.cat,
        conta: r.conta,
        variavel: !!r.variavel,
        fixa: true,
        link: antes ? null : { rec: r.id, recMes: mk }
      });
    });
    return out;
  }
  /** Quebra um lançamento (ex.: um PIX) em vários, cada um com categoria, competência e vencimento. Também edita uma quebra existente. */
  function quebraSheet(id) {
    const t0 = db.tx.find(x => x.id === id);
    if (!t0) return;
    const grupo = t0.conc ? db.tx.filter(x => x.conc === t0.conc) : [t0],
      sinal = t0.valor < 0 ? -1 : 1,
      want = sinal < 0 ? 'out' : 'in';
    const total = Math.round(grupo.reduce((s, x) => s + Math.abs(x.valor), 0) * 100) / 100,
      desc0 = t0.conc ? t0.concDesc || t0.desc : t0.desc,
      cat0 = t0.conc ? t0.concCat || t0.cat : t0.cat;
    const br = v => (v ? String(v).replace('.', ',') : ''),
      mk = t0.data.slice(0, 7),
      nova = (cat, valor) => ({
        desc: '',
        valor,
        cat,
        comp: mk,
        venc: t0.data,
        rc: RC0(),
        link: null,
        item: null
      });
    const linkDe = x =>
      x.rec && !x.recq
        ? { rec: x.rec, recMes: x.recMes }
        : x.divida && !x.parc
          ? { divida: x.divida, recMes: x.recMes }
          : null;
    let rows = t0.conc
      ? grupo.map(x => ({
          desc: x.parc ? x.desc.replace(/\s*\(\d+\/\d+\)$/, '') : x.desc,
          valor: br(Math.abs(x.valor)),
          cat: x.cat,
          comp: x.comp || x.data.slice(0, 7),
          venc: x.venc || x.data,
          rc: { ...rcDeTx(x), ...(x.ant ? { ant: true } : {}) },
          link: linkDe(x),
          item: linkDe(x) ? `rec|${x.rec || x.divida}|${x.recMes}` : null
        }))
      : [nova(cat0, ''), nova(want === 'in' ? 'extra' : 'outros', '')];
    const cand = abertos()
        .filter(i => i.tipo === want)
        .filter(i => !(mk < curKey() && i.key > mk))
        .concat(want === 'out' ? parcelasAnteriores(mk) : []),
      jaTem = new Set(cand.map(i => i.id));
    cand.push(...fixasDoMes(mk, want, jaTem));
    const orig = rows
        .filter(r => r.link)
        .map(r => ({
          id: r.item,
          key: r.link.recMes,
          data: r.venc,
          nome: r.desc,
          valor: num(r.valor) || 0,
          cat: r.cat,
          link: r.link
        })),
      lista = [
        ...orig,
        ...cand
          .filter(i => !orig.some(o => o.id === i.id))
          .sort((x, y) => !!(y.ant || y.fixa) - !!(x.ant || x.fixa))
      ];
    const sug = () => (rows.some(r => r.link) ? null : combinaAbertos(cand, Math.round(total * 100)));
    const rowDe = it =>
      it.ant
        ? {
            desc: it.nome,
            valor: br(it.valor),
            cat: it.cat,
            comp: it.key,
            venc: it.data,
            rc: { ...RC0(), parc: true, pn: it.ant.n, pm: it.ant.m, ant: true },
            link: null,
            item: it.id
          }
        : {
            desc: it.nome,
            valor: br(it.valor),
            cat: it.cat,
            comp: it.key,
            venc: it.data,
            rc: RC0(),
            link: it.link,
            item: it.id
          };
    const semBranco = () => {
      rows = rows.filter(r => r.desc.trim() || num(r.valor) || r.link);
    };
    const ler = () => {
      const r = [];
      for (let i = 0; $('#q-d' + i); i++) {
        const o = rows[i] || nova('outros', '');
        o.desc = $('#q-d' + i).value;
        o.valor = $('#q-v' + i).value;
        o.cat = $('#q-c' + i).value;
        o.comp = $('#q-m' + i).value;
        o.venc = $('#q-x' + i).value;
        rcLer('q' + i, o.rc);
        r.push(o);
      }
      if (r.length) rows = r;
    };
    const falta = () => Math.round((total - rows.reduce((s, r) => s + (num(r.valor) || 0), 0)) * 100) / 100;
    const dif = () => {
      const f = falta();
      return Math.abs(f) < 0.01
        ? '<span class="pos">Soma confere com o valor original.</span>'
        : `<span class="neg">${f > 0 ? 'Faltam' : 'Sobram'} ${brl(Math.abs(f))}</span>`;
    };
    const draw = () => {
      sheet(`<h3>${t0.conc ? 'Editar quebra' : 'Quebrar lançamento'}<button data-act="close">×</button></h3>
      <div class="card" style="padding:10px 14px;margin-bottom:10px"><b>${esc(desc0)}</b><div class="small muted">${fmtD(t0.data)} · ${accOf(t0.conta).nome}</div><div style="font-weight:600;margin-top:2px">${sinal < 0 ? '−' : '+'}${brl(total)}</div></div>
      <p class="small muted">Divida em quantos lançamentos precisar. O saldo da conta não muda: só a identificação. Escolha para cada um a categoria, o mês de competência e o vencimento.</p>
      ${
        lista.length
          ? `<div class="card abcard" id="q-ab"><b>Contas em aberto e parcelas do mês</b><div class="small muted" style="margin:2px 0 6px">Marque as que fazem parte deste lançamento: elas entram na quebra. As contas em aberto recebem baixa; as parcelas de meses anteriores (ex.: 3/10 se a 4/10 já está em dezembro) são lançadas como parcela daquele mês.</div>${(() => {
              const s = sug();
              return s
                ? `<button type="button" class="btn ghost sm" id="q-sug" style="margin-bottom:6px">Usar combinação que fecha ${brl(total)}: ${esc(s.map(i => i.nome).join(' + '))}</button>`
                : '';
            })()}<div style="max-height:300px;overflow-y:auto">${lista.map(it => `<label class="chk qab"><input type="checkbox" data-qab="${esc(it.id)}" ${rows.some(r => r.item === it.id) ? 'checked' : ''}><span class="qab-n">${esc(it.nome)}<small class="muted">${it.ant ? ` · parcela ${it.ant.n}/${it.ant.m} deste mês` : it.fixa ? ' · conta fixa do mês' : ` · vence ${fmtD(it.data)}${it.data < TODAY ? ' (atrasada)' : ''}`}</small></span><b>${brl(it.valor)}</b></label>`).join('')}</div></div>`
          : ''
      }
      ${rows
        .map(
          (r, i) => `<div class="card qrow" style="padding:10px 12px;margin-bottom:8px">
        <div class="field" style="margin-bottom:8px"><input id="q-d${i}" placeholder="Descrição (ex.: Aluguel, Condomínio)" value="${esc(r.desc)}"></div>
        <div class="two"><div class="field"><label>Valor</label><input id="q-v${i}" inputmode="decimal" placeholder="0,00" value="${esc(r.valor)}"></div><div class="field"><label>Categoria</label><select id="q-c${i}">${catOpts(want, r.cat)}</select></div></div>
        <div class="two"><div class="field"><label>Competência</label><input type="month" id="q-m${i}" value="${esc(r.comp)}"></div><div class="field"><label>Vencimento</label><input type="date" id="q-x${i}" value="${esc(r.venc)}"></div></div>
        ${r.link ? `<div class="small muted" style="margin-bottom:6px">Baixa de conta em aberto: <b>${esc(r.desc)}</b>. O valor pode ser ajustado (ex.: conta variável).</div>` : rcHtml('q' + i, r.rc, want === 'out', r.venc || t0.data, num(r.valor))}
        ${rows.length > 1 ? `<button type="button" class="btn ghost sm" data-qdel="${i}">Remover este</button>` : ''}</div>`
        )
        .join('')}
      <button type="button" class="btn ghost" id="q-add" style="width:100%;margin-bottom:8px">+ Adicionar lançamento</button>
      <div class="two" style="margin-bottom:8px"><button type="button" class="btn ghost sm" id="q-plan">Importar planilha</button><button type="button" class="btn ghost sm" id="q-cola">Colar da planilha</button></div><input type="file" id="q-arq" accept=".csv,.tsv,.txt,.xlsx" hidden>
      <div class="small" id="q-dif" style="margin-bottom:10px">${dif()}</div>
      <div class="actions">${t0.conc ? '<button class="btn ghost" id="q-un">Desfazer quebra</button>' : ''}<button class="btn" id="q-ok">Salvar quebra</button></div>`);
      document.querySelectorAll('[data-qab]').forEach(
        c =>
          (c.onchange = () => {
            ler();
            const it = lista.find(x => x.id === c.dataset.qab);
            if (!it) return;
            if (c.checked) {
              semBranco();
              rows.push(rowDe(it));
            } else rows = rows.filter(r => r.item !== it.id);
            if (!rows.length) rows = [nova(cat0, ''), nova(want === 'in' ? 'extra' : 'outros', '')];
            draw();
          })
      );
      const sg = $('#q-sug');
      if (sg)
        sg.onclick = () => {
          ler();
          semBranco();
          sug().forEach(it => rows.push(rowDe(it)));
          draw();
        };
      rows.forEach((r, i) => {
        if (!r.link)
          rcBind(
            'q' + i,
            r.rc,
            () => {
              ler();
              draw();
            },
            () => num(r.valor)
          );
      });
      document.querySelectorAll('[id^=q-v]').forEach(
        e =>
          (e.oninput = () => {
            ler();
            $('#q-dif').innerHTML = dif();
            rows.forEach((r, i) => {
              const h = $('#q' + i + '-h');
              if (h) h.textContent = rcDica(r.rc, num(r.valor));
            });
          })
      );
      /* importar várias linhas de uma planilha (CSV, texto colado do Excel ou .xlsx) */
      const usaLinhas = ls => {
        if (!ls.length) return toast('Não encontrei linhas com valor. Use colunas de descrição e valor.');
        ler();
        semBranco();
        const cs = CATS.filter(c => c.tipo === want),
          achaCat = nome => {
            const n = impNorm(nome);
            if (!n) return null;
            const c =
              cs.find(x => impNorm(x.nome) === n) ||
              cs.find(x => impNorm(x.nome).includes(n) || n.includes(impNorm(x.nome)));
            return c ? c.id : null;
          };
        const padrao = want === 'in' ? 'extra' : 'outros';
        /* o que já está na quebra não é lançado de novo: casa por valor e nome, e por nome com valor próximo */
        const toks = s =>
            impNorm(s)
              .replace(/\([^)]*\)/g, ' ')
              .split(/[^a-z0-9]+/)
              .filter(
                t =>
                  t.length >= 3 &&
                  !/^\d+$/.test(t) &&
                  !['compra', 'pagamento', 'pix', 'debito', 'credito', 'parcela'].includes(t)
              ),
          mesmo = (x, y) => Math.abs(x - y) < 0.005,
          inter = (x, y) => x.some(t => y.includes(t)),
          dentro = (x, y) =>
            x.length && y.length && (x.every(t => y.includes(t)) || y.every(t => x.includes(t)));
        const exist = rows
          .map((r, i) => ({ r, i, v: num(r.valor) || 0, t: toks(r.desc) }))
          .filter(e => e.r.desc.trim() || e.v);
        const usadas = new Set(),
          pares = [];
        const casa = (ok, l) => {
          const e = exist.find(e => !usadas.has(e.i) && ok(e));
          if (e) {
            usadas.add(e.i);
            pares.push([e, l]);
            l.casou = true;
          }
        };
        ls.forEach(l => casa(e => mesmo(e.v, l.valor) && inter(e.t, toks(l.desc)), l));
        ls.forEach(l => {
          if (!l.casou)
            casa(e => dentro(e.t, toks(l.desc)) && Math.abs(e.v - l.valor) <= Math.max(1, l.valor * 0.02), l);
        });
        let aj = 0;
        pares.forEach(([e, l]) => {
          const r = rows[e.i],
            cm = l.comp || (l.venc ? l.venc.slice(0, 7) : mk);
          if (!mesmo(e.v, l.valor)) {
            r.valor = br(l.valor);
            aj++;
          }
          if (r.comp > cm) {
            r.comp = cm; /* competência de mês futuro por engano: volta para o mês da planilha */
            if (l.venc) r.venc = l.venc;
            if (r.link && r.link.recMes > cm) {
              r.link = null;
              r.item = null;
            }
          }
        });
        /* linhas "Verificar" são só reserva do que faltava detalhar: a planilha as substitui */
        const reserva = /^(verificar|a verificar|conferir|a conferir|diferenca|resto|sobra)\b/;
        const sai = exist.filter(
          e => !usadas.has(e.i) && !e.r.link && reserva.test(impNorm(e.r.desc).trim())
        );
        rows = rows.filter((r, i) => !sai.some(e => e.i === i));
        const novas = ls.filter(l => !l.casou);
        novas.forEach(l => {
          const o = nova(achaCat(l.cat) || (rows.length ? rows[rows.length - 1].cat : padrao), br(l.valor));
          o.desc = l.desc || 'Item';
          if (l.venc) o.venc = l.venc;
          o.comp = l.comp || (l.venc ? l.venc.slice(0, 7) : mk);
          rows.push(o);
        });
        draw();
        toast(
          `${novas.length} nova${novas.length === 1 ? '' : 's'}` +
            (pares.length
              ? ` · ${pares.length} já estava${pares.length === 1 ? '' : 'm'} na quebra${aj ? ` (${aj} com valor ajustado)` : ''}`
              : '') +
            (sai.length ? ` · ${sai.length} linha de reserva substituída` : '')
        );
      };
      const arq = $('#q-arq');
      $('#q-plan').onclick = () => arq.click();
      arq.onchange = async () => {
        const f = arq.files[0];
        if (!f) return;
        try {
          const tab = /\.xlsx$/i.test(f.name)
            ? await Planilha.xlsx(await f.arrayBuffer())
            : Planilha.dividir(await f.text());
          usaLinhas(Planilha.linhas(tab));
        } catch (e) {
          toast(e.message || 'Não consegui ler a planilha');
        }
      };
      $('#q-cola').onclick = () => {
        ler();
        sheet(
          `<h3>Colar da planilha<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">Copie as células no Excel ou Google Planilhas e cole aqui. Colunas: descrição, valor e, se quiser, categoria, vencimento e competência. A primeira linha pode ser o cabeçalho.</p><textarea id="q-txt" rows="9" style="width:100%" placeholder="Aluguel\t1500,00\nCondomínio\t480,00"></textarea><div class="actions" style="margin-top:10px"><button class="btn ghost" id="q-vt">Voltar</button><button class="btn" id="q-us">Usar linhas</button></div>`
        );
        $('#q-vt').onclick = () => draw();
        $('#q-us').onclick = () => {
          const ls = Planilha.linhas(Planilha.dividir($('#q-txt').value));
          if (!ls.length) return toast('Não encontrei linhas com valor');
          draw();
          usaLinhas(ls);
        };
      };
      $('#q-add').onclick = () => {
        ler();
        const f = falta();
        rows.push(nova(rows[rows.length - 1].cat, f > 0 ? br(f) : ''));
        draw();
      };
      document.querySelectorAll('[data-qdel]').forEach(
        b =>
          (b.onclick = () => {
            ler();
            rows.splice(+b.dataset.qdel, 1);
            draw();
          })
      );
      const un = $('#q-un');
      if (un)
        un.onclick = () => {
          const ids = new Set(grupo.map(x => x.id));
          quebraLimpaDiv(grupo);
          db.tx = db.tx.filter(x => !ids.has(x.id));
          db.tx.push({
            id: 't' + Date.now(),
            data: t0.data,
            desc: desc0,
            valor: sinal * total,
            cat: cat0,
            conta: t0.conta
          });
          save();
          closeSheet();
          render();
          toast('Quebra desfeita');
        };
      $('#q-ok').onclick = () => {
        ler();
        const ps = rows.map(r => ({ ...r, v: num(r.valor) || 0 }));
        if (ps.some(p => !(p.v > 0))) return toast('Preencha o valor de todos os lançamentos');
        if (ps.some(p => !p.desc.trim())) return toast('Dê uma descrição a cada lançamento');
        if (Math.abs(falta()) >= 0.01) return toast('A soma precisa ser igual ao valor original');
        const bad = ps.map(p => rcErro(p.rc)).find(Boolean);
        if (bad) return toast(bad);
        const g = 'q' + Date.now().toString(36),
          ids = new Set(grupo.map(x => x.id)),
          base = {};
        if (t0.rec && !t0.recq) {
          base.rec = t0.rec;
          base.recMes = t0.recMes;
        }
        if (t0.imp) base.imp = t0.imp;
        const fit = (grupo.find(x => x.fitid) || {}).fitid;
        quebraLimpaDiv(grupo);
        db.tx = db.tx.filter(x => !ids.has(x.id));
        let futuras = 0;
        ps.forEach((p, i) => {
          const r = p.link
            ? { f: { ...p.link }, futuras: 0 }
            : p.rc.ant && p.rc.parc
              ? { f: { parc: { n: +p.rc.pn, m: +p.rc.pm }, ant: 1 }, futuras: 0 }
              : rcCriar(p.rc, {
                  desc: p.desc.trim(),
                  v: p.v,
                  cat: p.cat,
                  conta: t0.conta,
                  tipo: want,
                  data: t0.data,
                  venc: p.venc,
                  comp: p.comp,
                  origem: g,
                  i
                });
          futuras += r.futuras;
          db.tx.push({
            id: 't' + Date.now() + 'q' + i,
            data: t0.data,
            desc: p.rc.parc ? `${p.desc.trim()} (${p.rc.pn}/${p.rc.pm})` : p.desc.trim(),
            valor: sinal * p.v,
            cat: p.cat,
            conta: t0.conta,
            conc: g,
            concDesc: desc0,
            concCat: cat0,
            ...(i === 0 && fit ? { fitid: fit } : {}),
            ...(p.comp ? { comp: p.comp } : {}),
            ...(p.venc ? { venc: p.venc } : {}),
            ...base,
            ...r.f
          });
        });
        save();
        closeSheet();
        render();
        toast(
          `Lançamento quebrado em ${ps.length}` +
            (futuras
              ? ` · ${futuras} parcela${futuras > 1 ? 's futuras previstas' : ' futura prevista'}`
              : '')
        );
      };
    };
    draw();
  }

