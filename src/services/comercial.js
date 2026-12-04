import { api } from './api';

export function cadastrarCliente(form) {
  const payload = {
    ...form,
    nome: [form.nome?.trim(), form.sobrenome?.trim()].filter(Boolean).join(' '),
    cpfCnpj: form.cpfCnpj || form.cpf,
    inscricaoEstadual: form.inscricaoEstadual || form.ie
  };
  return api.post('/api/clientes', Object.fromEntries(
    Object.entries(payload).map(([campo, valor]) => [campo, valor === '' ? null : valor])
  ));
}

export function consultarCatalogo() {
  return api.get('/api/catalogo').then(produtos => produtos.map(produto => ({
    ...produto, img: produto.imagem,
    variacoes: produto.variacoes.map(v => ({
      ...v, img: produto.imagem,
      descricao: [v.medida, v.tampo, v.aluminio, v.corda, v.fibra, v.tecido].filter(Boolean).join(' · ')
    }))
  })));
}
