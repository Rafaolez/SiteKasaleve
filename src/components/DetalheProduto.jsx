import { useEffect, useRef, useState } from 'react';
import { api, imagemProdutoUrl } from '../services/api';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const tiposVariacao = {
    tampo: { nome: 'Tampo', pergunta: 'Qual é o tipo de tampo?', exemplo: 'Ex.: Madeira' },
    medida: { nome: 'Medida', pergunta: 'Qual é a medida?', exemplo: 'Ex.: 160 × 90 cm' },
    tipoPe: { nome: 'Pé', pergunta: 'Qual é o tipo de pé?', exemplo: 'Ex.: Pé central de alumínio' },
};

function escolherFoto(event) {
    const arquivo = event.target.files[0];
    event.target.value = '';
    if (arquivo && (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type) ||
        !arquivo.size || arquivo.size > 5 * 1024 * 1024)) {
        throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
    }
    return arquivo;
}

function FotoVariacao({ arquivo }) {
    const [previa, setPrevia] = useState('');
    useEffect(() => {
        if (!arquivo) {
            setPrevia('');
            return;
        }
        const url = URL.createObjectURL(arquivo);
        setPrevia(url);
        return () => URL.revokeObjectURL(url);
    }, [arquivo]);
    return arquivo && previa ? <img src={previa} alt="Prévia da foto da variação" className="cpro-variacao-preview" /> : null;
}

export default function DetalheProduto({ produto, onImagemAlterada }) {
    const [foto, setFoto] = useState(produto.image);
    const [variacoes, setVariacoes] = useState([]);
    const [estadoLista, setEstadoLista] = useState('carregando');
    const [erroFoto, setErroFoto] = useState('');
    const [erroVariacao, setErroVariacao] = useState('');
    const [salvandoFoto, setSalvandoFoto] = useState(false);
    const [salvandoVariacao, setSalvandoVariacao] = useState(false);
    const [mensagem, setMensagem] = useState('');
    const [arquivoVariacao, setArquivoVariacao] = useState(null);
    const [mostrarFormulario, setMostrarFormulario] = useState(false);
    const [atributos, setAtributos] = useState({});
    const [coresAluminio, setCoresAluminio] = useState([]);
    const [estadoCores, setEstadoCores] = useState('carregando');
    const [corAluminio, setCorAluminio] = useState('');
    const [editando, setEditando] = useState(null);
    const [excluindo, setExcluindo] = useState(null);
    const tituloFormulario = useRef(null);
    const tiposDisponiveis = Object.entries(tiposVariacao).filter(([tipo]) => !(tipo in atributos));

    function fecharFormulario() {
        setArquivoVariacao(null);
        setAtributos({});
        setCorAluminio('');
        setEditando(null);
        setMostrarFormulario(false);
    }

    useEffect(() => {
        if (mostrarFormulario) tituloFormulario.current?.focus();
    }, [mostrarFormulario, editando]);

    function abrirFormulario(variacao = null) {
        setErroVariacao('');
        setMensagem('');
        setEditando(variacao);
        setCorAluminio(String(variacao?.aluminioCorId ?? ''));
        setArquivoVariacao(null);
        setAtributos(Object.fromEntries(Object.keys(tiposVariacao)
            .filter(tipo => variacao?.[tipo])
            .map(tipo => [tipo, variacao[tipo]])));
        setMostrarFormulario(true);
    }

    async function excluirVariacao(variacao) {
        if (!window.confirm(`Excluir a variação “${variacao.nomeOpcao || variacao.sku}” do catálogo?`)) return;
        const id = variacao.produtoVariacaoId;
        setExcluindo(id);
        setErroVariacao('');
        setMensagem('');
        try {
            await api.delete(`/api/variacoes/${id}`);
            setVariacoes(lista => lista.filter(v => v.produtoVariacaoId !== id));
            if (editando?.produtoVariacaoId === id) fecharFormulario();
            setMensagem('Variação excluída do catálogo.');
        } catch (erro) {
            setErroVariacao(erro.message);
        } finally {
            setExcluindo(null);
        }
    }

    useEffect(() => {
        let ativo = true;
        api.listAll(`/api/variacoes?produtoId=${produto.id}`)
            .then(lista => {
                if (!ativo) return;
                setVariacoes(lista);
                setEstadoLista('pronto');
            })
            .catch(() => { if (ativo) setEstadoLista('erro'); });
        api.get('/api/cores-aluminio')
            .then(cores => {
                if (!ativo) return;
                setCoresAluminio(cores);
                setEstadoCores('pronto');
            })
            .catch(() => { if (ativo) setEstadoCores('erro'); });
        return () => { ativo = false; };
    }, [produto.id]);

    async function trocarFoto(event) {
        setErroFoto('');
        setMensagem('');
        try {
            const arquivo = escolherFoto(event);
            if (!arquivo) return;
            setSalvandoFoto(true);
            const form = new FormData();
            form.append('imagem', arquivo);
            const { img } = await api.putForm(`/api/produtos/${produto.id}/imagem`, form);
            setFoto(imagemProdutoUrl(img));
            onImagemAlterada(img);
            setMensagem('Foto do produto atualizada.');
        } catch (erro) {
            setErroFoto(erro.message);
        } finally {
            setSalvandoFoto(false);
        }
    }

    async function salvarVariacao(event) {
        event.preventDefault();
        const valores = new FormData(event.currentTarget);
        const detalhes = Object.fromEntries(Object.keys(tiposVariacao)
            .map(tipo => [tipo, atributos[tipo]?.trim() || null]));
        const valoresPreenchidos = Object.values(detalhes).filter(Boolean);
        const aluminioCorId = corAluminio ? Number(corAluminio) : null;
        const mesmaCor = aluminioCorId === (editando?.aluminioCorId ?? null);
        const corNome = coresAluminio.find(cor => cor.id === aluminioCorId)?.nome;
        setErroVariacao('');
        setMensagem('');
        const podeManterSemAtributos = editando && !Object.keys(tiposVariacao).some(tipo => editando[tipo]);
        if ((!valoresPreenchidos.length && !aluminioCorId && !podeManterSemAtributos) ||
            valoresPreenchidos.length !== Object.keys(atributos).length) {
            setErroVariacao('Escolha uma cor de alumínio ou adicione e preencha uma característica.');
            return;
        }
        const dados = {
            nomeOpcao: ([...new Set([...valoresPreenchidos, corNome].filter(Boolean))].join(' · ') ||
                editando?.nomeOpcao || editando?.sku).slice(0, 120),
            ...detalhes,
            ...(!mesmaCor && { aluminioCorId, ...(editando && { atualizarCorAluminio: true }) }),
            valorLogista: Number(String(valores.get('valorLogista')).replace(',', '.')),
            valorFinal: Number(String(valores.get('valorFinal')).replace(',', '.')),
        };
        if (![dados.valorLogista, dados.valorFinal].every(valor => Number.isFinite(valor) && valor >= 0.01 && valor <= 999999999.99)) {
            setErroVariacao('Informe um valor lojista e um valor de cliente final maiores que zero.');
            return;
        }
        setSalvandoVariacao(true);
        try {
            const id = editando?.produtoVariacaoId;
            const rota = editando ? `/api/variacoes/${id}` : '/api/variacoes';
            const cadastro = editando ? dados : { ...dados, produtoId: produto.id };
            let salva;
            if (arquivoVariacao) {
                const envio = new FormData();
                envio.append('variacao', JSON.stringify(cadastro));
                envio.append('imagem', arquivoVariacao);
                const enviar = editando ? api.putForm : api.postForm;
                salva = await enviar(`${rota}/com-imagem`, envio);
            } else {
                const enviar = editando ? api.put : api.post;
                salva = await enviar(rota, cadastro);
            }
            setVariacoes(lista => editando
                ? lista.map(v => v.produtoVariacaoId === id ? { ...v, ...salva } : v)
                : [...lista, salva]);
            fecharFormulario();
            setMensagem(editando ? 'Variação atualizada.' : 'Variação adicionada.');
        } catch (erro) {
            setErroVariacao(erro.message);
        } finally {
            setSalvandoVariacao(false);
        }
    }

    return (
        <>
            <section className="cpro-product-detail" aria-labelledby="produto-detalhe-titulo">
                <div className="cpro-foto-produto">
                    {foto ? <img src={foto} alt={produto.title} /> : <p className="cpro-foto-vazia">Produto sem foto</p>}
                    <label className="cpro-escolher-foto">
                        <span>{salvandoFoto ? 'Salvando foto…' : foto ? 'Trocar foto do computador' : 'Escolher foto do computador'}</span>
                        <input aria-label={foto ? 'Trocar foto do computador' : 'Escolher foto do computador'}
                            type="file" accept="image/jpeg,image/png,image/webp" disabled={salvandoFoto} onChange={trocarFoto} />
                    </label>
                    {erroFoto && <p role="alert">{erroFoto}</p>}
                </div>
                <div>
                    <h1 id="produto-detalhe-titulo">{produto.title}</h1>
                    {produto.description && <p>{produto.description}</p>}
                    <dl>
                        <div><dt>SKU</dt><dd>{produto.sku || '—'}</dd></div>
                        <div><dt>Categoria</dt><dd>{produto.category}</dd></div>
                        <div><dt>Cliente final</dt><dd>{moeda.format(produto.price)}</dd></div>
                        <div><dt>Lojista</dt><dd>{moeda.format(produto.valorLogista)}</dd></div>
                    </dl>
                </div>
            </section>
            <section className="cpro-variacoes" aria-labelledby="cpro-variacoes-titulo">
                <header>
                    <h2 id="cpro-variacoes-titulo">Variações e fotos</h2>
                    {!mostrarFormulario && <button type="button" className="btn-primary" disabled={estadoLista === 'carregando'}
                        onClick={() => abrirFormulario()}>Adicionar variação</button>}
                </header>
                {mensagem && <p role="status">{mensagem}</p>}
                {estadoLista === 'carregando' && <p role="status">Carregando variações…</p>}
                {estadoLista === 'erro' && <p role="alert">Não foi possível carregar as variações.</p>}
                {erroVariacao && !mostrarFormulario && <p role="alert">{erroVariacao}</p>}
                {estadoLista === 'pronto' && !variacoes.length && !mostrarFormulario && <p>Nenhuma variação cadastrada.</p>}
                {variacoes.length > 0 && (
                    <ul>
                        {variacoes.map(v => (
                            <li key={v.produtoVariacaoId}>
                                <details className="cpro-variacao-card">
                                    <summary>
                                        <span className="cpro-variacao-seta" aria-hidden="true">›</span>
                                        {v.img && <img className="cpro-variacao-miniatura" src={imagemProdutoUrl(v.img)} alt="" />}
                                        <strong>{v.nomeOpcao || (v.sku === `PADRAO-CARRINHO-${produto.id}` ? 'Padrão' : v.sku)}</strong>
                                        <span className="cpro-variacao-preco-resumo">{moeda.format(v.valorFinal ?? produto.price)}</span>
                                    </summary>
                                    <div className="cpro-variacao-corpo">
                                        <dl className="cpro-variacao-dados">
                                            {Object.entries(tiposVariacao).map(([campo, tipo]) => v[campo] && (
                                                <div key={campo}><dt>{tipo.nome}</dt><dd>{v[campo]}</dd></div>
                                            ))}
                                            {v.aluminioCorId && <div><dt>Cor do alumínio</dt><dd>
                                                {coresAluminio.find(cor => cor.id === v.aluminioCorId)?.nome || 'Vinculada'}
                                            </dd></div>}
                                            <div><dt>Lojista</dt><dd>{moeda.format(v.valorLogista ?? produto.valorLogista)}</dd></div>
                                            <div><dt>Cliente final</dt><dd>{moeda.format(v.valorFinal ?? produto.price)}</dd></div>
                                        </dl>
                                        {v.img && <img className="cpro-variacao-preview" src={imagemProdutoUrl(v.img)} alt={v.nomeOpcao ? `Foto da variação ${v.nomeOpcao}` : 'Foto da variação'} />}
                                        <div className="cpro-variacao-acoes">
                                            <button type="button" className="btn-action btn-action--edit" disabled={salvandoVariacao || excluindo !== null}
                                                onClick={() => abrirFormulario(v)}>Editar variação</button>
                                            <button type="button" className="btn-action btn-action--delete" disabled={salvandoVariacao || excluindo !== null}
                                                onClick={() => excluirVariacao(v)}>{excluindo === v.produtoVariacaoId ? 'Excluindo…' : 'Excluir variação'}</button>
                                        </div>
                                    </div>
                                </details>
                            </li>
                        ))}
                    </ul>
                )}
                {mostrarFormulario && (
                    <form key={editando?.produtoVariacaoId ?? 'nova'} className="cpro-variacao-form" onSubmit={salvarVariacao} aria-labelledby="nova-variacao-titulo">
                        <h3 id="nova-variacao-titulo" ref={tituloFormulario} tabIndex={-1}>{editando ? 'Editar variação' : 'Nova variação'}</h3>
                        <div className="cpro-variacao-campos">
                            <label>Cor do alumínio
                                <select className="cc-input cc-select" value={corAluminio}
                                    onChange={event => setCorAluminio(event.target.value)}
                                    disabled={salvandoVariacao || estadoCores !== 'pronto'}>
                                    <option value="">Sem cor de alumínio</option>
                                    {coresAluminio.map(cor => <option key={cor.id} value={cor.id}>{cor.nome}</option>)}
                                </select>
                                {estadoCores === 'carregando' && <small>Carregando cores…</small>}
                                {estadoCores === 'erro' && <small role="alert">Não foi possível carregar as cores de alumínio.</small>}
                            </label>
                            {tiposDisponiveis.length > 0 && <label>Adicionar tipo de variação
                                <select className="cc-input cc-select" value="" disabled={salvandoVariacao}
                                    onChange={event => {
                                        const tipo = event.target.value;
                                        if (!tipo) return;
                                        setAtributos(atuais => ({ ...atuais, [tipo]: '' }));
                                        setErroVariacao('');
                                    }}>
                                    <option value="">Selecione um tipo</option>
                                    {tiposDisponiveis.map(([campo, tipo]) => <option key={campo} value={campo}>{tipo.nome}</option>)}
                                </select>
                            </label>}
                            {Object.entries(atributos).map(([tipo, valor]) => (
                                <div className="cpro-variacao-atributo" key={tipo}>
                                    <label>{tiposVariacao[tipo].pergunta}
                                        <input className="cc-input" maxLength={120} placeholder={tiposVariacao[tipo].exemplo}
                                            value={valor} required disabled={salvandoVariacao}
                                            onChange={event => {
                                                const novoValor = event.target.value;
                                                setAtributos(atuais => ({ ...atuais, [tipo]: novoValor }));
                                            }} />
                                    </label>
                                    <button type="button" className="btn-action" disabled={salvandoVariacao} onClick={() => {
                                        setAtributos(atuais => Object.fromEntries(Object.entries(atuais).filter(([campo]) => campo !== tipo)));
                                    }}>Remover {tiposVariacao[tipo].nome.toLowerCase()}</button>
                                </div>
                            ))}
                        </div>
                        <div className="cpro-variacao-campos">
                            <label>Valor lojista (R$)<input className="cc-input" name="valorLogista" inputMode="decimal" placeholder="0,00" pattern="[0-9]+([,.][0-9]{1,2})?"
                                defaultValue={editando ? editando.valorLogista ?? produto.valorLogista : ''} required /></label>
                            <label>Valor cliente final (R$)<input className="cc-input" name="valorFinal" inputMode="decimal" placeholder="0,00" pattern="[0-9]+([,.][0-9]{1,2})?"
                                defaultValue={editando ? editando.valorFinal ?? produto.price : ''} required /></label>
                        </div>
                        <div className="cpro-variacao-fotos">
                            <label className="cpro-escolher-foto cpro-variacao-upload">
                                <span aria-hidden="true">＋</span><span>Escolher foto da variação (opcional)</span>
                                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={salvandoVariacao}
                                    onChange={event => {
                                        setErroVariacao('');
                                        try { setArquivoVariacao(escolherFoto(event) ?? arquivoVariacao); }
                                        catch (erro) { setErroVariacao(erro.message); }
                                    }} />
                            </label>
                            {arquivoVariacao ? <FotoVariacao arquivo={arquivoVariacao} /> : editando?.img &&
                                <img src={imagemProdutoUrl(editando.img)} alt="Foto atual da variação" className="cpro-variacao-preview" />}
                        </div>
                        {arquivoVariacao && <button type="button" className="btn-action" disabled={salvandoVariacao} onClick={() => setArquivoVariacao(null)}>Remover foto da variação</button>}
                        {erroVariacao && <p role="alert">{erroVariacao}</p>}
                        <div className="cpro-variacao-acoes">
                            <button type="button" className="btn-action" disabled={salvandoVariacao}
                                onClick={fecharFormulario}>Cancelar</button>
                            <button type="submit" className="btn-primary" disabled={salvandoVariacao || excluindo !== null}>
                                {salvandoVariacao ? 'Salvando…' : editando ? 'Salvar alterações' : 'Salvar variação'}
                            </button>
                        </div>
                    </form>
                )}
            </section>
        </>
    );
}
