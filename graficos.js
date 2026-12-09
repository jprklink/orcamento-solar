/* Gráficos em SVG, sem biblioteca externa (funciona offline e na impressão) */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtCurto = v => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
    if (a >= 1e3) return (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil';
    return Math.round(v).toLocaleString('pt-BR');
  };
  function escala(min, max) {
    if (max === min) max = min + 1;
    const passoBruto = (max - min) / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(passoBruto)));
    const passo = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= passoBruto);
    const lo = Math.floor(min / passo) * passo, hi = Math.ceil(max / passo) * passo;
    const ticks = []; for (let v = lo; v <= hi + passo / 2; v += passo) ticks.push(v);
    return { lo, hi, ticks };
  }

  /* barras: [{nome, valores, cor}] ; linhas: [{nome, valores, cor}] sobre o mesmo eixo */
  function grafico({ rotulos, barras = [], linhas = [], largura = 640, altura = 260, prefixo = '', mostrarValores = false, rotuloCada = 1 }) {
    const m = { e: prefixo ? 74 : 46, d: 12, t: 14, b: 46 };
    const W = largura - m.e - m.d, H = altura - m.t - m.b;
    const todos = [...barras, ...linhas].flatMap(s => s.valores).filter(v => isFinite(v));
    const sc = escala(Math.min(0, ...todos), Math.max(0, ...todos));
    const y = v => m.t + H - (v - sc.lo) / (sc.hi - sc.lo) * H;
    const n = rotulos.length, faixa = W / n;
    let s = `<svg viewBox="0 0 ${largura} ${altura}" class="grafico" role="img" xmlns="http://www.w3.org/2000/svg">`;
    sc.ticks.forEach(t => {
      s += `<line x1="${m.e}" x2="${m.e + W}" y1="${y(t)}" y2="${y(t)}" class="g-grade${t === 0 ? ' g-zero' : ''}"/>`;
      s += `<text x="${m.e - 6}" y="${y(t) + 4}" class="g-eixo" text-anchor="end">${prefixo}${fmtCurto(t)}</text>`;
    });
    const nb = barras.length, lb = nb ? Math.min(28, faixa * 0.72 / nb) : 0, gap = 2;
    barras.forEach((b, j) => {
      b.valores.forEach((v, i) => {
        const cx = m.e + faixa * i + faixa / 2 - (nb * lb + (nb - 1) * gap) / 2 + j * (lb + gap);
        const y0 = y(0), y1 = y(v), cor = typeof b.cor === 'function' ? b.cor(v, i) : b.cor;
        const h = Math.max(Math.abs(y1 - y0), v ? 1 : 0), yy = Math.min(y0, y1);
        s += `<rect x="${cx}" y="${yy}" width="${lb}" height="${h}" rx="2" fill="${cor}"><title>${esc(rotulos[i])}: ${esc(b.nome)} ${prefixo}${Math.round(v).toLocaleString('pt-BR')}</title></rect>`;
        if (mostrarValores) s += `<text x="${cx + lb / 2}" y="${yy - 4}" class="g-valor" text-anchor="middle">${fmtCurto(v)}</text>`;
      });
    });
    linhas.forEach(l => {
      const pts = l.valores.map((v, i) => `${m.e + faixa * i + faixa / 2},${y(v)}`).join(' ');
      s += `<polyline points="${pts}" fill="none" stroke="${l.cor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"${l.tracejado ? ' stroke-dasharray="6 4"' : ''}/>`;
      if (l.pontos !== false) l.valores.forEach((v, i) => { s += `<circle cx="${m.e + faixa * i + faixa / 2}" cy="${y(v)}" r="3" fill="${l.cor}"><title>${esc(rotulos[i])}: ${esc(l.nome)} ${prefixo}${Math.round(v).toLocaleString('pt-BR')}</title></circle>`; });
    });
    rotulos.forEach((r, i) => {
      if (i % rotuloCada === 0 || i === n - 1) s += `<text x="${m.e + faixa * i + faixa / 2}" y="${m.t + H + 16}" class="g-eixo" text-anchor="middle">${esc(r)}</text>`;
    });
    // legenda
    let lx = m.e;
    [...barras.map(b => ({ ...b, tipo: 'b' })), ...linhas.map(l => ({ ...l, tipo: 'l' }))].forEach(it => {
      const cor = typeof it.cor === 'function' ? it.corLegenda || '#888' : it.cor;
      s += it.tipo === 'b' ? `<rect x="${lx}" y="${altura - 14}" width="12" height="10" rx="2" fill="${cor}"/>` : `<line x1="${lx}" x2="${lx + 14}" y1="${altura - 9}" y2="${altura - 9}" stroke="${cor}" stroke-width="3"${it.tracejado ? ' stroke-dasharray="4 3"' : ''}/>`;
      s += `<text x="${lx + 18}" y="${altura - 5}" class="g-leg">${esc(it.nome)}</text>`;
      lx += 26 + it.nome.length * 6.4;
    });
    return s + '</svg>';
  }
  window.Graficos = { grafico };
})();
