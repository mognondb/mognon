  /* ---------- PWA ---------- */
  let instalar = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    instalar = e;
  });
  ACT.install = () => {
    if (instalar) {
      instalar.prompt();
      instalar = null;
      return;
    }
    sheet(
      `<h3>Instalar no celular<button data-act="close">×</button></h3><p class="muted">O app funciona como PWA: abre em tela cheia, com ícone próprio, e guarda os dados no aparelho.</p><div class="card"><b>iPhone (Safari)</b><div class="small muted">Toque em Compartilhar e depois em "Adicionar à Tela de Início".</div></div><div class="card"><b>Android (Chrome)</b><div class="small muted">Abra o menu ⋮ e toque em "Instalar app" ou "Adicionar à tela inicial".</div></div><p class="small muted">A instalação só aparece quando o app está publicado em um endereço seguro (https), como o do site da CM.</p><div class="actions"><button class="btn" data-act="close">Entendi</button></div>`
    );
  };
  MORE.push([
    90,
    'install',
    '',
    'upload',
    'Instalar no celular',
    'Use como aplicativo, em tela cheia',
    () => !JunoNative.is
  ]);
  try {
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol))
      if (!JunoNative.is) navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch (e) {}

