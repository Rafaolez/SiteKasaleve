import { api, imagemProdutoUrl } from './api';

export const STATUS_CLIENTE = ['Ativo', 'Inativo', 'Pendente', 'Bloqueado'];

function dadosCliente(form) {
  return Object.fromEntries(Object.entries({
    ...form,
    nome: [form.nome?.trim(), form.sobrenome?.trim()].filter(Boolean).join(' '),
    cpfCnpj: form.cpfCnpj || form.cpf
  }).map(([campo, valor]) => [campo, valor === '' ? null : valor]));
}

export function cadastrarCliente(form) {
  return api.post('/api/clientes', dadosCliente(form)).then(clienteOrcamento);
}

export function atualizarCliente(id, form) {
  return api.put(`/api/clientes/${id}`, dadosCliente(form)).then(clienteOrcamento);
}

export function clienteOrcamento(cliente) {
  return { ...cliente, cpf: cliente.cpfCnpj };
}

export async function consultarCatalogo() {
  const [produtos, variacoes, categorias, aluminio] = await Promise.all([
    api.listAll('/api/produtos'), api.listAll('/api/variacoes'), api.get('/api/categorias'),
    api.get('/api/cores-aluminio')
  ]);
  const nomes = lista => new Map(lista.map(r => [r.id, r.nome || r.corAluminioCor]));
  const coresAluminio = new Map(aluminio.map(cor => [cor.id, cor]));
  const nomesCategorias = nomes(categorias);
  const porProduto = new Map();
  for (const variacao of variacoes) {
    if (!porProduto.has(variacao.produtoId)) porProduto.set(variacao.produtoId, []);
    porProduto.get(variacao.produtoId).push(variacao);
  }
  return produtos.map(produto => {
    const opcoes = porProduto.get(produto.produtoId) || [];
    const cadastrada = coresAluminio.get(produto.aluminioCorId);
    const cor = cadastrada ? { nome: cadastrada.nome || cadastrada.corAluminioCor, hex: cadastrada.hexCor } : null;
    return {
      ...produto, cor, id: produto.produtoId, img: imagemProdutoUrl(produto.img),
      status: nomesCategorias.get(produto.categoriaId) || 'Produtos',
      variacoes: opcoes.map(v => {
        return {
          ...v,
          img: imagemProdutoUrl(v.img || produto.img),
          preco: v.valorFinal ?? produto.valorFinal,
          precoLojista: v.valorLogista ?? produto.valorLogista,
          descricao: [...new Set([
            v.nomeOpcao, v.tampo, v.medida, v.tipoPe,
            v.sku === `PADRAO-CARRINHO-${produto.produtoId}` && 'Padrão',
          ].filter(Boolean))].join(' · ')
        };
      })
    };
  });
}

export async function consultarCoresOrcamento() {
  const materiais = [['Alumínio', 'cores-aluminio'], ['Corda', 'cores-corda'], ['Fibra', 'cores-fibra'], ['Tecido', 'tecidos']];
  const listas = await Promise.all(materiais.map(([, rota]) => api.get(`/api/${rota}`)));
  return materiais.map(([nome], indice) => ({ nome, cores: listas[indice] }));
}

export async function consultarOrcamento(id) {
  const dados = await api.get(`/api/orcamentos/${id}`);
  const cliente = await api.get(`/api/clientes/${dados.clienteId}`);
  return {
    ...dados, cliente: clienteOrcamento(cliente), perfilPreco: dados.perfilPreco || 'padrao',
    frete: dados.valorFrete, obs: dados.observacoes,
    itens: dados.itens.map(i => ({
      ...i, nomeProduto: i.nomeProdutoLivre, nomeExtra: i.descricaoItem || i.cores,
      qtd: i.quantidade, unitarioPadrao: i.valorUnitario, descontoItem: 0
    }))
  };
}

export async function gravarOrcamento({ id, clienteId, itens, desconto, valorFrete, observacoes, perfilPreco }) {
  const payload = { clienteId, itens, desconto, valorFrete, observacoes, perfilPreco };
  const dados = id ? await api.put(`/api/orcamentos/${id}`, payload) : await api.post('/api/orcamentos', payload);
  return dados.orcamentoId;
}
