export const MODELOS_CHECKLIST = {
  lojista: { nome: 'CNPJ · Lojista', titulo: 'CHECKLIST', subtitulo: 'CNPJ' },
  padrao: { nome: 'CPF · Cliente final', titulo: 'Checklist Vendas', subtitulo: 'CLI FINAL' }
};

const endereco = [
  [['endereco', 'Endereço']],
  [['bairro', 'Bairro'], ['cidade', 'Cidade'], ['cep', 'CEP']],
  [['entrega', 'Endereço para a entrega']],
  [['bairroEntrega', 'Bairro'], ['cidadeEntrega', 'Cidade'], ['cepEntrega', 'CEP']],
  [['email', 'E-mail', 'email']]
];
const consultas = [['googleMaps', 'Consultou o Google Maps?', 'simNao'], ['serasa', 'Consultou o Serasa?', 'simNao'], ['sintegra', 'Consultou o Sintegra?', 'simNao']];
const produtos = [['produtos', 'Conferir produtos', 'produtos']];
const cores = [['cores', 'Cores']];
const alteracoes = [
  [['houveAlteracao', 'Alterações', 'simNao']],
  [['alteracoes', 'Detalhes das alterações', 'texto']]
];
const imprimir = [['imprimir', 'Imprimir ordem de produção para costura', 'simNao']];
const nota = [['notaCheia', 'Nota cheia', 'simNao'], ['pedidoConferido', 'Pedido', 'simNao']];
const fechar = [
  [['condicoes', 'Prazo de vencimento / condições', 'texto']],
  [['frete', 'Frete']],
  [['previsao', 'Previsão da entrega', 'date']],
  [['vendedora', 'Vendedora']]
];

export function linhasChecklist(modelo) {
  if (modelo === 'lojista') return [
    [['data', 'Data', 'date']],
    [['razaoSocial', 'Razão social']], [['fantasia', 'Nome fantasia']],
    [['cnpj', 'CNPJ'], ['ie', 'IE']],
    ...endereco,
    consultas,
    produtos, [['mesaComFuro', 'Mesa com furo central', 'simNao']], cores, ...alteracoes,
    [['fotosCaminhao', 'Fotos do caminhão carregado', 'simNao']], imprimir,
    [['kitMostruario', 'Kit mostruário', 'simNao']], nota, [['preco', 'Preço']], ...fechar
  ];

  return [
    [['data', 'Data', 'date']], [['nome', 'Nome']],
    ...endereco, consultas, [['cpf', 'CPF']], [['rg', 'RG']],
    produtos, cores, [['mesaComFuro', 'Mesa com furo central', 'simNao']], ...alteracoes,
    imprimir, [['preco', 'Preços']], nota, ...fechar
  ];
}
