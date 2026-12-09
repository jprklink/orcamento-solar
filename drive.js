/* Sincronização com o Google Drive (pasta eletrica ponte › 2-FOTOVOLTAICO).
   Permissão "drive.file": o app só enxerga as pastas e arquivos que ele mesmo criou
   e a pasta que o usuário escolher no seletor do Google. */
(function () {
  const CFG = {
    clientId: '819533661527-lqfiq157brgdv6i03jg4h38j9tf9tlk4.apps.googleusercontent.com',
    apiKey: 'AIzaSyCYalgl7be28wp7qdXNSaI6olwPEbBUzYA',
    appId: '819533661527',
    escopo: 'https://www.googleapis.com/auth/drive.file',
    pastaPadrao: '12QIw9gMUefohLLJUUDM6ObLQ8Y1ME8Sf', // eletrica ponte › 2-FOTOVOLTAICO
    app: 'orcamento-solar'
  };
  const API = 'https://www.googleapis.com/drive/v3';
  const UP = 'https://www.googleapis.com/upload/drive/v3';
  const K_TOKEN = 'solar.drive.token', K_ESTADO = 'solar.drive.estado';
  const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) || p; } catch (e) { return p; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

  let estado = ler(K_ESTADO, { ligado: false, pasta: null, pastaNome: '', ultimo: null, email: '' });
  let token = ler(K_TOKEN, null);
  let tokenClient = null, ouvintes = [];
  const salvarEstado = () => { gravar(K_ESTADO, estado); avisar(); };
  const avisar = () => ouvintes.forEach(f => { try { f(info()); } catch (e) { } });
  const tokenValido = () => token && token.exp > Date.now() + 60000;
  let status = 'parado', erroMsg = '';
  const info = () => ({ ligado: estado.ligado, conectado: estado.ligado && tokenValido(), pasta: estado.pasta, pastaNome: estado.pastaNome, ultimo: estado.ultimo, status, erro: erroMsg, email: estado.email });

  const carregar = src => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = () => erro(new Error('Sem internet para falar com o Google'));
    document.head.appendChild(s);
  });
  async function prepararGIS() {
    if (!window.google || !google.accounts || !google.accounts.oauth2) await carregar('https://accounts.google.com/gsi/client');
    if (!tokenClient) tokenClient = google.accounts.oauth2.initTokenClient({ client_id: CFG.clientId, scope: CFG.escopo, callback: () => { } });
  }
  /* Pede o token ao Google. Precisa ser chamado a partir de um toque do usuário (abre uma janelinha). */
  async function pedirToken(prompt) {
    await prepararGIS();
    return new Promise((ok, erro) => {
      tokenClient.callback = r => {
        if (r.error) return erro(new Error(r.error_description || r.error));
        token = { t: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
        gravar(K_TOKEN, token); ok(token);
      };
      tokenClient.error_callback = e => erro(new Error(e && e.type === 'popup_closed' ? 'Janela do Google fechada' : (e && e.message) || 'Login cancelado'));
      tokenClient.requestAccessToken({ prompt: prompt == null ? '' : prompt, login_hint: estado.email || undefined });
    });
  }

  async function api(url, opts = {}) {
    if (!tokenValido()) throw Object.assign(new Error('Login do Google expirou'), { relogar: true });
    const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token.t, ...(opts.headers || {}) } });
    if (r.status === 401) { token = null; gravar(K_TOKEN, null); throw Object.assign(new Error('Login do Google expirou'), { relogar: true }); }
    if (!r.ok) { let m = r.status + ''; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) { } throw Object.assign(new Error(m), { status: r.status }); }
    return r;
  }
  const q = s => encodeURIComponent(s);
  async function listar(consulta, campos = 'files(id,name,modifiedTime,appProperties,parents)') {
    let todos = [], pg = '';
    do {
      const r = await (await api(`${API}/files?q=${q(consulta)}&fields=nextPageToken,${campos}&pageSize=1000&spaces=drive${pg ? '&pageToken=' + pg : ''}`)).json();
      todos = todos.concat(r.files || []); pg = r.nextPageToken || '';
    } while (pg);
    return todos;
  }
  async function criarPasta(nome, pai, props) {
    return (await api(`${API}/files?fields=id,name`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome, mimeType: 'application/vnd.google-apps.folder', parents: [pai], appProperties: props }) })).json();
  }
  async function enviar({ id, nome, mime, pai, props, conteudo }) {
    const meta = { name: nome, appProperties: props };
    if (!id) { meta.parents = [pai]; meta.mimeType = mime; }
    const fronteira = 'xx' + Math.random().toString(36).slice(2);
    const corpo = new Blob([`--${fronteira}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${fronteira}\r\nContent-Type: ${mime}\r\n\r\n`, conteudo, `\r\n--${fronteira}--`]);
    const url = id ? `${UP}/files/${id}?uploadType=multipart&fields=id,modifiedTime` : `${UP}/files?uploadType=multipart&fields=id,modifiedTime`;
    try {
      return await (await api(url, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + fronteira }, body: corpo })).json();
    } catch (e) {
      if (id && e.status === 404) return enviar({ id: null, nome, mime, pai, props, conteudo }); // apagado no Drive: cria de novo
      throw e;
    }
  }
  const renomear = (id, nome) => api(`${API}/files/${id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome }) });
  const lixeira = id => api(`${API}/files/${id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }).catch(() => { });
  const baixarJSON = async id => (await api(`${API}/files/${id}?alt=media`)).json();

  /* Pasta principal: a 2-FOTOVOLTAICO, escolhida uma vez no seletor do Google */
  async function temAcesso(id) {
    try { const r = await (await api(`${API}/files/${id}?fields=id,name,trashed`)).json(); return r.trashed ? null : r; } catch (e) { if (e.relogar) throw e; return null; }
  }
  async function acharConfig() {
    const fs = await listar(`appProperties has { key='app' and value='${CFG.app}' } and appProperties has { key='tipo' and value='config' } and trashed=false`);
    return fs[0] || null;
  }
  function escolherPasta() {
    return new Promise(async (ok, erro) => {
      try {
        if (!window.gapi) await carregar('https://apis.google.com/js/api.js');
        await new Promise(r => gapi.load('picker', r));
        const vista = new google.picker.DocsView(google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes('application/vnd.google-apps.folder').setParent(CFG.pastaPadrao);
        new google.picker.PickerBuilder().addView(vista).setOAuthToken(token.t).setDeveloperKey(CFG.apiKey).setAppId(CFG.appId)
          .setLocale('pt-BR').setTitle('Selecione a pasta onde guardar os orçamentos (2-FOTOVOLTAICO)')
          .setCallback(d => {
            if (d.action === google.picker.Action.PICKED) ok({ id: d.docs[0].id, nome: d.docs[0].name });
            else if (d.action === google.picker.Action.CANCEL) erro(new Error('Nenhuma pasta escolhida'));
          }).build().setVisible(true);
      } catch (e) { erro(e); }
    });
  }

  /* Conectar: login + pasta. Chamar a partir de um toque. */
  async function conectar() {
    status = 'conectando'; erroMsg = ''; avisar();
    try {
      await pedirToken(estado.ligado ? '' : 'consent');
      try { const u = await (await api(`${API}/about?fields=user(emailAddress)`)).json(); estado.email = u.user.emailAddress; } catch (e) { }
      let pasta = null;
      const cfg = await acharConfig();
      if (cfg && cfg.appProperties && cfg.appProperties.pasta) pasta = await temAcesso(cfg.appProperties.pasta);
      if (!pasta) pasta = await temAcesso(CFG.pastaPadrao);
      if (!pasta) { const p = await escolherPasta(); pasta = await temAcesso(p.id) || { id: p.id, name: p.nome }; }
      if (!cfg) await enviar({ nome: 'orcamento-solar-config.json', mime: 'application/json', pai: pasta.id, props: { app: CFG.app, tipo: 'config', pasta: pasta.id }, conteudo: JSON.stringify({ app: CFG.app, pasta: pasta.id, criado: new Date().toISOString() }) });
      estado.ligado = true; estado.pasta = pasta.id; estado.pastaNome = pasta.name || ''; salvarEstado();
      status = 'parado'; avisar();
      return true;
    } catch (e) {
      status = 'erro'; erroMsg = e.message; avisar(); throw e;
    }
  }
  function desconectar() {
    if (token && window.google && google.accounts && google.accounts.oauth2) try { google.accounts.oauth2.revoke(token.t, () => { }); } catch (e) { }
    token = null; gravar(K_TOKEN, null);
    estado = { ligado: false, pasta: null, pastaNome: '', ultimo: null, email: '' }; salvarEstado();
  }

  /* ---- arquivos pendentes (conta CPFL importada sem internet) ---- */
  const idb = () => new Promise((ok, erro) => { const r = indexedDB.open('orcamento-solar', 1); r.onupgradeneeded = () => r.result.createObjectStore('arquivos', { keyPath: 'k' }); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  async function guardarArquivo(orcId, tipo, arquivo) {
    const db = await idb();
    await new Promise((ok, erro) => { const t = db.transaction('arquivos', 'readwrite'); t.objectStore('arquivos').put({ k: orcId + ':' + tipo + ':' + Date.now(), orcId, tipo, nome: arquivo.name || tipo, mime: arquivo.type || 'application/pdf', blob: arquivo }); t.oncomplete = ok; t.onerror = () => erro(t.error); });
  }
  async function pendentes() {
    const db = await idb();
    return new Promise((ok, erro) => { const r = db.transaction('arquivos').objectStore('arquivos').getAll(); r.onsuccess = () => ok(r.result || []); r.onerror = () => erro(r.error); });
  }
  async function removerPendente(k) {
    const db = await idb();
    return new Promise(ok => { const t = db.transaction('arquivos', 'readwrite'); t.objectStore('arquivos').delete(k); t.oncomplete = ok; t.onerror = ok; });
  }

  /* ---- pasta de cada orçamento ---- */
  const nomePasta = o => `ORÇAMENTO SOLAR ${String(o.numero).padStart(3, '0')} - ${(o.cliente.nome || 'SEM NOME').toUpperCase()}`.replace(/[\\/]/g, '-').slice(0, 120);
  async function garantirPasta(o) {
    o.drive = o.drive || {};
    const nome = nomePasta(o);
    if (o.drive.pasta) {
      const p = await temAcesso(o.drive.pasta);
      if (p) { if (p.name !== nome) await renomear(o.drive.pasta, nome); return o.drive.pasta; }
    }
    const achadas = await listar(`appProperties has { key='orc' and value='${o.id}' } and appProperties has { key='tipo' and value='pasta' } and trashed=false`);
    if (achadas[0]) { o.drive.pasta = achadas[0].id; if (achadas[0].name !== nome) await renomear(achadas[0].id, nome); return o.drive.pasta; }
    const p = await criarPasta(nome, estado.pasta, { app: CFG.app, tipo: 'pasta', orc: o.id });
    o.drive.pasta = p.id; return p.id;
  }
  async function enviarOrcamento(o) {
    const pasta = await garantirPasta(o);
    const copia = JSON.parse(JSON.stringify(o));
    const r = await enviar({ id: o.drive.dados, nome: 'orcamento.json', mime: 'application/json', pai: pasta, props: { app: CFG.app, tipo: 'dados', orc: o.id, atualizado: o.atualizado }, conteudo: JSON.stringify(copia, null, 1) });
    o.drive.dados = r.id; o.drive.enviado = o.atualizado;
  }
  async function enviarArquivo(o, tipo, nome, blob, mime) {
    const pasta = await garantirPasta(o);
    o.drive.arquivos = o.drive.arquivos || {};
    const r = await enviar({ id: o.drive.arquivos[tipo], nome, mime, pai: pasta, props: { app: CFG.app, tipo, orc: o.id }, conteudo: blob });
    o.drive.arquivos[tipo] = r.id;
    return { id: r.id, link: `https://drive.google.com/file/d/${r.id}/view` };
  }

  /* ---- sincronizar tudo ----
     orcamentos: lista local (é alterada); excluidos: ids apagados aqui. Retorna o que mudou. */
  let rodando = null;
  function sincronizar(ctx) { if (!rodando) rodando = _sinc(ctx).finally(() => { rodando = null; }); return rodando; }
  async function _sinc({ orcamentos, excluidos, aoMudar }) {
    if (!estado.ligado || !tokenValido()) return { pulou: true };
    status = 'sincronizando'; erroMsg = ''; avisar();
    const res = { enviados: 0, baixados: 0, novos: 0 };
    try {
      // apagados aqui → lixeira do Drive
      for (const id of [...excluidos.lista]) {
        const ps = await listar(`appProperties has { key='orc' and value='${id}' } and appProperties has { key='tipo' and value='pasta' } and trashed=false`, 'files(id)');
        for (const p of ps) await lixeira(p.id);
        excluidos.remover(id);
      }
      const remotos = await listar(`appProperties has { key='app' and value='${CFG.app}' } and appProperties has { key='tipo' and value='dados' } and trashed=false`);
      const porOrc = new Map(remotos.map(f => [f.appProperties.orc, f]));
      const apagadosLa = [];
      for (const o of orcamentos) {
        const r = porOrc.get(o.id);
        // já esteve no Drive, sumiu de lá e não mudou aqui desde então → foi apagado em outro aparelho
        if (!r && o.drive && o.drive.dados && o.drive.enviado && o.atualizado <= o.drive.enviado) { apagadosLa.push(o.id); continue; }
        const remotoData = r ? r.appProperties.atualizado || '' : '';
        if (r && remotoData > o.atualizado) {
          const d = await baixarJSON(r.id);
          d.drive = { ...(d.drive || {}), dados: r.id, enviado: d.atualizado, pasta: (r.parents || [])[0] || (d.drive && d.drive.pasta) };
          Object.keys(o).forEach(k => delete o[k]); Object.assign(o, d); res.baixados++;
        } else if (!r || remotoData < o.atualizado || !o.drive || o.drive.enviado !== o.atualizado) {
          if (r) { o.drive = o.drive || {}; o.drive.dados = r.id; }
          await enviarOrcamento(o); res.enviados++;
        }
        porOrc.delete(o.id);
      }
      for (const id of apagadosLa) { const i = orcamentos.findIndex(x => x.id === id); if (i >= 0) orcamentos.splice(i, 1); res.apagados = (res.apagados || 0) + 1; }
      for (const [orcId, r] of porOrc) {
        if (excluidos.lista.includes(orcId)) continue;
        const d = await baixarJSON(r.id);
        d.drive = { ...(d.drive || {}), dados: r.id, enviado: d.atualizado, pasta: (r.parents || [])[0] };
        orcamentos.push(d); res.novos++;
      }
      // arquivos guardados sem internet (ex.: conta CPFL)
      for (const p of await pendentes()) {
        const o = orcamentos.find(x => x.id === p.orcId);
        if (!o) { await removerPendente(p.k); continue; }
        await enviarArquivo(o, p.tipo, p.nome, p.blob, p.mime);
        await removerPendente(p.k); res.enviados++;
      }
      estado.ultimo = new Date().toISOString(); salvarEstado();
      status = 'parado'; avisar();
      if (aoMudar && (res.baixados || res.novos || res.enviados || res.apagados)) aoMudar(res);
      return res;
    } catch (e) {
      status = 'erro'; erroMsg = e.relogar ? 'Entre de novo no Google' : e.message; avisar();
      throw e;
    }
  }

  window.Drive = {
    info, conectar, desconectar, sincronizar, enviarArquivo, guardarArquivo, tokenValido,
    reconectar: () => pedirToken('').then(() => { status = 'parado'; erroMsg = ''; avisar(); }),
    aoMudarStatus: f => ouvintes.push(f),
    linkPasta: o => o && o.drive && o.drive.pasta ? `https://drive.google.com/drive/folders/${o.drive.pasta}` : (estado.pasta ? `https://drive.google.com/drive/folders/${estado.pasta}` : null)
  };
})();
