import React, { useState, useEffect, useCallback, useMemo, memo, useRef, useContext } from 'react';
import '../css/Orcamneto.css';
import { api } from '../services/api';
import { AuthContext } from './Context/AuthContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cadastrarCliente, clienteOrcamento, consultarCatalogo, consultarCoresOrcamento, consultarOrcamento, gravarOrcamento } from '../services/comercial';



import MenuDeLado from '../components/MenuDeLado';
import '../css/CoresVariacao.css';
import { opcoesDeMedida } from '../utils/opcoesProduto';




// ─── DADOS DA EMPRESA ──
const DADOS_EMPRESA = {
  nome: 'kasaleve',
  subtitulo: 'projeto • conforto',
  razaoSocial: 'Kasaleve Industria Decor Moveis LTDA',
  endereco: 'Avenida Craveiro e Cravinho 1001 - Parque Industrial Fuad Razuk - Pederneiras SP',
  site: 'www.kasaleve.com.br',
  telefone: '14 9.9893.9852',
};

// ─── PERFIS DE PREÇO (somente 2) ──
const PERFIS_PRECO = [
  { id: 'padrao', label: 'Padrão' },
  { id: 'lojista', label: 'Lojista' },
];

const FRETE_PERCENT = 0.085;

// ─── CIDADES DA REGIÃO DE PEDERNEIRAS (FRETE ISENTO) ──
const CIDADES_SEM_FRETE = [
  'Pederneiras', 'Bauru', 'Agudos', 'Lençóis Paulista', 'Piratininga',
  'Avaí', 'Bocaina', 'Ubirajara', 'Iacanga', 'Arealva',
  'Duartina', 'Pongaí', 'Macatuba', 'Bariri', 'Boracéia',
  'Areiópolis', 'Getulina', 'Igaraçu do Tietê', 'Grosfillex', 'Jaú', 'Lençóis Paulista', 'Lins', 'Marília',  
];

const CIDADES_SEM_FRETE_NORM = new Set(
  CIDADES_SEM_FRETE.map(m => m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase())
);

function ehRegiaoSemFrete(cidade) {
  if (!cidade) return false;
  const c = cidade.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  return CIDADES_SEM_FRETE_NORM.has(c);
}

const fmtBRL = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const gerarNumero = () => `KL-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
// ← NOVO: descontoItem adicionado ao item vazio
const ITEM_VAZIO = () => ({ id: Date.now() + Math.random(), nomeProduto: '', nomeExtra: '', qtd: 1, unitarioPadrao: 0, image: '', _tampo: '', _medidaIdx: 0, _cores: {}, descontoItem: 0 });
const CLIENTE_VAZIO = { nome: '', telefone: '', email: '', cep: '', endereco: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '', cpf: '', ie: '', vendedora: '' };

const TERMOS_PADRAO = [
  { titulo: 'Descrição dos Móveis', texto: 'O VENDEDOR declara que os móveis fornecidos serão fabricados conforme as especificações descritas neste documento.' },
  { titulo: 'Data de Entrega', texto: 'A KASALEVE se compromete a entregar os móveis conforme o cronograma acordado.' },
  { titulo: 'Qualidade e Durabilidade', texto: 'Os móveis serão fabricados com materiais de qualidade e durabilidade adequadas. A KASALEVE garante que os móveis atenderão aos padrões exigidos.' },
  { titulo: 'Pagamento e Sinal', texto: 'O COMPRADOR se compromete a não desistir do pedido após confirmação e o pagamento do sinal.' },
  { titulo: 'Rescisão e Penalidades', texto: 'Em caso de descumprimento das obrigações, as partes poderão rescindir o contrato mediante notificação por escrito. O COMPRADOR estará sujeito a penalidades em caso de desistência após o pagamento do sinal.' },
  { titulo: 'Foro', texto: 'Fica eleito o foro da cidade de [informar a cidade do cliente] para dirimir quaisquer questões decorrentes deste contrato.' },
];



const iconesCategoria = {
  'Sofá': '🛋️', 'Poltrona': '💺', 'Mesa de Centro': '◀▶', 'Mesa de Canto': '◇', 'Mesa': '◻',
  'Chaise': '☀', 'Cadeira': '🪑', 'Banqueta': '🔘', 'Modular': '⬡', 'Puff': '◉',
  'Balanço': '🌙', 'Espreguiçadeira': '∽', 'Acessório': '⚙', 'Champanheira': '🥂',
  'Bistrô': '🍽️', 'Mesa de Jantar': '▫', 'Tapete': '🟫', 'Caminha': '🐕',
};

// ─── HELPERS ──
async function buscarCEP(cep) {
  const limpo = cep.replace(/\D/g, '');
  if (limpo.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${limpo}/json/`);
    const j = await r.json();
    if (j.erro) return null;
    return { endereco: j.logradouro, bairro: j.bairro, cidade: j.localidade, estado: j.uf };
  } catch { return null; }
}

const getBase64ImageFromUrl = async (imageUrl) => {
  try {
    const res = await fetch(imageUrl);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch { return null; }
};


function getTamposDoProduto(produto) { return [...new Set((produto?.variacoes || []).map(v => v.tampo).filter(Boolean))]; }

function temVariacaoParaTampo(produto, tampo) {
  return (produto.variacoes || []).some(v => v.tampo === tampo);
}

// ════════════════════════════════════════════════════════
//  CARD DE PRODUTO — memoizado
// ════════════════════════════════════════════════════════
const ProdutoCard = memo(function ProdutoCard({ produto, onClick }) {
  return (
    <button type="button" className="modal-card" onClick={() => onClick(produto)}>
      <span className="modal-card__img">
        {produto.img
          ? <img src={produto.img} alt="" className="modal-card__img-el" loading="lazy" decoding="async" />
          : <span className="modal-card__emoji">{iconesCategoria[produto.status] || '📦'}</span>
        }
      </span>
      <span className="modal-card__body">
        <span className="modal-card__nome">{produto.nome}</span>
        <span className="modal-card__status">{iconesCategoria[produto.status] || ''} {produto.status}</span>
      </span>
    </button>
  );
});

// ════════════════════════════════════════════════════════
//  MODAL SELETOR DE PRODUTO
// ════════════════════════════════════════════════════════
function ModalSeletorProduto({ aberto, onFechar, onSelecionar, itemInicial, listaProdutos }) {
  const dialogRef = useRef(null);
  const [step, setStep] = useState('grid');
  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('Todos');
  const [produtoSel, setProdutoSel] = useState(null);
  const [tampoSel, setTampoSel] = useState(null);
  const [medidaIdx, setMedidaIdx] = useState(0);
  const [qtd, setQtd] = useState(1);
  const [paleta, setPaleta] = useState(null);
  const [erroPaleta, setErroPaleta] = useState('');
  const [material, setMaterial] = useState('Alumínio');
  const [cores, setCores] = useState({});

  useEffect(() => {
    if (!aberto || paleta) return;
    let ativo = true;
    setErroPaleta('');
    consultarCoresOrcamento().then(lista => { if (ativo) setPaleta(lista); })
      .catch(() => { if (ativo) setErroPaleta('Não foi possível carregar as cores cadastradas.'); });
    return () => { ativo = false; };
  }, [aberto, paleta]);

  useEffect(() => {
    if (!aberto) return;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    if (itemInicial?.nomeProduto && listaProdutos) {
      const p = listaProdutos.find(p => p.id === itemInicial.produtoId ||
        p.variacoes.some(v => v.produtoVariacaoId === itemInicial.produtoVariacaoId)) || null;
      setProdutoSel(p);
      if (p) {
        const selecionada = p.variacoes.find(v => v.produtoVariacaoId === itemInicial.produtoVariacaoId);
        const tampo = selecionada?.tampo || null;
        setTampoSel(tampo);
        const opcoes = tampo ? p.variacoes.filter(v => v.tampo === tampo) : p.variacoes;
        setMedidaIdx(Math.max(0, opcoes.indexOf(selecionada)));
      } else {
        setMedidaIdx(0);
      }
      setQtd(itemInicial.qtd || 1);
    } else {
      setProdutoSel(null);
      setTampoSel(null);
      setMedidaIdx(0);
      setQtd(1);
    }
    setStep('grid');
    setBusca('');
    setFiltroCategoria('Todos');
  }, [aberto, itemInicial, listaProdutos]);

  const categorias = useMemo(() => {
    if (!listaProdutos) return [];
    const m = {};
    listaProdutos.forEach(p => { m[p.status] = (m[p.status] || 0) + 1; });
    return [
      { nome: 'Todos', count: listaProdutos.length },
      ...Object.entries(m).map(([n, c]) => ({ nome: n, count: c }))
    ].sort((a, b) => {
      if (a.nome === 'Todos') return -1;
      if (b.nome === 'Todos') return 1;
      return a.nome.localeCompare(b.nome);
    });
  }, [listaProdutos]);

  const produtosFiltrados = useMemo(() => {
    if (!listaProdutos) return [];
    const buscaLower = busca.toLowerCase();
    return listaProdutos.filter(p => {
      const mc = filtroCategoria === 'Todos' || p.status === filtroCategoria;
      const mb = busca === '' || p.nome.toLowerCase().includes(buscaLower) || p.descricao.toLowerCase().includes(buscaLower);
      return mc && mb;
    });
  }, [filtroCategoria, busca, listaProdutos]);

  const handleProdutoClick = useCallback((produto) => {
    setProdutoSel(produto);
    const eM = produto.variacoes.some(v => v.tampo);
    const tampos = getTamposDoProduto(produto);
    if (tampos?.length && (eM || produto.variacoes.some(v => v.tampo))) {
      setTampoSel(tampos.find(t => temVariacaoParaTampo(produto, t)) || tampos[0] || null);
    } else {
      setTampoSel(null);
    }
    setMedidaIdx(0);
    setQtd(1);
    const salvas = itemInicial?.nomeExtra?.split(/(?:^|\n)Cores: /)[1];
    const mesmoProduto = produto.id === itemInicial?.produtoId ||
      produto.variacoes.some(v => v.produtoVariacaoId === itemInicial?.produtoVariacaoId) ||
      (salvas && !itemInicial.produtoId && !itemInicial.produtoVariacaoId && produto.nome === itemInicial.nomeProduto);
    const restauradas = Object.fromEntries((salvas?.split(' · ') || [])
      .map(opcao => opcao.match(/^(Alumínio|Corda|Fibra|Tecido): (.+)$/))
      .filter(Boolean).map(([, tipo, nome]) => [tipo, nome]));
    const coresAnteriores = itemInicial?._cores;
    setCores(mesmoProduto ? (Object.keys(coresAnteriores || {}).length ? coresAnteriores : restauradas) : {});
    setMaterial('Alumínio');
    setStep('detail');
  }, [itemInicial]);

  const handleTampoClick = useCallback((t) => {
    if (!temVariacaoParaTampo(produtoSel, t)) return;
    setTampoSel(t);
    setMedidaIdx(0);
  }, [produtoSel]);

const eMesa = produtoSel?.variacoes?.some(v => v.tampo);
  const tamposExibidos = getTamposDoProduto(produtoSel);
  const varsFiltradas = eMesa && tampoSel
    ? (produtoSel?.variacoes || []).filter(v => v.tampo === tampoSel)
    : (produtoSel?.variacoes || []);
  const varAtual = varsFiltradas[medidaIdx] || varsFiltradas[0];
  const preco = Number(varAtual?.preco ?? produtoSel?.precoBase);
  const precoDisponivel = Number.isFinite(preco) && preco > 0;
  const coresMaterial = paleta?.find(grupo => grupo.nome === material)?.cores || [];
  const imgAtual = varAtual?.img || produtoSel?.img;
  const medidas = opcoesDeMedida(varsFiltradas, varAtual);
  const temVariacoesSemMedida = !medidas.length && varsFiltradas.length > 1;

  const handleConfirmar = useCallback(() => {
    if (!precoDisponivel || !produtoSel) return;
    const detalhes = [];
    if (varAtual?.tampo) detalhes.push(`Tampo: ${varAtual.tampo}`);
    if (varAtual?.medida) detalhes.push(varAtual.medida);
    const resumoCores = Object.entries(cores).map(([tipo, nome]) => `${tipo}: ${nome}`).join(' · ');
    // ← NÃO sobrescreve descontoItem — mantém o desconto individual que já existia
    onSelecionar({
      produtoId: produtoSel.id,
      produtoVariacaoId: varAtual?.produtoVariacaoId ?? null,
      nomeProduto: produtoSel.nome,
      image: imgAtual || '',
      unitarioPadrao: preco,
      nomeExtra: [varAtual?.descricao || detalhes.join(' / '), resumoCores && `Cores: ${resumoCores}`].filter(Boolean).join('\n'),
      _cores: cores,
      qtd,
      _tampo: varAtual?.tampo || '',
      _medidaIdx: medidaIdx,
    });
  }, [varAtual, produtoSel, imgAtual, qtd, medidaIdx, onSelecionar, preco, precoDisponivel, cores]);

  if (!aberto) return null;

  return (
    <dialog
      ref={dialogRef}
      className="orc-produto-dialog"
      aria-labelledby="orc-produto-dialog-titulo"
      onClick={e => { if (e.target === e.currentTarget) onFechar(); }}
      onCancel={e => { e.preventDefault(); onFechar(); }}
    >
        <div className="orc-modal-header">
          <div>
            <p className="orc-modal-eyebrow">Kasaleve</p>
            <h2 id="orc-produto-dialog-titulo" className="orc-modal-title">{step === 'grid' ? 'Selecionar Produto' : produtoSel?.nome}</h2>
          </div>
          <button className="modal-close-btn" aria-label="Fechar seletor de produtos" onClick={onFechar}>✕</button>
        </div>

        {step === 'grid' ? (
          <>
            <div className="modal-search-wrap">
              <input
                type="text"
                placeholder="Buscar produto por nome..."
                value={busca}
                onChange={e => setBusca(e.target.value)}
                className="modal-search-input"
              />
            </div>
            <div className="modal-filtros-wrap">
              {categorias.map(c => (
                <button
                  key={c.nome}
                  onClick={() => setFiltroCategoria(c.nome)}
                  className={`modal-filtro-btn${filtroCategoria === c.nome ? ' modal-filtro-btn--ativo' : ''}`}
                >
                  {c.nome !== 'Todos' && `${iconesCategoria[c.nome] || '📦'} `}{c.nome} ({c.count})
                </button>
              ))}
            </div>
            <div className="orc-modal-grid-wrap">
              <div className="orc-modal-grid">
                {produtosFiltrados.map(p => (
                  <ProdutoCard key={p.id} produto={p} onClick={handleProdutoClick} />
                ))}
              </div>
              {produtosFiltrados.length === 0 && (
                <div className="modal-empty-state">
                  <p style={{ fontSize: 32, margin: '0 0 8px' }}>🔍</p>
                  <p style={{ margin: 0, fontSize: 13 }}>Nenhum produto encontrado</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="modal-detail-wrap">
              <div className="modal-detail-img-wrap">
                {imgAtual
                  ? <img src={imgAtual} alt={produtoSel?.nome} className="modal-detail-img" loading="eager" />
                  : <span style={{ fontSize: 64 }}>{iconesCategoria[produtoSel?.status] || '📦'}</span>
                }
              </div>
              <div className="modal-detail-content">
                <span className="modal-badge">{iconesCategoria[produtoSel?.status]} {produtoSel?.status}</span>
                <h3 className="modal-nome">{produtoSel?.nome}</h3>
                <p className="modal-desc">{produtoSel?.descricao}</p>

                {tamposExibidos.length > 0 && (
                  <>
                    <label className="modal-section-label">Tipo de Tampo:</label>
                    <div className="modal-pill-row">
                      {tamposExibidos.map(t => {
                        const disp = temVariacaoParaTampo(produtoSel, t);
                        return (
                          <button
                            key={t}
                            onClick={() => handleTampoClick(t)}
                            disabled={!disp}
                            className={`modal-pill${tampoSel === t ? ' modal-pill--ativo' : ''}${!disp ? ' modal-pill--disabled' : ''}`}
                          >
                            {t}{!disp && ' ✕'}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {medidas.length > 0 && (
                  <>
                    <label className="modal-section-label">Medida:</label>
                    <div className="modal-pill-row">
                      {medidas.map(({ texto, indice, selecionada }) => (
                        <button key={texto} onClick={() => setMedidaIdx(indice)} aria-pressed={selecionada}
                          className={`modal-pill${selecionada ? ' modal-pill--ativo' : ''}`}>
                          {texto}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {temVariacoesSemMedida && (
                  <>
                    <label className="modal-section-label">Variação:</label>
                    <div className="modal-pill-row">
                      {varsFiltradas.map((v, i) => (
                        <button
                          key={i}
                          onClick={() => setMedidaIdx(i)}
                          className={`modal-pill${medidaIdx === i ? ' modal-pill--ativo' : ''}`}
                        >
                          {v.descricao || v.sku || `Opção ${i + 1}`}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <section className="orc-paleta-cores" aria-label="Personalização de cores">
                  <label className="modal-section-label">Personalização de cores:</label>
                  {erroPaleta && <p role="status">{erroPaleta}</p>}
                  {!paleta && !erroPaleta && <p role="status">Carregando cores…</p>}
                  {paleta && <>
                    <div className="modal-pill-row" role="group" aria-label="Material">
                      {paleta.map(grupo => <button key={grupo.nome} type="button" aria-pressed={material === grupo.nome}
                        className={`modal-pill${material === grupo.nome ? ' modal-pill--ativo' : ''}`}
                        onClick={() => setMaterial(grupo.nome)}>{grupo.nome}</button>)}
                    </div>
                    <div className="orc-paleta-opcoes" role="group" aria-label={`Cores de ${material}`}>
                      {coresMaterial.map(cor => {
                        const nome = cor.nome || cor.corAluminioCor;
                        const marcada = cores[material] === nome;
                        const hex = /^#[0-9a-f]{6}$/i.test(cor.hexCor || '') ? cor.hexCor : undefined;
                        return <button key={cor.id} type="button" aria-pressed={marcada} onClick={() => setCores(atuais => {
                          const proximas = { ...atuais };
                          if (marcada) delete proximas[material]; else proximas[material] = nome;
                          return proximas;
                        })}><span className="cpro-cor-amostra" aria-hidden="true" style={hex ? { background: hex } : undefined} />{nome}</button>;
                      })}
                      {!coresMaterial.length && <p>Nenhuma cor cadastrada para este material.</p>}
                    </div>
                  </>}
                </section>
                <p>{varAtual?.descricao}</p>
                <div className="modal-price-row">
                  <div>
                    <p className="modal-price-label">Preço unitário</p>
                    <p className="modal-price-value">{precoDisponivel ? fmtBRL(preco) : '—'}</p>
                  </div>
                  <div className="modal-qty-box">
                    <button className="modal-qty-btn" onClick={() => setQtd(q => Math.max(1, q - 1))}>−</button>
                    <span className="modal-qty-val">{qtd}</span>
                    <button className="modal-qty-btn" onClick={() => setQtd(q => q + 1)}>+</button>
                  </div>
                </div>
              </div>
            </div>
            <div className="orc-modal-footer">
              <button className="modal-btn-back" onClick={() => setStep('grid')}>← Voltar</button>
              <button
                className={`modal-btn-confirm${precoDisponivel ? '' : ' modal-btn-confirm--disabled'}`}
                onClick={handleConfirmar}
                disabled={!precoDisponivel}
              >
                Confirmar Seleção
              </button>
            </div>
          </>
        )}
    </dialog>
  );
}

// ════════════════════════════════════════════════════════
//  ETAPA 0 — Cliente já existe?
// ════════════════════════════════════════════════════════
function EtapaClienteExiste({ onSim, onNao, lista, carregandoLista, erro, onAbrir }) {
  return (
    <div className="orc-bg">
      <MenuDeLado />
      <main className="orc-paper orc-inicio">
        <header>
          <h1 className="orc-form-title">Orçamentos</h1>
          <p className="orc-section__hint">Selecione um cliente para começar um novo orçamento.</p>
          <div className="orc-gate__btns">
            <button type="button" className="orc-gate__btn orc-gate__btn--sim" onClick={onSim}>Selecionar cliente cadastrado</button>
            <button type="button" className="orc-gate__btn orc-gate__btn--nao" onClick={onNao}>Cadastrar novo cliente</button>
          </div>
        </header>
        {erro && <p role="alert">{erro}</p>}
        <section className="orc-inicio__salvos" aria-labelledby="orc-salvos-titulo">
          <h2 id="orc-salvos-titulo">Orçamentos salvos</h2>
          {carregandoLista && <p role="status">Carregando orçamentos…</p>}
          {!carregandoLista && !erro && !lista.length && <p>Nenhum orçamento salvo.</p>}
          {lista.length > 0 && (
            <ul>
              {lista.map(o => (
                <li key={o.orcamentoId}>
                  <button type="button" className="orc-inicio__registro" onClick={() => onAbrir(o.orcamentoId)}>
                    <strong>#{o.orcamentoId} · {o.cliente}</strong>
                    <span>{fmtBRL(o.total)} · {o.status}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

// ════════════════════════════════════════════════════════
//  ETAPA 1B — Novo cliente
// ════════════════════════════════════════════════════════
function EtapaNovoCliente({ onContinuar, onVoltar }) {
  const [form, setForm] = useState(CLIENTE_VAZIO);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [cepErro, setCepErro] = useState('');
  const [erroSalvar, setErroSalvar] = useState('');
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  async function salvarCliente() {
    if (!form.nome.trim() || salvandoCliente) return;
    setErroSalvar('');
    setSalvandoCliente(true);
    try {
      onContinuar(await cadastrarCliente(form));
    } catch (err) {
      setErroSalvar(err.message);
    } finally {
      setSalvandoCliente(false);
    }
  }
  const set = useCallback((field) => (e) => setForm(p => ({ ...p, [field]: e.target.value })), []);

  async function handleCEP(e) {
    const val = e.target.value;
    setForm(p => ({ ...p, cep: val }));
    setCepErro('');
    if (val.replace(/\D/g, '').length === 8) {
      setBuscandoCep(true);
      const dados = await buscarCEP(val);
      setBuscandoCep(false);
      if (dados) setForm(p => ({ ...p, ...dados }));
      else setCepErro('CEP não encontrado.');
    }
  }

  return (
    <div className="orc-bg">
      <div className="orc-paper orc-paper--narrow">
        <button className="orc-back-link" onClick={onVoltar}>← Voltar</button>
        <h2 className="orc-form-title">Cadastro de Cliente</h2>
        <p className="orc-section__hint">Informe o nome. Os demais campos podem ser preenchidos quando disponíveis.</p>
        <div className="orc-cliente-grid">
          <div className="orc-field w-full"><label>Nome Completo</label><input className="orc-input" value={form.nome} onChange={set('nome')} placeholder="Ex: João da Silva" /></div>
          <div className="orc-field"><label>Telefone</label><input className="orc-input" value={form.telefone} onChange={set('telefone')} placeholder="(11) 99999-0000" /></div>
          <div className="orc-field"><label>E-mail</label><input className="orc-input" value={form.email} onChange={set('email')} placeholder="email@exemplo.com" /></div>
          <div className="orc-field"><label>CPF/CNPJ</label><input className="orc-input" value={form.cpf} onChange={set('cpf')} placeholder="000.000.000-00" /></div>
          <div className="orc-field"><label>CEP {buscandoCep && <span className="orc-cep-spinner">⏳</span>}</label><input className="orc-input" value={form.cep} onChange={handleCEP} maxLength={9} placeholder="00000-000" />{cepErro && <small className="orc-cep-erro">{cepErro}</small>}</div>
          <div className="orc-field w-full"><label>Endereço</label><input className="orc-input" value={form.endereco} onChange={set('endereco')} placeholder="Rua, Av..." /></div>
          <div className="orc-field"><label>Número</label><input className="orc-input" value={form.numero} onChange={set('numero')} /></div>
          <div className="orc-field"><label>Bairro</label><input className="orc-input" value={form.bairro} onChange={set('bairro')} /></div>
          <div className="orc-field"><label>Cidade</label><input className="orc-input" value={form.cidade} onChange={set('cidade')} /></div>
          <div className="orc-field"><label>Estado</label><input className="orc-input" value={form.estado} onChange={set('estado')} maxLength={2} placeholder="SP" /></div>
        </div>
        <div className="orc-form-footer">
          <button className="orc-gate__btn orc-gate__btn--sim" disabled={salvandoCliente || !form.nome.trim()} onClick={salvarCliente}>Continuar para o orçamento →</button>
          {erroSalvar && <p role="alert">{erroSalvar}</p>}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
//  LINHA DA TABELA — memoizada (COM DESCONTO INDIVIDUAL)
// ════════════════════════════════════════════════════════
const ItemRow = memo(function ItemRow({ item, unitario, onAbrirModal, onUpdateItem, onRemoveItem, isLast }) {
  const fileInputRef = useRef(null);
  const temDesconto = item.descontoItem > 0 && item.descontoItem <= 100;
  const precoOriginal = item.unitarioPadrao || 0;

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 1024 * 1024) {
        window.alert('Use uma imagem PNG ou JPEG de até 1 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpdateItem(item.id, 'image', reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <tr>
      <td className="center">
        <div
          className="orc-table-img-container"
          title="A API de teste não aceita imagens anexadas"
        >
          {item.image
            ? <img src={item.image} className="orc-table-img" alt="" loading="lazy" />
            : <span className="orc-table-img-placeholder">+</span>
          }
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png,image/jpeg"
            style={{ display: 'none' }}
          />
        </div>
      </td>
      <td>
        {item.nomeProduto ? (
          <div className="orc-item-cell">
            <input
              type="text"
              value={item.nomeProduto}
              readOnly={Boolean(item.produtoVariacaoId || item.produtoId)}
              onChange={e => onUpdateItem(item.id, 'nomeProduto', e.target.value)}
              placeholder="Nome do produto..."
              className="orc-input-item-nome"
            />
            <button
              onClick={() => onAbrirModal(item.id)}
              title="Selecionar/alterar do catálogo"
              className="orc-btn-catalogo"
            >
              🗂️
            </button>
            {(item.produtoVariacaoId || item.produtoId) && <button type="button" className="orc-btn-catalogo"
              title="Converter em item manual" onClick={() => onUpdateItem(item.id, 'produtoVariacaoId', null)}>Manual</button>}
          </div>
        ) : (
          <div className="orc-item-vazio">
            <button
              onClick={() => onAbrirModal(item.id)}
              className="orc-btn-selecionar"
            >
              🗂️ Selecionar do catálogo
            </button>
            <input
              type="text"
              value={item.nomeProduto}
              readOnly={Boolean(item.produtoVariacaoId || item.produtoId)}
              onChange={e => onUpdateItem(item.id, 'nomeProduto', e.target.value)}
              placeholder="ou digite o nome manualmente..."
              className="orc-input-item-nome orc-input-item-nome--vazio"
            />
          </div>
        )}
      </td>
      <td>
        <div className="orc-desc-cell">
          {item.nomeExtra && <span className="orc-desc-nome">{item.nomeExtra}</span>}
          <input
            type="text"
            value={item.nomeExtra}
            onChange={e => onUpdateItem(item.id, 'nomeExtra', e.target.value)}
            placeholder="Cores, medidas, obs..."
            className="orc-desc-extra"
          />
        </div>
      </td>
      <td className="center">
        <input
          type="number"
          min="1"
          value={item.qtd}
          onChange={e => onUpdateItem(item.id, 'qtd', Number(e.target.value))}
        />
      </td>
      {/* ← NOVO: Coluna de desconto individual por item */}
      <td className="center col-desc-item">
        <div className="orc-desconto-cell">
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            value={item.descontoItem || ''}
            onChange={e => onUpdateItem(item.id, 'descontoItem', Math.min(100, Math.max(0, Number(e.target.value))))}
            placeholder="0"
            className="orc-desconto-input"
            title="Desconto individual (%)"
          />
          <span className="orc-desconto-pct">%</span>
        </div>
      </td>
      {/* ← MODIFICADO: Mostra preço original riscado quando há desconto */}
      <td className={`right orc-unit-cell${temDesconto ? ' orc-unit-cell--com-desc' : ''}`}>
        {temDesconto ? (
          <>
            <span className="orc-unit-original">{fmtBRL(precoOriginal)}</span>
            <span className="orc-unit-valor">{fmtBRL(unitario)}</span>
          </>
        ) : (
          <input
            type="number"
            step="0.01"
            min="0"
            value={unitario || 0}
            readOnly={Boolean(item.produtoVariacaoId || item.produtoId)}
            onChange={e => onUpdateItem(item.id, 'unitarioPadrao', Number(e.target.value))}
            style={{ textAlign: 'right', width: '100%', border: '1px solid var(--brand-light)', borderRadius: '4px', padding: '4px' }}
          />
        )}
      </td>
      <td className="right">{unitario > 0 ? fmtBRL(item.qtd * unitario) : '—'}</td>
      <td className="center">
        {!isLast && (
          <button className="orc-btn-del" onClick={() => onRemoveItem(item.id)}>✕</button>
        )}
      </td>
    </tr>
  );
});

// ════════════════════════════════════════════════════════
//  TELA PRINCIPAL — Orçamento
// ════════════════════════════════════════════════════════
const CAMPOS_CLIENTE_ORCAMENTO = [
  { nome: 'nome', label: 'Nome', larguraTotal: true },
  { nome: 'telefone', label: 'Telefone', tipo: 'tel' },
  { nome: 'email', label: 'E-mail', tipo: 'email' },
  { nome: 'cpf', label: 'CPF/CNPJ' },
  { nome: 'ie', label: 'IE/RG' },
  { nome: 'endereco', label: 'Endereço', larguraTotal: true },
  { nome: 'numero', label: 'Número' },
  { nome: 'complemento', label: 'Complemento' },
  { nome: 'bairro', label: 'Bairro' },
  { nome: 'cep', label: 'CEP', maxLength: 9 },
  { nome: 'cidade', label: 'Cidade' },
  { nome: 'estado', label: 'Estado', maxLength: 2 },
  { nome: 'vendedora', label: 'Vendedora' },
];

function TelaOrcamento({ clienteInicial, onVoltar, clientes, produtos, salvo, editarSalvo, abrirSalvo }) {
  const [numeroRascunho] = useState(gerarNumero);
  const numero = salvo?.orcamentoId || numeroRascunho;
  const [dataEmissao] = useState(new Date(salvo?.dataCriacao || Date.now()).toLocaleDateString('pt-BR'));
  const [freteEdicao, setFreteEdicao] = useState(salvo?.frete ?? 0);
  const somenteLeitura = !!salvo && !editarSalvo;
  const [observacoes, setObs] = useState(salvo?.obs || '');
  const [descontoPerc, setDescontoPerc] = useState(salvo?.subTotal ? salvo.desconto / salvo.subTotal * 100 : 0);
  const [perfilId, setPerfilId] = useState(salvo?.perfilPreco || 'padrao');
  const [salvando, setSalvando] = useState(false);
  const [idGravado, setIdGravado] = useState(null);
  const [erro, setErro] = useState('');

  async function salvar() {
    if (salvando) return;
    setSalvando(true);
    setErro('');
    try {
      const preenchidos = itens.filter(i => (i.nomeProduto || '').trim());
      if (preenchidos.some(i => i.image?.startsWith('data:'))) {
        throw new Error('Remova a imagem anexada. A API de teste ainda não aceita imagens no orçamento.');
      }
      const id = idGravado ?? await gravarOrcamento({
        id: editarSalvo ? salvo.orcamentoId : undefined,
        perfilPreco: perfilId,
        clienteId, desconto: Math.round(valorDesconto * 100) / 100,
        valorFrete: Math.round(valorFrete * 100) / 100, observacoes,
        itens: preenchidos.map(i => ({
          produtoVariacaoId: i.produtoVariacaoId || null,
          produtoId: i.produtoId || null,
          produtoBase: Boolean(i.produtoId && !i.produtoVariacaoId),
          nomeProdutoLivre: i.produtoVariacaoId || i.produtoId ? null : i.nomeProduto,
          quantidade: Number(i.qtd), valorUnitario: getUnitario(i),
          valorUnitarioNegociado: (i.produtoVariacaoId || i.produtoId) && (editarSalvo || i.descontoItem > 0) ? getUnitario(i) : null,
          descricaoItem: i.nomeExtra || null
        }))
      });
      setIdGravado(id);
      abrirSalvo(await consultarOrcamento(id));
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }
  const [clienteId, setClienteId] = useState(clienteInicial?.id);
  const [dadosCliente, setDadosCliente] = useState(() => ({ ...CLIENTE_VAZIO, ...clienteInicial }));
  const [itens, setItens] = useState(() => salvo?.itens || [ITEM_VAZIO()]);
  const [editandoItemId, setEditandoItemId] = useState(null);

  function trocarCliente(event) {
    const cliente = clientes.find(c => c.id === Number(event.target.value));
    if (!cliente) return;
    setClienteId(cliente.id);
    setDadosCliente({ ...CLIENTE_VAZIO, ...cliente });
  }

  function trocarPerfil(perfil) {
    if (perfil === perfilId) return;
    setPerfilId(perfil);
    const variacoes = new Map(produtos.flatMap(p => p.variacoes).map(v => [v.produtoVariacaoId, v]));
    const produtosPorId = new Map(produtos.map(p => [p.id, p]));
    setItens(atual => atual.map(i => {
      const variacao = variacoes.get(i.produtoVariacaoId);
      const produto = !i.produtoVariacaoId ? produtosPorId.get(i.produtoId) : null;
      const preco = perfil === 'lojista' ? variacao?.precoLojista ?? produto?.valorLogista : variacao?.preco ?? produto?.valorFinal;
      return preco == null ? i : { ...i, unitarioPadrao: preco };
    }));
  }


  const addItem = useCallback(() => setItens(p => [...p, ITEM_VAZIO()]), []);
  const removeItem = useCallback((id) => setItens(p => p.filter(i => i.id !== id)), []);
  const updateItem = useCallback((id, field, value) => {
    setItens(prev => prev.map(item => {
      if (item.id !== id) return item;
      if (field === 'produtoVariacaoId' && value === null) return { ...item, produtoVariacaoId: null, produtoId: null };
      return { ...item, [field]: value };
    }));
  }, []);
  const selecionarProdutoParaItem = useCallback((dados) => {
    if (!editandoItemId) return;
    // ← Preserva descontoItem ao re-selecionar produto do catálogo
    setItens(prev => prev.map(item => {
      if (item.id !== editandoItemId) return item;
      const descontoAtual = item.descontoItem || 0;
      return { ...item, ...dados, descontoItem: descontoAtual };
    }));
    setEditandoItemId(null);
  }, [editandoItemId]);

  const abrirModalPara = useCallback((id) => setEditandoItemId(id), []);

  const listaAtual = useMemo(() => produtos.map(p => ({
    ...p, precoBase: perfilId === 'lojista' ? p.valorLogista : p.valorFinal,
    variacoes: p.variacoes.map(v => ({ ...v, preco: perfilId === 'lojista' ? v.precoLojista : v.preco }))
  })), [produtos, perfilId]);

  // ← MODIFICADO: Aplica desconto individual invisível
  const getUnitario = useCallback((item) => {
    const base = item.unitarioPadrao || 0;
    if (item.descontoItem > 0 && item.descontoItem <= 100) {
      return Math.round(base * (1 - item.descontoItem / 100) * 100) / 100;
    }
    return base;
  }, []);

  // ← MODIFICADO: Usa getUnitario (com desconto individual) no total
  const { totalProdutos, semFrete, valorFrete, valorDesconto, totalGeral } = useMemo(() => {
    if (somenteLeitura) return {
      totalProdutos: salvo.subTotal, semFrete: salvo.frete === 0, valorFrete: salvo.frete,
      valorDesconto: salvo.desconto, subtotalComDesconto: salvo.subTotal - salvo.desconto, totalGeral: salvo.total
    };
    const total = itens.reduce((acc, i) => acc + Number(i.qtd) * getUnitario(i), 0);
    const frete = editarSalvo ? Number(freteEdicao) : ehRegiaoSemFrete(dadosCliente.cidade) ? 0 : total * FRETE_PERCENT;
    const sf = frete === 0;
    const desc = (descontoPerc > 0 && descontoPerc <= 100) ? total * (descontoPerc / 100) : 0;
    const subtotal = total - desc;
    return { totalProdutos: total, semFrete: sf, valorFrete: frete, valorDesconto: desc, subtotalComDesconto: subtotal, totalGeral: subtotal + frete };
  }, [itens, dadosCliente.cidade, descontoPerc, getUnitario, salvo, somenteLeitura, editarSalvo, freteEdicao]);

  const itemEditando = useMemo(
    () => editandoItemId ? itens.find(i => i.id === editandoItemId) : null,
    [editandoItemId, itens]
  );

  // ────────────────────────────────────────────
  //  EXPORTAÇÃO PDF (imagens maiores, sem coluna de desconto)
  // ────────────────────────────────────────────
  const handleExportar = async () => {
    setErro('');
    try {
      const tipo = window.confirm('OK para PDF, Cancelar para DOCX') ? 'pdf' : 'docx';
      if (tipo === 'pdf') await exportarPDF();
      else await exportarDOCX();
    } catch (err) {
      setErro(`Não foi possível exportar: ${err.message}`);
    }
  };

  const exportarPDF = async () => {
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const L = 15, R = 195; let y = 18;

    doc.setFont('helvetica', 'normal'); doc.setFontSize(26); doc.setTextColor(40, 40, 40); doc.text('kasaleve', L, y + 8);
    doc.setFontSize(11); doc.setTextColor(90, 90, 90); doc.text('projeto  •  conforto', L, y + 15);
    doc.setDrawColor(37, 99, 235); doc.setLineWidth(0.8); doc.line(L, y + 18, L + 75, y + 18);
    doc.setFontSize(8); doc.setTextColor(60, 60, 60); doc.text(DADOS_EMPRESA.razaoSocial, R, y, { align: 'right' });
    const enderecoLines = doc.splitTextToSize(DADOS_EMPRESA.endereco, 85);
    doc.text(enderecoLines, R, y + 4, { align: 'right' });
    doc.setTextColor(37, 99, 235); doc.text(DADOS_EMPRESA.site, R, y + 4 + enderecoLines.length * 3.6, { align: 'right' });
    doc.setTextColor(60, 60, 60); doc.text(DADOS_EMPRESA.telefone, R, y + 4 + enderecoLines.length * 3.6 + 4, { align: 'right' });
    y += 30;

    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(200, 30, 30); doc.text('ORÇAMENTO', L, y);
    doc.setFontSize(10); doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'bold'); doc.text(`Enviado em: ${dataEmissao}`, R, y, { align: 'right' }); y += 8;

    const rowH = 9;
    const grayRow = (label, value, x1, w) => {
      doc.setFillColor(225, 225, 225); doc.rect(x1, y, w, rowH, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(0, 0, 0); doc.text(label, x1 + 2, y + 4);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(String(value || ''), x1 + 2, y + 7.5);
    };

    grayRow('CLIENTE:', dadosCliente.nome, L, R - L); y += rowH + 1;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(0, 0, 0); doc.text('ENDEREÇO:', L, y + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`${dadosCliente.endereco || ''} ${dadosCliente.numero || ''}`, L + 22, y + 4); y += rowH + 3;
    const halfW = (R - L - 2) / 2;
    grayRow('CIDADE:', `${dadosCliente.cidade || ''} ${dadosCliente.estado ? '- ' + dadosCliente.estado : ''}`, L, halfW);
    grayRow('CEP:', dadosCliente.cep, L + halfW + 2, halfW); y += rowH + 1;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('CNPJ/CPF:', L, y + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(dadosCliente.cpf || '', L + 22, y + 4);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('IE/RG:', L + halfW + 2, y + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(dadosCliente.ie || '', L + halfW + 18, y + 4); y += rowH + 3;
    grayRow('CONTATO:', dadosCliente.telefone, L, halfW);
    grayRow('VENDEDORA:', dadosCliente.vendedora, L + halfW + 2, halfW); y += rowH + 8;

    // ── Colunas ──
    const c1 = L, c2 = c1 + 28, c6 = R, c5 = c6 - 34, c4 = c5 - 30, c3 = c4 - 14;
    const headerH = 10;
    doc.setFillColor(60, 60, 60); doc.rect(c1, y, c6 - c1, headerH, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
    doc.text('ITEM', c1 + 2, y + 6.5); doc.text('DESCRIÇÃO', c2 + 2, y + 6.5);
    doc.text('QTD', c4 - 2, y + 6.5, { align: 'right' });
    doc.text('VALOR UNIT.', c5 - 2, y + 6.5, { align: 'right' });
    doc.text('VALOR TOTAL', c6 - 2, y + 6.5, { align: 'right' }); y += headerH;
    doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'normal');

    const lineCols = (yTop, h) => {
      doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.2); doc.rect(c1, yTop, c6 - c1, h);
      doc.line(c2, yTop, c2, yTop + h); doc.line(c3, yTop, c3, yTop + h); doc.line(c4, yTop, c4, yTop + h);
      doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.5); doc.line(c5, yTop, c5, yTop + h);
    };

    const topPad = 7;
    const bottomPad = 5;
    const lineH = 5.5;
    const imgSize = 24;
    const bodyFontSize = 11;
    const paddingValor = 2;
    doc.setFontSize(bodyFontSize);

    const escreverValor = (texto, inicio, fim, linhaY) => {
      const largura = fim - inicio - 2 * paddingValor;
      const larguraTexto = doc.getTextWidth(texto);
      if (larguraTexto > largura) doc.setFontSize(bodyFontSize * largura / larguraTexto);
      doc.text(texto, fim - paddingValor, linhaY, { align: 'right' });
      doc.setFontSize(bodyFontSize);
    };

    for (let i = 0; i < itens.length; i++) {
      const item = itens[i];
      const descCompleta = [item.nomeProduto, item.nomeExtra, item.observacao].filter(Boolean).join(' — ');
      const unitario = getUnitario(item);
      const totalItem = Number(item.qtd) * unitario;
      const descLines = doc.splitTextToSize(descCompleta || '-', (c3 - c2) - 6);

      const alturaTexto = descLines.length * lineH + topPad + bottomPad;
      const alturaImagem = imgSize + 6;
      const rowHgt = Math.max(14, alturaTexto, alturaImagem);

      // Imagem centralizada na linha
      if (item.image) {
        try {
          let imgData = item.image;
          if (!imgData.startsWith('data:')) {
            imgData = await getBase64ImageFromUrl(item.image);
          }
          if (imgData) {
            const format = imgData.includes('png') ? 'PNG' : 'JPEG';
            const imgY = y + (rowHgt - imgSize) / 2;
            const imgX = c1 + (c2 - c1 - imgSize) / 2;
            doc.addImage(imgData, format, imgX, imgY, imgSize, imgSize);
          }
        } catch (err) { console.error("Erro ao adicionar imagem ao PDF:", err); }
      }

      // Descrição alinhada ao topo
      doc.text(descLines, c2 + 3, y + topPad);

      // Valores alinhados ao topo (não centralizados — evita desalinhamento entre linhas)
      const valY = y + topPad + 1;
      escreverValor(String(item.qtd), c3, c4, valY);
      escreverValor(fmtBRL(unitario), c4, c5, valY);
      escreverValor(fmtBRL(totalItem), c5, c6, valY);

      lineCols(y, rowHgt); y += rowHgt;
      if (y > 240) { doc.addPage(); y = 20; }
    }

    // ── Caixa cinza: SUBTOTAL (antes dos termos) ──
    y += 6;
    const subtotalX = c6 - 55;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('SUBTOTAL:', subtotalX - 3, y + 6, { align: 'right' });
    doc.setFillColor(225, 225, 225); doc.rect(subtotalX, y, 55, 9, 'F');
    doc.setDrawColor(150); doc.rect(subtotalX, y, 55, 9);
    doc.text(fmtBRL(totalProdutos), subtotalX + 3, y + 6); y += 18;

    const colDivisor = L + 55;
    doc.setDrawColor(0); doc.setLineWidth(0.3); doc.rect(L, y, R - L, 8);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('TERMOS E CONDIÇÕES GERAIS', (L + R) / 2, y + 5.5, { align: 'center' }); y += 8;

    // Desconto global (visível no PDF)
    if (descontoPerc > 0) {
      doc.rect(L, y, R - L, 9); doc.line(colDivisor, y, colDivisor, y + 9);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(200, 30, 30);
      doc.text('DESCONTO', L + 2, y + 6);
      doc.text(`- ${fmtBRL(valorDesconto)}`, colDivisor + 3, y + 6);
      doc.setTextColor(0, 0, 0); y += 9;
    }

    doc.rect(L, y, R - L, 9); doc.line(colDivisor, y, colDivisor, y + 9);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('FRETE', L + 2, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.text(semFrete ? 'ISENTO ' : fmtBRL(valorFrete), colDivisor + 3, y + 6); y += 9;

    doc.rect(L, y, R - L, 9); doc.line(colDivisor, y, colDivisor, y + 9);
    doc.setFont('helvetica', 'bold'); doc.text('VALOR PRODUTOS + FRETE', L + 2, y + 6);
    doc.text(fmtBRL(totalGeral), colDivisor + 3, y + 6); y += 9;

    doc.rect(L, y, R - L, 10); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    doc.text('Orçamento válido por 5 úteis dias após o envio.', L + 2, y + 6); y += 10;

    doc.rect(L, y, R - L, 8); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('TERMOS E CONDIÇÕES:', (L + R) / 2, y + 5.5, { align: 'center' }); y += 14;

    doc.setFontSize(8.5);
    TERMOS_PADRAO.forEach(t => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold'); const tituloW = doc.getTextWidth(t.titulo + ': ');
      doc.text(`${t.titulo}:`, L, y); doc.setFont('helvetica', 'normal');
      const linhas = doc.splitTextToSize(t.texto, (R - L) - tituloW - 2);
      doc.text(linhas[0], L + tituloW, y);
      for (let k = 1; k < linhas.length; k++) { y += 4; doc.text(linhas[k], L, y); }
      y += 6;
    });

    if (observacoes) {
      if (y > 250) { doc.addPage(); y = 20; }
      y += 4; doc.setDrawColor(150); doc.line(L, y, R, y); y += 6;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('OBSERVAÇÕES ESPECÍFICAS:', L, y); y += 5;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      const obsLines = doc.splitTextToSize(observacoes, R - L); doc.text(obsLines, L, y); y += obsLines.length * 4;
    }

    y = Math.max(y + 20, 270);
    doc.setLineWidth(0.3); doc.setDrawColor(0);
    doc.line((L + R) / 2 - 40, y - 4, (L + R) / 2 + 40, y - 4);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
    doc.text('Assinatura / Kasaleve', (L + R) / 2, y, { align: 'center' });
    doc.save(`Orcamento_${numero}.pdf`);
  };

  const exportarDOCX = async () => {
    const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, AlignmentType, WidthType, BorderStyle, ShadingType, ImageRun } = await import('docx');

    const RED = 'C81E1E';
    const DARK = '3C3C3C';
    const BLUE = '2563EB';
    const GRAY_BG = 'E1E1E1';
    const TEXT = '1A1A1A';
    const MUTED = '555555';
    const WHITE = 'FFFFFF';

    const bold = (t, o = {}) => new TextRun({ text: t, bold: true, color: o.color || TEXT, size: o.size || 20, font: 'Arial' });
    const normal = (t, o = {}) => new TextRun({ text: t, color: o.color || TEXT, size: o.size || 20, font: 'Arial' });
    const italic = (t, o = {}) => new TextRun({ text: t, italics: true, color: o.color || MUTED, size: o.size || 20, font: 'Arial' });
    const p = (children, align = AlignmentType.LEFT, sp = {}) => new Paragraph({ children, alignment: align, spacing: { before: sp.before || 0, after: sp.after || 0, line: 240 } });

    const bThin = { top: { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' }, bottom: { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' }, left: { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' }, right: { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' } };
    const bDark = { top: { style: BorderStyle.SINGLE, size: 2, color: '000000' }, bottom: { style: BorderStyle.SINGLE, size: 2, color: '000000' }, left: { style: BorderStyle.SINGLE, size: 2, color: '000000' }, right: { style: BorderStyle.SINGLE, size: 2, color: '000000' } };
    const bNone = { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } };
    const bThickRight = { ...bThin, right: { style: BorderStyle.SINGLE, size: 8, color: '999999' } };

    const sGray = { type: ShadingType.CLEAR, fill: GRAY_BG };
    const sDark = { type: ShadingType.CLEAR, fill: DARK };
    const sWhite = { type: ShadingType.CLEAR, fill: WHITE };

    const extractBase64 = (dataUrl) => {
      if (!dataUrl) return null;
      const parts = dataUrl.split(',');
      if (parts.length < 2) return null;
      const mimeMatch = parts[0].match(/data:image\/(\w+);/);
      const type = mimeMatch ? mimeMatch[1] : 'png';
      return { data: parts[1], type };
    };

    const cFull = (label, val, gray = true) => new TableCell({
      borders: bThin, columnSpan: 2, shading: gray ? sGray : sWhite,
      children: [p([bold(label + ' ', { size: 16 }), normal(val || '', { size: 18 })])]
    });
    const cHalf = (label, val, gray = true) => new TableCell({
      borders: bThin, shading: gray ? sGray : sWhite, width: { size: 50, type: WidthType.PERCENTAGE },
      children: [p([bold(label + ' ', { size: 16 }), normal(val || '', { size: 18 })])]
    });
    const row2 = (l1, v1, l2, v2, g = true) => new TableRow({ children: [cHalf(l1, v1, g), cHalf(l2, v2, g)] });

    const hCell = (txt, align = AlignmentType.LEFT, w) => {
      const o = { borders: bThin, shading: sDark, verticalAlign: 'center', children: [p([bold(txt, { color: WHITE, size: 16 })], align)] };
      if (w) o.width = { size: w, type: WidthType.PERCENTAGE };
      return new TableCell(o);
    };

    const dCell = (children, align = AlignmentType.LEFT, w, thickRight = false) => {
      const o = { borders: thickRight ? bThickRight : bThin, verticalAlign: 'center', children };
      if (w) o.width = { size: w, type: WidthType.PERCENTAGE };
      return new TableCell(o);
    };

    // ← Linhas de itens SEM coluna de desconto, com imagens maiores
    const itemRows = [];
    for (const item of itens) {
      const desc = [item.nomeProduto, item.nomeExtra, item.observacao].filter(Boolean).join(' — ');
      // ← Usa getUnitario (desconto individual embutido, invisível)
      const u = getUnitario(item);
      const tot = Number(item.qtd) * u;

      let imgParagraph = p([normal('—', { size: 14, color: 'CCCCCC' })], AlignmentType.CENTER);
      if (item.image) {
        try {
          const b64 = await getBase64ImageFromUrl(item.image);
          const extracted = extractBase64(b64);
          if (extracted) {
            const imgType = (extracted.type === 'jpg' || extracted.type === 'jpeg') ? 'jpg' : 'png';
            // ← IMAGEM MAIOR: 45px (era 28px)
            imgParagraph = p([new ImageRun({
              data: extracted.data,
              transformation: { width: 45, height: 45 },
              type: imgType
            })], AlignmentType.CENTER);
          }
        } catch (e) { /* fallback */ }
      }

      itemRows.push(new TableRow({
        children: [
          dCell([imgParagraph], AlignmentType.CENTER, 10),
          dCell([p([normal(item.nomeProduto || '—', { size: 16 })])], AlignmentType.LEFT, 17),
          dCell([p([normal(desc || '—', { size: 16 })])], AlignmentType.LEFT, 38),
          dCell([p([normal(String(item.qtd), { size: 16 })])], AlignmentType.CENTER, 10),
          dCell([p([normal(fmtBRL(u), { size: 16 })])], AlignmentType.RIGHT, 12, true),
          dCell([p([normal(fmtBRL(tot), { size: 16 })])], AlignmentType.RIGHT, 13),
        ]
      }));
    }

    const tTitle = (txt) => new TableCell({
      borders: bDark, columnSpan: 2, shading: sWhite,
      children: [p([bold(txt, { size: 20 })], AlignmentType.CENTER)]
    });
    const tLabel = (txt) => new TableCell({
      borders: bDark, width: { size: 35, type: WidthType.PERCENTAGE }, shading: sGray,
      children: [p([bold(txt, { size: 18 })])]
    });
    const tValue = (txt) => new TableCell({
      borders: bDark, width: { size: 65, type: WidthType.PERCENTAGE },
      children: [p([normal(txt, { size: 18 })])]
    });

    const termosP = TERMOS_PADRAO.flatMap(t => [
      p([bold(t.titulo + ': ', { size: 17 }), normal(t.texto, { size: 17, color: '333333' })], AlignmentType.JUSTIFIED, { before: 40, after: 60 })
    ]);

    const freteTexto = semFrete ? 'ISENTO ' : fmtBRL(valorFrete);

    const doc = new Document({
      sections: [{
        properties: {
          page: { margin: { top: 600, right: 600, bottom: 500, left: 600 } }
        },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [new TableRow({
              children: [
                new TableCell({
                  borders: bNone, width: { size: 50, type: WidthType.PERCENTAGE }, children: [
                    p([bold('kasaleve', { size: 48, color: '2A2A2A' })], AlignmentType.LEFT, { after: 0 }),
                    p([normal('projeto  •  conforto', { size: 18, color: MUTED })], AlignmentType.LEFT, { after: 0 }),
                  ]
                }),
                new TableCell({
                  borders: bNone, width: { size: 50, type: WidthType.PERCENTAGE }, verticalAlign: 'top', children: [
                    p([bold(DADOS_EMPRESA.razaoSocial, { size: 14 })], AlignmentType.RIGHT, { after: 0 }),
                    p([normal(DADOS_EMPRESA.endereco, { size: 14, color: MUTED })], AlignmentType.RIGHT, { after: 0 }),
                    p([normal(DADOS_EMPRESA.site, { size: 14, color: BLUE })], AlignmentType.RIGHT, { after: 0 }),
                    p([normal(DADOS_EMPRESA.telefone, { size: 14, color: MUTED })], AlignmentType.RIGHT, { after: 0 }),
                  ]
                }),
              ]
            })]
          }),
          p([]),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [new TableRow({
              children: [
                new TableCell({
                  borders: bNone, width: { size: 50, type: WidthType.PERCENTAGE }, children: [
                    p([bold('ORÇAMENTO', { size: 38, color: RED })], AlignmentType.LEFT),
                  ]
                }),
                new TableCell({
                  borders: bNone, width: { size: 50, type: WidthType.PERCENTAGE }, children: [
                    p([bold('Enviado em: ', { size: 18 }), bold(dataEmissao, { size: 18 })], AlignmentType.RIGHT),
                  ]
                }),
              ]
            })]
          }),
          p([]),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cFull('CLIENTE:', dadosCliente.nome, true)] }),
              new TableRow({ children: [cFull('ENDEREÇO:', `${dadosCliente.endereco || ''} ${dadosCliente.numero || ''}`, false)] }),
              row2('CIDADE:', `${dadosCliente.cidade || ''} ${dadosCliente.estado ? '- ' + dadosCliente.estado : ''}`, 'CEP:', dadosCliente.cep, true),
              row2('CNPJ/CPF:', dadosCliente.cpf, 'IE/RG:', dadosCliente.ie, false),
              row2('CONTATO:', dadosCliente.telefone, 'VENDEDORA:', dadosCliente.vendedora, true),
            ]
          }),
          p([]),
          // ← Tabela de itens SEM coluna de desconto
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  hCell('Img', AlignmentType.CENTER, 10),
                  hCell('ITEM', AlignmentType.LEFT, 17),
                  hCell('DESCRIÇÃO', AlignmentType.LEFT, 38),
                  hCell('QTD', AlignmentType.CENTER, 10),
                  hCell('VALOR UNIT.', AlignmentType.RIGHT, 12),
                  hCell('VALOR TOTAL', AlignmentType.RIGHT, 13),
                ]
              }),
              ...itemRows,
            ]
          }),
          p([]),

          // Desconto global (visível no DOCX)
          ...(descontoPerc > 0 ? [
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [new TableRow({
                children: [
                  new TableCell({
                    borders: bNone, width: { size: 65, type: WidthType.PERCENTAGE }, children: [
                      p([bold('DESCONTO', { size: 20, color: RED })]),
                    ]
                  }),
                  new TableCell({
                    borders: bNone, width: { size: 35, type: WidthType.PERCENTAGE }, children: [
                      p([normal(`- ${fmtBRL(valorDesconto)}`, { size: 20, color: RED })], AlignmentType.RIGHT),
                    ]
                  }),
                ]
              })]
            }),
          ] : []),

          // Totais
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ borders: bNone, width: { size: 65, type: WidthType.PERCENTAGE }, children: [p([bold('FRETE:', { size: 20 })])] }),
                  new TableCell({ borders: bNone, width: { size: 35, type: WidthType.PERCENTAGE }, children: [p([normal(freteTexto, { size: 20 })], AlignmentType.RIGHT)] }),
                ]
              }),
              new TableRow({
                children: [
                  new TableCell({ borders: bNone, width: { size: 65, type: WidthType.PERCENTAGE }, children: [p([bold('VALOR PRODUTOS + FRETE:', { size: 22 })])] }),
                  new TableCell({ borders: bNone, width: { size: 35, type: WidthType.PERCENTAGE }, children: [p([bold(fmtBRL(totalGeral), { size: 22 })], AlignmentType.RIGHT)] }),
                ]
              }),
            ]
          }),
          p([]),

          // Termos
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [tTitle('TERMOS E CONDIÇÕES GERAIS')] }),
              new TableRow({ children: [tLabel('Validade'), tValue('Orçamento válido por 5 dias úteis após o envio.')] }),
              ...TERMOS_PADRAO.map(t => new TableRow({ children: [tLabel(t.titulo), tValue(t.texto)] })),
            ]
          }),
          p([]),

          ...(observacoes ? [
            p([bold('OBSERVAÇÕES ESPECÍFICAS:', { size: 18 })]),
            p([normal(observacoes, { size: 18 })]),
            p([]),
          ] : []),

          p([]),
          p([bold('_________________________________________', { size: 18 })], AlignmentType.CENTER),
          p([bold('Assinatura / Kasaleve', { size: 18, color: MUTED })], AlignmentType.CENTER),
        ]
      }]
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `Orcamento_${numero}.docx`; a.click();
    URL.revokeObjectURL(url);
  };

  // ────────────────────────────────────────────
  //  RENDER
  // ────────────────────────────────────────────
  return (
    <div className="orc-bg">
      <div className="orc-paper">
        <fieldset disabled={somenteLeitura || !!idGravado || salvando} style={{ border: 0, padding: 0, minWidth: 0 }}>
        <button className="orc-back-link" onClick={onVoltar}>← Voltar</button>

        {/* CABEÇALHO */}
        <div className="orc-header">
          <div className="orc-logo">
            <img src="/Imagens/LogoKasaLevePreto.png" alt="Kasaleve" className="orc-logoDoc" />
            <div className="orc-logo__underline"></div>
          </div>
          <div className="orc-empresa-info">
            <p>{DADOS_EMPRESA.razaoSocial}</p>
            <p>{DADOS_EMPRESA.endereco}</p>
            <p><a href={`https://${DADOS_EMPRESA.site}`} className="orc-empresa-info__link" target="_blank" rel="noreferrer">{DADOS_EMPRESA.site}</a></p>
            <p>{DADOS_EMPRESA.telefone}</p>
          </div>
        </div>

        <div className="orc-titulo-row">
          <span className="orc-titulo-orcamento">ORÇAMENTO</span>
          <span className="orc-enviado-em">Enviado em: <strong>{dataEmissao}</strong></span>
        </div>

        {/* PERFIL DE PREÇO */}
        <div className="orc-perfil-section">
          <span className="orc-perfil-label">Tabela de preço:</span>
          <div className="orc-perfil-btns">
            {PERFIS_PRECO.map(pf => (
              <button
                key={pf.id}
                onClick={() => trocarPerfil(pf.id)}
                className={`orc-perfil-btn${perfilId === pf.id ? ' orc-perfil-btn--ativo' : ''}`}
              >
                {pf.label}
                {pf.id === 'lojista' && <span className="orc-perfil-badge">ESPECIAL</span>}
              </button>
            ))}
          </div>
          {perfilId === 'lojista' && <span className="orc-perfil-hint">✓ Preços exclusivos para lojistas aplicados</span>}
        </div>

        {/* CLIENTE */}
        <section className="orc-cliente-bloco orc-cliente-edicao" aria-labelledby="orc-cliente-titulo">
          <h2 id="orc-cliente-titulo" className="orc-form-title">Dados do cliente</h2>
          <p className="orc-section__hint">O orçamento usa os dados cadastrados do cliente.</p>
          {clienteId != null && (
            <div className="orc-select-cliente">
              <div className="orc-field">
                <label htmlFor="orc-cliente-cadastrado">Cliente cadastrado</label>
                <select id="orc-cliente-cadastrado" className="orc-input" value={clienteId} onChange={trocarCliente} disabled={editarSalvo}>
                  {!clientes.some(c => c.id === clienteId) && <option value={clienteId}>{dadosCliente.nome}</option>}
                  {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
            </div>
          )}
          <div className="orc-cliente-grid">
            {CAMPOS_CLIENTE_ORCAMENTO.map(({ nome, label, tipo, maxLength, larguraTotal }) => (
              <div key={nome} className={larguraTotal ? 'orc-field w-full' : 'orc-field'}>
                <label htmlFor={`orc-cliente-${nome}`}>{label}</label>
                <input
                  id={`orc-cliente-${nome}`}
                  className="orc-input"
                  type={tipo || 'text'}
                  maxLength={maxLength}
                  value={dadosCliente[nome] ?? ''}
                  readOnly
                />
              </div>
            ))}
          </div>
        </section>

        {/* TABELA DE ITENS */}
        <div className="orc-section">
          <table className="orc-table">
            <thead>
              <tr>
                <th className="center col-img">Img</th>
                <th className="col-item">Item</th>
                <th className="col-desc">Descrição</th>
                <th className="center col-qtd">Qtd</th>
                {/* ← NOVO: Coluna de desconto individual */}
                <th className="center col-desc-item">Desc.</th>
                <th className="right col-unit">Valor Unit.</th>
                <th className="right col-total">Total</th>
                <th className="center col-del"></th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item, idx) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  unitario={getUnitario(item)}
                  onAbrirModal={abrirModalPara}
                  onUpdateItem={updateItem}
                  onRemoveItem={removeItem}
                  isLast={idx === itens.length - 1}
                />
              ))}
            </tbody>
          </table>
          <button className="orc-btn-add" onClick={addItem}>+ Adicionar item</button>
        </div>

               {/* ═══ RESUMO DE VALORES ═══ */}
        <div className="orc-resumo">
          <div className="orc-resumo__header">Resumo de Valores</div>

          {/* Subtotal */}
          <div className="orc-resumo__row orc-resumo__row--alt">
            <span className="orc-resumo__label">Subtotal Produtos</span>
            <span className="orc-resumo__valor">{fmtBRL(totalProdutos)}</span>
          </div>

          {/* Desconto global */}
          <div className="orc-resumo__row">
            <span className="orc-resumo__label">
              Desconto
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={descontoPerc || ''}
                onChange={e => setDescontoPerc(Math.min(100, Math.max(0, Number(e.target.value))))}
                placeholder="0"
                className="orc-resumo__desc-input"
              />
              <span className="orc-resumo__desc-pct">%</span>
            </span>
            <span className="orc-resumo__desc-valor">
              {descontoPerc > 0 ? `- ${fmtBRL(valorDesconto)}` : '—'}
            </span>
          </div>

          {/* Frete */}
          <div className="orc-resumo__row orc-resumo__row--alt">
            <span className="orc-resumo__label">Frete</span>
            {editarSalvo ? (
              <input className="orc-resumo__desc-input" aria-label="Valor do frete" type="number" min="0" step="0.01"
                value={freteEdicao} onChange={e => setFreteEdicao(e.target.value)} />
            ) : semFrete ? (
              <span className="orc-resumo__frete-isenso">ISENTO</span>
            ) : (
              <span className="orc-resumo__valor">{fmtBRL(valorFrete)}</span>
            )}
          </div>

          {/* Total Geral */}
          <div className="orc-resumo__row orc-resumo__row--total">
            <span className="orc-resumo__label">Total Geral</span>
            <span className="orc-resumo__valor">{fmtBRL(totalGeral)}</span>
          </div>

          <div className="orc-resumo__validade">Orçamento válido por 5 dias úteis após o envio.</div>
        </div>

        {/* OBSERVAÇÕES */}
        <div className="orc-field" style={{ marginTop: 16 }}>
          <label>Observações (opcional)</label>
          <textarea className="orc-input" rows={3} value={observacoes} onChange={e => setObs(e.target.value)} placeholder="Observações adicionais para este orçamento..." />
        </div>

        {/* TERMOS */}
        <div className="orc-termos-box" style={{ marginTop: 20 }}>
          <div className="orc-termos-box__titulo">Termos e Condições Gerais</div>
          <div className="orc-termos-box__linha">
            <span>Validade</span>
            <span>Orçamento válido por 5 dias úteis após o envio.</span>
          </div>
          {TERMOS_PADRAO.map((t, i) => (
            <div key={i} className="orc-termos-box__linha">
              <span>{t.titulo}</span>
              <span>{t.texto}</span>
            </div>
          ))}
        </div>

        {/* ASSINATURA */}
        <div className="orc-assinatura-box">
          <div className="orc-assinatura-line">Assinatura / Kasaleve</div>
        </div>

        </fieldset>
        {somenteLeitura
          ? <button className="orc-btn-export" onClick={handleExportar}>EXPORTAR ORÇAMENTO (PDF / DOCX)</button>
          : <button className="orc-btn-export" disabled={salvando} onClick={salvar}>{salvando ? 'Aguarde…' : idGravado ? 'Reabrir orçamento salvo' : editarSalvo ? 'Salvar alterações' : 'Salvar orçamento'}</button>}
        {erro && <p role="alert">{erro}</p>}
        {salvo && <button className="orc-back-link" onClick={onVoltar}>← Voltar aos orçamentos</button>}
      </div>

      {/* MODAL */}
      <ModalSeletorProduto
        aberto={!!editandoItemId}
        onFechar={() => setEditandoItemId(null)}
        onSelecionar={selecionarProdutoParaItem}
        itemInicial={itemEditando}
        listaProdutos={listaAtual}
      />
    </div>
  );
}

// ════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL (roteamento interno)
// ════════════════════════════════════════════════════════
export default function Orcamento() {
  const { loggedin, carregandoSessao } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [etapa, setEtapa] = useState('gate');
  const [clienteInicial, setClienteInicial] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [buscaCliente, setBuscaCliente] = useState('');
  const [produtos, setProdutos] = useState([]);
  const [salvo, setSalvo] = useState(null);
  const [editarSalvo, setEditarSalvo] = useState(false);
  const [lista, setLista] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erro, setErro] = useState('');

  function abrirSalvo(orcamento, editar = false) {
    const podeEditar = editar && orcamento.status === 'Em aberto';
    setEditarSalvo(podeEditar);
    setSalvo(orcamento);
    setClienteInicial(orcamento.cliente);
    setEtapa('principal');
    window.history.replaceState(window.history.state, '', `?id=${orcamento.orcamentoId}${podeEditar ? '&modo=editar' : ''}`);
  }

  useEffect(() => {
    if (!loggedin) return;
    api.get('/api/clientes').then(lista => setClientes(lista.map(clienteOrcamento))).catch(err => setErro(err.message));
    consultarCatalogo().then(setProdutos).catch(err => setErro(err.message));
    const parametros = new URLSearchParams(window.location.search);
    const id = parametros.get('id');
    if (/^\d+$/.test(id || '')) {
      consultarOrcamento(id).then(o => abrirSalvo(o, parametros.get('modo') === 'editar')).catch(err => setErro(err.message));
    }
  }, [loggedin]);

  useEffect(() => {
    if (!loggedin || etapa !== 'gate') return;
    let ativo = true;
    setCarregandoLista(true);
    api.listAll('/api/orcamentos')
      .then(registros => { if (ativo) setLista(registros); })
      .catch(err => { if (ativo) setErro(err.message); })
      .finally(() => { if (ativo) setCarregandoLista(false); });
    return () => { ativo = false; };
  }, [etapa, loggedin]);

  if (carregandoSessao) return null;
  if (!loggedin) return <div className="orc-bg"><Link to="/Login">Entre para criar ou abrir um orçamento.</Link></div>;

  function voltar() {
    if (location.state?.voltarCliente) {
      navigate('/DetalheCliente');
      return;
    }
    setSalvo(null);
    setEditarSalvo(false);
    setEtapa('gate');
    window.history.replaceState(null, '', window.location.pathname);
  }

  function iniciarOrcamento(cliente) {
    setClienteInicial(cliente);
    setClientes(prev => [...prev.filter(c => c.id !== cliente.id), cliente]);
    setEtapa('principal');
  }

  if (etapa === 'gate') {
    return (
      <EtapaClienteExiste
        onSim={() => {
          setBuscaCliente('');
          setEtapa('selecionar');
        }}
        onNao={() => setEtapa('novo')}
        lista={lista}
        carregandoLista={carregandoLista}
        erro={erro}
        onAbrir={id => consultarOrcamento(id).then(abrirSalvo).catch(err => setErro(err.message))}
      />
    );
  }

  if (etapa === 'selecionar') {
    const normalizar = texto => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const termo = normalizar(buscaCliente);
    const digitos = /^[\d\s()./+-]+$/.test(termo) ? termo.replace(/\D/g, '') : '';
    const clientesFiltrados = clientes.filter(c =>
      normalizar(c.nome).includes(termo) ||
      (digitos && [c.cpf, c.telefone].some(valor => String(valor ?? '').replace(/\D/g, '').includes(digitos)))
    );

    return (
      <div className="orc-bg">
        <div className="orc-paper orc-paper--narrow">
          <button className="orc-back-link" onClick={() => setEtapa('gate')}>← Voltar</button>
          <h2 className="orc-form-title">Selecionar Cliente</h2>
          <p className="orc-section__hint">Escolha um cliente cadastrado para o orçamento.</p>
          <div className="orc-field orc-busca-cliente">
            <label htmlFor="orc-busca-cliente">Pesquisar cliente</label>
            <input
              id="orc-busca-cliente"
              className="orc-input"
              type="search"
              placeholder="Nome, CPF/CNPJ ou telefone"
              value={buscaCliente}
              onChange={event => setBuscaCliente(event.target.value)}
            />
          </div>
          {!clientesFiltrados.length && termo && <p role="status">Nenhum cliente encontrado.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {clientesFiltrados.map(c => (
              <button
                key={c.id}
                onClick={() => iniciarOrcamento(c)}
                style={{
                  padding: '12px 16px', border: '1px solid var(--border)', borderRadius: 6,
                  background: 'var(--brand-light)', cursor: 'pointer', textAlign: 'left',
                  fontFamily: 'var(--font)', fontSize: 13, transition: 'border-color .15s',
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
              >
                <strong>{c.nome}</strong>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  {c.cidade}/{c.estado} — {c.telefone}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (etapa === 'novo') {
    return (
      <EtapaNovoCliente
        onContinuar={iniciarOrcamento}
        onVoltar={() => setEtapa('gate')}
      />
    );
  }

  return (
    <TelaOrcamento
      key={`${salvo?.orcamentoId || 'novo'}-${editarSalvo}`}
      clienteInicial={clienteInicial}
      clientes={clientes}
      produtos={produtos}
      salvo={salvo}
      editarSalvo={editarSalvo}
      abrirSalvo={abrirSalvo}
      onVoltar={voltar}
    />
  );
}
