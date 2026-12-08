import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../css/Cliente.css';
import BTNVolta from '../components/BTNVolta';
import MenuPage from '../components/MenuPage';
import MenuDeLado from '../components/MenuDeLado';
import CadastroDeCliente from '../components/CadastroDeClienete';
import { AuthContext } from './Context/AuthContext';

import { STATUS_CLIENTE } from '../services/comercial';

const FILTROS = ['Todos', ...STATUS_CLIENTE];
const INTERVALO_ATUALIZACAO = 60_000;
const normalizar = valor => String(valor ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Clienti() {
  const { loggedin, carregandoSessao, client, getCliente, incluirCliente, erroClientes, setIdPegaCliente } = useContext(AuthContext);
  const [cadastrando, setCadastrando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('Todos');
  const [criado, setCriado] = useState(null);

  useEffect(() => {
    if (!loggedin || cadastrando) return;

    let ultimaConsulta = 0;
    const atualizar = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultimaConsulta < 5_000) return;
      ultimaConsulta = Date.now();
      getCliente();
    };

    const intervalo = window.setInterval(atualizar, INTERVALO_ATUALIZACAO);
    window.addEventListener('focus', atualizar);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', atualizar);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, [loggedin, cadastrando, getCliente]);

  function voltarComCliente(cliente) {
    incluirCliente(cliente);
    setCriado(cliente);
    setBusca('');
    setFiltro('Todos');
    setCadastrando(false);
  }

  const termo = normalizar(busca);
  const clientes = client.filter(cliente =>
    (filtro === 'Todos' || normalizar(cliente.status) === normalizar(filtro)) &&
    [cliente.nome, cliente.email, cliente.telefone].some(valor => normalizar(valor).includes(termo))
  );
  const ativos = client.filter(c => normalizar(c.status) === 'ativo').length;
  const inativos = client.filter(c => normalizar(c.status) === 'inativo').length;

  return (
    <>
      <MenuPage />
      {loggedin && <MenuDeLado />}
      <main className={`clientes-page${loggedin ? ' clientes-page--menu' : ''}`}>
        {carregandoSessao ? <p role="status">Verificando sessão…</p> : !loggedin ? (
          <div className="clientes-acesso">
            <BTNVolta />
            <p>Entre para acessar os clientes.</p>
            <Link to="/Login">Fazer login</Link>
          </div>
        ) : cadastrando ? (
          <>
            <button type="button" className="clientes-secundario" onClick={() => setCadastrando(false)}>← Voltar à lista</button>
            <CadastroDeCliente onCriado={voltarComCliente} />
          </>
        ) : (
          <section className="clientes-ilha" aria-labelledby="clientes-titulo">
            <div className="clientes-cabecalho">
              <div>
                <h1 id="clientes-titulo">Clientes</h1>
                <p>{client.length} cadastrados · {ativos} ativos · {inativos} inativos</p>
              </div>
              <button type="button" className="clientes-primario" onClick={() => { setCriado(null); setCadastrando(true); }}>
                + Novo cliente
              </button>
            </div>

            {criado && (
              <p className="clientes-confirmacao" role="status">
                {criado.nome} foi cadastrado com sucesso.{' '}
                <Link to="/DetalheCliente" onClick={() => setIdPegaCliente(criado.id ?? criado.clienteId)}>Ver cadastro</Link>
              </p>
            )}
            {erroClientes && <p className="clientes-erro" role="alert">{erroClientes} <button type="button" onClick={getCliente}>Tentar novamente</button></p>}

            <div className="clientes-controles">
              <label className="clientes-busca">
                Buscar cliente
                <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, e-mail ou telefone" />
              </label>
              <div className="clientes-filtros" role="group" aria-label="Filtrar pelo status">
                {FILTROS.map(status => (
                  <button key={status} type="button" aria-pressed={filtro === status} onClick={() => setFiltro(status)}>{status}</button>
                ))}
              </div>
            </div>

            <div className="clientes-tabela-scroll">
              <table className="clientes-tabela" aria-label="Clientes cadastrados">
                <thead>
                  <tr><th scope="col">Cliente</th><th scope="col">Contato</th><th scope="col">Status</th><th scope="col">Ações</th></tr>
                </thead>
                <tbody>
                  {clientes.length === 0 ? (
                    <tr><td colSpan={4} className="clientes-vazio">Nenhum cliente encontrado.</td></tr>
                  ) : clientes.map(cliente => (
                    <tr className="cli-table-row" key={cliente.id}>
                      <td><strong>{cliente.nome}</strong><small>#{cliente.id}</small></td>
                      <td>{cliente.email || '—'}{cliente.telefone && <small>{cliente.telefone}</small>}</td>
                      <td><span className="clientes-status" data-status={normalizar(cliente.status)}>{cliente.status || 'Sem status'}</span></td>
                      <td>
                        <div className="clientes-acoes">
                          <Link className="btn-action--detail" to="/DetalheCliente" onClick={() => setIdPegaCliente(cliente.id)}>Detalhes</Link>
                          <Link to="/editarCliente" onClick={() => setIdPegaCliente(cliente.id)}>Editar</Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="clientes-rodape">{clientes.length} de {client.length} clientes</div>
          </section>
        )}
      </main>
    </>
  );
}
