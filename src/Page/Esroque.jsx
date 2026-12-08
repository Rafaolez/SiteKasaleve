import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from "react-router-dom";
import '../css/Estoque.css';
import MenuDeLado from '../components/MenuDeLado';
import MenuPage from '../components/MenuPage';
import TipoAcaoEstoque from '../components/tipo_acao_estoque';
import { AuthContext } from "./Context/AuthContext";
import { api } from '../services/api';
import '../css/tipo_acao_estoque.css';


function Estoque() {
    /*const { loggedin } = useContext(AuthContext);
    const [role] = useState(() => localStorage.getItem('role') || '');
    const cargosPermitidos = ['Programador', 'Chefa', 'GerenteVendas', 'Administrador', 'ADM', 'Gerente'];
    const [modalEstoqueBaixo, setModalEstoqueBaixo] = useState(false);
    const [modalCategorias, setModalCategorias] = useState(false);

    if (!loggedin) {
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <div className="detail-empty">
                    <span>🔒</span>
                    <p>Você precisa estar logado para acessar esta página.</p>
                </div>
            </div>
        );
    }

    // PADRONIZAÇÃO: Converte tudo para minúsculo e remove espaços antes de comparar
    const roleFormatado = role.toLowerCase().trim();
    const cargosFormatados = cargosPermitidos.map(cargo => cargo.toLowerCase().trim());

    if (!cargosFormatados.includes(roleFormatado)) {
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <div className="detail-empty">
                    <p>Acesso Restrito. Você não tem permissão para visualizar esta página.</p>
                </div>
            </div>
        );
    }*/

    // 1. Puxe AMBOS do Contexto (não use localStorage aqui)
    const { loggedin, role } = useContext(AuthContext);
    const cargo = role?.trim().toLowerCase();
    const podeMovimentar = ['programador', 'chefa', 'gerentevendas', 'administrador', 'adm', 'gerente'].includes(cargo);
    const podeConsultar = podeMovimentar || ['vendedora', 'vendedor'].includes(cargo);
    const [entEstoque, setEntEstoque] = useState(false);
    const [origemInicial, setOrigemInicial] = useState(null);
    const [registros, setRegistros] = useState([]);
    const [tipos, setTipos] = useState([]);
    const [busca, setBusca] = useState('');
    const [erro, setErro] = useState('');
    const categorias = [...new Set(registros.map(r => r.categoria))];
    const baixos = registros.filter(r => r.estoque <= r.estoqueMinimo);
    const filtrados = registros.filter(r => [r.nome, r.codigo, r.localizacao].join(' ').toLowerCase().includes(busca.toLowerCase()));

    const recarregar = useCallback(async () => {
        try {
            const [estoques, tiposMovimento, produtos, categoriasApi] = await Promise.all([
                api.listAll('/api/estoques'), podeMovimentar ? api.get('/api/tipos-movimentacao') : [],
                api.listAll('/api/produtos'), api.get('/api/categorias')
            ]);
            const categoriasPorProduto = new Map(produtos.map(p => [
                p.nome, categoriasApi.find(c => c.id === p.categoriaId)?.nome || 'Produtos'
            ]));
            setRegistros(estoques.map(e => ({
                ...e, id: e.estoqueId, nome: [e.produto, e.aluminio, e.corda, e.fibra, e.tecido].filter(Boolean).join(' · '),
                codigo: e.sku, estoque: e.quantidade, categoria: categoriasPorProduto.get(e.produto) || 'Produtos'
            })));
            setTipos(tiposMovimento);
            setErro('');
        } catch (err) { setErro(err.message); }
    }, [podeMovimentar]);

    useEffect(() => {
        if (loggedin && podeConsultar) recarregar();
    }, [loggedin, podeConsultar, recarregar]);
    const [modalEstoqueBaixo, setModalEstoqueBaixo] = useState(false);
    const [modalCategorias, setModalCategorias] = useState(false);

    if (!loggedin) {
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <div className="detail-empty">
                    <span>🔒</span>
                    <p>Você precisa estar logado para acessar esta página.</p>
                </div>
            </div>
        );
    }

    if (!podeConsultar) {
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <div className="detail-empty">
                    <p>Acesso Restrito. Você não tem permissão para visualizar esta página.</p>
                </div>
            </div>
        );
    }



    if (podeMovimentar && entEstoque) {
        return(       
        <div className="ContainerEscolhaAcaoEstoque">
                    <h2>Escolha a ação desejada:</h2>
                    <button className="btnVoltaEscolhaEstoque"  onClick={() => setEntEstoque(false)}>
                        Movimentar estoque
                    </button>
                    {/* Letra maiúscula obrigatória para componentes */}
                    <TipoAcaoEstoque registros={registros} tipos={tipos} recarregar={recarregar} origemInicial={origemInicial} />
                </div>
        );
        
    }


    return (
        <div className="estoque-container">
            <MenuDeLado />

            <h1 className="page-title">Estoque</h1>{erro && <p role="alert">{erro}</p>}

            {/* Seção de Visores Topo */}
            <div className={podeMovimentar ? "cards-dashboard" : "cards-dashboard cards-dashboard--consulta"}>
                <div className='TotalProduto card-visores'>
                    <span className="card-titulo">Total de Produtos</span>
                    <span className="card-valor">{new Set(registros.map(r => r.produtoVariacaoId)).size}</span>
                </div>

                <div className='EstoqueBaixo card-visores alerta' onClick={() => setModalEstoqueBaixo(true)}>
                    <span className="card-titulo">Estoque Baixo / Sem Estoque</span>
                    <span className="card-valor">{baixos.length}</span>
                    <span className="card-acao-texto">Clique para ver detalhes</span>
                </div>

                {podeMovimentar && <div className='ValorTotalDeEstoque card-visores'>
                    <span className="card-titulo">Valor Total em Estoque</span>
                    <span className="card-valor">{registros.some(r => r.valor == null && r.estoque > 0) ? 'Custo incompleto' : registros.reduce((total, r) => total + (r.valor || 0) * r.estoque, 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                </div>}

                <div className='Categoria card-visores clicavel' onClick={() => setModalCategorias(true)}>
                    <span className="card-titulo">Categorias</span>
                    <span className="card-valor">{categorias.length}</span>
                    <span className="card-acao-texto">Clique para listar</span>
                </div>
            </div>

            {/* Seção Principal: Tabela + Ações Rápidas */}
            <div className={podeMovimentar ? "estoque-conteudo estoque-conteudo--gestao" : "estoque-conteudo"}>
                {/* Coluna da Esquerda - Tabela */}
                <div className="tabela-container">
                    <div className="tabela-cabecalho">
                        <h2>Lista de Produtos</h2>
                        <input type="text" placeholder="Buscar produto..." value={busca} onChange={e => setBusca(e.target.value)} className="input-busca" />
                    </div>

                    <div className="tabela-scroll">
                        <table className="table-responsive estoque-tabela">
                            <thead>
                                <tr>
                                    <th>Produto</th>
                                    <th>Código</th>
                                    <th>Categoria</th>
                                    <th>Qtd.</th>
                                    <th>Status</th>
                                    <th>Última Modificação</th>
                                    {podeMovimentar && <th>Ações</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {filtrados.map((item) => {
                                    const status = item.estoque === 0 ? 'Sem estoque' : item.estoque <= item.estoqueMinimo ? 'Estoque baixo' : 'Disponível';
                                    return (
                                    <tr key={item.id}>
                                        <td data-label="Produto" className="produto-nome">{item.nome} · {item.localizacao}</td>
                                        <td data-label="Código">{item.codigo}</td>
                                        <td data-label="Categoria">{item.categoria}</td>
                                        <td data-label="Qtd.">{item.estoque}</td>
                                        <td data-label="Status">
                                            <span className={`status-etiqueta ${status.replace(' ', '-').toLowerCase()}`}>
                                                {status}
                                            </span>
                                        </td>
                                        <td data-label="Última Modificação" className="texto-suave">{new Date(item.dataModificacao).toLocaleString('pt-BR')}</td>
                                        {podeMovimentar && <td data-label="Ações">
                                            <div className="acoes-botoes-tabela">
                                                <button className="btn-acao-tabela editar" onClick={() => { setOrigemInicial(item.id); setEntEstoque(true); }}>Movimentar</button>
                                            </div>
                                        </td>}
                                    </tr>
                                ); })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Coluna da Direita - Ações Rápidas */}
                {podeMovimentar && <div className="acoes-rapidas">
                    <h3>Ações Rápidas</h3>
                    <button className="btn-acao primario">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        <Link className='ColorBTNcnp' to={"/cadastroPro"}>Cadastrar Novo Produtosss</Link>
                    </button>
                    <button className="btn-acao"  onClick={() => { setOrigemInicial(null); setEntEstoque(true); }}>
                        Movimentar estoque
                    </button>
                   
                    <button className="btn-acao">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                        Gerar Relatório
                    </button>
                </div>}
            </div>

            {/* Modal Estoque Baixo */}
            {modalEstoqueBaixo && (
                <div className="modal-fundo" onClick={() => setModalEstoqueBaixo(false)}>
                    <div className="modal-conteudo" onClick={(e) => e.stopPropagation()}>
                        <h2>Produtos com Estoque Baixo ou Zerado</h2>
                        <p>Estes itens precisam de reposição urgente:</p>
                        <ul className="lista-modal">
                            {baixos.map(i => <li key={i.id}>{i.nome} · {i.localizacao} · {i.estoque} un.</li>)}
                        </ul>
                        <button className="btn-fechar" onClick={() => setModalEstoqueBaixo(false)}>Fechar</button>
                    </div>
                </div>
            )}

            {/* Modal Categorias */}
            {modalCategorias && (
                <div className="modal-fundo" onClick={() => setModalCategorias(false)}>
                    <div className="modal-conteudo" onClick={(e) => e.stopPropagation()}>
                        <h2>Categorias Cadastradas</h2>
                        <ul className="lista-modal">
                            {categorias.map((cat, index) => (
                                <li key={index}>{cat}</li>
                            ))}
                        </ul>
                        <button className="btn-fechar" onClick={() => setModalCategorias(false)}>Fechar</button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Estoque;
