import { useEffect, useRef, useState } from "react";
import { api, imagemProdutoUrl } from '../services/api';
import "../css/CadastroDeCliente.css"; // Reaproveitando o mesmo CSS

function imagemAceita(endereco) {
  if (endereco.length > 500 || /[\s\\]/.test(endereco)) return false;
  if (endereco.startsWith('/Imagens/')) return endereco.length > '/Imagens/'.length;
  if (!/^https:\/\//i.test(endereco)) return false;
  try {
    return Boolean(new URL(endereco).hostname);
  } catch {
    return false;
  }
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function dadosIniciais(produto) {
  return {
    nome: produto?.nome ?? '',
    descricao: produto?.descricao ?? '',
    img: produto?.img ?? '',
    categoriaId: String(produto?.categoriaId ?? ''),
    aluminioCorId: String(produto?.aluminioCorId ?? ''),
    sku: produto?.sku ?? '',
    precoVenda: produto ? moeda.format(produto.valorFinal ?? 0) : '',
    precoLojista: produto ? moeda.format(produto.valorLogista ?? 0) : '',
    ativo: String(produto?.ativo ?? true),
  };
}

function CadastroDeProduto({ onVoltar, produtoInicial }) {
  const editando = Boolean(produtoInicial);
  const [formData, setFormData] = useState(() => dadosIniciais(produtoInicial));

  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "" });
  const [loadingSave, setLoadingSave] = useState(false);
  const [imagemIndisponivel, setImagemIndisponivel] = useState(false);
  const [arquivoImagem, setArquivoImagem] = useState(null);
  const [previaArquivo, setPreviaArquivo] = useState('');
  const [erroArquivo, setErroArquivo] = useState('');
  const campoArquivo = useRef(null);
  const imagem = formData.img.trim();
  const imagemValida = imagem === produtoInicial?.img || imagemAceita(imagem);
  const previaImagem = arquivoImagem ? previaArquivo : imagemValida ? imagemProdutoUrl(imagem) : '';

  useEffect(() => {
    if (!arquivoImagem) {
      setPreviaArquivo('');
      return;
    }
    const url = URL.createObjectURL(arquivoImagem);
    setPreviaArquivo(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivoImagem]);

  const [categorias, setCategorias] = useState([]);
  const [cores, setCores] = useState(null);
  useEffect(() => {
    api.get('/api/categorias').then(setCategorias)
      .catch(err => setToast({ show: true, message: err.message, type: 'error' }));
    api.get('/api/cores-aluminio').then(setCores)
      .catch(err => setToast({ show: true, message: err.message, type: 'error' }));
  }, []);

  // Máscara para moeda brasileira
  function applyCurrencyMask(value) {
    const digits = value.replace(/\D/g, "");
    const numberValue = parseFloat(digits) / 100;
    if (isNaN(numberValue)) return "";
    return numberValue.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function handleChange(e) {
    const { name, value } = e.target;
    let masked = value;

    if (["precoVenda", "precoLojista"].includes(name)) {
      masked = applyCurrencyMask(value);
    }

    setFormData((prev) => ({ ...prev, [name]: masked }));
    if (name === "img") setImagemIndisponivel(false);
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  }

  function validate() {
    const e = {};
    if (!formData.nome.trim()) e.nome = "O nome do produto é obrigatório.";
    if ((!editando || formData.sku !== (produtoInicial.sku ?? '')) && !/^[0-9]{4}$/.test(formData.sku)) e.sku = "Informe quatro números.";
    if (!arquivoImagem && imagem && !imagemValida) e.img = "Informe um link HTTPS ou um caminho /Imagens/ de até 500 caracteres.";

    if (formData.precoLojista !== moeda.format(produtoInicial?.valorLogista ?? NaN) &&
        !Number(formData.precoLojista.replace(/\D/g, ''))) e.precoLojista = "Informe o valor lojista.";
    
    // Valida preço de venda (removendo a máscara para validar)
    const precoVendaDigits = formData.precoVenda.replace(/\D/g, "");
    if (formData.precoVenda !== moeda.format(produtoInicial?.valorFinal ?? NaN) &&
        (!precoVendaDigits || parseFloat(precoVendaDigits) <= 0)) {
      e.precoVenda = "O preço de venda é obrigatório.";
    }

    setErrors(e);
    return !erroArquivo && Object.keys(e).length === 0;
  }

  function limparArquivo() {
    setArquivoImagem(null);
    setErroArquivo('');
    setImagemIndisponivel(false);
    if (campoArquivo.current) campoArquivo.current.value = '';
  }

  function selecionarArquivo(event) {
    const arquivo = event.target.files[0];
    if (!arquivo) return;
    setErroArquivo('');
    setImagemIndisponivel(false);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type) || !arquivo.size || arquivo.size > 5 * 1024 * 1024) {
      limparArquivo();
      setErroArquivo('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
      return;
    }
    setArquivoImagem(arquivo);
    setErrors(prev => ({ ...prev, img: '' }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);

    if (validate()) {
      setLoadingSave(true);
      
      // Limpa as máscaras para enviar números reais para a API (C#)
      const payload = {
        nome: formData.nome,
        sku: formData.sku || null,
        descricao: formData.descricao || null,
        img: arquivoImagem ? null : imagem || null,
        categoriaId: formData.categoriaId ? parseInt(formData.categoriaId) : null,
        ...(cores && {
          aluminioCorId: formData.aluminioCorId ? Number(formData.aluminioCorId) : null,
          atualizarCorAluminio: true,
        }),
        valorLogista: Number(formData.precoLojista.replace(/\D/g, "")) / 100,
        valorFinal: parseFloat(formData.precoVenda.replace(/\D/g, "")) / 100,
        ativo: formData.ativo === "true",
        estoqueMinimo: produtoInicial?.estoqueMinimo ?? 0,
        // A data de cadastro e o ID serão gerados pelo Backend (C#)
      };

      try {
        if (editando) {
          await api.put(`/api/produtos/${produtoInicial.id}`, payload);
          onVoltar();
          return;
        }
        if (arquivoImagem) {
          const form = new FormData();
          form.append('produto', JSON.stringify(payload));
          form.append('imagem', arquivoImagem);
          await api.postForm('/api/produtos/com-imagem', form);
        } else {
          await api.post('/api/produtos', payload);
        }
        handleReset();
        showToast("Produto cadastrado com sucesso!", "success");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoadingSave(false);
      }
    } else {
      showToast("Corrija os campos destacados.", "error");
    }
  }

  function handleReset() {
    setFormData(dadosIniciais(produtoInicial));
    limparArquivo();
    setErrors({});
    setSubmitted(false);
  }

  function showToast(message, type) {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "" }), 3500);
  }

  function fieldClass(name) {
    let cls = "form-group";
    if (formData[name]) cls += " form-group--filled";
    if (errors[name] && submitted) cls += " form-group--error";
    return cls;
  }

  return (
    <div className="cadastro-cliente">
      {/* Toast */}
      <div className={`cdcli-toast ${toast.show ? "cdcli-toast--visible" : ""} cdcli-toast--${toast.type}`}>
        <span className="cdcli-toast__icon">{toast.type === "success" ? "✓" : "!"}</span>
        <span className="cdcli-toast__msg">{toast.message}</span>
      </div>

      {/* Header */}
      <div className="cc-header">
        <div>
          <h2 className="cc-header__title">{editando ? 'Editar produto' : 'Novo Produto'}</h2>
          <p className="cc-header__sub">{editando ? produtoInicial.nome : 'Preencha os dados do item para adicioná-lo ao catálogo.'}</p>
        </div>
        <span className={`cc-status ${formData.ativo === "true" ? "cc-status--ativo" : "cc-status--inativo"}`}>
          <span className="cc-status__dot"></span>
          {formData.ativo === "true" ? "Ativo" : "Inativo"}
        </span>
      </div>

      <form className="cc-form" onSubmit={handleSubmit} noValidate>
        {/* Dados do Produto */}
        <fieldset className="cc-section">
          <legend className="cc-section__legend">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>
            Informações do Produto
          </legend>

          <div className="cc-row cc-row--1">
            <div className={fieldClass("nome")}>
              <label className="cc-label">Nome do Produto <span className="cc-req">*</span></label>
              <input type="text" name="nome" value={formData.nome} onChange={handleChange} maxLength={255} className="cc-input" placeholder="Ex: Camiseta Polo" autoFocus />
              {errors.nome && submitted && <span className="cc-err">{errors.nome}</span>}
            </div>
          </div>

          <div className="cc-row cc-row--1">
            <div className={fieldClass("descricao")}>
              <label className="cc-label">Descrição</label>
              <textarea name="descricao" value={formData.descricao} onChange={handleChange} maxLength={500} className="cc-input" placeholder="Detalhes do produto, material, etc..." rows="3"></textarea>
            </div>
          </div>

          <div className="cc-row cc-row--1">
            <div className={fieldClass("img")}>
              {!editando && <>
              <label className="cc-label" htmlFor="produto-arquivo">Escolher foto do computador</label>
              <input id="produto-arquivo" type="file" ref={campoArquivo} className="cc-input"
                accept="image/jpeg,image/png,image/webp" onChange={selecionarArquivo} disabled={loadingSave}
                aria-describedby="produto-arquivo-ajuda" aria-invalid={Boolean(erroArquivo)} />
              <small id="produto-arquivo-ajuda">JPG, PNG ou WebP de até 5 MB.</small>
              {arquivoImagem && <small>{arquivoImagem.name}</small>}
              {erroArquivo && <span className="cc-err" role="alert">{erroArquivo}</span>}
              {(arquivoImagem || erroArquivo) && <button type="button" className="cc-btn cc-btn--ghost"
                onClick={limparArquivo} disabled={loadingSave}>Remover arquivo</button>}
              </>}
              <details>
                <summary>Usar link da imagem</summary>
                <label className="cc-label" htmlFor="produto-img">Imagem do produto</label>
                <input id="produto-img" type="text" name="img" value={formData.img} onChange={handleChange}
                  maxLength={500} className="cc-input" placeholder="https://exemplo.com/produto.jpg" disabled={Boolean(arquivoImagem)}
                  aria-describedby="produto-img-ajuda" aria-invalid={Boolean(errors.img)} />
                <small id="produto-img-ajuda">Cole o link direto da imagem (HTTPS) ou use um arquivo que já esteja em /Imagens/.</small>
                {errors.img && submitted && <span className="cc-err" role="alert">{errors.img}</span>}
              </details>
              {previaImagem && !imagemIndisponivel && (
                <img className="cc-preview-produto" src={previaImagem} alt="Prévia da imagem do produto"
                  onError={() => setImagemIndisponivel(true)} />
              )}
              {imagemIndisponivel && <small role="status">A prévia não carregou. Confira se o endereço abre a imagem diretamente.</small>}
            </div>
          </div>

          <div className="cc-row cc-row--3">
            <div className={fieldClass("categoriaId")}>
              <label className="cc-label" htmlFor="produto-categoria">Categoria</label>
              <select id="produto-categoria" name="categoriaId" value={formData.categoriaId} onChange={handleChange} className="cc-input cc-select">
                <option value="">Sem categoria</option>
                {categorias.filter(cat => cat.ativo !== false || String(cat.id) === String(produtoInicial?.categoriaId))
                  .map(cat => <option key={cat.id} value={cat.id}>{cat.nome}{cat.ativo === false ? ' (inativa)' : ''}</option>)}
              </select>
            </div>
            <div className={fieldClass("aluminioCorId")}>
              <label className="cc-label" htmlFor="produto-cor">Cor do produto</label>
              <select id="produto-cor" name="aluminioCorId" value={formData.aluminioCorId} onChange={handleChange}
                className="cc-input cc-select" disabled={!cores}>
                <option value="">Sem cor definida</option>
                {cores?.map(cor => <option key={cor.id} value={cor.id}>{cor.nome}</option>)}
              </select>
            </div>
            <div className={fieldClass("sku")}>
              <label className="cc-label" htmlFor="sku">SKU</label>
              <input id="sku" name="sku" type="text" inputMode="numeric" maxLength={4}
                value={formData.sku} onChange={e => setFormData(prev => ({ ...prev, sku: e.target.value.replace(/[^0-9]/g, '') }))}
                className="cc-input" placeholder="0000" />
              {errors.sku && submitted && <span className="cc-err">{errors.sku}</span>}
            </div>
            <div className={fieldClass("precoLojista")}>
              <label className="cc-label" htmlFor="precoLojista">Valor lojista</label>
              <input id="precoLojista" type="text" inputMode="numeric" name="precoLojista" value={formData.precoLojista} onChange={handleChange} className="cc-input" placeholder="R$ 0,00" />
              {errors.precoLojista && submitted && <span className="cc-err">{errors.precoLojista}</span>}
            </div>
            <div className={fieldClass("precoVenda")}>
              <label className="cc-label">Valor cliente final <span className="cc-req">*</span></label>
              <input type="text" inputMode="numeric" name="precoVenda" value={formData.precoVenda} onChange={handleChange} className="cc-input" placeholder="R$ 0,00" />
              {errors.precoVenda && submitted && <span className="cc-err">{errors.precoVenda}</span>}
            </div>
          </div>

          <div className="cc-row cc-row--1 cc-row--narrow">
            <div className={`form-group ${formData.ativo ? "form-group--filled" : ""}`}>
              <label className="cc-label">Status</label>
              <select name="ativo" value={formData.ativo} onChange={handleChange} className="cc-input cc-select">
                <option value="true">Ativo</option>
                <option value="false">Inativo</option>
              </select>
            </div>
          </div>
        </fieldset>

        {/* Ações */}
        {/* Alterado para space-between para jogar o botão Voltar para a esquerda */}
        <div className="cc-actions" style={{ justifyContent: 'space-between' }}>
          
          {/* Botão Voltar */}
          <button type="button" className="cc-btn cc-btn--ghost" onClick={onVoltar}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
            Voltar
          </button>

          {/* Grupo dos botões Limpar e Salvar na direita */}
          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="button" className="cc-btn cc-btn--ghost" onClick={handleReset}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              Limpar
            </button>
            <button type="submit" className="cc-btn cc-btn--primary" disabled={loadingSave}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
              {loadingSave ? "Salvando..." : editando ? "Salvar alterações" : "Salvar Produto"}
            </button>
          </div>

        </div>
      </form>
    </div>
  );
}

export default CadastroDeProduto;
