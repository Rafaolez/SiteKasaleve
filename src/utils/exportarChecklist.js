import { linhasChecklist, MODELOS_CHECKLIST } from './modelosChecklist.js';

export async function criarPdfChecklist({ modelo, dados, itens, numero, empresa, logo }) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const margem = 12;
  const largura = 186;
  const larguraCampos = 174;
  const limite = 284;
  const alturaLinha = 3.7;
  const inicioCampos = 66;

  function cabecalho() {
    pdf.setTextColor(24);
    pdf.setDrawColor(95);
    pdf.setLineWidth(0.4);
    pdf.line(margem, 13, margem + largura, 13);
    if (logo) {
      const { width, height } = pdf.getImageProperties(logo);
      const imgLargura = Math.min(79, 30 * width / height);
      pdf.addImage(logo, 'JPEG', margem, 15, imgLargura, imgLargura * height / width);
    } else {
      pdf.setFont('helvetica', 'normal').setFontSize(28);
      pdf.text('kasaleve', margem + 2, 28);
      pdf.setFontSize(11);
      pdf.text('projeto • conforto', margem + 2, 35);
    }
    pdf.setFont('helvetica', 'normal').setFontSize(8);
    const contato = pdf.splitTextToSize([empresa.razaoSocial, empresa.endereco, empresa.site, empresa.telefone].filter(Boolean).join('\n'), 66);
    pdf.text(contato, 126, 20);
    pdf.setFont('helvetica', 'bold').setFontSize(14).setTextColor(151, 10, 10);
    pdf.text(MODELOS_CHECKLIST[modelo].titulo, margem + 4, 52);
    pdf.text('Pedidos', 126, 52);
    pdf.setTextColor(24).setFontSize(9);
    pdf.text(MODELOS_CHECKLIST[modelo].subtitulo, 68, 60, { align: 'center' });
    pdf.text(`Orçamento #${numero}`, 126, 60);
    pdf.setDrawColor(40).setLineWidth(0.2);
    pdf.setFont('helvetica', 'normal').setFontSize(9);

  }

  function texto(campo, rotulo, tipo) {
    if (tipo === 'produtos') {
      return [rotulo, ...itens.map(item => `[${item.concluido ? 'X' : ' '}] ${item.descricao}`)].join('\n');
    }
    const valor = String(dados[campo] ?? '');
    if (tipo === 'simNao') {
      return `${rotulo}:  (${valor === 'Sim' ? 'X' : ' '}) Sim  (${valor === 'Não' ? 'X' : ' '}) Não`;
    }
    const formatado = tipo === 'date'
      ? (/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor.split('-').reverse().join('/') : '____ / ____ / ________')
      : valor;
    return `${rotulo}:${tipo === 'texto' ? '\n' : '  '}${formatado}`;
  }

  const linhas = linhasChecklist(modelo);
  const alturaDisponivel = limite - inicioCampos;

  function medir(escala) {
    const fonte = 9 * escala;
    const entrelinha = alturaLinha * escala;
    pdf.setFontSize(fonte);
    const linhasMedidas = linhas.map(linha => {
      const larguraCelula = larguraCampos / linha.length;
      const celulas = linha.map(campo => pdf.splitTextToSize(texto(...campo), larguraCelula - 5));
      const alturaMinima = (linha.some(([, , tipo]) => tipo === 'texto') ? 16 : 7.2) * escala;
      const quantidade = Math.max(...celulas.map(celula => celula.length));
      const altura = Math.max(alturaMinima, quantidade * entrelinha + 3 * escala);
      return { celulas, larguraCelula, altura };
    });
    return {
      fonte, entrelinha, escala, linhasMedidas,
      altura: linhasMedidas.reduce((total, linha) => total + linha.altura, 0)
    };
  }

  cabecalho();
  let layout = medir(1);
  if (layout.altura > alturaDisponivel) {
    let maiorQueCabe = Math.min(1, alturaDisponivel / layout.altura);
    let menorQueExcede = 1;
    layout = medir(maiorQueCabe);
    for (let tentativa = 0; tentativa < 12; tentativa += 1) {
      const escala = (maiorQueCabe + menorQueExcede) / 2;
      const candidato = medir(escala);
      if (candidato.altura <= alturaDisponivel) {
        maiorQueCabe = escala;
        layout = candidato;
      } else {
        menorQueExcede = escala;
      }
    }
  }

  pdf.setFontSize(layout.fonte);
  let y = inicioCampos;
  const lineHeightFactor = layout.entrelinha / (layout.fonte * 25.4 / 72);
  for (const { celulas, larguraCelula, altura } of layout.linhasMedidas) {
    pdf.rect(margem, y, largura, altura);
    pdf.line(margem + larguraCampos, y, margem + larguraCampos, y + altura);
    celulas.forEach((conteudo, index) => {
      const x = margem + larguraCelula * index;
      if (index > 0) pdf.line(x, y, x, y + altura);
      pdf.text(conteudo, x + 2.4, y + 4.5 * layout.escala, { lineHeightFactor });
    });
    y += altura;
  }
  return pdf;
}
