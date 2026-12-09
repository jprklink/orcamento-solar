/* Gera o PDF da proposta direto no aparelho (sem a janela de impressão).
   Cada página A4 (.pg) vira uma imagem dentro do PDF. */
(function () {
  const carregar = src => new Promise((ok, erro) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => erro(new Error('não carregou ' + src));
    document.head.appendChild(s);
  });
  async function gerarPDF(html, progresso) {
    await carregar('html2canvas.min.js');
    await carregar('jspdf.umd.min.js');
    const caixa = document.createElement('div');
    caixa.className = 'render-pdf';
    caixa.innerHTML = html;
    document.body.appendChild(caixa);
    try {
      await Promise.all([...caixa.querySelectorAll('img')].map(i => i.complete ? 1 : new Promise(ok => { i.onload = i.onerror = ok; })));
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const paginas = [...caixa.querySelectorAll('.pg')];
      const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
      for (let i = 0; i < paginas.length; i++) {
        if (progresso) progresso(i + 1, paginas.length);
        const canvas = await window.html2canvas(paginas[i], { scale: 1.7, backgroundColor: '#ffffff', useCORS: true, logging: false });
        if (i) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.86), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
      return pdf.output('blob');
    } finally { caixa.remove(); }
  }
  window.PdfGen = { gerarPDF };
})();
