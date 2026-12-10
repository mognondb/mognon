  /* ---------- Contas em aberto (previstas) ---------- */
  /** Recorrências e parcelas de dívida ainda não pagas: atrasadas (até 3 meses), do mês e dos próximos 2 meses. */
  function abertos(ate = 2) {
    const out = [],
      c0 = curKey(),
      vistas = {};
    for (let k = -3; k <= ate; k++) {
      const key = keyAdd(c0, k);
      occsValidas(key).forEach(o => {
        if (o.real) return;
        if (o.r)
          out.push({
            id: o.id,
            key,
            data: o.data,
            nome: o.r.nome,
            valor: o.r.valor,
            tipo: o.r.tipo,
            cat: o.r.cat,
            conta: o.r.conta,
            variavel: !!o.r.variavel,
            link: { rec: o.r.id, recMes: key }
          });
        else {
          const n = divPagas(o.d) + 1 + (vistas[o.d.id] = vistas[o.d.id] || 0);
          vistas[o.d.id]++;
          out.push({
            id: o.id,
            key,
            data: o.data,
            nome: `${o.d.nome} (${n}/${o.d.parcelas})`,
            valor: o.d.valorParcela,
            tipo: 'out',
            cat: o.d.cat || 'divida',
            conta: o.d.conta,
            variavel: false,
            link: { divida: o.d.id, recMes: key }
          });
        }
      });
    }
    return out.sort((a, b) => a.data.localeCompare(b.data));
  }
  /** Combinação (até 4 itens) de contas em aberto cuja soma é exatamente o total (em centavos). */
  function combinaAbertos(itens, totalC) {
    const l = itens.filter(i => Math.round(i.valor * 100) <= totalC).slice(0, 24),
      cs = l.map(i => Math.round(i.valor * 100));
    let achou = null,
      passos = 0;
    const dfs = (ini, falta, pick, max) => {
      if (achou || ++passos > 60000) return;
      if (falta === 0 && pick.length) {
        achou = pick.slice();
        return;
      }
      if (pick.length >= max) return;
      for (let i = ini; i < l.length; i++) {
        if (cs[i] > falta) continue;
        pick.push(l[i]);
        dfs(i + 1, falta - cs[i], pick, max);
        pick.pop();
        if (achou) return;
      }
    };
    for (let m = 1; m <= 4 && !achou; m++) dfs(0, totalC, [], m);
    return achou;
  }
  /** Compara as linhas da importação com as contas em aberto e marca as que batem. */
  function impCasaAbertos(isCard) {
    imp.linhas.forEach(l => {
      if (!l.baixaTouched) {
        l.abre = null;
        l.baixa = false;
      }
    });
    imp.abertoSobra = [];
    if (isCard) return;
    const its = abertos().filter(it => !meiOn() || !!(accOf(it.conta) || {}).mei === impEhMei()),
      pares = [];
    imp.linhas.forEach(l => {
      if (l.ign || l.dup || l.baixaTouched) return;
      const s = l.valor < 0 ? 'out' : 'in',
        v = Math.abs(l.valor);
      its.forEach(it => {
        if (it.tipo !== s) return;
        const dif = Math.abs(it.valor - v),
          dias = Math.abs(diffDays(l.data, it.data)),
          exato = dif < 0.01;
        if (!(exato || (it.variavel && dif <= Math.max(it.valor * 0.25, 5)))) return;
        if (dias > 31) return;
        pares.push({ l, it, exato, sc: dif * 1000 + dias });
      });
    });
    const usadoL = new Set(),
      usadoI = new Set();
    imp.linhas.forEach(l => {
      if (l.baixaTouched && l.abre) usadoI.add(l.abre.id);
    });
    pares
      .sort((x, y) => x.sc - y.sc)
      .forEach(p => {
        if (usadoL.has(p.l) || usadoI.has(p.it.id)) return;
        usadoL.add(p.l);
        usadoI.add(p.it.id);
        p.l.abre = {
          id: p.it.id,
          nome: p.it.nome,
          valor: p.it.valor,
          data: p.it.data,
          exato: p.exato,
          link: p.it.link,
          cat: p.it.cat
        };
        p.l.baixa = p.exato;
      });
    imp.linhas.forEach(l => {
      if (l.abre && l.baixa && !l.edited && CATS.some(c => c.id === l.abre.cat && (!meiOn() || !!c.mei === impEhMei()))) {
        l.cat = l.abre.cat;
        l.why = 'Conta em aberto: ' + l.abre.nome;
      }
    });
    const dts = imp.linhas.map(l => l.data).sort(),
      de = dts[0],
      ate = dts[dts.length - 1];
    imp.abertoSobra = its.filter(
      it => !usadoI.has(it.id) && de && it.data >= de && it.data <= ate && it.tipo === 'out'
    );
  }
