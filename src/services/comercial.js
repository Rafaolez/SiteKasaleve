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
  const [produtos, variacoes, categorias, aluminio, corda, fibra, tecido] = await Promise.all([
    api.listAll('/api/produtos'), api.listAll('/api/variacoes'), api.get('/api/categorias'),
    api.get('/api/cores-aluminio'), api.get('/api/cores-corda'), api.get('/api/cores-fibra'), api.get('/api/tecidos')
  ]);
  const nomes = lista => new Map(lista.map(r => [r.id, r.nome || r.corAluminioCor]));
  const referencias = [
    ['Alumínio', 'aluminioCorId', aluminio],
    ['Corda', 'cordaCorId', corda],
    ['Fibra', 'fibraCorId', fibra],
    ['Tecido', 'tecidoId', tecido],
  ].map(([material, campo, lista]) => [material, campo, new Map(lista.map(item => [item.id, item]))]);
  const nomesCategorias = nomes(categorias);
  const porProduto = new Map();
  for (const variacao of variacoes) {
    if (!porProduto.has(variacao.produtoId)) porProduto.set(variacao.produtoId, []);
    porProduto.get(variacao.produtoId).push(variacao);
  }
  return produtos.map(produto => {
    const opcoes = porProduto.get(produto.produtoId) || [];
    const temTampo = opcoes.some(v => v.tampo);
    return {
      ...produto, id: produto.produtoId, img: imagemProdutoUrl(produto.img),
      status: nomesCategorias.get(produto.categoriaId) || 'Produtos',
      variacoes: opcoes.map(v => {
        const cores = referencias.flatMap(([material, campo, lista]) => {
          const cor = lista.get(v[campo]);
          return cor ? [{ material, id: cor.id, nome: cor.nome || cor.corAluminioCor, hex: cor.hexCor }] : [];
        });
        return {
          ...v,
          cores,
          tampo: v.tampo || (temTampo ? 'Tampo não especificado' : null),
          img: imagemProdutoUrl(v.img || produto.img),
          preco: v.valorFinal ?? produto.valorFinal,
          precoLojista: v.valorLogista ?? produto.valorLogista,
          descricao: [...new Set([
            v.nomeOpcao, v.tampo, v.medida, v.tipoPe, ...cores.map(cor => cor.nome),
            v.sku === `PADRAO-CARRINHO-${produto.produtoId}` && 'Padrão',
          ].filter(Boolean))].join(' · ')
        };
      })
    };
  });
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
