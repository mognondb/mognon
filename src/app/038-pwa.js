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


  /* ---------- Aviso de instalação no primeiro acesso (só no navegador do celular, uma única vez) ---------- */
  const INST_FLAG = 'cm-instalar-visto';
  const jaInstalado = () =>
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  function avisoInstalar() {
    try {
      if (AS || JunoNative.is || jaInstalado() || !/^https?:/.test(location.protocol)) return;
      // navegador automatizado (testes) não recebe o aviso, a menos que o teste peça
      if (navigator.webdriver && !localStorage.getItem('cm-forcar-instalar')) return;
      if (localStorage.getItem(INST_FLAG)) return;
      const ua = navigator.userAgent || '',
        ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
        and = /Android/.test(ua);
      if (!ios && !and) return;
      localStorage.setItem(INST_FLAG, '1');
      const outro = ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua),
        passos = ios
          ? [
              'Toque no botão <b>Compartilhar</b> (o quadrado com uma seta para cima), na barra do navegador.',
              'Role a lista e toque em <b>Adicionar à Tela de Início</b>.',
              'Toque em <b>Adicionar</b>. O Juno aparece na tela inicial, como qualquer app.'
            ]
          : [
              'Toque no menu <b>⋮</b> do Chrome, no canto da tela.',
              'Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).',
              'Confirme. O Juno aparece na tela inicial, como qualquer app.'
            ];
      sheet(`<h3>Instale o Juno no celular<button data-act="close">×</button></h3>
      <p class="muted" style="margin:0 0 12px">Abre em tela cheia, com ícone próprio, e fica a um toque de distância.</p>
      <ol class="inst-passos">${passos.map(t => `<li>${t}</li>`).join('')}</ol>
      ${outro ? '<p class="small muted">Não achou essa opção? Abra este endereço no Safari e repita os passos.</p>' : ''}
      <div class="actions">${instalar ? '<button class="btn" data-act="install">Instalar agora</button>' : ''}<button class="btn ${instalar ? 'ghost' : ''}" data-act="close">Entendi</button></div>
      <p class="small muted" style="margin-top:8px">Você pode ver isso de novo em Mais → Instalar no celular.</p>`);
    } catch (e) {}
  }
