import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { consultarOrcamento } from '../services/comercial';
import logoChecklist from '../Imagens/logomarcaKasalevePretp.jpeg';
import { DADOS_EMPRESA, getBase64ImageFromUrl } from '../utils/orcamentoHelpers';
import { linhasChecklist, MODELOS_CHECKLIST } from '../utils/modelosChecklist';
import { criarPdfChecklist } from '../utils/exportarChecklist';

const moeda = valor => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function preencher(orcamento, registro, modelo) {
  const cliente = orcamento.cliente;
  return {
    modelo, data: orcamento.dataCriacao?.slice(0, 10) || '', nome: cliente.nome,
    razaoSocial: cliente.nome, cnpj: modelo === 'lojista' ? cliente.cpfCnpj : '',
    cpf: modelo === 'padrao' ? cliente.cpfCnpj : '', rg: cliente.rg, ie: cliente.ie,
    endereco: cliente.endereco, bairro: cliente.bairro, cidade: cliente.cidade, cep: cliente.cep, email: cliente.email,
    entrega: registro.checklistEnderecoEntrega ?? cliente.endereco,
    bairroEntrega: registro.bairro ?? cliente.bairro, cidadeEntrega: registro.cidade ?? cliente.cidade,
    cepEntrega: registro.cep ?? cliente.cep, cores: registro.cores || orcamento.itens.map(i => i.cores).filter(Boolean).join(' / '),
    alteracoes: registro.alteracao, preco: moeda(orcamento.total), frete: moeda(orcamento.frete),
    previsao: registro.previsaoEntrega?.slice(0, 10), vendedora: orcamento.vendedora || ''
  };
}

export default function ChecklistPedido({ orcamentos, pedidoInicial, podeEditar }) {
  const [selecao, setSelecao] = useState(pedidoInicial || '');
  const [modelo, setModelo] = useState('');
  const [orcamento, setOrcamento] = useState(null);
  const [registro, setRegistro] = useState(null);
  const [dados, setDados] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [gerandoPdf, setGerandoPdf] = useState(false);

  useEffect(() => {
    if (!selecao) {
      setOrcamento(null);
      setRegistro(null);
      setMensagem('');
      return;
    }
    let atual = true;
    setOcupado(true);
    setMensagem('');
    setOrcamento(null);
    setRegistro(null);
    Promise.all([consultarOrcamento(selecao), api.listAll('/api/checklists')]).then(([orc, lista]) => {
      if (!atual) return;
      const existente = lista.find(c => c.orcamentoId === Number(selecao));
      const gravado = existente?.dadosPedido ? JSON.parse(existente.dadosPedido) : null;
      const formato = gravado?.modelo || (orc.perfilPreco === 'lojista' || (orc.cliente.cpfCnpj || '').replace(/\D/g, '').length === 14 ? 'lojista' : 'padrao');
      setModelo(formato);
      setOrcamento(orc);
      setRegistro(existente || null);
      setDados({ ...preencher(orc, existente || {}, formato), ...gravado });
    }).catch(err => { if (atual) setMensagem(err.message); })
      .finally(() => { if (atual) setOcupado(false); });
    return () => { atual = false; };
  }, [selecao]);

  async function salvar(e) {
    e.preventDefault();
    if (!orcamento || ocupado || !podeEditar) return;
    setOcupado(true);
    setMensagem('');
    try {
      const atual = registro || await api.post(`/api/checklists/orcamento/${orcamento.orcamentoId}`);
      setRegistro(atual);
      const dadosPedido = Object.fromEntries(Object.entries({ ...dados, modelo }).map(([campo, valor]) => [campo, String(valor ?? '')]));
      const atualizado = await api.put(`/api/checklists/${atual.checklistId}/entrega`, {
        checklistEnderecoEntrega: dados.entrega || null, bairro: dados.bairroEntrega || null,
        cidade: dados.cidadeEntrega || null, cep: dados.cepEntrega || null,
        conferirProduto: atual.itens.length > 0 && atual.itens.every(item => item.concluido),
        cores: dados.cores?.slice(0, 255) || null, mesaComFuro: dados.mesaComFuro === 'Sim',
        alteracao: dados.alteracoes?.slice(0, 500) || null, imprimir: dados.imprimir === 'Sim',
        nota: dados.notaCheia || null, frete: dados.frete || null, previsaoEntrega: dados.previsao || null,
        dadosPedido
      });
      setRegistro(atualizado);
      setMensagem('Checklist salvo.');
    } catch (err) { setMensagem(err.message); }
    finally { setOcupado(false); }
  }

  async function marcarItem(item) {
    if (ocupado || !podeEditar) return;
    setOcupado(true);
    setMensagem('');
    try {
      const atualizado = await api.patch(`/api/checklists/itens/${item.checklistItemId}`, { concluido: !item.concluido });
      setRegistro(atualizado);
    } catch (err) { setMensagem(err.message); }
    finally { setOcupado(false); }
  }

  const itens = registro?.itens ?? orcamento?.itens.map(item => ({
    checklistItemId: item.id,
    descricao: [`${item.qtd} × ${item.nomeProduto}`, item.nomeExtra].filter(Boolean).join(' · '),
    concluido: false
  })) ?? [];

  async function gerarFicha(imprimir = false) {
    if (!orcamento || ocupado || gerandoPdf) return;
    const janela = imprimir ? window.open('', '_blank') : null;
    if (imprimir && !janela) {
      setMensagem('O navegador bloqueou a impressão. Permita pop-ups para este site ou use Baixar PDF.');
      return;
    }
    if (janela) janela.opener = null;
    setGerandoPdf(true);
    setMensagem('');
    try {
      const logo = await getBase64ImageFromUrl(logoChecklist);
      const pdf = await criarPdfChecklist({ modelo, dados, itens, numero: orcamento.orcamentoId, empresa: DADOS_EMPRESA, logo });
      if (janela) {
        if (janela.closed) return;
        pdf.autoPrint();
        const url = URL.createObjectURL(pdf.output('blob'));
        janela.location.replace(url);
        const verificarJanela = window.setInterval(() => {
          if (!janela.closed) return;
          window.clearInterval(verificarJanela);
          URL.revokeObjectURL(url);
        }, 1000);
      } else {
        pdf.save(`Checklist_${modelo === 'lojista' ? 'CNPJ' : 'Cliente_Final'}_${orcamento.orcamentoId}.pdf`);
      }
    } catch (err) {
      janela?.close();
      setMensagem(err.message);
    } finally { setGerandoPdf(false); }
  }

  function renderCampo([campo, titulo, tipo = 'text']) {
    if (tipo === 'produtos') return <div className="pedido-celula pedido-itens" key={campo}>
      <strong>{titulo}</strong>
      <ul>{itens.map(item => <li key={item.checklistItemId}>
        <label><input type="checkbox" checked={item.concluido} disabled={!registro} onChange={() => marcarItem(item)} /> {item.descricao}</label>
      </li>)}</ul>
    </div>;

    if (tipo === 'simNao') return <div className="pedido-celula pedido-opcoes" role="group" aria-label={titulo} key={campo}>
      <strong>{titulo}</strong>
      {['Sim', 'Não'].map(valor => <label key={valor}>
        <input type="radio" name={campo} checked={dados[campo] === valor}
          onChange={() => setDados(atual => ({ ...atual, [campo]: valor }))} /> {valor}
      </label>)}
    </div>;

    const props = { value: dados[campo] || '', onChange: e => setDados(atual => ({ ...atual, [campo]: e.target.value })) };
    const limites = { entrega: 255, cepEntrega: 10, email: 254, endereco: 255 };
    return <label className={`pedido-celula${tipo === 'texto' ? ' pedido-celula--texto' : ''}`} key={campo}>
      <strong>{titulo}</strong>
      {tipo === 'texto' ? <textarea rows={3} maxLength={2000} {...props} />
        : <input type={tipo} maxLength={limites[campo] ?? 100} {...props} />}
    </label>;
  }

  return <section className="report-content pedido-conteudo">
    <label className="pedido-seletor">Orçamento
      <select value={selecao} onChange={e => setSelecao(e.target.value)} disabled={ocupado}>
        <option value="">Selecione o orçamento</option>
        {orcamentos.map(o => <option key={o.id} value={o.id}>#{o.id} · {moeda(o.valor)}</option>)}
      </select>
    </label>
    {mensagem && <p role="status">{mensagem}</p>}
    {orcamento && <form className="pedido-ficha" onSubmit={salvar}>
      <div className="pedido-acoes">
        <label>Modelo <select value={modelo} disabled={!podeEditar || ocupado} onChange={e => {
          const formato = e.target.value;
          setModelo(formato);
          setDados(atual => ({ ...preencher(orcamento, registro || {}, formato), ...atual, modelo: formato,
            [formato === 'lojista' ? 'cnpj' : 'cpf']: atual[formato === 'lojista' ? 'cnpj' : 'cpf'] || orcamento.cliente.cpfCnpj }));
        }}>{Object.entries(MODELOS_CHECKLIST).map(([id, layout]) => <option key={id} value={id}>{layout.nome}</option>)}</select></label>
        <button className="det-acao" type="button" onClick={() => gerarFicha()} disabled={ocupado || gerandoPdf}>{gerandoPdf ? 'Gerando PDF…' : 'Baixar PDF'}</button>
        <button className="det-acao" type="button" onClick={() => gerarFicha(true)} disabled={ocupado || gerandoPdf}>Imprimir</button>
        {podeEditar && <button className="det-acao det-acao--primaria" type="submit" disabled={ocupado}>{ocupado ? 'Aguarde…' : 'Salvar checklist'}</button>}
      </div>
      <div className="pedido-papel">
        <header className="pedido-papel__cabecalho">
          <img src={logoChecklist} alt="Kasaleve · projeto e conforto" />
          <address>
            <strong>{DADOS_EMPRESA.razaoSocial}</strong>
            <span>{DADOS_EMPRESA.endereco}</span>
            <span>{DADOS_EMPRESA.site}</span>
            <span>{DADOS_EMPRESA.telefone}</span>
          </address>
          <h3>{MODELOS_CHECKLIST[modelo].titulo}</h3><strong className="pedido-papel__titulo">Pedidos</strong>
          <strong>{MODELOS_CHECKLIST[modelo].subtitulo}</strong><strong>Orçamento #{orcamento.orcamentoId}</strong>
        </header>

        <fieldset disabled={!podeEditar || ocupado} className="pedido-campos" aria-label="Ficha do checklist">
          {linhasChecklist(modelo).map(linha => (
            <div className="pedido-linha" key={linha[0][0]}>
              <div className="pedido-linha__campos" style={{ '--pedido-colunas': linha.length }}>{linha.map(renderCampo)}</div>
              <span className="pedido-linha__margem" aria-hidden="true" />
            </div>
          ))}
        </fieldset>
      </div>
    </form>}
  </section>;
}
