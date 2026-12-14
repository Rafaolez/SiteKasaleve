import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CadastroDeProduto from './CadastroDeProduto';
import CadastroPro from '../Page/CadastroPro';
import DetalheProduto from './DetalheProduto';
import { AuthContext } from '../Page/Context/AuthContext';
import { api } from '../services/api';

jest.mock('../services/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), postForm: jest.fn(), put: jest.fn(), putForm: jest.fn(), listAll: jest.fn(), delete: jest.fn() },
  imagemProdutoUrl: imagem => imagem,
}));
jest.mock('./MenuPage', () => () => null);
jest.mock('./MenuDeLado', () => () => null);

beforeEach(() => api.get.mockResolvedValue([]));

async function preencherProduto() {
  api.get.mockImplementation(async rota => rota === '/api/categorias'
    ? [{ id: 1, nome: 'Móveis' }] : [{ id: 2, nome: 'Azul' }]);
  render(<CadastroDeProduto />);
  await screen.findByRole('option', { name: 'Móveis' });
  await screen.findByRole('option', { name: 'Azul' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Cor do produto' }), { target: { value: '2' } });

  fireEvent.change(screen.getByPlaceholderText('Ex: Camiseta Polo'), { target: { value: 'Cadeira' } });
  fireEvent.change(screen.getByLabelText('SKU'), { target: { value: '0123' } });
  for (const preco of screen.getAllByPlaceholderText('R$ 0,00').filter(campo => !campo.disabled)) {
    fireEvent.change(preco, { target: { value: '25000' } });
  }
  return screen.getByRole('button', { name: 'Salvar Produto' });
}

test('valida a imagem, mostra a prévia e envia o endereço ao salvar', async () => {
  api.post.mockResolvedValue({});
  const salvar = await preencherProduto();
  const campo = screen.getByLabelText('Imagem do produto');
  fireEvent.change(campo, { target: { value: 'http://example.com/cadeira.jpg' } });
  fireEvent.click(salvar);
  expect(screen.getByRole('alert')).toHaveTextContent('Informe um link HTTPS');
  expect(api.post).not.toHaveBeenCalled();

  const img = 'https://example.com/cadeira.jpg';
  fireEvent.change(campo, { target: { value: img } });
  expect(screen.getByRole('img', { name: 'Prévia da imagem do produto' })).toHaveAttribute('src', img);
  fireEvent.click(salvar);
  await waitFor(() => expect(campo).toHaveValue(''));
  expect(api.post).toHaveBeenCalledWith('/api/produtos', expect.objectContaining({ img, sku: '0123', aluminioCorId: 2 }));
});

test('envia a foto escolhida no computador junto com o cadastro', async () => {
  api.postForm.mockResolvedValue({});
  const criarUrlOriginal = URL.createObjectURL;
  const revogarUrlOriginal = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => 'blob:previa-teste');
  URL.revokeObjectURL = jest.fn();
  try {
    const salvar = await preencherProduto();
    const campo = screen.getByLabelText('Escolher foto do computador');
    const foto = new File(['foto'], 'cadeira.png', { type: 'image/png' });
    fireEvent.change(campo, { target: { files: [foto] } });
    expect(screen.getByRole('img', { name: 'Prévia da imagem do produto' })).toHaveAttribute('src', 'blob:previa-teste');
    fireEvent.click(salvar);

    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:previa-teste'));
    const [rota, corpo] = api.postForm.mock.calls[0];
    expect(rota).toBe('/api/produtos/com-imagem');
    expect(corpo.get('imagem')).toEqual(foto);
    expect(JSON.parse(corpo.get('produto'))).toMatchObject({ nome: 'Cadeira', sku: '0123', img: null });
  } finally {
    URL.createObjectURL = criarUrlOriginal;
    URL.revokeObjectURL = revogarUrlOriginal;
  }
});

test('edita um produto e preserva a foto enviada e o estoque mínimo', async () => {
  api.get.mockResolvedValue([]);
  api.put.mockResolvedValue({});
  const onVoltar = jest.fn();
  const img = '/api/produtos/imagens/foto.png';
  render(<CadastroDeProduto onVoltar={onVoltar} produtoInicial={{
    id: 9, nome: 'Cadeira', sku: '0123', img, estoqueMinimo: 3, valorFinal: 250, valorLogista: 200,
  }} />);
  expect(screen.getByRole('img')).toHaveAttribute('src', img);
  fireEvent.change(screen.getByDisplayValue('Cadeira'), { target: { value: 'Cadeira nova' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
  await waitFor(() => expect(onVoltar).toHaveBeenCalled());
  expect(api.put).toHaveBeenCalledWith('/api/produtos/9', expect.objectContaining({
    nome: 'Cadeira nova', sku: '0123', img, estoqueMinimo: 3, valorFinal: 250, valorLogista: 200,
  }));
});

test('abre detalhes e edição pela lista de produtos', async () => {
  api.get.mockResolvedValue([]);
  api.listAll.mockImplementation(async path => path === '/api/produtos'
    ? [{ produtoId: 9, nome: 'Cadeira', sku: '0123', valorFinal: 250, valorLogista: 200 }] : []);
  render(<AuthContext.Provider value={{ loggedin: true, role: 'Administrador' }}><CadastroPro /></AuthContext.Provider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Detalhes' }));
  expect(screen.getByRole('heading', { name: 'Cadeira' })).toBeInTheDocument();
  expect(screen.getByText('0123')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Editar produto' }));
  expect(screen.getByRole('heading', { name: 'Editar produto' })).toBeInTheDocument();
  expect(screen.getByDisplayValue('0123')).toBeInTheDocument();
  await waitFor(() => expect(api.get).toHaveBeenCalledWith('/api/categorias'));
});

test.each(['Chefa', 'GerenteVendas', 'ADM'])('%s consulta produtos sem ações de gestão', async role => {
  api.get.mockResolvedValue([]);
  api.listAll.mockImplementation(async path => path === '/api/produtos'
    ? [{ produtoId: 9, nome: 'Cadeira', sku: '0123', valorFinal: 250, valorLogista: 200 }] : []);
  render(<AuthContext.Provider value={{ loggedin: true, role }}><CadastroPro /></AuthContext.Provider>);
  const detalhes = await screen.findByRole('button', { name: 'Detalhes' });
  expect(screen.queryByRole('button', { name: /novo produto|editar|desativar/i })).not.toBeInTheDocument();
  fireEvent.click(detalhes);
  expect(screen.getByRole('heading', { name: 'Cadeira' })).toBeInTheDocument();
  expect(screen.queryByLabelText(/foto do computador/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /editar produto|adicionar variação/i })).not.toBeInTheDocument();
  await screen.findByText('Nenhuma variação cadastrada.');
});

test('troca a foto e cadastra os dados e preços de uma variação pela ficha', async () => {
  api.listAll.mockResolvedValue([]);
  api.putForm.mockResolvedValue({ img: '/Imagens/nova.png' });
  api.post.mockImplementation(async (_path, dados) => ({ ...dados, produtoVariacaoId: 3 }));
  const onImagemAlterada = jest.fn();
  render(<DetalheProduto podeGerenciar produto={{ id: 9, title: 'Mesa', image: '/Imagens/atual.png', price: 250, valorLogista: 200 }}
    onImagemAlterada={onImagemAlterada} />);
  expect(screen.getByRole('img', { name: 'Mesa' })).toHaveAttribute('src', '/Imagens/atual.png');
  const arquivo = new File(['foto'], 'nova.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Trocar foto do computador'), { target: { files: [arquivo] } });
  await waitFor(() => expect(onImagemAlterada).toHaveBeenCalledWith('/Imagens/nova.png'));
  expect(screen.getByRole('img', { name: 'Mesa' })).toHaveAttribute('src', '/Imagens/nova.png');
  expect(api.putForm.mock.calls[0][0]).toBe('/api/produtos/9/imagem');
  expect(api.putForm.mock.calls[0][1].get('imagem')).toEqual(arquivo);

  fireEvent.click(screen.getByRole('button', { name: 'Adicionar variação' }));
  const seletor = screen.getByRole('combobox', { name: 'Adicionar tipo de variação' });
  expect(screen.queryByLabelText('Qual é o tipo de tampo?')).not.toBeInTheDocument();
  for (const [tipo, pergunta, value] of [
    ['tampo', 'Qual é o tipo de tampo?', 'Madeira'],
    ['tipoPe', 'Qual é o tipo de pé?', 'Central'],
    ['medida', 'Qual é a medida?', '160 cm'],
  ]) {
    fireEvent.change(seletor, { target: { value: tipo } });
    expect(screen.getByLabelText(pergunta)).toBeInTheDocument();
    expect(screen.getByLabelText(pergunta)).toHaveValue('');
    fireEvent.change(screen.getByLabelText(pergunta), { target: { value } });
  }
  expect(screen.getByLabelText('Qual é o tipo de pé?')).toHaveValue('Central');
  fireEvent.click(screen.getByRole('button', { name: 'Remover pé' }));
  expect(screen.queryByLabelText('Qual é o tipo de pé?')).not.toBeInTheDocument();
  const entradas = [
    ['Valor lojista (R$)', '250,50'], ['Valor cliente final (R$)', '359,90'],
  ];
  for (const [label, value] of entradas) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar variação' }));
  const resumo = await screen.findByText('Madeira · 160 cm', { selector: 'summary strong' });
  const cartao = resumo.closest('details');
  expect(cartao).not.toHaveAttribute('open');
  fireEvent.click(resumo.closest('summary'));
  expect(cartao).toHaveAttribute('open');
  expect(api.post).toHaveBeenCalledWith('/api/variacoes', {
    produtoId: 9, nomeOpcao: 'Madeira · 160 cm', tampo: 'Madeira', medida: '160 cm',
    tipoPe: null, valorLogista: 250.50, valorFinal: 359.90,
  });
});

test('edita campos de uma variação existente e confirma sua exclusão', async () => {
  api.get.mockResolvedValue([{ id: 2, nome: 'Azul', hexCor: '#1E40AF' }]);
  api.listAll.mockResolvedValue([{
    produtoVariacaoId: 3, nomeOpcao: 'Madeira', tampo: 'Madeira', valorLogista: 250, valorFinal: 350,
  }]);
  api.put.mockImplementation(async (_path, dados) => ({ ...dados, produtoVariacaoId: 3 }));
  api.delete.mockResolvedValue(null);
  const confirmar = jest.spyOn(window, 'confirm').mockReturnValue(true);
  try {
    render(<DetalheProduto podeGerenciar produto={{ id: 9, title: 'Mesa', price: 250, valorLogista: 200 }} />);
    fireEvent.click((await screen.findByText('Madeira', { selector: 'summary strong' })).closest('summary'));
    fireEvent.click(screen.getByRole('button', { name: 'Editar variação' }));
    expect(screen.getByLabelText('Qual é o tipo de tampo?')).toHaveValue('Madeira');
    expect(screen.getByLabelText('Valor cliente final (R$)')).toHaveValue('350');
    fireEvent.change(screen.getByRole('combobox', { name: 'Adicionar tipo de variação' }), { target: { value: 'medida' } });
    fireEvent.change(screen.getByLabelText('Qual é a medida?'), { target: { value: '180 cm' } });
    expect(screen.queryByRole('combobox', { name: 'Cor do alumínio' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await screen.findByText('Variação atualizada.');
    expect(api.put).toHaveBeenCalledWith('/api/variacoes/3', {
      nomeOpcao: 'Madeira · 180 cm', tampo: 'Madeira', medida: '180 cm', tipoPe: null,
      valorLogista: 250, valorFinal: 350,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Excluir variação' }));
    expect(await screen.findByText('Variação excluída do catálogo.')).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith('/api/variacoes/3');
    expect(screen.queryByText('Madeira · 180 cm', { selector: 'summary strong' })).not.toBeInTheDocument();
  } finally {
    confirmar.mockRestore();
  }
});
