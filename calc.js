/* Motor de cálculo — reproduz as fórmulas da "Planilha Solar - Versão 2".
   Funciona no navegador (window.Calc) e no Node (module.exports) para testes. */
(function (raiz) {
  const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const MESES_LONGOS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  // BD_LIS da planilha
  const LIGACOES = {
    'MONOFÁSICO': { consumoMinimo: 30, fases: 1 },
    'BIFÁSICO': { consumoMinimo: 50, fases: 2 },
    'TRIFÁSICO': { consumoMinimo: 100, fases: 3 }
  };

  const PERDAS_PADRAO = [
    { nome: 'Temperatura', valor: 0.08, faixa: '7–18%' },
    { nome: 'Incompatibilidade dos painéis', valor: 0.01, faixa: '1–2%' },
    { nome: 'Acúmulo de sujeira', valor: 0.02, faixa: '1–8%' },
    { nome: 'Cabeamento CC', valor: 0.01, faixa: '0,5–1%' },
    { nome: 'Cabeamento CA', valor: 0.01, faixa: '0,5–1%' },
    { nome: 'Inversor', valor: 0.025, faixa: '2,5–5%' },
    { nome: 'Inclinação', valor: 0.03, faixa: '3–20%' }
  ];

  const ITENS_CUSTO = ['Módulos', 'Inversores', 'Custo do sistema (kit)', 'Projeto', 'Instalação', 'Frete', 'Comissão de venda', 'Imposto', 'Outros'];

  // Lei 14.300/2022: parcela do Fio B paga sobre a energia compensada, pelo ano
  const FIO_B_PCT = { 2023: 0.15, 2024: 0.30, 2025: 0.45, 2026: 0.60, 2027: 0.75, 2028: 0.90 };
  // CPFL Piratininga, B1 residencial convencional (REH ANEEL 3.543/2025, Tabela 4):
  // compensa 78,50% da TUSD com 45% do Fio B (2025) e 71,34% com 60% (2026) → Fio B ≈ 47,8% da TUSD
  const FIO_B_PARTE_PADRAO = 0.4778;
  const BATERIA = { dod: 0.9, eficiencia: 0.9 };
  const TIPOS_OPCAO = {
    string: { nome: 'Inversor string', simult: null },
    micro: { nome: 'Microinversores', simult: null },
    hibrido: { nome: 'Híbrido sem bateria', simult: null },
    hibrido_bat: { nome: 'Híbrido com bateria', simult: null, bateria: true }
  };
  const fioBPct = ano => ano < 2023 ? 0 : (FIO_B_PCT[ano] != null ? FIO_B_PCT[ano] : 1);

  const num = v => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).trim().replace(/\s/g, '').replace(/R\$/i, '');
    const n = s.includes(',') ? Number(s.replace(/\./g, '').replace(',', '.')) : Number(s);
    return isFinite(n) ? n : null;
  };
  const soma = a => a.reduce((s, x) => s + (x || 0), 0);
  const media = a => a.length ? soma(a) / a.length : 0;
  // ROUND do Excel (meio para longe do zero)
  const arred = (x, d = 0) => { const f = Math.pow(10, d); return Math.sign(x) * Math.round(Math.abs(x) * f + 1e-9) / f; };

  /* Consumo: até 5 UCs; cada uma com média e, opcionalmente, valores mês a mês.
     Planilha: mês vazio usa a média da UC; se a soma do mês der 0, usa o total das médias. */
  function consumoMensal(ucs) {
    const totalMedias = soma(ucs.map(u => num(u.media) || 0));
    const meses = [];
    for (let m = 0; m < 12; m++) {
      let s = 0;
      ucs.forEach(u => {
        const v = u.meses && num(u.meses[m]);
        s += v != null ? v : (num(u.media) || 0);
      });
      meses.push(s === 0 ? totalMedias : s);
    }
    return meses;
  }

  function fatorArea(potModulo) {
    if (potModulo <= 300) return 1.6;
    if (potModulo > 375) return 2.21;
    return 2;
  }

  function dimensionar(o) {
    const P = num(o.potModulo) || 0;
    const perdas = (o.perdas || PERDAS_PADRAO).map(p => num(p.valor) || 0);
    const rendimento = 1 - soma(perdas);
    const consMes = consumoMensal(o.ucs || []);
    const mediaMensal = arred(media(consMes), 0);
    const diario = mediaMensal / 30;
    const anual = mediaMensal * 12;
    const irr = (o.irradiacao || []).map(x => num(x) || 0);
    const irrDia = media(irr);
    const irrAnual = irrDia * 30 * 12;

    const simular = n => {
      n = Math.max(0, n || 0);
      const kwp = n * P / 1000;
      const area = fatorArea(P) * n;
      const geracaoAnual = (n * P * rendimento) / 1000 * irrAnual;
      return { modulos: n, kwp, area, geracaoAnual, relacao: anual ? geracaoAnual / anual : 0 };
    };
    const ok = P > 0 && irrDia > 0 && rendimento > 0;
    const n1 = ok ? arred(((diario / (irrDia * rendimento)) * 1000) / P, 0) : 0;
    const pct = num(o.percentual) || 1;
    const n3 = ok ? arred((((diario * pct) / (irrDia * rendimento)) * 1000) / P, 0) : 0;
    const sims = [simular(n1), simular(num(o.numModulos) || 0), simular(n3)];
    const escolha = Math.min(2, Math.max(0, (o.simulacao || 1) - 1));
    const sel = sims[escolha];
    const geracaoMensal = irr.map(i => sel.kwp * i * 30 * rendimento);

    const lig = LIGACOES[o.ligacao] || LIGACOES['MONOFÁSICO'];
    const potDisponibilizada = (num(o.disjuntor) || 0) * (num(o.tensao) || 0) * lig.fases / 1000;
    const consumoMinimo = num(o.consumoMinimo) != null ? num(o.consumoMinimo) : lig.consumoMinimo;
    const lat = num(o.lat);
    return {
      rendimento, consMes, mediaMensal, diario, anual,
      irr, irrDia, irrMensal: irrDia * 30, irrAnual,
      sims, escolha, sel, geracaoMensal,
      geracaoMediaMensal: arred(media(geracaoMensal), 0),
      potDisponibilizada, consumoMinimo,
      inclinacaoIdeal: lat != null ? Math.abs(lat) : null,
      areaDisponivel: num(o.areaDisponivel)
    };
  }

  function tir(fluxos) {
    const vpl = r => fluxos.reduce((s, f, i) => s + f / Math.pow(1 + r, i), 0);
    let lo = -0.99, hi = 10, flo = vpl(lo), fhi = vpl(hi);
    if (!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
    for (let i = 0; i < 300; i++) {
      const mid = (lo + hi) / 2, fm = vpl(mid);
      if (Math.abs(fm) < 1e-9) return mid;
      if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
    }
    return (lo + hi) / 2;
  }

  /* Orçamento: fluxo de caixa de 25 anos, TIR, VPL, payback e os 3 cenários.
     modo 'planilha' = fórmulas originais; 'lei14300' = compensação limitada ao consumo + Fio B. */
  function financeiro(o, dim) {
    const custo = soma((o.custos || []).map(c => num(c.valor) || 0));
    const aumento = num(o.aumentoTarifa) || 0;
    const reducao = num(o.reducaoEficiencia) || 0;
    const tma = num(o.tma) || 0;
    const tarifa = num(o.tarifa) || 0;
    const ip = num(o.iluminacao) || 0;
    const consMin = dim.consumoMinimo;
    const anos = [];
    let ger = dim.sel.geracaoAnual, M = tarifa, saldo = -custo, econ = 0, s = 0, t = custo;
    const lei = o.modo === 'lei14300';
    const anoInicio = num(o.anoInicio) || new Date().getFullYear();
    const simult = num(o.simultaneidade) || 0;
    // Fio B (R$/kWh) = TUSD da conta × participação do Fio B na TUSD
    const fioB = num(o.tusd) != null ? num(o.tusd) * (num(o.fioBParte) != null ? num(o.fioBParte) : FIO_B_PARTE_PADRAO) : (num(o.fioB) || 0);
    // Bateria: guarda o excedente do dia e devolve à noite (vira autoconsumo, sem Fio B)
    const batUtilDia = (num(o.bateriaKwh) || 0) * BATERIA.dod;
    for (let a = 1; a <= 25; a++) {
      if (a > 1) { ger = ger * (1 - reducao); M = M * (1 + aumento); }
      let fluxo, custoMin, extra = null;
      if (!lei) {
        custoMin = (M * consMin + ip) * 12;
        fluxo = ger * M - custoMin;
      } else {
        const C = dim.anual;
        const autoDireto = Math.min(ger * simult, C);
        const sobra = ger - autoDireto;
        const guardado = Math.min(batUtilDia * 365, sobra, (C - autoDireto) / BATERIA.eficiencia);
        const autoBat = guardado * BATERIA.eficiencia;
        const auto = autoDireto + autoBat;
        const injetada = sobra - guardado;
        const comp = Math.max(0, Math.min(injetada, C - auto));
        const fioBAno = fioB * (M / (tarifa || 1)) * fioBPct(anoInicio + a - 1);
        const semSolar = C * M + ip * 12;
        // Conta: o maior entre (consumo não compensado + Fio B sobre o compensado) e o custo de disponibilidade
        const comSolar = Math.max((C - auto - comp) * M + comp * fioBAno, consMin * 12 * M) + ip * 12;
        custoMin = comSolar;
        fluxo = semSolar - comSolar;
        const energiaRede = (C - auto - comp) * M;
        const minimo = consMin * 12 * M;
        extra = { autoconsumo: auto, injetada, compensada: comp, fioBPago: comp * fioBAno, fioBkWh: fioBAno, fioBPct: fioBPct(anoInicio + a - 1),
          energiaRede, minimo, minimoAplicado: energiaRede + comp * fioBAno < minimo, iluminacaoAno: ip * 12, semSolar };
      }
      saldo += fluxo; econ += fluxo;
      s = a === 1 ? fluxo : s * (1 + tma) + fluxo;
      t = t * (1 + tma);
      anos.push({ ano: a, geracao: ger, geracaoMaisMin: ger + consMin * 12, tarifa: M, custoMinimo: custoMin, fluxo, saldo, economia: econ, cenario1: econ, cenario2: s, cenario3: t, ...(extra || {}) });
    }
    const fluxos = [-custo, ...anos.map(x => x.fluxo)];
    const vpl = anos.reduce((acc, x, i) => acc + x.fluxo / Math.pow(1 + tma, i + 1), 0) - custo;

    // Payback igual à planilha: anos com saldo <= 0 e os meses do ano seguinte
    let payback = null, paybackAnos = null;
    const c = anos.filter(x => x.saldo <= 0).length;
    if (custo > 0 && c < 25) {
      const saldoAnterior = c === 0 ? -custo : anos[c - 1].saldo;
      const fluxoSeg = anos[c].fluxo;
      const meses = fluxoSeg > 0 ? Math.floor(Math.abs(saldoAnterior) / fluxoSeg * 12 + 1e-9) : 0;
      payback = { anos: c, meses: Math.min(meses, 11) };
      paybackAnos = c + Math.abs(saldoAnterior) / fluxoSeg;
    }
    const economiaMensal = dim.mediaMensal * tarifa;
    const contaApos = consMin * tarifa + ip;
    return {
      custo, anos, tir: custo > 0 ? tir(fluxos) : null, vpl, payback, paybackAnos,
      economia25: anos[24].economia, cenario2: anos[24].cenario2, cenario3: anos[24].cenario3,
      economiaMensal, contaApos,
      precoWp: dim.sel.kwp ? custo / (dim.sel.kwp * 1000) : null
    };
  }

  function textoPayback(p) {
    if (!p) return '—';
    const a = p.anos === 1 ? '1 ano' : p.anos + ' anos';
    const m = p.meses === 1 ? '1 mês' : p.meses + ' meses';
    return a + ' e ' + m;
  }

  const Calc = { FIO_B_PARTE_PADRAO, BATERIA, TIPOS_OPCAO, MESES, MESES_LONGOS, LIGACOES, PERDAS_PADRAO, ITENS_CUSTO, FIO_B_PCT, fioBPct, num, arred, consumoMensal, fatorArea, dimensionar, financeiro, tir, textoPayback };
  if (typeof module !== 'undefined' && module.exports) module.exports = Calc;
  else raiz.Calc = Calc;
})(typeof window !== 'undefined' ? window : globalThis);
