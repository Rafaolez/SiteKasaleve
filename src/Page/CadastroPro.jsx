import { api, imagemProdutoUrl } from '../services/api';
import '../css/CadastroPro.css';
import React, { useContext, useEffect, useState } from 'react';
import MenuPage from '../components/MenuPage';
import MenuDeLado from '../components/MenuDeLado';
import { AuthContext } from "./Context/AuthContext";
import CadastroDeProduto from "../components/CadastroDeProduto";
import DetalheProduto from '../components/DetalheProduto';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function AcaoProduto({ tipo, children, onClick, disabled }) {
    const icones = {
        detail: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></>,
        edit: <><path d="m15 5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" /></>,
        delete: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5" /></>,
    };
    return (
        <button type="button" className={`btn-action btn-action--${tipo}`} onClick={onClick} disabled={disabled}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icones[tipo]}</svg>
            {children}
        </button>
    );
}

function StatusBadge({ label, type = 'default' }) {
    return <span className={`badge badge--${type}`}><span className="badge__dot" />{label}</span>;
}

function SkeletonRow() {
    return (
        <div className="cpro-table-row cpro-table-row--skeleton">
            <div className="skeleton skeleton--img" />
            <div className="skeleton-lines">
                <div className="skeleton skeleton--line" />
                <div className="skeleton skeleton--line-sm" />
            </div>
            <div className="skeleton skeleton--line" />
            <div className="skeleton skeleton--block" />
            <div className="skeleton skeleton--line" />
        </div>
    );
}

function CradastroPro() {
    const { loggedin, role } = useContext(AuthContext);
    const [produto, setProduto] = useState([]);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState('');
    const [search, setSearch] = useState('');
    const [exibirFormulario, setExibirFormulario] = useState(false);
    const [produtoEdicao, setProdutoEdicao] = useState(null);
    const [produtoDetalhe, setProdutoDetalhe] = useState(null);
    const [desativando, setDesativando] = useState(false);

    function abrirFormulario(item = null) {
        setProdutoDetalhe(null);
        setProdutoEdicao(item);
        setExibirFormulario(true);
    }

    async function desativarProduto(item) {
        if (!window.confirm(`Desativar “${item.title}” e retirá-lo do catálogo?`)) return;
        setDesativando(true);
        setErro('');
        try {
            await api.delete(`/api/produtos/${item.id}`);
            setProduto(lista => lista.filter(p => p.id !== item.id));
        } catch (err) {
            setErro(err.message);
        } finally {
            setDesativando(false);
        }
    }

    async function getProduto() {
        try {
            const produtos = await api.listAll('/api/produtos');
            const categorias = await api.get('/api/categorias');
            setProduto(produtos.map(p => ({
                ...p, id: p.produtoId, title: p.nome, description: p.descricao, image: imagemProdutoUrl(p.img),
                price: p.valorFinal, category: categorias.find(c => c.id === p.categoriaId)?.nome || 'Sem categoria'
            })));
            setErro('');
        } catch (err) {
            setErro(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { if (loggedin && !exibirFormulario) getProduto(); }, [loggedin, exibirFormulario]);

    if (!loggedin) {
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <MenuDeLado />
                <div className="detail-empty">
                    <span>🔒</span>
                    <p>Você precisa estar logado para acessar esta página.</p>
                </div>
            </div>
        );
    }

    const cargosPermitidos = ['Programador', 'Chefa', 'GerenteVendas', 'Administrador', 'ADM', 'Gerente'];
    const podeGerenciar = ['Administrador', 'Programador', 'Gerente'].includes(role);
    const roleFormatado = (role || '').toLowerCase().trim();
    const cargosFormatados = cargosPermitidos.map(cargo => cargo.toLowerCase().trim());

    if (!cargosFormatados.includes(roleFormatado)) {
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <MenuDeLado />
                <div className="detail-empty">
                    <p>Acesso Restrito. Você não tem permissão para visualizar esta página.</p>
                </div>
            </div>
        );
    }

    if (exibirFormulario && podeGerenciar) {
        return <CadastroDeProduto produtoInicial={produtoEdicao} onVoltar={() => setExibirFormulario(false)} />;
    }

    if (produtoDetalhe) {
        const item = produtoDetalhe;
        return (
            <div className="cpro-detail-page">
                <MenuPage />
                <MenuDeLado />
                <main className="products-container">
                    <div className="page__header">
                        <button type="button" className="btn-action btn-action--detail" onClick={() => setProdutoDetalhe(null)}>← Voltar aos produtos</button>
                        {podeGerenciar && <AcaoProduto tipo="edit" onClick={() => abrirFormulario(item)}>Editar produto</AcaoProduto>}
                    </div>
                    <DetalheProduto key={item.id} produto={item} podeGerenciar={podeGerenciar} onImagemAlterada={img => {
                        const atualizado = { ...item, img, image: imagemProdutoUrl(img) };
                        setProdutoDetalhe(atualizado);
                        setProduto(lista => lista.map(p => p.id === item.id ? atualizado : p));
                    }} />
                </main>
            </div>
        );
    }

    const filtered = produto.filter(p =>
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <>
            <MenuPage />
            <MenuDeLado />
            <div className="cpro-detail-page">
                <div className="products-container">
                    {erro && <p role="alert">{erro}</p>}

                    {/* ── Header ── */}
                    <div className="page__header">
                        <div className="page__header-left">
                            <div className="page__title-group">
                                <p className="page__eyebrow">Gestão de Produtos</p>
                                <h1 className="page__title">Produtos</h1>
                            </div>
                        </div>
                        {podeGerenciar && <button className="btn-primary" onClick={() => abrirFormulario()}>
                            + Novo Produto
                        </button>}
                    </div>

                    {/* ── Stats ── */}
                    <div className="cpro-stats-row">
                        <div className="stat-card">
                            <span className="stat-card__icon">📦</span>
                            <div>
                                <p className="stat-card__label">Total</p>
                                <p className="stat-card__value">{produto.length}</p>
                            </div>
                        </div>
                        <div className="stat-card">
                            <span className="stat-card__icon">🏷️</span>
                            <div>
                                <p className="stat-card__label">Categorias</p>
                                <p className="stat-card__value">{[...new Set(produto.map(p => p.category))].length}</p>
                            </div>
                        </div>
                        <div className="stat-card">
                            <span className="stat-card__icon">✅</span>
                            <div>
                                <p className="stat-card__label">Ativos</p>
                                <p className="stat-card__value">{produto.length}</p>
                            </div>
                        </div>
                    </div>

                    {/* ── Search ── */}
                    <div className="cpro-toolbar">
                        <div className="search-box">
                            <input
                                className="search-box__input"
                                type="text"
                                placeholder="Buscar por nome ou categoria…"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* ── Table ── */}
                    <div className="table-wrap">
                        <div className="cpro-table-head products-grid">
                            <span>Produto</span>
                            <span>Preço</span>
                            <span>Descrição</span>
                            <span>Categoria</span>
                            <span>Ações</span>
                        </div>

                        {loading ? (
                            Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                        ) : filtered.length === 0 ? (
                            <div className="table-empty">
                                <span>◎</span>
                                <p>Nenhum produto encontrado</p>
                            </div>
                        ) : (
                            filtered.map((item, i) => (
                                <div
                                    className="cpro-table-row products-grid"
                                    key={item.id}
                                    style={{ animationDelay: `${i * 0.03}s` }}
                                >
                                    {/* Produto */}
                                    <div className="table-row__name">
                                        <div className="product-img-wrap">
                                            <img
                                                src={item.image}
                                                alt={item.title}
                                                className="product-img"
                                                loading="lazy"
                                            />
                                        </div>
                                        <div className="cpro-product-name">
                                            <p className="table-row__fullname">{item.title}</p>
                                            <p className="table-row__id">#{item.id}</p>
                                        </div>
                                    </div>

                                    {/* Preço */}
                                    <div className="product-price">
                                        {moeda.format(item.price)}
                                    </div>

                                    {/* Descrição */}
                                    <div className="product-desc" tabIndex={0} role="group" aria-label={`Descrição de ${item.title}`}>
                                        {item.description}
                                    </div>

                                    {/* Categoria */}
                                    <div>
                                        <StatusBadge label={item.category} type="blue" />
                                    </div>

                                    {/* Ações */}
                                    <div className="table-row__actions">
                                        <AcaoProduto tipo="detail" onClick={() => setProdutoDetalhe(item)}>Detalhes</AcaoProduto>
                                        {podeGerenciar && <>
                                            <AcaoProduto tipo="edit" onClick={() => abrirFormulario(item)}>Editar</AcaoProduto>
                                            <AcaoProduto tipo="delete" disabled={desativando} onClick={() => desativarProduto(item)}>Desativar</AcaoProduto>
                                        </>}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <p className="table-count">{filtered.length} de {produto.length} produtos</p>
                </div>
            </div>
        </>
    );
}

export default CradastroPro;






{/*import '../css/CadastroPro.css';
import React, { useContext, useEffect } from 'react';
import BTNVolta from '../components/BTNVolta';
import MenuPage from '../components/MenuPage';
import Logo from '../Imagens/LogoKasaLeveBranca.png';
import { AuthContext } from "./Context/AuthContext";

function CradastroPro() {
    const { loggedin } = useContext(AuthContext);
    const [produto, setProduto] = React.useState([]);

    async function getProduto() {
        await fetch('https://fakestoreapi.com/products', {
            method: 'GET',
            headers: {
                'content-type': 'application/json'
            }
        })
            .then(res => res.json())
            .then(json => {
                setProduto(json);
            })

            .catch(err => console.log(err))
    }

    useEffect(() => {
        getProduto();
    }, []);

    if (!loggedin) {
        return (
            <div className="body">
                <BTNVolta />
                <h2>Você precisa estar logado para acessar esta página.</h2>
            </div>

        );
    }

    return (
        <>
            <div className="CadastroPro">
                <div><MenuPage /></div>
                <div><BTNVolta /></div>
                <div className='Produto'>
                    <div className='ConteudiProduto'>
                        <div className='PR  FotoProduto FotoProdtText'> <h3>Foto</h3></div>
                        <hr />
                        <div className='PR ProdutoNameText'>
                            <h3>Nome do Cliente:</h3>
                        </div>
                        <hr />
                        <div className='PR PriceText'>
                            <h3>Preço</h3>
                        </div>
                        <hr />
                        <div className='PR DescricaoText'>
                            <h3>Descricao</h3>
                        </div>
                        <hr />
                        <div className='Btn321Produto'>
                            <h2></h2>
                        </div>
                    </div>
                    {produto.map((item) => (
                        <div className='ConteudoProdutoApi' key={item.id}>
                            <div className=' FotoProduto FotoProdtText'>  <img src={Logo} alt="Logo" className="ImgProdct" /> </div>
                            <hr />
                            <div className='PR ProdutoNamePro ProdutoNameText'>{item.title} </div>
                            <hr />
                            <div className='PR Price PriceText'> {item.price} </div>
                            <hr />
                            <div className='PR DescricaoText DescricaoPro'> {item.description} </div>
                            <hr />
                            <div className='Btn321Produto'>
                                <button className='BTNCP DE'>Detalhes</button>
                                <button className='BTNCP ED'>Editar</button>
                                <button className='BTNCP EX'>Excluir</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    )
}

export default CradastroPro;*/}
