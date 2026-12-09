# Orçamento Solar · Elétrica Ponte

App para dimensionar, orçar e gerar a proposta de sistemas fotovoltaicos. Substitui a "Planilha Solar – Versão 2" (.xlsm), com os mesmos cálculos.

**Abrir:** https://jprklink.github.io/orcamento-solar/

Funciona no computador e no celular, também sem internet. Para instalar como app: no Chrome/Android, menu ⋮ → *Instalar app*; no iPhone (Safari), Compartilhar → *Adicionar à Tela de Início*.

## Etapas
1. **Cliente** — dá para **importar o PDF da conta CPFL**: o app lê nome, endereço, cidade, ligação, tensão, tarifa (TUSD + TE com impostos), TUSD (para o Fio B), iluminação pública e o histórico de 12 meses, e mostra tudo para conferir antes de aplicar. Também dá para começar um orçamento direto da conta.
   Além disso: dados, cidade (puxa latitude, longitude e irradiação da base CRESESB da planilha), tarifa, iluminação pública, ligação, disjuntor, área.
2. **Consumo** — até 5 UCs, média ou mês a mês (dá para colar os 12 meses do histórico).
3. **Sistema** — potência do módulo, perdas, as 3 simulações da planilha (100% do consumo, nº de módulos, % do consumo), gráfico geração × consumo.
4. **Financeiro** — várias opções no mesmo orçamento (inversor string, microinversores, híbrido sem bateria, híbrido com bateria), cada uma com equipamentos e composição de preço próprios; R$/Wp, fluxo de caixa de 25 anos, TIR, VPL, payback, 3 cenários e comparativo entre as opções.
   - Economia calculada pela Lei 14.300: Fio B sobre a energia compensada (60% em 2026, 75% em 2027, 90% em 2028, 100% a partir de 2029). Para a CPFL Piratininga (B1), o Fio B é ~47,8% da TUSD, conforme a tabela do SCEE da ANEEL (REH 3.543/2025).
   - A bateria vira consumo próprio do excedente (sem Fio B), com 90% de profundidade de descarga e 90% de eficiência.
   - O modelo antigo da planilha (sem Fio B) continua disponível para comparação.
5. **Proposta** — escolha quais opções entram e qual é a recomendada; PDF completo (5 páginas, com tabela comparativa) ou resumido (1 página) e resumo para WhatsApp.

## Onde ficam os dados
Os orçamentos ficam no aparelho e, com o **Google Drive conectado** (botão ☁ no topo), também na pasta *eletrica ponte › 2-FOTOVOLTAICO*: uma pasta por orçamento com `orcamento.json`, a conta CPFL importada e o PDF da proposta. Entrando com a mesma conta Google no computador e no tablet, os orçamentos aparecem nos dois e as alterações sincronizam sozinhas (vale a versão salva por último). Nada vai para o GitHub.

O login usa o projeto **eletrica-ponte-apps** do Google Cloud (conta eletricaponte@gmail.com), com permissão `drive.file`: o app só enxerga o que ele mesmo criou e a pasta escolhida. O app está em modo de teste no Google; para outra conta usar, adicione-a em Google Auth Platform › Público-alvo › Usuários de teste.

## Cálculos
Conferidos com a planilha original (mesmo caso nos dois): dimensionamento, geração mensal, fluxo de caixa, TIR, VPL, payback e cenários dão o mesmo resultado. Arquivo `calc.js`.


PDF da proposta gerado no aparelho com html2canvas e jsPDF (licença MIT, ver LICENSE-html2canvas.txt e LICENSE-jspdf.txt).
Leitor de PDF: [pdf.js](https://github.com/mozilla/pdf.js) (Apache 2.0, ver LICENSE-pdfjs.txt), roda no próprio aparelho — a conta não é enviada para lugar nenhum.
