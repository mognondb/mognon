  /* ---------- Detalhamento de gastos por categoria ---------- */
  let gdSel = null,
    gdPrev = true;
  ACT.gdopen = (b, d) => {
    tab = 'more';
    sub = 'gastos';
    gdSel = d.id || null;
    goTop = true;
  };
  ACT.gdsel = (b, d) => {
    gdSel = gdSel === d.id ? null : d.id;
  };
  ACT.gdprev = (b, d) => {
    gdPrev = d.v === '1';
  };
  ACT.gdmes = (b, d) => {
    const p = keyParts(d.k);
    ym = { y: p.y, m: p.m };
  };
