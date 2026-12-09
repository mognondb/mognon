/* Administração das contas do app Juno (equipe da CM). Fala com a API do app; só a equipe (CM_EMAILS) é aceita. */
(() => {
  const API = String((window.CM_CONFIG && window.CM_CONFIG.api) || '').replace(/\/+$/, ''),
    $ = s => document.querySelector(s),
    LIM = 25;
  let tem2fa = false,
    tok = sessionStorage.getItem('cm-admin-tok'),
    off = 0,
    total = 0,
    atual = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const dt = ms => (ms ? new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const ERR = { totp_required: 'Digite o código do app autenticador.', invalid_totp: 'Código incorreto ou já usado. Espere o próximo código e tente de novo.', too_many_attempts: 'Muitas tentativas. Aguarde 15 minutos.', totp_setup_required: 'Ative a verificação em duas etapas em "Segurança (2 etapas)" para usar a administração.', not_cm: 'Este usuário não faz parte da equipe da CM.', invalid_credentials: 'E-mail ou senha incorretos.', reason_required: 'Informe o motivo (mínimo de 3 letras).', invalid_until: 'A data de validade precisa ser futura.', cannot_block_staff: 'Não é possível bloquear a equipe da CM.', cannot_delete_staff: 'Não é possível excluir a equipe da CM.', confirmation_required: 'O e-mail digitado não confere.', plan_by_env: 'Este e-mail tem Pro fixo na configuração do servidor.', too_many_attempts: 'Muitas tentativas. Aguarde alguns minutos.' };
  function toast(t) {
    const e = $('#toast');
    e.textContent = t;
    e.classList.add('on');
    setTimeout(() => e.classList.remove('on'), 2600);
  }
  async function api(method, path, body, auth = true) {
    const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(auth && tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 401 && auth) sair();
      const e = new Error(ERR[j.error] || j.error || 'Erro ' + r.status);
      e.code = j.error;
      throw e;
    }
    return j;
  }
  function sair() {
    sessionStorage.removeItem('cm-admin-tok');
    tok = null;
    $('#painel').hidden = true;
    $('#det').hidden = true;
    $('#login').hidden = false;
  }
  async function entrar(e) {
    e.preventDefault();
    const er = $('#l-erro');
    er.hidden = true;
    try {
      const r = await api('POST', '/v1/auth/login', { email: $('#l-email').value.trim(), password: $('#l-senha').value, device: 'admin-cm', totp: $('#l-totp').value.trim() || undefined }, false);
      if (!r.user.cm) {
        await fetch(API + '/v1/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + r.token } }).catch(() => {});
        throw Object.assign(new Error(ERR.not_cm), { code: 'not_cm' });
      }
      tok = r.token;
      sessionStorage.setItem('cm-admin-tok', tok);
      tem2fa = !!r.user.totp;
      $('#l-totp').value = '';
      $('#l-totp-w').hidden = true;
      $('#quem').textContent = r.user.email;
      $('#l-senha').value = '';
      abrir();
    } catch (x) {
      if (x.code === 'totp_required' || x.code === 'invalid_totp') {
        $('#l-totp-w').hidden = false;
        $('#l-totp').focus();
      }
      er.textContent = x.message;
      er.hidden = false;
    }
  }
  function abrir() {
    $('#login').hidden = true;
    $('#painel').hidden = false;
    lista();
  }
  const sit = u => (u.blocked_at ? '<span class="tag bl">Bloqueada</span>' : '<span class="tag">Ativa</span>') + (u.is_cm ? ' <span class="tag cm">Equipe</span>' : '');
  const plano = u => (u.plan === 'pro' ? `<span class="tag pro">Pro${u.plan_source === 'env' ? ' (fixo)' : u.pro_until ? ' até ' + new Date(u.pro_until).toLocaleDateString('pt-BR') : ''}</span>` : '<span class="tag">Gratuito</span>');
  async function lista() {
    try {
      const q = new URLSearchParams({ q: $('#busca').value.trim(), filter: $('#filtro').value, limit: LIM, offset: off });
      const r = await api('GET', '/v1/admin/users?' + q);
      total = r.total;
      $('#resumo').textContent = `${total} conta${total === 1 ? '' : 's'}`;
      $('#tabela tbody').innerHTML = r.users.map(u => `<tr data-id="${esc(u.id)}"><td>${esc(u.email)}</td><td>${plano(u)}</td><td>${sit(u)}</td><td>${dt(u.created_at)}</td><td>${dt(u.last_seen)}</td></tr>`).join('') || '<tr><td colspan="5">Nenhuma conta encontrada.</td></tr>';
      $('#ant').disabled = off === 0;
      $('#prox').disabled = off + LIM >= total;
    } catch (x) {
      toast(x.message);
    }
  }
  const acaoTxt = a => ({ admin_pro_on: 'Pro liberado', admin_pro_off: 'Pro removido', admin_block: 'Conta bloqueada', admin_unblock: 'Conta desbloqueada', admin_sessions_revoked: 'Sessões encerradas', admin_delete: 'Conta excluída' })[a] || a;
  const evHtml = e => {
    let d = {};
    try { d = JSON.parse(e.detail || '{}'); } catch (x) {}
    return `<div class="ev"><b>${esc(acaoTxt(e.action))}</b>${dt(e.at)}${d.by ? ' · por ' + esc(d.by) : ''}${d.reason ? '<br>Motivo: ' + esc(d.reason) : ''}${d.until ? '<br>Até ' + esc(d.until) : ''}</div>`;
  };
  async function detalhe(id) {
    try {
      const r = await api('GET', '/v1/admin/users/' + encodeURIComponent(id)),
        u = r.user;
      atual = u;
      const ev = r.events.filter(e => /^admin_/.test(e.action));
      $('#det').hidden = false;
      $('#det').innerHTML = `<button class="btn ghost sm" id="d-x" style="float:right">Fechar</button><h2>${esc(u.email)}</h2><div class="sub">Criada em ${dt(u.created_at)} · último acesso ${dt(u.last_seen)} · ${r.sessions} sessão(ões) ativa(s)</div><p>${plano(u)} ${sit(u)} ${u.cm_access ? '<span class="tag">Compartilha com a CM</span>' : ''}</p>
      ${u.pro_note ? `<div class="sub">Motivo do Pro: ${esc(u.pro_note)}</div>` : ''}${u.blocked_reason ? `<div class="sub">Motivo do bloqueio: ${esc(u.blocked_reason)}</div>` : ''}
      <div class="bloco"><h3>Plano</h3><div class="row"><div><label>Validade (opcional)<input type="date" id="p-ate"></label></div><div><label>Motivo<input id="p-mot" placeholder="Ex.: parceria"></label></div></div>
      <div class="row" style="margin-top:10px"><button class="btn sm" id="p-on">Liberar Pro</button><button class="btn ghost sm" id="p-off">Voltar ao gratuito</button></div></div>
      <div class="bloco"><h3>Acesso</h3><label>Motivo<input id="b-mot" placeholder="Ex.: suspeita de fraude"></label><div class="row" style="margin-top:10px">${u.blocked_at ? '<button class="btn sm" id="b-un">Desbloquear</button>' : '<button class="btn danger sm" id="b-on">Bloquear conta</button>'}<button class="btn ghost sm" id="s-rv">Encerrar sessões</button></div></div>
      <div class="bloco"><h3>Excluir conta (pedido do titular)</h3><div class="sub">Apaga todos os dados da conta e não tem volta. Digite o e-mail da conta para confirmar.</div><label>E-mail<input id="x-em" autocomplete="off"></label><label>Motivo<input id="x-mot" placeholder="Ex.: pedido do titular em 08/12"></label><button class="btn danger sm" id="x-go" style="margin-top:10px">Excluir definitivamente</button></div>
      <div class="bloco"><h3>Registro de ações nesta conta</h3>${ev.map(evHtml).join('') || '<div class="sub">Nenhuma ação registrada.</div>'}</div>`;
      const post = async (p, b, msg) => {
        try {
          await api('POST', `/v1/admin/users/${encodeURIComponent(u.id)}/${p}`, b);
          toast(msg);
          lista();
          if (p === 'delete') $('#det').hidden = true;
          else detalhe(u.id);
        } catch (x) {
          toast(x.message);
        }
      };
      $('#d-x').onclick = () => ($('#det').hidden = true);
      $('#p-on').onclick = () => post('plan', { plan: 'pro', until: $('#p-ate').value || null, reason: $('#p-mot').value }, 'Pro liberado');
      $('#p-off').onclick = () => post('plan', { plan: 'free', reason: $('#p-mot').value }, 'Voltou ao gratuito');
      if ($('#b-on')) $('#b-on').onclick = () => post('block', { blocked: true, reason: $('#b-mot').value }, 'Conta bloqueada');
      if ($('#b-un')) $('#b-un').onclick = () => post('block', { blocked: false }, 'Conta desbloqueada');
      $('#s-rv').onclick = () => post('sessions', {}, 'Sessões encerradas');
      $('#x-go').onclick = () => {
        if (confirm('Excluir definitivamente a conta ' + u.email + '? Isso não pode ser desfeito.')) post('delete', { confirm: $('#x-em').value, reason: $('#x-mot').value }, 'Conta excluída');
      };
    } catch (x) {
      toast(x.message);
    }
  }
  async function log() {
    try {
      const r = await api('GET', '/v1/admin/audit?limit=100');
      $('#det').hidden = false;
      $('#det').innerHTML = `<button class="btn ghost sm" id="d-x" style="float:right">Fechar</button><h2>Registro de ações</h2><div class="sub">As 100 ações mais recentes da equipe. Este registro não pode ser editado por aqui.</div>${r.events.map(e => `<div class="ev"><b>${esc(acaoTxt(e.action))} — ${esc(e.email || 'conta excluída')}</b>${evHtml(e).replace(/^<div class="ev"><b>.*?<\/b>/, '').replace(/<\/div>$/, '')}</div>`).join('')}`;
      $('#d-x').onclick = () => ($('#det').hidden = true);
    } catch (x) {
      toast(x.message);
    }
  }
  $('#f-login').onsubmit = entrar;
  $('#sair').onclick = sair;
  $('#tabela tbody').onclick = e => {
    const tr = e.target.closest('tr[data-id]');
    if (tr) detalhe(tr.dataset.id);
  };
  let t;
  $('#busca').oninput = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      off = 0;
      lista();
    }, 250);
  };
  $('#filtro').onchange = () => {
    off = 0;
    lista();
  };
  $('#ant').onclick = () => {
    off = Math.max(0, off - LIM);
    lista();
  };
  $('#prox').onclick = () => {
    off += LIM;
    lista();
  };
  $('#ver-log').onclick = log;
  /* Segurança: verificação em duas etapas (app autenticador) */
  function seg() {
    const d = $('#det');
    d.hidden = false;
    const fechar = '<button class="btn ghost sm" id="d-x" style="float:right">Fechar</button>';
    if (tem2fa) {
      d.innerHTML = `${fechar}<h2>Verificação em duas etapas</h2><p><span class="tag pro">Ativa</span> O login nesta administração pede a senha e o código do app autenticador.</p><h3>Desativar</h3><label>Senha<input type="password" id="s-senha" autocomplete="current-password"></label><label>Código do app (ou de recuperação)<input id="s-cod" inputmode="numeric" maxlength="12"></label><p class="erro" id="s-erro" hidden></p><button class="btn danger" id="s-off">Desativar 2 etapas</button>`;
      $('#s-off').onclick = async () => {
        try {
          await api('POST', '/v1/auth/2fa/disable', { password: $('#s-senha').value, code: $('#s-cod').value.trim() });
          tem2fa = false;
          toast('Verificação em duas etapas desativada');
          seg();
        } catch (x) {
          $('#s-erro').textContent = x.message;
          $('#s-erro').hidden = false;
        }
      };
    } else {
      d.innerHTML = `${fechar}<h2>Verificação em duas etapas</h2><p class="sub">Protege o acesso da equipe mesmo que a senha vaze. Você vai precisar de um app autenticador (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).</p><button class="btn" id="s-on">Começar</button>`;
      $('#s-on').onclick = async () => {
        try {
          const r = await api('POST', '/v1/auth/2fa/setup');
          d.innerHTML = `${fechar}<h2>Ativar 2 etapas</h2><ol><li>No app autenticador, adicione uma conta por <b>chave</b> e digite esta chave:<p><code style="font-size:1.05rem;word-break:break-all">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</code></p><p class="sub">No celular, <a href="${esc(r.uri)}">toque aqui para abrir direto no app</a>.</p></li><li>Digite o código de 6 dígitos que o app mostrar:<input id="s-cod" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></li></ol><p class="erro" id="s-erro" hidden></p><button class="btn" id="s-ok">Confirmar e ativar</button>`;
          $('#d-x').onclick = () => ($('#det').hidden = true);
          $('#s-ok').onclick = async () => {
            try {
              const e = await api('POST', '/v1/auth/2fa/enable', { code: $('#s-cod').value.trim() });
              tem2fa = true;
              d.innerHTML = `${fechar}<h2>2 etapas ativadas</h2><p><b>Guarde estes códigos de recuperação.</b> Cada um vale uma vez e é a única saída se você perder o celular. Eles não aparecem de novo.</p><pre style="font-size:1.05rem;line-height:1.7">${e.recovery.map(esc).join('\n')}</pre><button class="btn ghost" id="s-cp">Copiar</button>`;
              $('#d-x').onclick = () => ($('#det').hidden = true);
              $('#s-cp').onclick = () => navigator.clipboard.writeText(e.recovery.join('\n')).then(() => toast('Códigos copiados'));
            } catch (x) {
              $('#s-erro').textContent = x.message;
              $('#s-erro').hidden = false;
            }
          };
        } catch (x) {
          toast(x.message);
        }
      };
    }
    $('#d-x').onclick = () => ($('#det').hidden = true);
  }
  $('#seg2fa').onclick = seg;
  if (tok) api('GET', '/v1/me').then(m => (m.cm ? (tem2fa = !!m.totp, $('#quem').textContent = m.email, abrir()) : sair())).catch(sair);
})();
