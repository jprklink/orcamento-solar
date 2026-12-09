/* Monta o HTML da proposta para impressão / PDF (A4) */
(function () {
  const ROXO = '#3b2d6e', VERMELHO = '#d7141f', SOL = '#f2a900', CINZA = '#8d84b8';
  const ic = {
    economia: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    folha: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
    escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    casa: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    chave: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    painel: '<path d="M3 4h18l-2 10H5z"/><path d="M9.5 4 8.5 14M14.5 4l1 10M4 9h16"/><path d="M12 14v5M8 21h8"/>',
    inversor: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 9c1-2 2-2 3 0s2 2 3 0M8 15h8"/>',
    medidor: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M8 14l2-2 2 2 2-2 2 2"/>',
    rede: '<path d="M12 2 7 22M12 2l5 20M8 8h8M6.5 14h11M5 22h14"/>',
    casa2: '<path d="M3 11 12 4l9 7M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
    fone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>'
  };
  const icone = (n, cor = ROXO, t = 28) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="${cor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic[n]}</svg>`;

  function gerar(tipo, o, r, cfg, f) {
    return tipo === 'resumo' ? resumo(o, r, cfg, f) : completa(o, r, cfg, f);
  }

  function dados(o, r, f) {
    const { fin } = r;
    const validade = new Date(o.prop.data + 'T12:00:00'); validade.setDate(validade.getDate() + (Number(o.prop.validadeDias) || 15));
    const vIso = `${validade.getFullYear()}-${String(validade.getMonth() + 1).padStart(2, '0')}-${String(validade.getDate()).padStart(2, '0')}`;
    const lei = o.fin.modo === 'lei14300';
    const contaDe = x => lei ? x.anos[0].custoMinimo / 12 : x.contaApos;
    const ops = r.fins.filter(x => x.opcao.incluir !== false);
    const rec = ops.find(x => x.opcao.id === o.prop.recomendada) || null;
    const principal = rec || ops.slice().filter(x => x.custo).sort((a, b) => a.custo - b.custo)[0] || ops[0] || fin;
    const contaApos = contaDe(principal);
    const dim = principal.dim || r.dim;
    const potDe = x => Calc.num(x.opcao.potModulo) || Calc.num(o.dim.potModulo);
    const placasIguais = ops.every(x => x.dim.sel.modulos === ops[0].dim.sel.modulos && potDe(x) === potDe(ops[0]));
    const equip = x => [x.opcao.inversorDesc ? x.opcao.inversorDesc + (Number(x.opcao.inversorQtd) > 1 ? ' (' + x.opcao.inversorQtd + '×)' : '') : '', (Calc.TIPOS_OPCAO[x.opcao.tipo] || {}).bateria && Calc.num(x.opcao.bateriaKwh) ? 'Bateria ' + f.fmt(Calc.num(x.opcao.bateriaKwh), 1) + ' kWh' + (x.opcao.bateriaDesc ? ' — ' + x.opcao.bateriaDesc : '') : ''].filter(Boolean).join(' + ');
    const contaAntes = dim.mediaMensal * (Calc.num(o.uc.tarifa) || 0) + (Calc.num(o.uc.iluminacao) || 0);
    const local = [f.nomeBonito(o.cliente.cidade), o.cliente.uf].filter(Boolean).join(' – ');
    const composicao = [
      placasIguais ? [`Módulos fotovoltaicos ${f.fmt(potDe(ops[0] || principal))} W${o.prop.moduloDesc ? ' — ' + o.prop.moduloDesc : ''}`, dim.sel.modulos] : [`Módulos fotovoltaicos${o.prop.moduloDesc ? ' — ' + o.prop.moduloDesc : ''}`, 'Conforme a opção'],
      ...(ops.length === 1 ? [[`${ops[0].opcao.nome}${ops[0].opcao.inversorDesc ? ' — ' + ops[0].opcao.inversorDesc : ''}`, ops[0].opcao.inversorQtd || 1], ...((Calc.TIPOS_OPCAO[ops[0].opcao.tipo] || {}).bateria && Calc.num(ops[0].opcao.bateriaKwh) ? [[`Bateria ${f.fmt(Calc.num(ops[0].opcao.bateriaKwh), 1)} kWh${ops[0].opcao.bateriaDesc ? ' — ' + ops[0].opcao.bateriaDesc : ''}`, 1]] : [])] : [['Inversor / bateria', 'Conforme a opção']]),
      ['Estrutura de fixação e materiais elétricos', 'Incluso'],
      ['Monitoramento da geração', 'Incluso'],
      ['Projeto de engenharia e homologação na distribuidora', 'Incluso'],
      ['Serviço de instalação', 'Incluso'],
      ...o.prop.extras.filter(x => x.produto).map(x => [x.produto, x.qtd || ''])
    ];
    return { dim, fin: principal, ops, rec, lei, contaDe, equip, potDe, placasIguais, validade: f.dataBR(vIso), contaApos, contaAntes, local, composicao, num: String(o.numero).padStart(3, '0') };
  }

  const rodape = (cfg, pag) => `<div class="p-rodape"><span>${cfg.empresa.nome} · ${[cfg.empresa.telefone, cfg.empresa.email, cfg.empresa.site].filter(Boolean).join(' · ')}</span><span>${pag}</span></div>`;
  const titulo = t => `<h2 class="p-tit"><span></span>${t}</h2>`;

  function completa(o, r, cfg, f) {
    const d = dados(o, r, f); const { dim, fin } = d; const e = f.esc;
    const nota = () => `<p class="p-nota">Estimativas com base na irradiação solar média da cidade (CRESESB), rendimento do sistema de ${f.fmtP(dim.rendimento, 1)}, reajuste da tarifa de ${f.fmtP(Calc.num(o.fin.aumentoTarifa) || 0, 1)} ao ano e perda de eficiência dos módulos de ${f.fmtP(Calc.num(o.fin.reducaoEficiencia) || 0, 1)} ao ano.${d.lei ? ` Já descontado o Fio B da Lei 14.300 sobre a energia compensada (${f.fmtP(Calc.fioBPct(Calc.num(o.fin.anoInicio)), 0)} em ${o.fin.anoInicio}, subindo até 100% a partir de 2029), considerando ${f.fmtP(Calc.num(o.fin.simultaneidade) || 0, 0)} da geração consumida na hora.` : ''} A geração real varia com o clima, sombreamento e orientação do telhado.</p>`;
    let nPag = 1; const pag = () => String(++nPag);
    const kpi = (rot, val, cls = '') => `<div class="p-kpi ${cls}"><small>${rot}</small><b>${val}</b></div>`;
    let h = '';

    // 1 — capa
    h += `<section class="pg capa">
      <svg class="capa-faixa" viewBox="0 0 210 128" preserveAspectRatio="none"><defs><linearGradient id="gCapa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b2d6e"/><stop offset=".65" stop-color="#4b3a8a"/><stop offset="1.2" stop-color="#d7141f"/></linearGradient></defs><polygon points="0,0 210,0 210,100 0,128" fill="url(#gCapa)"/></svg>
      <div class="capa-sol">${icone('sol', SOL, 240)}</div>
      <img src="logo.png" class="capa-logo" alt="">
      <div class="capa-txt">
        <p class="capa-pre">Proposta comercial nº ${d.num}</p>
        <h1>Sistema de energia solar fotovoltaica</h1>
        <p class="capa-kwp"><b>${f.fmt(dim.sel.kwp, 2)} kWp</b> · ${d.placasIguais ? dim.sel.modulos + ' módulos · ' : ''}${f.fmt(dim.geracaoMediaMensal)} kWh/mês${d.placasIguais ? '' : ' · ' + d.ops.length + ' opções'}</p>
      </div>
      <dl class="capa-dados">
        <div><dt>Cliente</dt><dd>${e(o.cliente.nome)}</dd></div>
        ${o.cliente.doc ? `<div><dt>CPF/CNPJ</dt><dd>${e(o.cliente.doc)}</dd></div>` : ''}
        <div><dt>Local</dt><dd>${e(d.local)}</dd></div>
        <div><dt>Ligação</dt><dd>${e(o.uc.ligacao.charAt(0) + o.uc.ligacao.slice(1).toLowerCase())}</dd></div>
        ${o.prop.consultor ? `<div><dt>Consultor</dt><dd>${e(o.prop.consultor)}</dd></div>` : ''}
        <div><dt>Data</dt><dd>${f.dataBR(o.prop.data)} · válida até ${d.validade}</dd></div>
      </dl>
      <div class="capa-destaques">
        <div><small>Geração estimada</small><b>${f.fmt(dim.sel.geracaoAnual)} kWh/ano</b></div>
        <div><small>${d.ops.length > 1 ? 'Investimento a partir de' : 'Economia no 1º ano'}</small><b>${d.ops.length > 1 ? f.fmtR(Math.min(...d.ops.filter(x => x.custo).map(x => x.custo)), 0) : f.fmtR(fin.anos[0].fluxo, 0)}</b></div>
        <div><small>${d.ops.length > 1 ? 'Retorno a partir de' : 'Retorno do investimento'}</small><b>${d.ops.length > 1 ? Calc.textoPayback((d.ops.filter(x => x.payback).sort((a, b) => a.paybackAnos - b.paybackAnos)[0] || {}).payback) : Calc.textoPayback(fin.payback)}</b></div>
        <div><small>Economia em 25 anos</small><b>${f.fmtR(fin.economia25, 0)}</b></div>
      </div>
      <div class="capa-rodape">${e(cfg.empresa.nome)} · ${e([cfg.empresa.telefone, cfg.empresa.email, cfg.empresa.site].filter(Boolean).join(' · '))}</div>
    </section>`;

    // 2 — quem somos / vantagens / como funciona
    h += `<section class="pg">
      ${titulo('Quem somos')}<p class="p-texto">${e(cfg.textos.quemSomos)}</p>
      <div class="p-objetivo">${icone('sol', VERMELHO, 34)}<div><small>Nosso objetivo</small><p>${e(cfg.textos.objetivo)}</p></div></div>
      ${titulo('Energia solar e suas vantagens')}
      <div class="p-vant">
        ${[['economia', 'Economia na conta de energia'], ['folha', 'Energia limpa e renovável'], ['escudo', 'Equipamentos com longa vida útil'], ['casa', 'Valorização do imóvel'], ['chave', 'Baixa manutenção'], ['sol', 'Proteção contra aumentos da tarifa']].map(([i, t]) => `<div>${icone(i)}<span>${t}</span></div>`).join('')}
      </div>
      ${titulo('Como funciona um sistema fotovoltaico?')}
      <div class="p-fluxo">
        <div>${icone('painel', ROXO, 40)}<b>Painéis solares</b><small>transformam a luz do sol em energia (corrente contínua)</small></div><i>→</i>
        <div>${icone('inversor', ROXO, 40)}<b>Inversor</b><small>converte para corrente alternada, igual à da tomada</small></div><i>→</i>
        <div>${icone('casa2', ROXO, 40)}<b>Sua casa ou empresa</b><small>consome a energia na hora em que ela é gerada</small></div><i>⇄</i>
        <div>${icone('medidor', ROXO, 40)}<b>Medidor bidirecional</b><small>registra o que entra e o que sai</small></div><i>⇄</i>
        <div>${icone('rede', ROXO, 40)}<b>Rede da distribuidora</b><small>recebe o excedente e devolve à noite</small></div>
      </div>
      ${titulo('Posso vender o excedente de energia?')}
      <p class="p-texto">Não. Pelo Sistema de Compensação de Energia Elétrica (Lei 14.300/2022), a energia que o sistema gera e não é usada na hora vai para a rede e vira <b>créditos em kWh</b>. Esses créditos abatem o consumo das contas seguintes — à noite, em dias nublados ou em outra unidade do mesmo titular — e valem por até <b>60 meses</b>.</p>
      <p class="p-texto">Pela mesma lei, sistemas conectados a partir de 2023 pagam, de forma gradual, uma parte do custo de uso da rede (Fio B) sobre a energia compensada. Mesmo assim, a geração própria continua reduzindo a maior parte da conta${d.lei ? ' — e os valores desta proposta já consideram essa cobrança' : ''}.</p>
      ${rodape(cfg, pag())}
    </section>`;

    // 3 — projeto
    h += `<section class="pg">
      ${titulo('Detalhamento do projeto')}
      <div class="p-kpis">
        ${kpi('Potência instalada', f.fmt(dim.sel.kwp, 2) + ' kWp', 'destaque')}
        ${kpi('Produção média', f.fmt(dim.geracaoMediaMensal) + ' kWh/mês')}
        ${kpi('Consumo médio', f.fmt(dim.mediaMensal) + ' kWh/mês')}
        ${kpi('Autonomia', f.fmtP(dim.geracaoMediaMensal / (dim.mediaMensal || 1), 0))}
        ${kpi('Módulos', dim.sel.modulos + ' × ' + f.fmt(d.potDe(d.fin)) + ' W')}
        ${kpi('Área mínima', f.fmt(dim.sel.area, 1) + ' m²')}
        ${kpi('Geração anual', f.fmt(dim.sel.geracaoAnual) + ' kWh')}
        ${kpi('Tarifa considerada', f.fmtR(Calc.num(o.uc.tarifa), 2) + '/kWh')}
      </div>
      ${titulo('Geração estimada × consumo (kWh)')}
      ${Graficos.grafico({ rotulos: Calc.MESES, barras: [{ nome: 'Geração estimada', valores: dim.geracaoMensal, cor: SOL }, { nome: 'Consumo', valores: dim.consMes, cor: CINZA }], largura: 680, altura: 300, mostrarValores: true })}
      ${titulo('Composição do sistema')}
      <table class="p-tab"><thead><tr><th>Produto / serviço</th><th>Quantidade</th></tr></thead><tbody>${d.composicao.map(([p, q]) => `<tr><td>${e(p)}</td><td>${e(q)}</td></tr>`).join('')}</tbody></table>
      ${rodape(cfg, pag())}
    </section>`;

    // 4 — financeiro
    const a = fin.anos;
    const CORES = [ROXO, SOL, '#1f8a4c', VERMELHO];
    if (d.ops.length > 1) {
      const linha = (rot, fn, cls = '') => `<tr class="${cls}"><td>${rot}</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${fn(x)}</td>`).join('')}</tr>`;
      h += `<section class="pg">
      ${titulo('Opções de investimento')}
      <table class="p-comp"><thead><tr><th></th>${d.ops.map(x => `<th class="${x === d.rec ? 'rec' : ''}">${x === d.rec ? '<span class="selo">RECOMENDADA</span><br>' : ''}${e(x.opcao.nome)}${d.equip(x) ? `<small>${e(d.equip(x))}</small>` : ''}</th>`).join('')}</tr></thead><tbody>
        ${!d.placasIguais ? linha('Sistema', x => f.fmt(x.dim.sel.kwp, 2) + ' kWp · ' + x.dim.sel.modulos + ' × ' + f.fmt(d.potDe(x)) + ' W') + linha('Geração média', x => f.fmt(x.dim.geracaoMediaMensal) + ' kWh/mês') : ''}
        ${linha('Investimento à vista', x => f.fmtR(x.custo, 0), 'forte')}
        ${d.ops.some(x => x.opcao.parcelado) ? linha('Parcelado', x => e(x.opcao.parcelado || '—')) : ''}
        ${linha('Economia no 1º ano', x => f.fmtR(x.anos[0].fluxo, 0))}
        ${linha('Conta prevista após', x => f.fmtR(d.contaDe(x), 0) + '/mês')}
        ${d.lei ? linha('Fio B incluso na conta', x => f.fmtR(x.anos[0].fioBPago / 12, 0) + '/mês') : ''}
        ${linha('Tempo de retorno', x => Calc.textoPayback(x.payback), 'forte')}
        ${linha('Rentabilidade (TIR)', x => x.tir != null ? f.fmtP(x.tir, 1) + ' a.a.' : '—')}
        ${linha('Economia em 25 anos', x => f.fmtR(x.economia25, 0))}
      </tbody></table>
      <div class="p-kpis">
        ${kpi('Conta média hoje', f.fmtR(d.contaAntes, 0) + '/mês')}
        ${kpi('Sistema', f.fmt(dim.sel.kwp, 2) + ' kWp')}
        ${kpi('Geração média', f.fmt(dim.geracaoMediaMensal) + ' kWh/mês')}
        ${kpi('Autonomia', f.fmtP(dim.geracaoMediaMensal / (dim.mediaMensal || 1), 0))}
      </div>
      ${o.prop.formaPagamento ? `<div class="p-caixa"><small>Forma de pagamento</small><p>${e(o.prop.formaPagamento).replace(/\n/g, '<br>')}</p></div>` : ''}
      ${titulo('Retorno do investimento (saldo acumulado)')}
      ${Graficos.grafico({ rotulos: ['0', ...a.map(x => String(x.ano))], linhas: d.ops.map((x, k) => ({ nome: x.opcao.nome, valores: [-x.custo, ...x.anos.map(y => y.saldo)], cor: CORES[k % 4], pontos: false })), prefixo: 'R$ ', largura: 680, altura: 215, rotuloCada: 2 })}
      ${o.prop.comentario ? `<p class="p-texto p-coment">${e(o.prop.comentario)}</p>` : ''}
      ${nota()}
      ${rodape(cfg, pag())}
    </section>`;
    } else {
    h += `<section class="pg">
      ${titulo('Análise financeira')}
      <div class="p-investimento">
        <div><small>Investimento à vista</small><b>${f.fmtR(fin.custo)}</b></div>
        ${fin.opcao && fin.opcao.parcelado ? `<div><small>Ou parcelado</small><b class="menor">${e(fin.opcao.parcelado)}</b></div>` : ''}
      </div>
      <div class="p-kpis">
        ${kpi('Conta média hoje', f.fmtR(d.contaAntes, 0) + '/mês')}
        ${kpi('Conta prevista após', f.fmtR(d.contaApos, 0) + '/mês')}
        ${kpi('Economia no 1º ano', f.fmtR(a[0].fluxo, 0), 'destaque')}
        ${kpi('Tempo de retorno', Calc.textoPayback(fin.payback), 'destaque')}
        ${kpi('Economia em 25 anos', f.fmtR(fin.economia25, 0))}
        ${kpi('Rentabilidade (TIR)', fin.tir != null ? f.fmtP(fin.tir, 1) + ' a.a.' : '—')}
      </div>
      ${o.prop.formaPagamento ? `<div class="p-caixa"><small>Forma de pagamento</small><p>${e(o.prop.formaPagamento).replace(/\n/g, '<br>')}</p></div>` : ''}
      ${titulo('Retorno do investimento (saldo acumulado)')}
      ${Graficos.grafico({ rotulos: ['0', ...a.map(x => String(x.ano))], barras: [{ nome: 'Saldo acumulado (R$)', valores: [-fin.custo, ...a.map(x => x.saldo)], cor: v => v < 0 ? VERMELHO : '#1f8a4c', corLegenda: '#1f8a4c' }], prefixo: 'R$ ', largura: 680, altura: 240, rotuloCada: 2 })}
      ${titulo('Seu dinheiro em 25 anos')}
      ${Graficos.grafico({ rotulos: a.map(x => String(x.ano)), linhas: [{ nome: 'Economia com energia solar', valores: a.map(x => x.cenario1), cor: SOL, pontos: false }, { nome: 'Economia reinvestida (TMA ' + f.fmtP(Calc.num(o.fin.tma) || 0, 1) + ')', valores: a.map(x => x.cenario2), cor: ROXO, pontos: false }, { nome: 'Valor aplicado na TMA', valores: a.map(x => x.cenario3), cor: '#8a8a8a', pontos: false, tracejado: true }], prefixo: 'R$ ', largura: 680, altura: 240, rotuloCada: 2 })}
      ${o.prop.comentario ? `<p class="p-texto p-coment">${e(o.prop.comentario)}</p>` : ''}
      ${nota()}
      ${rodape(cfg, pag())}
    </section>`;
    }

    // Sua conta depois do solar (Fio B)
    if (d.lei && o.prop.mostrarFioB !== false) {
      const ano0 = Calc.num(o.fin.anoInicio);
      const mes = v => f.fmtR(v / 12, 0);
      const col = (rot, fn, cls = '') => `<tr class="${cls}"><td>${rot}</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${fn(x)}</td>`).join('')}</tr>`;
      const fioBCheio = (Calc.num(o.fin.tusd) || 0) * (Calc.num(o.fin.fioBParte) || 0);
      const anosFio = []; for (let a2 = ano0; a2 <= Math.max(ano0, 2029); a2++) anosFio.push(a2);
      const algumMinimo = d.ops.some(x => x.anos[0].minimoAplicado);
      h += `<section class="pg">
      ${titulo('Sua conta de energia depois do solar')}
      <p class="p-texto">Mesmo gerando a própria energia, a conta não zera. Ela passa a ter três partes: a energia que você ainda usa da rede (à noite, por exemplo, quando os créditos não cobrem tudo), o <b>Fio B</b> e a iluminação pública. Se a soma das duas primeiras ficar abaixo da <b>taxa mínima</b> da sua ligação (${f.fmt(dim.consumoMinimo)} kWh, ${e(o.uc.ligacao.toLowerCase())}), a distribuidora cobra a taxa mínima no lugar delas.</p>
      <table class="p-comp p-conta"><thead><tr><th>Média por mês no 1º ano (${ano0})</th>${d.ops.map(x => `<th class="${x === d.rec ? 'rec' : ''}">${d.ops.length > 1 ? e(x.opcao.nome) : 'Com energia solar'}</th>`).join('')}</tr></thead><tbody>
        ${col('Conta hoje, sem solar', x => mes(x.anos[0].semSolar))}
        ${col('Energia ainda comprada da rede', x => mes(x.anos[0].energiaRede))}
        ${col(`Fio B sobre a energia compensada (${f.fmtP(Calc.fioBPct(ano0), 0)})`, x => mes(x.anos[0].fioBPago) + `<br><small>${f.fmt(x.anos[0].compensada / 12)} kWh × ${f.fmtR(x.anos[0].fioBkWh, 3)}</small>`)}
        ${algumMinimo ? col('Taxa mínima da ligação', x => x.anos[0].minimoAplicado ? mes(x.anos[0].minimo) + '<br><small>cobrada no lugar das duas linhas acima</small>' : '<small>não se aplica</small>') : ''}
        ${col('Iluminação pública', x => mes(x.anos[0].iluminacaoAno))}
        ${col('Conta prevista com solar', x => mes(x.anos[0].custoMinimo), 'forte')}
        ${col('Economia por mês', x => mes(x.anos[0].fluxo), 'forte')}
      </tbody></table>
      ${titulo('O que é o Fio B?')}
      <p class="p-texto">É a parte da tarifa que paga o uso da rede da distribuidora (postes, cabos e transformadores). Pela <b>Lei 14.300/2022</b>, quem conecta um sistema solar a partir de 2023 paga, sobre a energia que injeta na rede e depois usa como crédito, uma parte crescente desse custo. A energia consumida na hora em que é gerada não paga Fio B${d.ops.some(x => (Calc.TIPOS_OPCAO[x.opcao.tipo] || {}).bateria) ? ', e a guardada na bateria também não' : ''}.</p>
      <table class="p-tab p-fiob"><thead><tr><th>Ano</th><th>Parte do Fio B cobrada</th><th>Valor estimado por kWh compensado</th></tr></thead><tbody>
        ${anosFio.map(a2 => `<tr><td>${a2}${a2 >= 2029 ? ' em diante' : ''}</td><td>${f.fmtP(Calc.fioBPct(a2), 0)}${a2 >= 2029 ? ' (regra a definir pela ANEEL; estimamos 100%)' : ''}</td><td>${f.fmtR(fioBCheio * Calc.fioBPct(a2) * Math.pow(1 + (Calc.num(o.fin.aumentoTarifa) || 0), a2 - ano0), 3)}</td></tr>`).join('')}
      </tbody></table>
      <p class="p-nota">Fio B ${Math.abs((Calc.num(o.fin.fioBParte) || 0) - Calc.FIO_B_PARTE_PADRAO) < 0.0005 ? 'da CPFL Piratininga' : 'da distribuidora'} estimado em ${f.fmtP(Calc.num(o.fin.fioBParte) || 0, 1)} da TUSD (${f.fmtR(Calc.num(o.fin.tusd) || 0, 3)}/kWh com impostos), conforme a tabela de compensação de energia (SCEE) homologada pela ANEEL. Valores reajustados pela previsão de aumento da tarifa de ${f.fmtP(Calc.num(o.fin.aumentoTarifa) || 0, 1)} ao ano. Consideramos que ${f.fmtP(Calc.num(o.fin.simultaneidade) || 0, 0)} da geração é consumida na hora. Os valores reais dependem dos seus hábitos de consumo e das regras e tarifas vigentes.</p>
      ${rodape(cfg, pag())}
    </section>`;
    }

    // 5 — passo a passo, garantias, responsabilidades, assinatura
    h += `<section class="pg">
      ${titulo('Passo a passo')}
      <ol class="p-passos">
        <li><b>Orçamento preliminar</b><span>Feito com base no seu consumo dos últimos meses, nas condições do local e nas regras da distribuidora.</span></li>
        <li><b>Proposta</b><span>Ajustamos e fechamos a proposta ideal para você.</span></li>
        <li><b>Visita técnica</b><span>Conferimos o telhado, a estrutura e o padrão de entrada.</span></li>
        <li><b>Projeto e aprovação</b><span>Elaboramos o projeto e pedimos o acesso à rede junto à distribuidora.</span></li>
        <li><b>Instalação</b><span>Instalamos o sistema e a distribuidora troca o medidor pelo bidirecional.</span></li>
        <li><b>Economia</b><span>Pronto! Você passa a gerar a própria energia e acumular créditos.</span></li>
      </ol>
      ${titulo('Garantia dos equipamentos')}
      <table class="p-tab"><thead><tr><th>Equipamento / serviço</th><th>Garantia</th></tr></thead><tbody>${o.prop.garantias.filter(g => g.tipo).map(g => `<tr><td>${e(g.tipo)}</td><td>${e(g.tempo)}</td></tr>`).join('')}</tbody></table>
      ${titulo('Responsabilidades')}
      <div class="p-texto p-pequeno">${e(cfg.textos.responsabilidades).split('\n').map(x => `<p>${x}</p>`).join('')}</div>
      <div class="p-caixa p-obs"><small>Alterações / acréscimos combinados na negociação</small><p>${o.prop.observacoes ? e(o.prop.observacoes).replace(/\n/g, '<br>') : '&nbsp;'}</p></div>
      <div class="p-contatos">
        ${cfg.empresa.email ? `<div>${icone('mail', ROXO, 20)}${e(cfg.empresa.email)}</div>` : ''}
        ${cfg.empresa.telefone ? `<div>${icone('fone', ROXO, 20)}${e(cfg.empresa.telefone)}${cfg.empresa.whatsapp ? ' · ' + e(cfg.empresa.whatsapp) : ''}</div>` : ''}
        ${cfg.empresa.site ? `<div>${icone('web', ROXO, 20)}${e(cfg.empresa.site)}</div>` : ''}
      </div>
      <p class="p-agradece">Agradecemos a preferência e ficamos à disposição sempre que precisar.</p>
      <p class="p-localdata">${e(cfg.empresa.cidade)}, ${f.dataExtenso(o.prop.data)}</p>
      <div class="p-assin"><div><span></span>Contratante<br><small>${e(o.cliente.nome)}</small></div><div><span></span>Contratada<br><small>${e(cfg.empresa.nome)}${cfg.empresa.cnpj ? ' · CNPJ ' + e(cfg.empresa.cnpj) : ''}</small></div></div>
      ${rodape(cfg, pag())}
    </section>`;
    return `<div class="proposta">${h}</div>`;
  }

  function resumo(o, r, cfg, f) {
    const d = dados(o, r, f); const { dim, fin } = d; const e = f.esc;
    const linha = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
    return `<div class="proposta"><section class="pg resumo">
      <div class="r-topo"><img src="logo.png" alt=""><div><b>Proposta comercial nº ${d.num}</b><span>Data: ${f.dataBR(o.prop.data)} · válida até ${d.validade}</span></div></div>
      <div class="r-cliente">
        <div><small>Cliente</small><b>${e(o.cliente.nome)}</b></div>
        <div><small>Endereço</small><b>${e([o.cliente.endereco, d.local, o.cliente.cep ? 'CEP ' + o.cliente.cep : ''].filter(Boolean).join(' – '))}</b></div>
      </div>
      <div class="r-cols">
        <div>${titulo('Detalhamento do projeto')}
          <table class="p-tab">${linha('Potência instalada', f.fmt(dim.sel.kwp, 2) + ' kWp')}${linha('Produção média mensal', f.fmt(dim.geracaoMediaMensal) + ' kWh')}${linha('Consumo médio mensal', f.fmt(dim.mediaMensal) + ' kWh')}${linha('Módulos fotovoltaicos', dim.sel.modulos + ' × ' + f.fmt(d.potDe(d.fin)) + ' W')}${linha('Área mínima necessária', f.fmt(dim.sel.area, 1) + ' m²')}${linha('Tarifa', f.fmtR(Calc.num(o.uc.tarifa)) + '/kWh')}${linha('Autonomia', f.fmtP(dim.geracaoMediaMensal / (dim.mediaMensal || 1), 0))}</table>
        </div>
        ${d.ops.length > 1 ? `<div>${titulo('Sua conta de energia')}
          <table class="p-tab">${linha('Conta média hoje', f.fmtR(d.contaAntes, 0) + '/mês')}${linha('Conta prevista após', 'de ' + f.fmtR(Math.min(...d.ops.map(d.contaDe)), 0) + ' a ' + f.fmtR(Math.max(...d.ops.map(d.contaDe)), 0) + '/mês')}${linha('Geração anual', f.fmt(dim.sel.geracaoAnual) + ' kWh')}${linha('Opções de sistema', d.ops.length)}</table>
          ${o.prop.formaPagamento ? `<div class="p-caixa"><small>Forma de pagamento</small><p>${e(o.prop.formaPagamento).replace(/\n/g, '<br>')}</p></div>` : ''}
        </div>` : `<div>${titulo('Análise financeira')}
          <table class="p-tab">${linha('Economia no 1º ano', f.fmtR(fin.anos[0].fluxo, 0))}${linha('Conta prevista após a instalação', f.fmtR(d.contaApos, 0) + '/mês')}${linha('Tempo de retorno', Calc.textoPayback(fin.payback))}${linha('Economia em 25 anos', f.fmtR(fin.economia25, 0))}${linha('Rentabilidade (TIR)', fin.tir != null ? f.fmtP(fin.tir, 1) + ' a.a.' : '—')}</table>
        </div>`}
      </div>
      ${d.ops.length > 1 ? '' : Graficos.grafico({ rotulos: Calc.MESES, barras: [{ nome: 'Geração estimada (kWh)', valores: dim.geracaoMensal, cor: SOL }, { nome: 'Consumo (kWh)', valores: dim.consMes, cor: CINZA }], largura: 680, altura: 165 })}
      ${d.ops.length > 1 ? `<p class="r-inclui"><b>Todas as opções incluem:</b> ${d.placasIguais ? `${dim.sel.modulos} módulos de ${f.fmt(d.potDe(d.fin))} W${o.prop.moduloDesc ? ' (' + e(o.prop.moduloDesc) + ')' : ''}, ` : ''}estrutura de fixação e materiais elétricos, monitoramento da geração, projeto e homologação na distribuidora, instalação e garantias${o.prop.extras.filter(x => x.produto).length ? ', ' + o.prop.extras.filter(x => x.produto).map(x => e(x.produto)).join(', ') : ''}.</p>` : `${titulo('Composição do sistema')}
      <table class="p-tab"><thead><tr><th>Produto / serviço</th><th>Quantidade</th></tr></thead><tbody>${d.composicao.map(([p, q]) => `<tr><td>${e(p)}</td><td>${e(q)}</td></tr>`).join('')}<tr><td>Garantias</td><td>Inclusas</td></tr></tbody></table>`}
      ${d.ops.length > 1 ? `${titulo('Opções de investimento')}<table class="p-comp"><thead><tr><th></th>${d.ops.map(x => `<th class="${x === d.rec ? 'rec' : ''}">${x === d.rec ? '<span class="selo">RECOMENDADA</span><br>' : ''}${e(x.opcao.nome)}${d.equip(x) ? `<small>${e(d.equip(x))}</small>` : ''}</th>`).join('')}</tr></thead><tbody>
        ${!d.placasIguais ? `<tr><td>Sistema</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${f.fmt(x.dim.sel.kwp, 2)} kWp<br><small>${x.dim.sel.modulos} × ${f.fmt(d.potDe(x))} W</small></td>`).join('')}</tr>` : ''}
        <tr class="forte"><td>Investimento à vista</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${f.fmtR(x.custo, 0)}</td>`).join('')}</tr>
        ${d.ops.some(x => x.opcao.parcelado) ? `<tr><td>Parcelado</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${e(x.opcao.parcelado || '—')}</td>`).join('')}</tr>` : ''}
        <tr><td>Economia no 1º ano</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${f.fmtR(x.anos[0].fluxo, 0)}</td>`).join('')}</tr>
        ${d.lei ? `<tr><td>Conta prevista (c/ Fio B)</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${f.fmtR(d.contaDe(x), 0)}/mês</td>`).join('')}</tr>` : ''}
        <tr class="forte"><td>Retorno</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${Calc.textoPayback(x.payback)}</td>`).join('')}</tr>
        <tr><td>Economia em 25 anos</td>${d.ops.map(x => `<td class="${x === d.rec ? 'rec' : ''}">${f.fmtR(x.economia25, 0)}</td>`).join('')}</tr>
      </tbody></table>` : `<div class="p-investimento">
        <div><small>Investimento à vista</small><b>${f.fmtR(fin.custo)}</b></div>
        ${fin.opcao && fin.opcao.parcelado ? `<div><small>Ou parcelado</small><b class="menor">${e(fin.opcao.parcelado)}</b></div>` : ''}
      </div>`}
      ${o.prop.formaPagamento && d.ops.length === 1 ? `<div class="p-caixa"><small>Forma de pagamento</small><p>${e(o.prop.formaPagamento).replace(/\n/g, '<br>')}</p></div>` : ''}
      <div class="r-rodape">
        <div><small>Consultor</small><b>${e(o.prop.consultor || '—')}</b></div>
        <div><b>${e(cfg.empresa.nome)}</b>${cfg.empresa.cnpj ? '<span>CNPJ ' + e(cfg.empresa.cnpj) + '</span>' : ''}<span>${e([cfg.empresa.telefone, cfg.empresa.email].filter(Boolean).join(' · '))}</span><span>${e(cfg.empresa.site || '')}</span></div>
      </div>
    </section></div>`;
  }

  window.Proposta = { gerar };
})();
