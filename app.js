/* Orçamento Solar — Elétrica Ponte
   Tudo fica salvo neste aparelho (localStorage). Backup em arquivo pelo menu Ajustes. */
'use strict';
const VERSAO = '1.4.0';
const C = window.Calc;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- formatação ---------- */
const fmt = (v, d = 0) => (v == null || !isFinite(v)) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtR = (v, d = 2) => (v == null || !isFinite(v)) ? '—' : 'R$ ' + fmt(v, d);
const fmtP = (v, d = 1) => (v == null || !isFinite(v)) ? '—' : fmt(v * 100, d) + '%';
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dataBR = iso => { if (!iso) return ''; const [a, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${a}`; };
const dataExtenso = iso => { const d = new Date(iso + 'T12:00:00'); return `${d.getDate()} de ${C.MESES_LONGOS[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };

/* ---------- armazenamento ---------- */
const CHAVE = 'solar.orcamentos.v1', CHAVE_CFG = 'solar.config.v1';
const lerJSON = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } };
const gravarJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { aviso('Não consegui salvar neste aparelho: ' + e.message, true); return false; } };

const CONFIG_PADRAO = {
  empresa: {
    nome: 'Elétrica Ponte', cnpj: '', endereco: '', cidade: 'Jundiaí',
    email: 'fotovoltaico@eletricaponte.com.br', telefone: '(11) 4587-1469', whatsapp: '', site: 'www.eletricaponte.com.br'
  },
  textos: {
    quemSomos: 'É simples. A Elétrica Ponte está há anos no mercado de energia solar ajudando seus clientes e parceiros a se tornarem seus próprios produtores de energia elétrica e a se livrarem de taxas abusivas, das surpresas das bandeiras tarifárias e da inflação energética, sempre acima da inflação geral. Será um prazer ter você no nosso time.',
    objetivo: 'Difundir e popularizar a energia solar por todo o Brasil.',
    responsabilidades: 'É de responsabilidade da Elétrica Ponte: dimensionamento do sistema; elaboração do projeto; fornecimento dos equipamentos e materiais necessários; acompanhamento junto à distribuidora; instalação do sistema; supervisão e gerenciamento da obra; frete.\nTodos os componentes são instalados de acordo com as instruções e orientações do fabricante, com o projeto de engenharia e com as normas e exigências locais.\nNão é de responsabilidade da Elétrica Ponte: cálculo e reforço/modificações de estrutura; reforço/modificações na rede elétrica; mudança/adaptação de transformador; armazenamento/seguro de material; segurança local; autorização ambiental; autorizações de órgãos municipais/estaduais além da distribuidora de energia; e ajuste de tensão junto à distribuidora.'
  },
  padroes: {
    potModulo: 575, perdas: clone(C.PERDAS_PADRAO), aumentoTarifa: 0.08, reducaoEficiencia: 0.01, tma: 0.15,
    tarifa: 1.0, iluminacao: 25, uf: 'SP', cidade: 'JUNDIAI', consultor: '', validadeDias: 15,
    simultaneidade: 0.3, tusd: 0.52, fioBParte: C.FIO_B_PARTE_PADRAO,
    garantias: [
      { tipo: 'Módulos fotovoltaicos', tempo: '25 anos (desempenho) / 12 anos (produto)' },
      { tipo: 'Inversor', tempo: '10 anos' },
      { tipo: 'Estrutura metálica', tempo: '12 anos' },
      { tipo: 'Instalação do sistema', tempo: '1 ano' }
    ]
  }
};

let config = mesclar(clone(CONFIG_PADRAO), lerJSON(CHAVE_CFG, {}));
if (config.padroes.fioB != null) { delete config.padroes.fioB; }
let orcamentos = lerJSON(CHAVE, []);
function mesclar(base, extra) {
  for (const k in extra) {
    if (extra[k] && typeof extra[k] === 'object' && !Array.isArray(extra[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) mesclar(base[k], extra[k]);
    else base[k] = extra[k];
  }
  return base;
}
const salvarTudo = () => gravarJSON(CHAVE, orcamentos);
const excluidos = {
  get lista() { return lerJSON('solar.excluidos', []); },
  adicionar(id) { const l = this.lista; if (!l.includes(id)) { l.push(id); gravarJSON('solar.excluidos', l); } },
  remover(id) { gravarJSON('solar.excluidos', this.lista.filter(x => x !== id)); }
};
const salvarConfig = () => gravarJSON(CHAVE_CFG, config);

/* ---------- cidades e irradiação (base CRESESB da planilha) ---------- */
let CIDADES = null;
const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
async function carregarCidades() {
  if (CIDADES) return CIDADES;
  const r = await fetch('cidades.json');
  CIDADES = await r.json();
  return CIDADES;
}
const acharCidade = (uf, nome) => CIDADES && CIDADES.find(c => c[1] === uf && c[0] === semAcento(nome));
const nomeBonito = s => String(s || '').toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, w => w.toLowerCase());

/* ---------- modelo de orçamento ---------- */
function novoOrcamento() {
  const p = config.padroes;
  const n = orcamentos.reduce((m, o) => Math.max(m, o.numero || 0), 0) + 1;
  return {
    id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    numero: n, criado: new Date().toISOString(), atualizado: new Date().toISOString(), status: 'rascunho',
    cliente: { nome: '', doc: '', telefone: '', email: '', endereco: '', cep: '', uf: p.uf, cidade: p.cidade },
    local: null,
    uc: { tarifa: p.tarifa, iluminacao: p.iluminacao, ligacao: 'BIFÁSICO', disjuntor: 50, tensao: 127, consumoMinimo: null, area: null },
    ucs: [{ nome: 'UC 01', media: null, meses: Array(12).fill(null) }],
    dim: { potModulo: p.potModulo, perdas: clone(p.perdas), numModulos: null, percentual: 1, simulacao: 1 },
    opcoes: [novaOpcao('string')], opcaoAtiva: 0,
    fin: { aumentoTarifa: p.aumentoTarifa, reducaoEficiencia: p.reducaoEficiencia, tma: p.tma, modo: 'lei14300', anoInicio: new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0), simultaneidade: p.simultaneidade, tusd: p.tusd, fioBParte: p.fioBParte },
    prop: {
      consultor: p.consultor, data: hoje(), validadeDias: p.validadeDias,
      moduloDesc: '', extras: [], garantias: clone(p.garantias),
      formaPagamento: '', comentario: '', observacoes: '', recomendada: null
    }
  };
}
function novaOpcao(tipo, base) {
  const t = C.TIPOS_OPCAO[tipo] || C.TIPOS_OPCAO.string;
  return {
    id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), tipo, nome: t.nome, incluir: true,
    inversorDesc: '', inversorQtd: 1, bateriaDesc: '', bateriaKwh: t.bateria ? 5 : null, simultaneidade: null,
    parcelado: '', custos: base ? clone(base.custos) : C.ITENS_CUSTO.map(nome => ({ nome, valor: null }))
  };
}
/* Orçamentos salvos antes das opções: vira a opção 1 */
function migrar(o) {
  if (!o.opcoes) {
    const op = novaOpcao('string');
    op.custos = o.custos || op.custos; op.inversorDesc = (o.prop && o.prop.inversorDesc) || ''; op.inversorQtd = (o.prop && o.prop.inversorQtd) || 1; op.parcelado = (o.prop && o.prop.valorParcelado) || '';
    o.opcoes = [op]; o.opcaoAtiva = 0; delete o.custos;
  }
  if (o.fin && o.fin.tusd == null) { o.fin.tusd = o.fin.fioB ? +(o.fin.fioB / C.FIO_B_PARTE_PADRAO).toFixed(4) : config.padroes.tusd; o.fin.fioBParte = C.FIO_B_PARTE_PADRAO; delete o.fin.fioB; }
  if (o.opcaoAtiva == null || o.opcaoAtiva >= o.opcoes.length) o.opcaoAtiva = 0;
  return o;
}
orcamentos.forEach(migrar);

function calcular(o) {
  const dim = C.dimensionar({
    potModulo: o.dim.potModulo, perdas: o.dim.perdas, ucs: o.ucs,
    irradiacao: o.local ? o.local.irr : [], numModulos: o.dim.numModulos, percentual: o.dim.percentual, simulacao: o.dim.simulacao,
    ligacao: o.uc.ligacao, disjuntor: o.uc.disjuntor, tensao: o.uc.tensao, consumoMinimo: o.uc.consumoMinimo,
    lat: o.local && o.local.lat, areaDisponivel: o.uc.area
  });
  const dimDe = op => {
    const pot = C.num(op.potModulo), n = C.num(op.numModulos);
    if (pot == null && n == null) return dim;
    const P = pot != null ? pot : C.num(o.dim.potModulo);
    const nn = n != null ? n : (P ? Math.round(dim.sel.kwp * 1000 / P) : 0);
    return C.dimensionar({
      potModulo: P, perdas: o.dim.perdas, ucs: o.ucs, irradiacao: o.local ? o.local.irr : [], numModulos: nn, simulacao: 2,
      ligacao: o.uc.ligacao, disjuntor: o.uc.disjuntor, tensao: o.uc.tensao, consumoMinimo: o.uc.consumoMinimo, lat: o.local && o.local.lat, areaDisponivel: o.uc.area
    });
  };
  const fins = o.opcoes.map(op => {
    const dimOp = dimDe(op);
    const f = C.financeiro({ custos: op.custos, aumentoTarifa: o.fin.aumentoTarifa, reducaoEficiencia: o.fin.reducaoEficiencia, tma: o.fin.tma, tarifa: o.uc.tarifa, iluminacao: o.uc.iluminacao, modo: o.fin.modo, anoInicio: o.fin.anoInicio, simultaneidade: op.simultaneidade != null ? op.simultaneidade : o.fin.simultaneidade, tusd: o.fin.tusd, fioBParte: o.fin.fioBParte, bateriaKwh: C.TIPOS_OPCAO[op.tipo] && C.TIPOS_OPCAO[op.tipo].bateria ? op.bateriaKwh : 0 }, dimOp);
    f.opcao = op; f.dim = dimOp; f.proprio = dimOp !== dim; return f;
  });
  const fin = fins[o.opcaoAtiva] || fins[0];
  const precos = fins.filter(f => f.custo && f.opcao.incluir !== false).map(f => f.custo);
  return { dim, dimBase: dim, fin, fins, aPartirDe: precos.length ? Math.min(...precos) : 0 };
}

/* ---------- navegação ---------- */
let atual = null;       // orçamento aberto
let aba = 'cliente';
let salvarTimer = null;

function ir(rota) { location.hash = rota; }
window.addEventListener('hashchange', rotear);
function rotear() {
  const h = location.hash.replace(/^#\/?/, '');
  const [tela, id, sub] = h.split('/');
  $('#btnVoltar').hidden = !tela || tela === 'lista';
  if (tela === 'orc' && id) {
    const o = orcamentos.find(x => x.id === id);
    if (!o) return ir('lista');
    atual = o; aba = sub || 'cliente';
    telaEditor();
  } else if (tela === 'ajustes') { atual = null; telaAjustes(); }
  else { atual = null; telaLista(); }
  window.scrollTo(0, 0);
}
$('#btnVoltar').onclick = () => { if (atual) { salvarAgora(); ir('lista'); } else ir('lista'); };
$('#btnAjustes').onclick = () => ir('ajustes');

function aviso(msg, erro) {
  const el = $('#aviso');
  el.textContent = msg; el.className = 'aviso-flutuante' + (erro ? ' erro' : ''); el.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => el.hidden = true, erro ? 6000 : 2600);
}

/* ---------- LISTA ---------- */
const STATUS = { rascunho: 'Rascunho', enviado: 'Enviado', negociando: 'Negociando', fechado: 'Fechado', perdido: 'Perdido' };
let filtro = '', filtroStatus = '';
function telaLista() {
  $('#topoTitulo').textContent = 'Orçamento Solar';
  const lista = orcamentos.slice().sort((a, b) => b.atualizado.localeCompare(a.atualizado))
    .filter(o => (!filtroStatus || o.status === filtroStatus) && (!filtro || semAcento(o.cliente.nome + ' ' + o.cliente.cidade + ' ' + o.numero).includes(semAcento(filtro))));
  const totalFechado = orcamentos.filter(o => o.status === 'fechado').reduce((s, o) => s + calcular(o).aPartirDe, 0);
  $('#app').innerHTML = `
  <section class="lista">
    <div class="lista-topo">
      <button class="btn btn-prim btn-grande" id="btnNovo">＋ Novo orçamento</button>
      <label class="btn btn-grande">📄 Novo a partir da conta CPFL<input type="file" id="inContaNova" accept="application/pdf,.pdf" hidden></label>
      <div class="busca">
        <input type="search" id="busca" placeholder="Buscar cliente, cidade ou nº" value="${esc(filtro)}">
        <select id="filtroStatus"><option value="">Todos</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${filtroStatus === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      </div>
    </div>
    ${orcamentos.length ? `<div class="resumo-lista"><span>${orcamentos.length} orçamento${orcamentos.length > 1 ? 's' : ''}</span><span>${orcamentos.filter(o => o.status === 'fechado').length} fechado(s) · ${fmtR(totalFechado, 0)}</span></div>` : ''}
    <div class="cards">
      ${lista.map(o => { const r = calcular(o); return `
      <article class="card-orc" data-id="${o.id}">
        <div class="card-orc-cab"><span class="num">#${String(o.numero).padStart(3, '0')}</span><span class="status st-${o.status}">${STATUS[o.status]}</span></div>
        <h3>${esc(o.cliente.nome || 'Sem nome')}</h3>
        <p class="sub">${esc(nomeBonito(o.cliente.cidade))}${o.cliente.uf ? ' – ' + esc(o.cliente.uf) : ''} · ${dataBR(o.atualizado)}</p>
        <div class="card-orc-num"><div><b>${fmt(r.fin.dim.sel.kwp, 2)}</b><small>kWp</small></div><div><b>${r.fin.dim.sel.modulos || 0}</b><small>módulos</small></div><div><b>${r.aPartirDe ? fmtR(r.aPartirDe, 0) : '—'}</b><small>${r.fins.filter(f => f.opcao.incluir !== false).length > 1 ? 'a partir de · ' + r.fins.filter(f => f.opcao.incluir !== false).length + ' opções' : 'investimento'}</small></div></div>
      </article>`; }).join('') || `<div class="vazio">${orcamentos.length ? 'Nenhum orçamento encontrado.' : 'Nenhum orçamento ainda. Toque em <b>Novo orçamento</b> para começar.'}</div>`}
    </div>
  </section>`;
  $('#btnNovo').onclick = () => { const o = novoOrcamento(); orcamentos.push(o); salvarTudo(); ir('orc/' + o.id + '/cliente'); };
  $('#inContaNova').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const o = novoOrcamento();
    importarConta(f, o, () => { orcamentos.push(o); salvarTudo(); ir('orc/' + o.id + '/consumo'); });
  };
  $('#busca').oninput = e => { filtro = e.target.value; const p = e.target.selectionStart; telaLista(); const b = $('#busca'); b.focus(); b.setSelectionRange(p, p); };
  $('#filtroStatus').onchange = e => { filtroStatus = e.target.value; telaLista(); };
  $$('.card-orc').forEach(c => c.onclick = () => ir('orc/' + c.dataset.id + '/cliente'));
}

/* ---------- EDITOR ---------- */
const ABAS = [['cliente', 'Cliente'], ['consumo', 'Consumo'], ['dimensionamento', 'Sistema'], ['orcamento', 'Financeiro'], ['proposta', 'Proposta']];

function telaEditor() {
  const o = atual;
  $('#topoTitulo').textContent = '#' + String(o.numero).padStart(3, '0') + (o.cliente.nome ? ' · ' + o.cliente.nome : '');
  $('#app').innerHTML = `
  <nav class="abas">${ABAS.map(([k, v], i) => `<button data-aba="${k}" class="${aba === k ? 'ativa' : ''}"><span>${i + 1}</span>${v}</button>`).join('')}</nav>
  <div class="mini-resumo" id="miniResumo"></div>
  <div class="editor">
    <div class="editor-form" id="form"></div>
    <aside class="painel" id="painel"></aside>
  </div>`;
  $$('.abas button').forEach(b => b.onclick = () => { salvarAgora(); ir('orc/' + o.id + '/' + b.dataset.aba); });
  ({ cliente: formCliente, consumo: formConsumo, dimensionamento: formDim, orcamento: formFin, proposta: formProposta }[aba] || formCliente)();
  ligarCampos($('#form'));
  atualizarPainel();
  const at = $('.abas .ativa'); if (at) at.scrollIntoView({ inline: 'center', block: 'nearest' });
}

/* Campos ligados ao objeto: data-p="caminho.no.objeto", data-t="num|pct|txt" */
function getP(obj, path) { return path.split('.').reduce((a, k) => a == null ? a : a[k], obj); }
function setP(obj, path, v) { const ks = path.split('.'); const u = ks.pop(); const alvo = ks.reduce((a, k) => a[k], obj); alvo[u] = v; }
function valorCampo(path, t) {
  const v = getP(atual, path);
  if (v == null || v === '') return '';
  if (t === 'pct') return fmtInput(v * 100);
  if (t === 'num') return fmtInput(v);
  return v;
}
const fmtInput = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 6, useGrouping: false });
function campo(rotulo, path, t = 'txt', extra = {}) {
  const tipo = t === 'txt' ? (extra.tipo || 'text') : 'text';
  const modo = t === 'txt' ? (extra.modo || '') : 'decimal';
  const sufixo = extra.sufixo || (t === 'pct' ? '%' : '');
  return `<label class="campo ${extra.cls || ''}"><span>${rotulo}</span><div class="entrada">${extra.prefixo ? `<i>${extra.prefixo}</i>` : ''}<input type="${tipo}" ${modo ? `inputmode="${modo}"` : ''} data-p="${path}" data-t="${t}" value="${esc(valorCampo(path, t))}" placeholder="${esc(extra.ph || '')}" ${extra.attrs || ''}>${sufixo ? `<i>${sufixo}</i>` : ''}</div>${extra.ajuda ? `<small>${extra.ajuda}</small>` : ''}</label>`;
}
function selecao(rotulo, path, opcoes, extra = {}) {
  const v = getP(atual, path);
  return `<label class="campo ${extra.cls || ''}"><span>${rotulo}</span><div class="entrada"><select data-p="${path}" data-t="${extra.t || 'txt'}">${opcoes.map(op => { const [val, txt] = Array.isArray(op) ? op : [op, op]; return `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select></div>${extra.ajuda ? `<small>${extra.ajuda}</small>` : ''}</label>`;
}
function texto(rotulo, path, extra = {}) {
  return `<label class="campo ${extra.cls || 'larg'}"><span>${rotulo}</span><textarea data-p="${path}" data-t="txt" rows="${extra.linhas || 3}" placeholder="${esc(extra.ph || '')}">${esc(getP(atual, path) || '')}</textarea></label>`;
}
function ligarCampos(raiz) {
  $$('[data-p]', raiz).forEach(el => {
    const ev = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      const t = el.dataset.t;
      let v = el.value;
      if (t === 'num') v = C.num(v);
      else if (t === 'pct') { v = C.num(v); v = v == null ? null : v / 100; }
      else if (t === 'int') v = parseInt(v, 10);
      setP(atual, el.dataset.p, v);
      if (el.dataset.depois) acoesDepois[el.dataset.depois](el);
      mudou();
    });
  });
}
const acoesDepois = {};
function mudou() {
  atual.atualizado = new Date().toISOString();
  clearTimeout(salvarTimer); salvarTimer = setTimeout(salvarAgora, 400);
  agendarSinc();
  atualizarPainel();
  const fn = { consumo: atualizarConsumo, dimensionamento: atualizarDim, orcamento: atualizarFin }[aba];
  if (fn) fn();
}
function salvarAgora() { clearTimeout(salvarTimer); if (atual) salvarTudo(); }

/* Painel lateral com o resumo do orçamento */
function atualizarPainel() {
  const p = $('#painel'); if (!p) return;
  const { fin } = calcular(atual); const dim = fin.dim;
  const pend = pendencias(atual, dim, fin);
  const mini = $('#miniResumo');
  if (mini) mini.innerHTML = `<b>${fmt(dim.sel.kwp, 2)} kWp</b><span>${dim.sel.modulos || 0} mód.</span><span>${fin.custo ? fmtR(fin.custo, 0) : 'sem preço'}</span><span>${fin.payback ? C.textoPayback(fin.payback) : ''}</span>${pend.length ? `<i title="${esc(pend.map(x => x.txt).join(' · '))}">${pend.length}</i>` : '<em>✓</em>'}`;
  p.innerHTML = `
    <div class="painel-kwp"><b>${fmt(dim.sel.kwp, 2)}</b> kWp<small>${dim.sel.modulos || 0} módulos de ${fmt(fin.proprio && C.num(fin.opcao.potModulo) ? fin.opcao.potModulo : atual.dim.potModulo)} W${atual.opcoes.length > 1 ? ' · ' + esc(fin.opcao.nome) : ''}</small></div>
    <dl class="painel-lista">
      <div><dt>Consumo médio</dt><dd>${fmt(dim.mediaMensal)} kWh/mês</dd></div>
      <div><dt>Geração média</dt><dd>${fmt(dim.geracaoMediaMensal)} kWh/mês</dd></div>
      <div><dt>Atende</dt><dd>${fmtP(dim.sel.relacao, 0)} do consumo</dd></div>
      <div><dt>Área</dt><dd>${fmt(dim.sel.area, 1)} m²</dd></div>
      ${atual.opcoes.length > 1 ? `<div><dt>Opção</dt><dd>${esc(fin.opcao.nome)}</dd></div>` : ''}
      <div><dt>Investimento</dt><dd>${fin.custo ? fmtR(fin.custo, 0) : '—'}</dd></div>
      <div><dt>R$/Wp</dt><dd>${fin.precoWp ? fmtR(fin.precoWp) : '—'}</dd></div>
      <div><dt>Payback</dt><dd>${C.textoPayback(fin.payback)}</dd></div>
    </dl>
    ${pend.length ? `<ul class="pendencias">${pend.map(x => `<li class="${x.tipo || ''}">${x.txt}</li>`).join('')}</ul>` : '<p class="tudo-ok">✓ Pronto para gerar a proposta</p>'}
    <label class="campo"><span>Situação</span><div class="entrada"><select id="selStatus">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${atual.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div></label>
    ${atual.drive && atual.drive.pasta ? `<a class="link-drive" href="${Drive.linkPasta(atual)}" target="_blank" rel="noopener">📁 Abrir pasta no Google Drive</a>` : ''}
    <div class="painel-botoes">
      <button class="btn" id="btnDuplicar">Duplicar</button>
      <button class="btn btn-perigo" id="btnExcluir">Excluir</button>
    </div>`;
  $('#selStatus').onchange = e => { atual.status = e.target.value; mudou(); };
  $('#btnDuplicar').onclick = () => {
    const c = clone(atual); const n = novoOrcamento();
    Object.assign(c, { id: n.id, numero: n.numero, criado: n.criado, atualizado: n.atualizado, status: 'rascunho' });
    c.prop.data = hoje(); delete c.drive; c.opcoes.forEach(op => op.id = novaOpcao(op.tipo).id); c.prop.recomendada = null; orcamentos.push(c); salvarTudo(); aviso('Cópia criada (#' + String(c.numero).padStart(3, '0') + ')'); ir('orc/' + c.id + '/' + aba);
  };
  $('#btnExcluir').onclick = () => {
    const noDrive = Drive.info().ligado && atual.drive && atual.drive.pasta;
    if (!confirm('Excluir o orçamento #' + atual.numero + (atual.cliente.nome ? ' de ' + atual.cliente.nome : '') + '?' + (noDrive ? '\n\nA pasta dele no Google Drive vai para a lixeira do Drive (dá para recuperar por 30 dias).' : ' Isso não pode ser desfeito.'))) return;
    if (Drive.info().ligado) excluidos.adicionar(atual.id);
    orcamentos = orcamentos.filter(x => x.id !== atual.id); salvarTudo(); atual = null; ir('lista'); agendarSinc(500);
  };
}
function pendencias(o, dim, fin) {
  const p = [];
  if (!o.cliente.nome) p.push({ txt: 'Falta o nome do cliente' });
  if (!o.local) p.push({ txt: 'Escolha a cidade (para a irradiação)' });
  if (!dim.mediaMensal) p.push({ txt: 'Falta o consumo' });
  if (!C.num(o.uc.tarifa)) p.push({ txt: 'Falta a tarifa do kWh' });
  if (o.dim.simulacao === 2 && !C.num(o.dim.numModulos)) p.push({ txt: 'Informe o número de módulos' });
  o.opcoes.forEach((op, i) => { if (op.incluir !== false && !calcular(o).fins[i].custo) p.push({ txt: `Falta o preço da opção “${esc(op.nome)}”` }); });
  if (dim.areaDisponivel && dim.sel.area > dim.areaDisponivel) p.push({ tipo: 'alerta', txt: `Área necessária (${fmt(dim.sel.area, 1)} m²) maior que a disponível (${fmt(dim.areaDisponivel, 1)} m²)` });
  if (dim.potDisponibilizada && dim.sel.kwp > dim.potDisponibilizada) p.push({ tipo: 'alerta', txt: `Potência (${fmt(dim.sel.kwp, 2)} kWp) acima da disponibilizada pelo padrão (${fmt(dim.potDisponibilizada, 2)} kW). Pode exigir aumento de carga.` });
  return p;
}

/* ----- aba 1: cliente ----- */
function formCliente() {
  const o = atual;
  $('#form').innerHTML = `
  <section class="bloco bloco-conta"><div><b>Tem a conta de energia?</b><span>Importe o PDF da conta CPFL e eu preencho cliente, endereço, ligação, tarifa e o consumo dos últimos 12 meses.</span></div>
    <label class="btn btn-prim">📄 Importar conta CPFL<input type="file" id="inConta" accept="application/pdf,.pdf" hidden></label></section>
  <section class="bloco"><h2>Dados do cliente</h2>
    <div class="grade">
      ${campo('Cliente', 'cliente.nome', 'txt', { cls: 'larg', ph: 'Nome ou razão social' })}
      ${campo('CPF / CNPJ', 'cliente.doc', 'txt', { modo: 'numeric' })}
      ${campo('Telefone', 'cliente.telefone', 'txt', { tipo: 'tel' })}
      ${campo('E-mail', 'cliente.email', 'txt', { tipo: 'email' })}
      ${campo('Endereço', 'cliente.endereco', 'txt', { cls: 'larg' })}
      ${campo('CEP', 'cliente.cep', 'txt', { modo: 'numeric' })}
      <label class="campo"><span>Estado</span><div class="entrada"><select id="selUF">${UFS.map(u => `<option ${o.cliente.uf === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div></label>
      <label class="campo larg"><span>Cidade</span><div class="entrada"><input id="inCidade" list="dlCidades" value="${esc(nomeBonito(o.cliente.cidade))}" placeholder="Digite e escolha na lista" autocomplete="off"></div><small id="infoCidade"></small></label>
      <datalist id="dlCidades"></datalist>
    </div>
  </section>
  <section class="bloco"><h2>Unidade consumidora</h2>
    <div class="grade">
      ${campo('Valor do kWh (com impostos)', 'uc.tarifa', 'num', { prefixo: 'R$', ajuda: 'Total da conta ÷ kWh consumidos' })}
      ${campo('Iluminação pública', 'uc.iluminacao', 'num', { prefixo: 'R$', sufixo: '/mês' })}
      ${selecao('Tipo de ligação', 'uc.ligacao', Object.keys(C.LIGACOES))}
      ${campo('Disjuntor de entrada', 'uc.disjuntor', 'num', { sufixo: 'A' })}
      ${selecao('Tensão fase-neutro', 'uc.tensao', [[127, '127 V'], [220, '220 V']], { t: 'num' })}
      ${campo('Consumo mínimo', 'uc.consumoMinimo', 'num', { sufixo: 'kWh', ph: String(C.LIGACOES[o.uc.ligacao].consumoMinimo), ajuda: 'Vazio = padrão da ligação (30/50/100)' })}
      ${campo('Área disponível p/ módulos', 'uc.area', 'num', { sufixo: 'm²' })}
    </div>
  </section>
  <div class="navega"><span></span><button class="btn btn-prim" onclick="ir('orc/${o.id}/consumo')">Próximo: consumo ›</button></div>`;
  $('[data-p="uc.ligacao"]').dataset.depois = 'ligacao';
  acoesDepois.ligacao = () => { $('[data-p="uc.consumoMinimo"]').placeholder = C.LIGACOES[atual.uc.ligacao].consumoMinimo; };
  $('[data-p="cliente.nome"]').addEventListener('input', () => $('#topoTitulo').textContent = '#' + String(o.numero).padStart(3, '0') + ' · ' + o.cliente.nome);
  const preencherCidades = () => {
    const uf = $('#selUF').value;
    $('#dlCidades').innerHTML = (CIDADES || []).filter(c => c[1] === uf).map(c => `<option value="${esc(nomeBonito(c[0]))}">`).join('');
  };
  const info = () => {
    $('#infoCidade').innerHTML = o.local ? `Lat ${fmt(o.local.lat, 2)}° · Long ${fmt(o.local.lon, 2)}° · irradiação média ${fmt(C.num(o.local.irr.reduce((a, b) => a + b, 0) / 12), 2)} kWh/m²·dia` : (o.cliente.cidade ? '<span class="txt-erro">Cidade não encontrada na base — escolha uma da lista</span>' : '');
  };
  const escolher = () => {
    const uf = $('#selUF').value, nome = $('#inCidade').value;
    o.cliente.uf = uf; o.cliente.cidade = semAcento(nome);
    const c = acharCidade(uf, nome);
    if (c) { const manual = o.local && o.local.manual; o.local = { lat: c[2], lon: c[3], irr: c[4].slice(), cidade: c[0], uf: c[1] }; if (manual) aviso('Irradiação atualizada para a nova cidade'); }
    else o.local = null;
    info(); mudou();
  };
  carregarCidades().then(() => { preencherCidades(); if (!o.local && o.cliente.cidade) escolher(); info(); });
  $('#inConta').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    importarConta(f, o, () => { salvarTudo(); telaEditor(); });
  };
  $('#selUF').onchange = () => { preencherCidades(); $('#inCidade').value = ''; escolher(); };
  $('#inCidade').addEventListener('input', escolher);
  info();
}

/* ----- aba 2: consumo ----- */
function formConsumo() {
  const o = atual;
  $('#form').innerHTML = `
  <section class="bloco"><h2>Consumo de energia (kWh)</h2>
    <p class="dica">Coloque a <b>média</b> de cada unidade consumidora. Se tiver o histórico da conta, preencha mês a mês — o que ficar vazio usa a média.</p>
    <div class="tabela-rolagem"><table class="tab-consumo" id="tabConsumo"></table></div>
    <div class="linha-botoes">
      <button class="btn" id="btnAddUC" ${o.ucs.length >= 5 ? 'disabled' : ''}>＋ Unidade consumidora</button>
      <button class="btn" id="btnColar">Colar histórico</button>
    </div>
  </section>
  <section class="bloco"><h2>Resumo</h2><div id="resConsumo"></div></section>
  <div class="navega"><button class="btn" onclick="ir('orc/${o.id}/cliente')">‹ Cliente</button><button class="btn btn-prim" onclick="ir('orc/${o.id}/dimensionamento')">Próximo: sistema ›</button></div>`;
  desenharTabConsumo();
  $('#btnAddUC').onclick = () => { o.ucs.push({ nome: 'UC ' + String(o.ucs.length + 1).padStart(2, '0'), media: null, meses: Array(12).fill(null) }); formConsumo(); ligarCampos($('#form')); mudou(); };
  $('#btnColar').onclick = () => {
    const t = prompt('Cole os 12 valores de consumo (kWh) da UC 01, de janeiro a dezembro, separados por espaço, vírgula ou quebra de linha:');
    if (!t) return;
    const vals = t.split(/[\s;\t]+|,(?=\s)|\n/).map(C.num).filter(v => v != null);
    if (vals.length !== 12) return aviso('Encontrei ' + vals.length + ' valores; preciso de 12.', true);
    o.ucs[0].meses = vals; o.ucs[0].media = Math.round(vals.reduce((a, b) => a + b, 0) / 12);
    formConsumo(); ligarCampos($('#form')); mudou();
  };
  atualizarConsumo();
}
function desenharTabConsumo() {
  const o = atual;
  let h = `<thead><tr><th>Mês</th>${o.ucs.map((u, i) => `<th><input class="nome-uc" data-p="ucs.${i}.nome" data-t="txt" value="${esc(u.nome)}">${i > 0 ? `<button class="x" data-rem="${i}" title="Remover">×</button>` : ''}</th>`).join('')}<th>Total</th></tr></thead><tbody>`;
  h += `<tr class="linha-media"><th>Média</th>${o.ucs.map((u, i) => `<td><input inputmode="decimal" data-p="ucs.${i}.media" data-t="num" value="${esc(valorCampo('ucs.' + i + '.media', 'num'))}"></td>`).join('')}<td class="tot" id="totMedia"></td></tr>`;
  C.MESES_LONGOS.forEach((m, k) => {
    h += `<tr><th>${m}</th>${o.ucs.map((u, i) => `<td><input inputmode="decimal" data-p="ucs.${i}.meses.${k}" data-t="num" value="${esc(valorCampo('ucs.' + i + '.meses.' + k, 'num'))}" placeholder="${u.media != null ? fmt(u.media) : ''}"></td>`).join('')}<td class="tot" data-tot="${k}"></td></tr>`;
  });
  $('#tabConsumo').innerHTML = h + '</tbody>';
  $$('[data-rem]').forEach(b => b.onclick = () => { o.ucs.splice(+b.dataset.rem, 1); formConsumo(); ligarCampos($('#form')); mudou(); });
}
function atualizarConsumo() {
  const o = atual; const { dim } = calcular(o);
  $$('.tab-consumo [data-p$=".media"]').forEach(inp => { const i = inp.dataset.p.split('.')[1]; $$(`[data-p^="ucs.${i}.meses."]`).forEach(x => x.placeholder = o.ucs[i].media != null ? fmt(o.ucs[i].media) : ''); });
  $('#totMedia').textContent = fmt(o.ucs.reduce((s, u) => s + (C.num(u.media) || 0), 0));
  $$('[data-tot]').forEach(td => td.textContent = fmt(dim.consMes[td.dataset.tot]));
  $('#resConsumo').innerHTML = `
    <div class="kpis"><div><small>Média mensal</small><b>${fmt(dim.mediaMensal)} kWh</b></div><div><small>Média diária</small><b>${fmt(dim.diario, 1)} kWh</b></div><div><small>Consumo anual</small><b>${fmt(dim.anual)} kWh</b></div><div><small>Conta média hoje</small><b>${fmtR(dim.mediaMensal * (C.num(o.uc.tarifa) || 0) + (C.num(o.uc.iluminacao) || 0), 0)}</b></div></div>
    ${Graficos.grafico({ rotulos: C.MESES, barras: [{ nome: 'Consumo (kWh)', valores: dim.consMes, cor: '#8d84b8' }], altura: 220 })}`;
}

/* ----- aba 3: dimensionamento ----- */
function formDim() {
  const o = atual;
  $('#form').innerHTML = `
  <section class="bloco"><h2>Módulos e simulação</h2>
    <div class="grade">
      ${campo('Potência do módulo', 'dim.potModulo', 'num', { sufixo: 'W' })}
      ${campo('Nº de módulos (simulação 2)', 'dim.numModulos', 'num', { sufixo: 'un' })}
      ${campo('% do consumo desejado (simulação 3)', 'dim.percentual', 'pct')}
    </div>
    <div class="sims" id="sims"></div>
  </section>
  <section class="bloco"><h2>Geração × consumo</h2><div id="grafDim"></div><div id="tabGer"></div></section>
  <section class="bloco"><h2>Perdas do sistema</h2>
    <div class="perdas">${o.dim.perdas.map((p, i) => `<label class="campo"><span>${esc(p.nome)} <em>${p.faixa}</em></span><div class="entrada"><input inputmode="decimal" data-p="dim.perdas.${i}.valor" data-t="pct" value="${esc(valorCampo('dim.perdas.' + i + '.valor', 'pct'))}"><i>%</i></div></label>`).join('')}</div>
    <p class="rendimento" id="rendimento"></p>
  </section>
  <section class="bloco"><h2>Local e irradiação</h2>
    <div id="infoLocal"></div>
    <details><summary>Editar irradiação manualmente</summary>
      <p class="dica">Valores em kWh/m²·dia (plano horizontal, base CRESESB da planilha). Para voltar ao padrão, escolha a cidade de novo na aba Cliente.</p>
      <div class="grade-meses">${o.local ? C.MESES.map((m, k) => `<label class="campo"><span>${m}</span><div class="entrada"><input inputmode="decimal" data-p="local.irr.${k}" data-t="num" data-depois="irrManual" value="${esc(valorCampo('local.irr.' + k, 'num'))}"></div></label>`).join('') : '<p>Escolha a cidade primeiro.</p>'}</div>
    </details>
  </section>
  <div class="navega"><button class="btn" onclick="ir('orc/${o.id}/consumo')">‹ Consumo</button><button class="btn btn-prim" onclick="ir('orc/${o.id}/orcamento')">Próximo: financeiro ›</button></div>`;
  acoesDepois.irrManual = () => { atual.local.manual = true; };
  atualizarDim();
}
function atualizarDim() {
  const o = atual; const { dim } = calcular(o);
  const nomes = ['Atender 100% do consumo', 'Por número de módulos', 'Percentual do consumo (' + fmtP(C.num(o.dim.percentual) || 1, 0) + ')'];
  $('#sims').innerHTML = dim.sims.map((s, i) => `
    <button class="sim ${o.dim.simulacao === i + 1 ? 'escolhida' : ''}" data-sim="${i + 1}">
      <span class="sim-t">${i + 1} · ${nomes[i]}</span>
      <b>${fmt(s.kwp, 2)} kWp</b>
      <span>${s.modulos} módulos · ${fmt(s.area, 1)} m²</span>
      <span>${fmt(s.geracaoAnual / 12)} kWh/mês · ${fmtP(s.relacao, 0)}</span>
      ${o.dim.simulacao === i + 1 ? '<em>Escolhida</em>' : '<em class="usar">Usar esta</em>'}
    </button>`).join('');
  $$('[data-sim]').forEach(b => b.onclick = () => { o.dim.simulacao = +b.dataset.sim; if (o.dim.simulacao === 2 && !C.num(o.dim.numModulos)) { o.dim.numModulos = dim.sims[0].modulos; $('[data-p="dim.numModulos"]').value = o.dim.numModulos; } mudou(); });
  $('#grafDim').innerHTML = Graficos.grafico({ rotulos: C.MESES, barras: [{ nome: 'Geração estimada', valores: dim.geracaoMensal, cor: '#f2a900' }, { nome: 'Consumo', valores: dim.consMes, cor: '#8d84b8' }], altura: 240 });
  $('#tabGer').innerHTML = `<div class="kpis"><div><small>Geração média</small><b>${fmt(dim.geracaoMediaMensal)} kWh/mês</b></div><div><small>Geração anual</small><b>${fmt(dim.sel.geracaoAnual)} kWh</b></div><div><small>Relação geração/consumo</small><b>${fmtP(dim.sel.relacao, 1)}</b></div><div><small>Potência disponibilizada</small><b>${fmt(dim.potDisponibilizada, 2)} kW</b></div></div>`;
  $('#rendimento').innerHTML = `Rendimento do sistema: <b>${fmtP(dim.rendimento, 1)}</b> <span class="${dim.rendimento < 0.75 || dim.rendimento > 0.85 ? 'txt-erro' : 'txt-ok'}">(faixa usual 75–85%)</span>`;
  $('#infoLocal').innerHTML = o.local ? `
    <div class="kpis"><div><small>Cidade</small><b>${esc(nomeBonito(o.local.cidade))} – ${esc(o.local.uf)}</b></div><div><small>Lat / Long</small><b>${fmt(o.local.lat, 2)}° / ${fmt(o.local.lon, 2)}°</b></div><div><small>Inclinação ideal</small><b>≈ ${fmt(dim.inclinacaoIdeal, 0)}°</b></div><div><small>Irradiação média</small><b>${fmt(dim.irrDia, 2)} kWh/m²·dia</b></div></div>
    ${o.local.manual ? '<p class="dica">⚠ Irradiação editada manualmente.</p>' : ''}
    ${Graficos.grafico({ rotulos: C.MESES, linhas: [{ nome: 'Irradiação (kWh/m²·dia)', valores: dim.irr, cor: '#d7141f' }], altura: 180 })}`
    : '<p class="txt-erro">Escolha a cidade na aba Cliente.</p>';
}

/* ----- aba 4: financeiro (uma ou mais opções de equipamento) ----- */
function formFin() {
  const o = atual; const i = o.opcaoAtiva; const op = o.opcoes[i];
  const ehBat = C.TIPOS_OPCAO[op.tipo] && C.TIPOS_OPCAO[op.tipo].bateria;
  $('#form').innerHTML = `
  <section class="bloco"><h2>Opções de proposta</h2>
    <p class="dica">Monte uma opção para cada tipo de sistema. O dimensionamento (módulos, kWp, geração) é o mesmo; mudam equipamentos e preço.</p>
    <div class="chips">${o.opcoes.map((x, k) => { const f = calcular(o).fins[k]; return `<button class="chip ${k === i ? 'ativa' : ''} ${x.incluir === false ? 'fora' : ''}" data-op="${k}"><b>${esc(x.nome || 'Opção ' + (k + 1))}</b><small>${f.custo ? fmtR(f.custo, 0) : 'sem preço'}</small></button>`; }).join('')}
      <label class="chip chip-add">＋ Opção<select id="addOpcao"><option value="">Adicionar…</option>${Object.entries(C.TIPOS_OPCAO).map(([k, v]) => `<option value="${k}">${v.nome}</option>`).join('')}</select></label>
    </div>
  </section>
  <section class="bloco bloco-opcao"><h2>${esc(op.nome || 'Opção')}</h2>
    <div class="grade">
      ${campo('Nome da opção', `opcoes.${i}.nome`, 'txt', { cls: 'larg', ph: 'Ex.: Inversor string' })}
      ${selecao('Tipo', `opcoes.${i}.tipo`, Object.entries(C.TIPOS_OPCAO).map(([k, v]) => [k, v.nome]))}
      ${campo('Potência da placa nesta opção', `opcoes.${i}.potModulo`, 'num', { sufixo: 'W', ph: fmt(C.num(o.dim.potModulo)), ajuda: 'Vazio = a mesma da aba Sistema' })}
      ${campo('Nº de placas nesta opção', `opcoes.${i}.numModulos`, 'num', { sufixo: 'un', ph: String(calcular(o).fins[i].dim.sel.modulos || ''), ajuda: 'Vazio = mesma potência (kWp) do sistema' })}
      <div class="campo larg"><div class="sistema-opcao" id="sisOpcao"></div></div>
      ${campo('Inversor / microinversor', `opcoes.${i}.inversorDesc`, 'txt', { ph: 'Marca e modelo' })}
      ${campo('Quantidade', `opcoes.${i}.inversorQtd`, 'num', { sufixo: 'un' })}
      ${ehBat ? campo('Bateria', `opcoes.${i}.bateriaDesc`, 'txt', { ph: 'Marca e modelo' }) + campo('Capacidade da bateria', `opcoes.${i}.bateriaKwh`, 'num', { sufixo: 'kWh' }) : ''}
      ${campo('Consumo simultâneo desta opção', `opcoes.${i}.simultaneidade`, 'pct', { ph: fmtInput((C.num(o.fin.simultaneidade) || 0) * 100), ajuda: 'Vazio = valor geral das premissas' })}
      ${campo('Valor parcelado (texto)', `opcoes.${i}.parcelado`, 'txt', { cls: 'larg', ph: 'Ex.: 60× de R$ 480,00 no financiamento' })}
    </div>
    <h3>Composição do preço</h3>
    <div class="custos">${op.custos.map((c, k) => `<div class="custo-linha"><input class="custo-nome" data-p="opcoes.${i}.custos.${k}.nome" data-t="txt" value="${esc(c.nome)}"><div class="entrada"><i>R$</i><input inputmode="decimal" data-p="opcoes.${i}.custos.${k}.valor" data-t="num" value="${esc(valorCampo('opcoes.' + i + '.custos.' + k + '.valor', 'num'))}"></div></div>`).join('')}</div>
    <div class="linha-botoes"><button class="btn" id="btnAddCusto">＋ Item de custo</button></div>
    <div class="total-custo" id="totalCusto"></div>
    <div class="linha-botoes">
      <label class="check"><input type="checkbox" id="chkIncluir" ${op.incluir !== false ? 'checked' : ''}> Incluir na proposta</label>
      <span class="espaco"></span>
      <button class="btn" id="btnDupOpcao">Duplicar opção</button>
      ${o.opcoes.length > 1 ? '<button class="btn btn-perigo" id="btnRemOpcao">Remover opção</button>' : ''}
    </div>
  </section>
  <section class="bloco"><h2>Premissas (valem para todas as opções)</h2>
    <div class="grade">
      ${campo('Aumento anual da tarifa', 'fin.aumentoTarifa', 'pct')}
      ${campo('Perda de eficiência dos módulos', 'fin.reducaoEficiencia', 'pct', { sufixo: '%/ano' })}
      ${campo('TMA (Selic / taxa de comparação)', 'fin.tma', 'pct', { sufixo: '%/ano' })}
      ${selecao('Modelo de cálculo da economia', 'fin.modo', [['lei14300', 'Atual (Lei 14.300, com Fio B)'], ['planilha', 'Igual à planilha antiga (sem Fio B)']], { cls: 'larg' })}
    </div>
    <div class="grade" id="gradeLei" ${o.fin.modo === 'lei14300' ? '' : 'hidden'}>
      ${campo('Ano de conexão', 'fin.anoInicio', 'num', { ajuda: 'Define o % do Fio B no 1º ano' })}
      ${campo('Consumo simultâneo à geração', 'fin.simultaneidade', 'pct', { ajuda: 'Residência 20–40%; comércio diurno 50–70%' })}
      ${campo('TUSD da conta (com impostos)', 'fin.tusd', 'num', { prefixo: 'R$', sufixo: '/kWh', ajuda: 'Na conta CPFL: “Consumo Uso Sistema – TUSD”, coluna tarifa com tributos' })}
      ${campo('Fio B dentro da TUSD', 'fin.fioBParte', 'pct', { ajuda: 'CPFL Piratininga B1: 47,8% (tabela ANEEL do SCEE)' })}
    </div>
    <div id="infoFioB"></div>
  </section>
  <section class="bloco"><h2>Comparativo das opções</h2><div id="compOpcoes" class="tabela-rolagem"></div></section>
  <section class="bloco"><h2>Resultado · ${esc(op.nome)}</h2><div id="resFin"></div></section>
  <section class="bloco"><h2>Fluxo de caixa (25 anos) · ${esc(op.nome)}</h2><div id="tabFluxo" class="tabela-rolagem"></div></section>
  <div class="navega"><button class="btn" onclick="ir('orc/${o.id}/dimensionamento')">‹ Sistema</button><button class="btn btn-prim" onclick="ir('orc/${o.id}/proposta')">Próximo: proposta ›</button></div>`;
  const refazer = () => { formFin(); ligarCampos($('#form')); mudou(); };
  $('[data-p="fin.modo"]').dataset.depois = 'modo';
  acoesDepois.modo = () => { $('#gradeLei').hidden = atual.fin.modo !== 'lei14300'; };
  $(`[data-p="opcoes.${i}.tipo"]`).dataset.depois = 'tipoOpcao';
  acoesDepois.tipoOpcao = () => {
    const x = atual.opcoes[atual.opcaoAtiva]; const t = C.TIPOS_OPCAO[x.tipo];
    if (Object.values(C.TIPOS_OPCAO).some(v => v.nome === x.nome) || !x.nome) x.nome = t.nome;
    if (t.bateria && !C.num(x.bateriaKwh)) x.bateriaKwh = 5;
    setTimeout(refazer);
  };
  $(`[data-p="opcoes.${i}.nome"]`).addEventListener('change', () => setTimeout(refazer));
  $$('[data-op]').forEach(b => b.onclick = () => { o.opcaoAtiva = +b.dataset.op; refazer(); });
  $('#addOpcao').onchange = e => {
    const t = e.target.value; if (!t) return;
    const nova = novaOpcao(t, op); nova.custos.forEach(c => { if (/invers|kit|sistema/i.test(c.nome)) c.valor = null; });
    o.opcoes.push(nova); o.opcaoAtiva = o.opcoes.length - 1; refazer();
    aviso('Copiei os custos da opção anterior — ajuste os do inversor/kit');
  };
  $('#btnAddCusto').onclick = () => { op.custos.push({ nome: 'Novo item', valor: null }); refazer(); };
  $('#chkIncluir').onchange = e => { op.incluir = e.target.checked; refazer(); };
  $('#btnDupOpcao').onclick = () => { const c = clone(op); c.id = novaOpcao(op.tipo).id; c.nome = op.nome + ' (cópia)'; o.opcoes.splice(i + 1, 0, c); o.opcaoAtiva = i + 1; refazer(); };
  if ($('#btnRemOpcao')) $('#btnRemOpcao').onclick = () => { if (!confirm('Remover a opção “' + op.nome + '”?')) return; o.opcoes.splice(i, 1); o.opcaoAtiva = Math.max(0, i - 1); if (o.prop.recomendada === op.id) o.prop.recomendada = null; refazer(); };
  atualizarFin();
}
function atualizarFin() {
  const o = atual; const { fin, fins, dimBase } = calcular(o);
  const dim = fin.dim; const op = fin.opcao;
  if ($('#sisOpcao')) $('#sisOpcao').innerHTML = `<b>${fmt(dim.sel.kwp, 2)} kWp</b> · ${dim.sel.modulos} placas de ${fmt(C.num(op.potModulo) || C.num(o.dim.potModulo))} W · ${fmt(dim.geracaoMediaMensal)} kWh/mês (${fmtP(dim.sel.relacao, 0)} do consumo) · ${fmt(dim.sel.area, 1)} m²${fin.proprio ? ` <span class="tag">diferente do sistema base: ${fmt(dimBase.sel.kwp, 2)} kWp</span>` : ''}`;
  if ($(`[data-p="opcoes.${o.opcaoAtiva}.numModulos"]`) && C.num(op.numModulos) == null) $(`[data-p="opcoes.${o.opcaoAtiva}.numModulos"]`).placeholder = String(dim.sel.modulos || '');
  $('#totalCusto').innerHTML = `<span>Custo total do sistema instalado</span><b>${fmtR(fin.custo)}</b><small>${fin.precoWp ? fmtR(fin.precoWp) + ' por Wp' : ''}</small>`;
  // chips com preço atualizado
  $$('[data-op]').forEach(b => { const f = fins[+b.dataset.op]; b.querySelector('small').textContent = f.custo ? fmtR(f.custo, 0) : 'sem preço'; b.querySelector('b').textContent = f.opcao.nome || 'Opção'; });
  const a = fin.anos;
  const lei = o.fin.modo === 'lei14300';
  if ($('#infoFioB')) $('#infoFioB').innerHTML = lei ? `<div class="kpis">
      <div><small>Fio B cheio hoje</small><b>${fmtR((C.num(o.fin.tusd) || 0) * (C.num(o.fin.fioBParte) || 0), 3)}/kWh</b></div>
      <div><small>Cobrado em ${o.fin.anoInicio} (${fmtP(C.fioBPct(C.num(o.fin.anoInicio)), 0)})</small><b>${fmtR(a[0].fioBkWh, 3)}/kWh</b></div>
      <div><small>Energia compensada · 1º ano</small><b>${fmt(a[0].compensada)} kWh</b></div>
      <div><small>Fio B pago · 1º ano</small><b>${fmtR(a[0].fioBPago, 0)}</b></div></div>
      <p class="dica">Escala da Lei 14.300: 60% em 2026, 75% em 2027, 90% em 2028. De 2029 em diante a regra ainda será definida pela ANEEL; o app considera 100%.</p>` : '<p class="dica">⚠ Modelo antigo: não desconta o Fio B e considera que todo excedente vira economia. Use só para comparar com orçamentos antigos.</p>';
  const ativos = fins;
  $('#compOpcoes').innerHTML = `<table class="tab-comp"><thead><tr><th></th>${ativos.map((f, k) => `<th class="${k === o.opcaoAtiva ? 'ativa' : ''}">${esc(f.opcao.nome)}${f.opcao.incluir === false ? '<br><small>(fora da proposta)</small>' : ''}</th>`).join('')}</tr></thead><tbody>
    <tr><td>Sistema</td>${ativos.map(f => `<td>${fmt(f.dim.sel.kwp, 2)} kWp<br><small>${f.dim.sel.modulos} × ${fmt(C.num(f.opcao.potModulo) || C.num(o.dim.potModulo))} W</small></td>`).join('')}</tr>
    <tr><td>Geração média</td>${ativos.map(f => `<td>${fmt(f.dim.geracaoMediaMensal)} kWh/mês</td>`).join('')}</tr>
    <tr><td>Investimento</td>${ativos.map(f => `<td><b>${f.custo ? fmtR(f.custo, 0) : '—'}</b></td>`).join('')}</tr>
    <tr><td>R$/Wp</td>${ativos.map(f => `<td>${f.precoWp ? fmtR(f.precoWp) : '—'}</td>`).join('')}</tr>
    <tr><td>Economia no 1º ano</td>${ativos.map(f => `<td>${fmtR(f.anos[0].fluxo, 0)}</td>`).join('')}</tr>
    <tr><td>Conta prevista após</td>${ativos.map(f => `<td>${fmtR(lei ? f.anos[0].custoMinimo / 12 : f.contaApos, 0)}/mês</td>`).join('')}</tr>
    ${lei ? `<tr><td>Fio B · 1º ano</td>${ativos.map(f => `<td>${fmtR(f.anos[0].fioBPago / 12, 0)}/mês</td>`).join('')}</tr>` : ''}
    <tr><td>Payback</td>${ativos.map(f => `<td>${f.custo ? C.textoPayback(f.payback) : '—'}</td>`).join('')}</tr>
    <tr><td>TIR</td>${ativos.map(f => `<td>${f.tir != null ? fmtP(f.tir, 1) : '—'}</td>`).join('')}</tr>
    <tr><td>Economia em 25 anos</td>${ativos.map(f => `<td>${fmtR(f.economia25, 0)}</td>`).join('')}</tr>
  </tbody></table>`;
  $('#resFin').innerHTML = !fin.custo ? '<p class="dica">Preencha os valores acima para ver payback, TIR e VPL.</p>' : `
    <div class="kpis kpis-destaque">
      <div><small>Payback</small><b>${C.textoPayback(fin.payback)}</b></div>
      <div><small>TIR</small><b>${fin.tir != null ? fmtP(fin.tir, 1) : '—'}</b></div>
      <div><small>VPL (${fmtP(C.num(o.fin.tma) || 0, 1)})</small><b>${fmtR(fin.vpl, 0)}</b></div>
      <div><small>Economia em 25 anos</small><b>${fmtR(fin.economia25, 0)}</b></div>
      <div><small>Economia no 1º ano</small><b>${fmtR(a[0].fluxo, 0)}</b></div>
      <div><small>Conta prevista após</small><b>${fmtR(lei ? a[0].custoMinimo / 12 : fin.contaApos, 0)}/mês</b></div>
    </div>
    ${lei && C.num(op.bateriaKwh) && C.TIPOS_OPCAO[op.tipo].bateria ? `<p class="dica">🔋 A bateria transforma ${fmt(a[0].autoconsumo - Math.min(a[0].geracao * (op.simultaneidade != null ? op.simultaneidade : (C.num(o.fin.simultaneidade) || 0)), dim.anual))} kWh/ano de excedente em consumo próprio (sem Fio B). O maior ganho dela é ter energia quando falta luz.</p>` : ''}
    <h3>Saldo do fluxo de caixa</h3>
    ${Graficos.grafico({ rotulos: [0, ...a.map(x => x.ano)].map(String), barras: [{ nome: 'Saldo acumulado (R$)', valores: [-fin.custo, ...a.map(x => x.saldo)], cor: v => v < 0 ? '#d7141f' : '#1f8a4c', corLegenda: '#1f8a4c' }], prefixo: 'R$ ', altura: 250, rotuloCada: 2 })}
    <h3>Rendimento do valor investido em 25 anos</h3>
    ${Graficos.grafico({ rotulos: a.map(x => String(x.ano)), linhas: [{ nome: 'Economia de energia', valores: a.map(x => x.cenario1), cor: '#f2a900', pontos: false }, { nome: 'Economia investida a TMA', valores: a.map(x => x.cenario2), cor: '#3b2d6e', pontos: false }, { nome: 'Capital investido a TMA', valores: a.map(x => x.cenario3), cor: '#8a8a8a', pontos: false, tracejado: true }], prefixo: 'R$ ', altura: 250, rotuloCada: 2 })}
    <div class="kpis"><div><small>Cenário 1 · Economia de energia</small><b>${fmtR(fin.economia25, 0)}</b></div><div><small>Cenário 2 · Economia investida a TMA</small><b>${fmtR(fin.cenario2, 0)}</b></div><div><small>Cenário 3 · Dinheiro aplicado a TMA</small><b>${fmtR(fin.cenario3, 0)}</b></div></div>`;
  $('#tabFluxo').innerHTML = `<table class="tab-fluxo"><thead><tr><th>Ano</th><th>Geração (kWh)</th><th>Tarifa</th>${lei ? '<th>Fio B pago</th>' : ''}<th>${lei ? 'Conta c/ solar' : 'Custo mínimo + IP'}</th><th>Fluxo</th><th>Saldo</th></tr></thead><tbody>
    <tr><td>0</td><td></td><td></td>${lei ? '<td></td>' : ''}<td></td><td class="neg">${fmtR(-fin.custo, 0)}</td><td class="neg">${fmtR(-fin.custo, 0)}</td></tr>
    ${a.map(x => `<tr><td>${x.ano}</td><td>${fmt(x.geracao)}</td><td>${fmtR(x.tarifa, 3)}</td>${lei ? `<td>${fmtR(x.fioBPago, 0)}</td>` : ''}<td>${fmtR(x.custoMinimo, 0)}</td><td>${fmtR(x.fluxo, 0)}</td><td class="${x.saldo < 0 ? 'neg' : 'pos'}">${fmtR(x.saldo, 0)}</td></tr>`).join('')}
  </tbody></table>`;
}

/* ----- aba 5: proposta ----- */
function formProposta() {
  const o = atual;
  const { dim, fins } = calcular(o);
  const incl = fins.filter(f => f.opcao.incluir !== false);
  $('#form').innerHTML = `
  <section class="bloco"><h2>Gerar proposta</h2>
    <p class="dica">Abre a proposta pronta para salvar em PDF (na janela de impressão, escolha <b>Salvar como PDF</b>).</p>
    <div class="linha-botoes">
      <button class="btn btn-prim btn-grande" id="btnPropCompleta">📄 Proposta completa</button>
      <button class="btn btn-grande" id="btnPropResumo">📃 Proposta resumida (1 página)</button>
      <button class="btn btn-grande" id="btnWhats">💬 Resumo p/ WhatsApp</button>
    </div>
    <div class="linha-botoes">
      <button class="btn btn-grande" data-pdf="completa">${Drive.info().ligado ? '☁ Salvar no Drive' : '⬇ Baixar PDF'} · completa</button>
      <button class="btn btn-grande" data-pdf="resumo">${Drive.info().ligado ? '☁ Salvar no Drive' : '⬇ Baixar PDF'} · 1 página</button>
    </div>
    <p class="dica" id="infoPdf">${Drive.info().ligado ? 'O PDF vai para a pasta do orçamento no Google Drive (substitui a versão anterior).' : 'Conecte o Google Drive (botão ☁ no topo) para salvar direto na pasta do cliente.'}</p>
  </section>
  <section class="bloco"><h2>Opções que entram na proposta</h2>
    <div class="lista-opcoes">${o.opcoes.map((op, k) => `<label class="check"><input type="checkbox" data-incl="${k}" ${op.incluir !== false ? 'checked' : ''}> <b>${esc(op.nome)}</b> <span>${fins[k].custo ? fmtR(fins[k].custo, 0) : 'sem preço'}</span></label>`).join('')}</div>
    ${incl.length > 1 ? `<label class="campo"><span>Opção recomendada (destaque na proposta)</span><div class="entrada"><select id="selRecom"><option value="">Nenhuma</option>${incl.map(f => `<option value="${f.opcao.id}" ${o.prop.recomendada === f.opcao.id ? 'selected' : ''}>${esc(f.opcao.nome)}</option>`).join('')}</select></div></label>` : ''}
    <p class="dica">Equipamentos e preço de cada opção ficam na aba Financeiro.</p>
  </section>
  <section class="bloco"><h2>Dados da proposta</h2>
    <div class="grade">
      ${campo('Consultor', 'prop.consultor')}
      ${campo('Data da proposta', 'prop.data', 'txt', { tipo: 'date' })}
      ${campo('Validade', 'prop.validadeDias', 'num', { sufixo: 'dias' })}
      ${campo(`Módulos (${dim.sel.modulos || 0} × ${fmt(o.dim.potModulo)} W)`, 'prop.moduloDesc', 'txt', { cls: 'larg', ph: 'Marca / modelo do módulo' })}
    </div>
    <h3>Itens adicionais (todas as opções)</h3>
    <div id="extras">${o.prop.extras.map((x, i) => `<div class="custo-linha"><input data-p="prop.extras.${i}.produto" data-t="txt" value="${esc(x.produto)}" placeholder="Produto/serviço"><input class="qtd" data-p="prop.extras.${i}.qtd" data-t="txt" value="${esc(x.qtd)}" placeholder="Qtd"><button class="btn btn-mini" data-remx="${i}">×</button></div>`).join('')}</div>
    <div class="linha-botoes"><button class="btn" id="btnAddExtra">＋ Item</button></div>
    <p class="dica">Estrutura e materiais elétricos, monitoramento, projeto/homologação e instalação já entram como incluídos.</p>
  </section>
  <section class="bloco"><h2>Pagamento</h2>
    <div class="grade">${texto('Forma de pagamento', 'prop.formaPagamento', { ph: 'Ex.: 30% de entrada e o restante na instalação; ou financiamento bancário', linhas: 2 })}</div>
  </section>
  <section class="bloco"><h2>Garantias</h2>
    <div id="garantias">${o.prop.garantias.map((g, i) => `<div class="custo-linha"><input data-p="prop.garantias.${i}.tipo" data-t="txt" value="${esc(g.tipo)}"><input data-p="prop.garantias.${i}.tempo" data-t="txt" value="${esc(g.tempo)}"><button class="btn btn-mini" data-remg="${i}">×</button></div>`).join('')}</div>
    <div class="linha-botoes"><button class="btn" id="btnAddGar">＋ Garantia</button></div>
  </section>
  <section class="bloco"><h2>Textos livres</h2>
    <div class="grade">
      <label class="check larg"><input type="checkbox" id="chkFioB" ${o.prop.mostrarFioB !== false ? 'checked' : ''}> Mostrar na proposta como fica a conta depois do solar (com o Fio B detalhado)</label>
      ${texto('Comentário na análise financeira', 'prop.comentario', { linhas: 2 })}
      ${texto('Observações / alterações combinadas', 'prop.observacoes', { linhas: 3 })}
    </div>
  </section>`;
  const refazer = () => { formProposta(); ligarCampos($('#form')); mudou(); };
  $('#chkFioB').onchange = e => { o.prop.mostrarFioB = e.target.checked; mudou(); };
  $$('[data-incl]').forEach(c => c.onchange = () => { o.opcoes[+c.dataset.incl].incluir = c.checked; refazer(); });
  if ($('#selRecom')) $('#selRecom').onchange = e => { o.prop.recomendada = e.target.value || null; mudou(); };
  $('#btnAddExtra').onclick = () => { o.prop.extras.push({ produto: '', qtd: '' }); refazer(); };
  $('#btnAddGar').onclick = () => { o.prop.garantias.push({ tipo: '', tempo: '' }); refazer(); };
  $$('[data-remx]').forEach(b => b.onclick = () => { o.prop.extras.splice(+b.dataset.remx, 1); refazer(); });
  $$('[data-remg]').forEach(b => b.onclick = () => { o.prop.garantias.splice(+b.dataset.remg, 1); refazer(); });
  $('#btnPropCompleta').onclick = () => imprimir('completa');
  $('#btnPropResumo').onclick = () => imprimir('resumo');
  $('#btnWhats').onclick = whatsapp;
  $$('[data-pdf]').forEach(b => b.onclick = () => salvarPdf(b.dataset.pdf, b));
}

async function salvarPdf(tipo, botao) {
  salvarAgora();
  const r = calcular(atual);
  if (!r.fins.some(f => f.opcao.incluir !== false)) return aviso('Marque pelo menos uma opção para entrar na proposta', true);
  const o = atual; const textoBotao = botao.textContent; botao.disabled = true;
  try {
    const html = Proposta.gerar(tipo, o, r, config, { fmt, fmtR, fmtP, dataBR, dataExtenso, esc, nomeBonito });
    const blob = await PdfGen.gerarPDF(html, (i, n) => { botao.textContent = `Gerando página ${i} de ${n}…`; });
    const nome = `Proposta Solar ${String(o.numero).padStart(3, '0')} - ${o.cliente.nome || 'Cliente'}${tipo === 'resumo' ? ' (resumo)' : ''}.pdf`.replace(/[\\/:*?"<>|]/g, '-');
    if (o.status === 'rascunho') { o.status = 'enviado'; o.atualizado = new Date().toISOString(); }
    if (Drive.info().ligado) {
      if (!Drive.tokenValido()) await Drive.reconectar();
      botao.textContent = 'Enviando para o Drive…';
      await sincronizarAgora(true);
      const f = await Drive.enviarArquivo(o, 'proposta-' + tipo, nome, blob, 'application/pdf');
      salvarTudo(); atualizarPainel();
      $('#infoPdf').innerHTML = `✓ Salvo no Drive: <a href="${f.link}" target="_blank" rel="noopener">${esc(nome)}</a>`;
      aviso('Proposta salva no Drive');
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      salvarTudo();
    }
  } catch (e) {
    console.error(e); aviso('Não consegui gerar/enviar o PDF: ' + e.message, true);
  } finally { botao.disabled = false; botao.textContent = textoBotao; }
}

function imprimir(tipo) {
  salvarAgora();
  const r = calcular(atual);
  if (!r.fins.some(f => f.opcao.incluir !== false)) return aviso('Marque pelo menos uma opção para entrar na proposta', true);
  const pend = pendencias(atual, r.dim, r.fin).filter(p => p.tipo !== 'alerta');
  if (pend.length && !confirm('Ainda falta:\n• ' + pend.map(p => p.txt).join('\n• ') + '\n\nGerar mesmo assim?')) return;
  $('#impressao').innerHTML = Proposta.gerar(tipo, atual, r, config, { fmt, fmtR, fmtP, dataBR, dataExtenso, esc, nomeBonito });
  const tituloAntigo = document.title;
  document.title = `Proposta Solar ${String(atual.numero).padStart(3, '0')} - ${atual.cliente.nome || 'Cliente'}`;
  if (atual.status === 'rascunho') { atual.status = 'enviado'; salvarTudo(); atualizarPainel(); }
  const imgs = $$('#impressao img');
  Promise.all(imgs.map(i => i.complete ? 1 : new Promise(ok => { i.onload = i.onerror = ok; }))).then(() => {
    setTimeout(() => { window.print(); setTimeout(() => document.title = tituloAntigo, 1000); }, 100);
  });
}

function whatsapp() {
  const o = atual; const { dim, fins } = calcular(o);
  const incl = fins.filter(f => f.opcao.incluir !== false && f.custo);
  const lei = o.fin.modo === 'lei14300';
  const linhasOp = incl.map(f => `${incl.length > 1 ? `\n*${f.opcao.nome}*${f.opcao.id === o.prop.recomendada ? ' ⭐ recomendada' : ''}\n` : '\n'}` +
    (f.proprio ? `☀️ ${fmt(f.dim.sel.kwp, 2)} kWp (${f.dim.sel.modulos} placas de ${fmt(C.num(f.opcao.potModulo) || C.num(o.dim.potModulo))} W) · ${fmt(f.dim.geracaoMediaMensal)} kWh/mês\n` : '') +
    `💰 Investimento: *${fmtR(f.custo)}*${f.opcao.parcelado ? ' ou ' + f.opcao.parcelado : ''}\n` +
    `📉 Economia no 1º ano: ${fmtR(f.anos[0].fluxo, 0)} · conta prevista ${fmtR(lei ? f.anos[0].custoMinimo / 12 : f.contaApos, 0)}/mês\n` +
    `⏱️ Retorno: ${C.textoPayback(f.payback)} · 📈 25 anos: ${fmtR(f.economia25, 0)}`).join('\n');
  const t = `*Proposta de energia solar – ${config.empresa.nome}*\n` +
    `Cliente: ${o.cliente.nome}\n\n` +
    `☀️ Sistema de *${fmt(dim.sel.kwp, 2)} kWp* (${dim.sel.modulos} módulos de ${fmt(o.dim.potModulo)} W)\n` +
    `⚡ Geração média: ${fmt(dim.geracaoMediaMensal)} kWh/mês (${fmtP(dim.sel.relacao, 0)} do seu consumo)\n` +
    linhasOp + `\n\nProposta válida por ${o.prop.validadeDias || 15} dias.`;
  const tel = String(o.cliente.telefone || '').replace(/\D/g, '');
  const destino = tel ? (tel.length <= 11 ? '55' + tel : tel) : '';
  window.open(`https://wa.me/${destino}?text=${encodeURIComponent(t)}`, '_blank');
}

/* ---------- Google Drive ---------- */
let sincTimer = null;
function agendarSinc(ms = 5000) {
  clearTimeout(sincTimer);
  sincTimer = setTimeout(() => { if (Drive.info().conectado) sincronizarAgora(true).catch(() => {}); }, ms);
}
async function sincronizarAgora(silencioso) {
  salvarAgora();
  const antes = atual && atual.id;
  try {
    const res = await Drive.sincronizar({
      orcamentos, excluidos, aoMudar: res => {
        salvarTudo();
        if (res.baixados || res.novos || res.apagados) {
          if (antes && !orcamentos.some(o => o.id === antes)) { atual = null; if (location.hash.includes(antes)) { ir('lista'); aviso('Este orçamento foi apagado em outro aparelho'); } }
          if (antes && orcamentos.some(o => o.id === antes) && atual) { atual = orcamentos.find(o => o.id === antes); }
          const focado = document.activeElement && document.activeElement.matches('input,textarea,select');
          if (!focado) rotear();
          if (!silencioso || res.novos || res.baixados) aviso(`Drive: ${res.novos ? res.novos + ' novo(s) ' : ''}${res.baixados ? res.baixados + ' atualizado(s) ' : ''}${res.enviados ? res.enviados + ' enviado(s)' : ''}`.trim());
        }
      }
    });
    salvarTudo();
    if (!silencioso && res && !res.pulou && !(res.baixados || res.novos)) aviso(res.enviados ? `Drive: ${res.enviados} enviado(s)` : 'Drive em dia ✓');
    return res;
  } catch (e) {
    if (!silencioso) aviso('Drive: ' + (e.relogar ? 'toque em ☁ para entrar de novo no Google' : e.message), true);
    throw e;
  }
}
function desenharBotaoDrive(inf) {
  const b = $('#btnDrive'); if (!b) return;
  const quando = inf.ultimo ? new Date(inf.ultimo).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  let cls = 'off', txt = '☁', tit = 'Conectar ao Google Drive';
  if (inf.status === 'sincronizando' || inf.status === 'conectando') { cls = 'sinc'; tit = 'Sincronizando com o Drive…'; }
  else if (inf.ligado && !inf.conectado) { cls = 'aviso'; tit = 'Toque para entrar de novo no Google'; }
  else if (inf.status === 'erro') { cls = 'aviso'; tit = 'Drive: ' + inf.erro; }
  else if (inf.conectado) { cls = 'ok'; tit = 'Drive sincronizado' + (quando ? ' · ' + quando : ''); }
  b.className = 'topo-acao btn-drive ' + cls; b.title = tit; b.setAttribute('aria-label', tit); b.textContent = txt;
}
async function cliqueDrive() {
  const inf = Drive.info();
  try {
    if (!inf.ligado) return telaConectarDrive();
    if (!inf.conectado) { await Drive.reconectar(); }
    await sincronizarAgora(false);
  } catch (e) { if (e.message) aviso('Drive: ' + e.message, true); }
}
function telaConectarDrive() {
  const m = modal(`
    <h2>☁ Google Drive</h2>
    <p>Ao conectar, cada orçamento ganha uma pasta dentro de <b>eletrica ponte › 2-FOTOVOLTAICO</b>, com os dados do orçamento, a conta CPFL importada e o PDF da proposta.</p>
    <p>Entre com a mesma conta no tablet e no computador: o que você fizer num aparelho aparece no outro.</p>
    <p class="dica">O app só enxerga os arquivos que ele mesmo cria (e a pasta que você escolher). Na primeira vez o Google pode avisar que o app "não foi verificado" — é o app da própria Elétrica Ponte; toque em <b>Continuar</b>. Se aparecer o seletor de pastas, escolha <b>2-FOTOVOLTAICO</b>.</p>
    <div class="linha-botoes"><button class="btn" id="mCancelar">Agora não</button><span class="espaco"></span><button class="btn btn-prim" id="mConectar">Conectar ao Google Drive</button></div>`);
  $('#mCancelar', m.el).onclick = m.fechar;
  $('#mConectar', m.el).onclick = async () => {
    m.fechar();
    try { await Drive.conectar(); aviso('Drive conectado ✓'); await sincronizarAgora(false); rotear(); }
    catch (e) { aviso('Não conectei: ' + e.message, true); }
  };
}

/* ---------- importar conta de energia ---------- */
function modal(html) {
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(fundo);
  return { el: fundo, fechar: () => fundo.remove() };
}
async function importarConta(arquivo, o, depois) {
  const carregando = modal('<p class="carregando">Lendo a conta…</p>');
  let r;
  try {
    const linhas = await Conta.extrairLinhas(arquivo);
    r = Conta.lerConta(linhas);
    await carregarCidades();
  } catch (e) {
    carregando.fechar(); console.error(e);
    return aviso('Não consegui ler esse PDF: ' + (e.message || e), true);
  }
  carregando.fechar();
  const temConsumo = o.ucs.some(u => C.num(u.media) != null || (u.meses || []).some(v => v != null));
  const cid = r.uf && r.cidade ? acharCidade(r.uf, r.cidade) : null;
  const tensao = r.tensao ? (r.tensao >= 200 ? 220 : 127) : null;
  const itens = [
    ['nome', 'Cliente', r.nome && nomeBonito(r.nome)],
    ['endereco', 'Endereço', r.endereco && nomeBonito(r.endereco)],
    ['cidade', 'Cidade', r.cidade && (nomeBonito(r.cidade) + ' – ' + r.uf + (r.cep ? ' · CEP ' + r.cep : '') + (r.cidade && !cid ? ' ⚠ não achei na base' : ''))],
    ['ligacao', 'Ligação', r.ligacao && (r.ligacao.charAt(0) + r.ligacao.slice(1).toLowerCase() + (tensao ? ` · ${tensao} V` : ''))],
    ['tarifa', 'Tarifa (TUSD + TE c/ impostos)', r.tarifa && fmtR(r.tarifa, 4) + '/kWh'],
    ['tusd', 'TUSD c/ impostos (Fio B)', r.tusd && fmtR(r.tusd, 4) + '/kWh'],
    ['iluminacao', 'Iluminação pública', r.iluminacao && fmtR(r.iluminacao) + '/mês'],
    ['consumo', 'Consumo', r.media && `média ${fmt(r.media)} kWh/mês` + (r.historico.length ? ` (${r.historico.length} meses: ${r.historico.slice().reverse().map(h => C.MESES[h.mes] + '/' + String(h.ano).slice(2) + ' ' + fmt(h.kwh)).join(', ')})` : '')]
  ];
  const achou = itens.filter(i => i[2]);
  const m = modal(`
    <h2>Dados da conta${r.distribuidora ? ' · ' + esc(r.distribuidora) : ''}</h2>
    ${r.classificacao ? `<p class="dica">${esc(r.classificacao)}${r.valorConta ? ' · conta de ' + fmtR(r.valorConta) : ''}</p>` : ''}
    ${achou.length ? `<div class="conta-itens">${itens.map(([k, rot, v]) => `<label class="conta-item ${v ? '' : 'vazio'}"><input type="checkbox" data-k="${k}" ${v ? 'checked' : 'disabled'}><span><small>${rot}</small>${v ? esc(v) : 'não encontrado'}</span></label>`).join('')}</div>` : '<p class="txt-erro">Não encontrei dados nesse PDF. Ele é a conta em PDF da CPFL (não uma foto)?</p>'}
    ${r.media && temConsumo ? `<div class="conta-uc"><label class="check"><input type="radio" name="ucDestino" value="substituir" checked> Substituir o consumo da UC 01</label><label class="check"><input type="radio" name="ucDestino" value="nova"> Adicionar como nova UC</label></div>` : ''}
    ${r.avisos.length ? `<ul class="pendencias">${r.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    <div class="linha-botoes"><button class="btn" id="mCancelar">Cancelar</button><span class="espaco"></span>${achou.length ? '<button class="btn btn-prim" id="mAplicar">Usar estes dados</button>' : ''}</div>`);
  $('#mCancelar', m.el).onclick = m.fechar;
  if (!achou.length) return;
  $('#mAplicar', m.el).onclick = () => {
    const usar = k => { const c = $(`[data-k="${k}"]`, m.el); return c && c.checked; };
    if (usar('nome')) o.cliente.nome = nomeBonito(r.nome);
    if (usar('endereco')) o.cliente.endereco = nomeBonito(r.endereco);
    if (usar('cidade')) {
      o.cliente.uf = r.uf; o.cliente.cidade = semAcento(r.cidade); if (r.cep) o.cliente.cep = r.cep;
      o.local = cid ? { lat: cid[2], lon: cid[3], irr: cid[4].slice(), cidade: cid[0], uf: cid[1] } : null;
    }
    if (usar('ligacao')) { o.uc.ligacao = r.ligacao; if (tensao) o.uc.tensao = tensao; }
    if (usar('tarifa')) o.uc.tarifa = +r.tarifa.toFixed(4);
    if (usar('tusd')) o.fin.tusd = +r.tusd.toFixed(4);
    if (usar('iluminacao')) o.uc.iluminacao = r.iluminacao;
    if (usar('consumo')) {
      const uc = { nome: 'UC ' + String(o.ucs.length + 1).padStart(2, '0'), media: r.media, meses: r.meses ? r.meses.slice() : Array(12).fill(null) };
      const destino = (m.el.querySelector('[name="ucDestino"]:checked') || {}).value || 'substituir';
      if (destino === 'nova' && o.ucs.length < 5) o.ucs.push(uc);
      else { uc.nome = o.ucs[0].nome || 'UC 01'; o.ucs[0] = uc; }
    }
    o.atualizado = new Date().toISOString();
    Drive.guardarArquivo(o.id, 'conta-' + Date.now(), new File([arquivo], 'Conta CPFL - ' + (arquivo.name || 'conta.pdf'), { type: 'application/pdf' })).catch(() => {});
    m.fechar(); aviso('Dados da conta aplicados — confira' + (Drive.info().ligado ? ' (a conta vai para o Drive)' : '')); depois(); agendarSinc(1500);
  };
}

/* ---------- AJUSTES ---------- */
function telaAjustes() {
  $('#topoTitulo').textContent = 'Ajustes';
  const e = config.empresa, p = config.padroes, t = config.textos;
  const cf = (rot, obj, k, extra = {}) => `<label class="campo ${extra.cls || ''}"><span>${rot}</span><div class="entrada">${extra.prefixo ? `<i>${extra.prefixo}</i>` : ''}<input data-c="${obj}.${k}" data-t="${extra.t || 'txt'}" ${extra.t ? 'inputmode="decimal"' : ''} value="${esc(extra.t === 'pct' ? (getP(config, obj + '.' + k) != null ? fmtInput(getP(config, obj + '.' + k) * 100) : '') : (getP(config, obj + '.' + k) ?? ''))}">${extra.sufixo ? `<i>${extra.sufixo}</i>` : (extra.t === 'pct' ? '<i>%</i>' : '')}</div></label>`;
  $('#app').innerHTML = `
  <div class="ajustes">
  <section class="bloco"><h2>Empresa (aparece na proposta)</h2><div class="grade">
    ${cf('Nome', 'empresa', 'nome')}${cf('CNPJ', 'empresa', 'cnpj')}${cf('Endereço', 'empresa', 'endereco', { cls: 'larg' })}${cf('Cidade (local da assinatura)', 'empresa', 'cidade')}
    ${cf('E-mail', 'empresa', 'email')}${cf('Telefone', 'empresa', 'telefone')}${cf('WhatsApp', 'empresa', 'whatsapp')}${cf('Site', 'empresa', 'site')}
  </div></section>
  <section class="bloco"><h2>Padrões para novos orçamentos</h2><div class="grade">
    ${cf('Potência do módulo', 'padroes', 'potModulo', { t: 'num', sufixo: 'W' })}${cf('Tarifa do kWh', 'padroes', 'tarifa', { t: 'num', prefixo: 'R$' })}${cf('Iluminação pública', 'padroes', 'iluminacao', { t: 'num', prefixo: 'R$' })}
    ${cf('UF padrão', 'padroes', 'uf')}${cf('Cidade padrão', 'padroes', 'cidade')}${cf('Consultor', 'padroes', 'consultor')}
    ${cf('Aumento anual da tarifa', 'padroes', 'aumentoTarifa', { t: 'pct' })}${cf('Perda de eficiência/ano', 'padroes', 'reducaoEficiencia', { t: 'pct' })}${cf('TMA', 'padroes', 'tma', { t: 'pct' })}
    ${cf('Simultaneidade (Lei 14.300)', 'padroes', 'simultaneidade', { t: 'pct' })}${cf('TUSD com impostos', 'padroes', 'tusd', { t: 'num', prefixo: 'R$', sufixo: '/kWh' })}${cf('Fio B dentro da TUSD', 'padroes', 'fioBParte', { t: 'pct' })}${cf('Validade da proposta', 'padroes', 'validadeDias', { t: 'num', sufixo: 'dias' })}
  </div>
  <p class="dica">Perdas e garantias padrão: ajuste num orçamento e toque em “Usar como padrão” abaixo.</p>
  <div class="linha-botoes"><button class="btn" id="btnPadraoDoUltimo">Usar perdas/garantias do último orçamento como padrão</button></div>
  </section>
  <section class="bloco"><h2>Textos da proposta</h2><div class="grade">
    <label class="campo larg"><span>Quem somos</span><textarea data-c="textos.quemSomos" data-t="txt" rows="4">${esc(t.quemSomos)}</textarea></label>
    <label class="campo larg"><span>Nosso objetivo</span><textarea data-c="textos.objetivo" data-t="txt" rows="2">${esc(t.objetivo)}</textarea></label>
    <label class="campo larg"><span>Responsabilidades legais</span><textarea data-c="textos.responsabilidades" data-t="txt" rows="8">${esc(t.responsabilidades)}</textarea></label>
  </div><div class="linha-botoes"><button class="btn" id="btnTextosPadrao">Restaurar textos originais</button></div></section>
  <section class="bloco"><h2>Google Drive</h2><div id="ajDrive"></div></section>
  <section class="bloco"><h2>Backup</h2>
    <p class="dica">Os orçamentos ficam guardados <b>só neste aparelho</b>. Faça backup de vez em quando e para passar para outro aparelho.</p>
    <div class="linha-botoes"><button class="btn btn-prim" id="btnExportar">⬇ Baixar backup</button><label class="btn">⬆ Restaurar backup<input type="file" id="inImportar" accept=".json,application/json" hidden></label></div>
    <p class="dica" id="infoArmaz"></p>
  </section>
  <p class="versao">Orçamento Solar v${VERSAO} · cálculos conferidos com a Planilha Solar Versão 2</p>
  </div>`;
  $$('[data-c]').forEach(el => el.addEventListener('input', () => {
    let v = el.value; const tp = el.dataset.t;
    if (tp === 'num') v = C.num(v); else if (tp === 'pct') { v = C.num(v); v = v == null ? null : v / 100; }
    if (el.dataset.c === 'padroes.uf') v = v.toUpperCase();
    if (el.dataset.c === 'padroes.cidade') v = semAcento(v);
    setP(config, el.dataset.c, v); salvarConfig();
  }));
  $('#btnTextosPadrao').onclick = () => { if (confirm('Voltar os textos para o original?')) { config.textos = clone(CONFIG_PADRAO.textos); salvarConfig(); telaAjustes(); } };
  $('#btnPadraoDoUltimo').onclick = () => {
    const u = orcamentos.slice().sort((a, b) => b.atualizado.localeCompare(a.atualizado))[0];
    if (!u) return aviso('Nenhum orçamento ainda', true);
    config.padroes.perdas = clone(u.dim.perdas); config.padroes.garantias = clone(u.prop.garantias); salvarConfig(); aviso('Padrões atualizados');
  };
  $('#btnExportar').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'orcamento-solar', versao: VERSAO, data: new Date().toISOString(), config, orcamentos }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `backup-orcamento-solar-${hoje()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#inImportar').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'orcamento-solar' || !Array.isArray(d.orcamentos)) throw new Error('arquivo não é um backup deste app');
      const novos = d.orcamentos.filter(x => !orcamentos.some(y => y.id === x.id));
      const iguais = d.orcamentos.length - novos.length;
      if (!confirm(`O backup tem ${d.orcamentos.length} orçamento(s): ${novos.length} novo(s)${iguais ? ` e ${iguais} que já existe(m) aqui (vou substituir pela versão do backup)` : ''}. Também restaura os ajustes. Continuar?`)) return;
      d.orcamentos.forEach(x => { const i = orcamentos.findIndex(y => y.id === x.id); if (i >= 0) orcamentos[i] = x; else orcamentos.push(x); });
      if (d.config) config = mesclar(clone(CONFIG_PADRAO), d.config);
      salvarTudo(); salvarConfig(); aviso('Backup restaurado'); telaAjustes();
    } catch (err) { aviso('Não consegui ler: ' + err.message, true); }
    e.target.value = '';
  };
  const desenharAjDrive = () => {
    const inf = Drive.info(); const el = $('#ajDrive'); if (!el) return;
    el.innerHTML = inf.ligado ? `
      <p>Conectado${inf.email ? ' como <b>' + esc(inf.email) + '</b>' : ''} · pasta <a href="${Drive.linkPasta()}" target="_blank" rel="noopener">${esc(inf.pastaNome || '2-FOTOVOLTAICO')}</a></p>
      <p class="dica">Última sincronização: ${inf.ultimo ? new Date(inf.ultimo).toLocaleString('pt-BR') : 'ainda não'}${inf.erro ? ' · ⚠ ' + esc(inf.erro) : ''}</p>
      <div class="linha-botoes"><button class="btn btn-prim" id="ajSinc">Sincronizar agora</button><button class="btn btn-perigo" id="ajDesc">Desconectar</button></div>`
      : `<p class="dica">Guarde cada orçamento (dados, conta CPFL e proposta em PDF) numa pasta em eletrica ponte › 2-FOTOVOLTAICO e use o mesmo orçamento no computador e no tablet.</p><div class="linha-botoes"><button class="btn btn-prim" id="ajCon">☁ Conectar ao Google Drive</button></div>`;
    if ($('#ajSinc')) $('#ajSinc').onclick = () => cliqueDrive();
    if ($('#ajDesc')) $('#ajDesc').onclick = () => { if (confirm('Desconectar o Google Drive deste aparelho? Nada é apagado: os orçamentos continuam aqui e no Drive.')) { Drive.desconectar(); desenharAjDrive(); } };
    if ($('#ajCon')) $('#ajCon').onclick = () => telaConectarDrive();
  };
  desenharAjDrive(); Drive.aoMudarStatus(() => { if (location.hash.includes('ajustes')) desenharAjDrive(); });
  if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(p => { $('#infoArmaz').textContent = p ? '✓ Armazenamento protegido contra limpeza automática do navegador.' : 'O navegador pode limpar os dados se faltar espaço — por isso o backup é importante.'; });
}

/* ---------- início ---------- */
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(e => console.warn('SW', e));
  // versão nova instalada: recarrega uma vez (se nada estiver sendo digitado)
  let recarregou = false; const tinhaVersao = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregou || !tinhaVersao) return; recarregou = true;
    salvarAgora(); aviso('App atualizado'); setTimeout(() => location.reload(), 600);
  });
}
window.addEventListener('beforeunload', salvarAgora);
document.addEventListener('visibilitychange', () => { if (document.hidden) salvarAgora(); });
carregarCidades().catch(() => {});
$('#btnDrive').onclick = cliqueDrive;
Drive.aoMudarStatus(desenharBotaoDrive); desenharBotaoDrive(Drive.info());
rotear();
if (Drive.info().conectado) sincronizarAgora(true).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden && Drive.info().conectado) sincronizarAgora(true).catch(() => {}); });
window.addEventListener('online', () => { if (Drive.info().conectado) sincronizarAgora(true).catch(() => {}); });
