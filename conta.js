/* Leitor de conta de energia CPFL (PDF da fatura/DANF3E).
   extrairLinhas(arquivo) usa o pdf.js embutido (pdf.min.mjs) e junta o texto em linhas.
   lerConta(linhas) é puro (testável no Node). */
(function (raiz) {
  const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const numBR = s => s == null ? null : Number(String(s).replace(/\./g, '').replace(',', '.'));
  const limpa = s => String(s || '').replace(/\s+/g, ' ').trim();

  async function extrairLinhas(arquivo) {
    const pdfjs = await import('./pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', location.href).href;
    const dados = new Uint8Array(await arquivo.arrayBuffer());
    const doc = await pdfjs.getDocument({ data: dados, isEvalSupported: false }).promise;
    const linhas = [];
    const paginas = Math.min(doc.numPages, 2);
    for (let p = 1; p <= paginas; p++) {
      const pg = await doc.getPage(p);
      const tc = await pg.getTextContent();
      const itens = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0, h: Math.abs(i.transform[3]) || 8 }));
      itens.sort((a, b) => b.y - a.y || a.x - b.x);
      const grupos = [];
      itens.forEach(it => {
        const g = grupos.find(g => Math.abs(g.y - it.y) <= Math.max(2, it.h * 0.35));
        if (g) g.itens.push(it); else grupos.push({ y: it.y, itens: [it] });
      });
      grupos.sort((a, b) => b.y - a.y).forEach(g => {
        g.itens.sort((a, b) => a.x - b.x);
        let txt = '', fim = null;
        g.itens.forEach(it => {
          if (fim != null) { const gap = it.x - fim; txt += gap > it.h * 2.2 ? ' | ' : ((gap > it.h * 0.15 || (/\d$/.test(txt) && /^\d/.test(it.s))) ? ' ' : ''); }
          txt += it.s; fim = it.x + it.w;
        });
        linhas.push(limpa(txt));
      });
      linhas.push('##PAGINA##');
    }
    return linhas;
  }

  function lerConta(linhas) {
    const r = { avisos: [] };
    const plano = linhas.join('\n');
    const corrido = plano.replace(/\n/g, ' ').replace(/\s+\|\s+/g, ' ').replace(/\bl{4,}\b/g, ' ').replace(/\s+/g, ' ');

    if (/PIRATININGA/i.test(plano)) r.distribuidora = 'CPFL Piratininga';
    else if (/PAULISTA/i.test(plano) && /CPFL/i.test(plano)) r.distribuidora = 'CPFL Paulista';
    else if (/CPFL/i.test(plano)) r.distribuidora = 'CPFL';
    if (!/CPFL|PIRATININGA|DANF3E|Consumo Uso Sistema/i.test(plano)) r.avisos.push('Não parece uma conta da CPFL — confira os dados.');

    let m = corrido.match(/Classifica[çc][ãa]o:?\s*(.+?)\s+Tipo de Fornecimento/i);
    if (m) r.classificacao = limpa(m[1]);
    if (r.classificacao && /\bA\d|Grupo A|Horo|Verde|Azul/i.test(r.classificacao)) r.avisos.push('Conta do Grupo A (média tensão): o app foi feito para baixa tensão (B1/B2/B3).');
    m = corrido.match(/Tipo de Fornecimento:?[\s\S]{0,160}?\b(Monof[áa]sico|Bif[áa]sico|Trif[áa]sico)\b/i) || corrido.match(/\b(Monof[áa]sico|Bif[áa]sico|Trif[áa]sico)\b/i);
    if (m) r.ligacao = { MONO: 'MONOFÁSICO', BIF: 'BIFÁSICO', TRI: 'TRIFÁSICO' }[m[1].toUpperCase().slice(0, m[1].toUpperCase().startsWith('MONO') ? 4 : 3)];
    m = corrido.match(/Disp\.?:?\s*(\d{3})\b/);
    if (m) r.tensao = Number(m[1]);

    // Nome e endereço: bloco logo abaixo do cabeçalho da distribuidora (CNPJ dela)
    const iCnpj = linhas.findIndex(l => /Inscri[çc][ãa]o no CNPJ|CNPJ:?\s*\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/i.test(l));
    const reCep = /\b(\d{5})-?(\d{3})\s+([A-ZÀ-Ü][A-ZÀ-Ü' .-]+?)\s*(?:-\s*)?\b([A-Z]{2})\b/;
    let bloco = null;
    if (iCnpj >= 0) {
      for (let k = iCnpj + 1; k < Math.min(linhas.length, iCnpj + 10); k++) {
        const seg = linhas[k].split(' | ')[0];
        if (reCep.test(seg)) { bloco = linhas.slice(iCnpj + 1, k + 1).map(l => l.split(' | ')[0]).filter(l => l && !/^\d[\d\s/:-]*$/.test(l)); break; }
      }
    }
    if (bloco && bloco.length >= 1) {
      const ult = bloco[bloco.length - 1].match(reCep);
      const antes = bloco.slice(0, -1);
      const prefixo = ult ? limpa(bloco[bloco.length - 1].slice(0, ult.index)) : '';
      if (prefixo) antes.push(prefixo);
      if (antes.length === 0) { /* só a linha do CEP */ } else if (antes.length === 1) {
        // tudo numa linha: NOME  R RUA 87  BAIRRO
        const mm = antes[0].match(/^(.+?)\s+((?:R|RUA|AV|AVE|AVENIDA|AL|ALAMEDA|EST|ESTR|ESTRADA|ROD|RODOVIA|TV|TRAV|TRAVESSA|PC|PCA|PRACA|PÇA|LGO|LARGO|VIA|VL|SIT|SITIO|FAZ|FAZENDA|CH|CHACARA)\.?\s.+)$/);
        if (mm) { r.nome = limpa(mm[1]); r.endereco = limpa(mm[2]); } else r.nome = limpa(antes[0]);
      } else {
        r.nome = limpa(antes[0]);
        r.endereco = limpa(antes.slice(1).join(' – '));
      }
      if (ult) { r.cep = ult[1] + '-' + ult[2]; r.cidade = limpa(ult[3]); r.uf = ult[4]; }
    }
    if (!r.cep) {
      m = corrido.match(/\b(\d{5}-\d{3})\s+([A-ZÀ-Ü][A-ZÀ-Ü' ]+?)\s+(SP|MG|RJ|PR|SC|RS|GO|MS|MT|BA|ES|DF)\b/);
      if (m && !/13087-397/.test(m[1])) { r.cep = m[1]; r.cidade = limpa(m[2]); r.uf = m[3]; }
    }
    for (const d of corrido.matchAll(/\b(CPF|CNPJ):?\s*([\d*.\/-]{11,20})/g)) {
      if (/^(04\.172\.213|33\.050\.196)/.test(d[2])) continue; // CNPJ da própria CPFL
      r.documento = d[1] + ' ' + d[2]; break;
    }

    // Tarifas (valor com tributos, R$/kWh)
    const tarifas = (re) => {
      let q = 0, v = 0, aneel = 0; let x; const rx = new RegExp(re, 'gi');
      while ((x = rx.exec(corrido))) { const qq = numBR(x[1]); q += qq; aneel += qq * numBR(x[2]); v += qq * numBR(x[3]); }
      return q ? { quantidade: q, aneel: aneel / q, comTributos: v / q } : null;
    };
    const tusd = tarifas('Consumo Uso Sistema\\s*\\[?KWh\\]?\\s*-?\\s*TUSD\\s+[A-Z]{3}\\/\\d{2}\\s+kWh\\s+([\\d.]+,\\d+)\\s+(\\d+,\\d+)\\s+(\\d+,\\d+)');
    const te = tarifas('Consumo\\s*-\\s*TE\\s+[A-Z]{3}\\/\\d{2}\\s+kWh\\s+([\\d.]+,\\d+)\\s+(\\d+,\\d+)\\s+(\\d+,\\d+)');
    if (tusd) r.tusd = tusd.comTributos;
    if (te) r.te = te.comTributos;
    if (tusd && te) r.tarifa = tusd.comTributos + te.comTributos;
    if (tusd) r.consumoMes = tusd.quantidade;

    m = corrido.match(/(?:Custeio\s+(?:de\s+)?IP|IP-?CIP|Ilumina[çc][ãa]o P[úu]blica)[^0-9]{0,40}?(?:[A-Z]{3}\/\d{2}\s+)?(\d{1,4},\d{2})/i);
    if (m) r.iluminacao = numBR(m[1]);
    m = corrido.match(/[A-Z]{3}\/(\d{4})\s+\d{2}\/\d{2}\/\d{4}\s+R\$\s*([\d.]+,\d{2})/);
    if (m) r.valorConta = numBR(m[2]);

    // Histórico de consumo (gráfico da conta): "JAN 26 235 29" = mês, ano, kWh, dias
    const hist = new Map();
    const reH = /\b(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(\d{2})\s+(\d{1,6})\s+(\d{1,2})\b/g;
    let h;
    while ((h = reH.exec(corrido))) {
      const chave = '20' + h[2] + '-' + String(MESES.indexOf(h[1]) + 1).padStart(2, '0');
      if (!hist.has(chave) && Number(h[4]) >= 20 && Number(h[4]) <= 40) hist.set(chave, { mes: MESES.indexOf(h[1]), ano: 2000 + Number(h[2]), kwh: Number(h[3]), dias: Number(h[4]) });
    }
    if (hist.size < 3) { // ordem invertida: "235 29 JAN 26"
      const reH2 = /\b(\d{1,6})\s+(\d{1,2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(\d{2})\b/g;
      while ((h = reH2.exec(corrido))) {
        const chave = '20' + h[4] + '-' + String(MESES.indexOf(h[3]) + 1).padStart(2, '0');
        if (!hist.has(chave) && Number(h[2]) >= 20 && Number(h[2]) <= 40) hist.set(chave, { mes: MESES.indexOf(h[3]), ano: 2000 + Number(h[4]), kwh: Number(h[1]), dias: Number(h[2]) });
      }
    }
    const lista = [...hist.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(x => x[1]);
    r.historico = lista;
    if (lista.length) {
      r.meses = Array(12).fill(null);
      lista.forEach(x => { r.meses[x.mes] = x.kwh; });
      r.media = Math.round(lista.reduce((s, x) => s + x.kwh, 0) / lista.length);
      if (lista.length < 12) r.avisos.push(`Achei ${lista.length} meses de histórico; os outros usam a média.`);
    } else if (r.consumoMes) {
      r.media = Math.round(r.consumoMes);
      r.avisos.push('Não achei o histórico de 12 meses; usei só o consumo deste mês.');
    }
    if (!r.nome) r.avisos.push('Não consegui ler o nome e o endereço — preencha à mão.');
    return r;
  }

  const Conta = { extrairLinhas, lerConta };
  if (typeof module !== 'undefined' && module.exports) module.exports = Conta;
  else raiz.Conta = Conta;
})(typeof window !== 'undefined' ? window : globalThis);
