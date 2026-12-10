  /* ---------- Contas e cartões ---------- */
  const segv = (cur, items, act) =>
    `<div class="seg${items.length > 4 ? ' wrap' : ''}">${items.map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${n}</button>`).join('')}</div>`;
  const thisMonth = t => t.data.slice(0, 7) === ymKey(today.getFullYear(), today.getMonth());
  function vAcc() {
    if (det) return det.tipo === 'acc' ? vAccDet() : vCardDet();
    return (
      segv(
        accSeg,
        [
          ['contas', 'Contas'],
          ['cartoes', 'Cartões']
        ],
        'aseg'
      ) + (accSeg === 'contas' ? vContas() : cenSegHtml() + vCartoes())
    );
  }
