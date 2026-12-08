import React, { useState } from 'react';
import { api } from '../services/api';
import '../css/tipo_acao_estoque.css';

export default function TipoAcaoEstoque({ registros, tipos, recarregar, origemInicial }) {
  const [origem, setOrigem] = useState(origemInicial || '');
  const [destino, setDestino] = useState('');
  const [tipo, setTipo] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [motivo, setMotivo] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);
  const selecionado = registros.find(r => r.id === Number(origem));
  const destinos = registros.filter(r => r.produtoVariacaoId === selecionado?.produtoVariacaoId && r.id !== selecionado.id);

  async function salvar(event) {
    event.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setMensagem('');
    try {
      const dados = { quantidade: Number(quantidade), motivo: motivo.trim() };
      if (tipo === 'transferencia') {
        await api.post('/api/estoques/transferencias', { ...dados, estoqueOrigemId: Number(origem), estoqueDestinoId: Number(destino) });
      } else {
        await api.post('/api/estoques/movimentacoes', { ...dados, estoqueId: Number(origem), tipoMovimentacaoId: Number(tipo) });
      }
      setMotivo('');
      setQuantidade('1');
      setMensagem('Movimentação registrada.');
      await recarregar();
    } catch (err) {
      setMensagem(err.message);
    } finally {
      setSalvando(false);
    }
  }

  return <form className="tipo-acao-estoque-container" onSubmit={salvar}>
    <label>Operação <select required value={tipo} onChange={e => setTipo(e.target.value)}>
      <option value="">Selecione</option>
      {tipos.map(t => <option key={t.id} value={t.id}>{t.entrada ? 'Entrada' : 'Saída'} · {t.nome}</option>)}
      <option value="transferencia">Transferência</option>
    </select></label>
    <label>Estoque <select required value={origem} onChange={e => { setOrigem(e.target.value); setDestino(''); }}>
      <option value="">Selecione</option>
      {registros.map(r => <option key={r.id} value={r.id}>{r.nome} · {r.localizacao} · {r.estoque} un.</option>)}
    </select></label>
    {tipo === 'transferencia' && <label>Destino <select required value={destino} onChange={e => setDestino(e.target.value)}>
      <option value="">Selecione</option>
      {destinos.map(r => <option key={r.id} value={r.id}>{r.localizacao}</option>)}
    </select></label>}
    <label>Quantidade <input required type="number" min="1" step="1" value={quantidade} onChange={e => setQuantidade(e.target.value)} /></label>
    <label>Motivo <input required maxLength="100" value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
    <button disabled={salvando}>Registrar</button>
    {mensagem && <p role="status">{mensagem}</p>}
  </form>;
}
