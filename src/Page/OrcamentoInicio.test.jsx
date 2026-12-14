import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import Orcamento from './testetstet';
import { AuthContext } from './Context/AuthContext';
import { api } from '../services/api';
import { consultarCatalogo, consultarCoresOrcamento, consultarOrcamento, gravarOrcamento } from '../services/comercial';

jest.mock('react-router-dom', () => ({
  Link: ({ to, children }) => <a href={to}>{children}</a>,
  useLocation: () => ({}),
  useNavigate: () => jest.fn(),
}), { virtual: true });
jest.mock('../components/MenuDeLado', () => () => null);
jest.mock('../services/api', () => ({ api: { get: jest.fn(), listAll: jest.fn() } }));
jest.mock('../services/comercial', () => ({
  clienteOrcamento: cliente => ({ ...cliente, cpf: cliente.cpfCnpj }),
  consultarCatalogo: jest.fn(),
  consultarCoresOrcamento: jest.fn(),
  consultarOrcamento: jest.fn(),
  gravarOrcamento: jest.fn(),
}));

beforeEach(() => {
  consultarCatalogo.mockResolvedValue([]);
  consultarCoresOrcamento.mockResolvedValue([]);
});

test('reúne criação e orçamentos salvos na tela inicial', async () => {
  api.get.mockResolvedValue([]);
  api.listAll.mockResolvedValue([{ orcamentoId: 17, cliente: 'Cliente teste', total: 250, status: 'Em aberto' }]);
  render(<AuthContext.Provider value={{ loggedin: true }}><Orcamento /></AuthContext.Provider>);

  const inicio = within(screen.getByRole('main'));
  expect(inicio.getByRole('status')).toHaveTextContent('Carregando orçamentos');
  expect(await inicio.findByRole('button', { name: /#17 · Cliente teste/ })).toBeInTheDocument();
  fireEvent.click(inicio.getByRole('button', { name: 'Selecionar cliente cadastrado' }));
  expect(screen.getByRole('heading', { name: 'Selecionar Cliente' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Cadastrar novo cliente' }));
  expect(screen.getByRole('heading', { name: 'Cadastro de Cliente' })).toBeInTheDocument();
});

test.each([['Padrão', '456,77', 456.77], ['Lojista', '345,62', 345.62]])(
  'usa o preço %s do produto sem variações e salva cores independentes', async (perfil, preco, valor) => {
  api.get.mockResolvedValue([{ id: 1, clienteId: 1, nome: 'Cliente teste' }]);
  api.listAll.mockResolvedValue([]);
  consultarCatalogo.mockResolvedValueOnce([{
    id: 10, nome: 'Caminha pet', descricao: '', status: 'Cadeira',
    valorFinal: 456.77, valorLogista: 345.62, variacoes: [],
  }]);
  consultarCoresOrcamento.mockResolvedValue([
    { nome: 'Alumínio', cores: [{ id: 1, nome: 'Azul', hexCor: '#1E40AF' }] },
    { nome: 'Corda', cores: [{ id: 2, nome: 'Areia' }] },
  ]);
  gravarOrcamento.mockResolvedValue(42);
  consultarOrcamento.mockResolvedValue({ orcamentoId: 42, cliente: { id: 1, nome: 'Cliente teste' }, itens: [] });
  const showModal = HTMLDialogElement.prototype.showModal;
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  try {
    render(<AuthContext.Provider value={{ loggedin: true }}><Orcamento /></AuthContext.Provider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Selecionar cliente cadastrado' }));
    fireEvent.click(await screen.findByRole('button', { name: /Cliente teste/ }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(perfil, 'i') }));
    fireEvent.click(screen.getByRole('button', { name: /Selecionar do catálogo/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Caminha pet/ }));
    const modal = within(screen.getByRole('dialog'));
    expect(modal.queryByText('Tipo de Tampo:')).not.toBeInTheDocument();
    expect(modal.getByText(new RegExp(preco))).toBeInTheDocument();
    fireEvent.click(await modal.findByRole('button', { name: 'Azul' }));
    fireEvent.click(modal.getByRole('button', { name: 'Corda' }));
    expect(modal.queryByRole('button', { name: 'Azul' })).not.toBeInTheDocument();
    fireEvent.click(modal.getByRole('button', { name: 'Areia' }));
    fireEvent.click(modal.getByRole('button', { name: '+' }));
    fireEvent.click(modal.getByRole('button', { name: 'Confirmar Seleção' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/Alumínio: Azul · Corda: Areia/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: perfil === 'Padrão' ? /lojista/i : /padrão/i }));
    expect(screen.getByDisplayValue(perfil === 'Padrão' ? '345.62' : '456.77')).toBeInTheDocument();
    expect(screen.getByText(/Alumínio: Azul · Corda: Areia/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(perfil, 'i') }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar orçamento' })); });
    expect(gravarOrcamento).toHaveBeenCalledWith(expect.objectContaining({ itens: [
      expect.objectContaining({ produtoId: 10, produtoBase: true, nomeProdutoLivre: null, quantidade: 2, valorUnitario: valor, descricaoItem: 'Cores: Alumínio: Azul · Corda: Areia' }),
    ] }));
  } finally {
    window.history.replaceState(null, '', window.location.pathname);
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  }
});

test('filtra clientes cadastrados por nome, documento e telefone', async () => {
  api.get.mockResolvedValue([
    { id: 1, nome: 'João Silva', cpfCnpj: '123.456.789-00', telefone: '(14) 99999-1234' },
    { id: 2, nome: 'Maria Souza' },
  ]);
  api.listAll.mockResolvedValue([]);
  render(<AuthContext.Provider value={{ loggedin: true }}><Orcamento /></AuthContext.Provider>);
  await screen.findByText('Nenhum orçamento salvo.');
  fireEvent.click(screen.getByRole('button', { name: 'Selecionar cliente cadastrado' }));
  const busca = screen.getByRole('searchbox', { name: 'Pesquisar cliente' });

  for (const value of ['joao', '12345678900', '99999-1234']) {
    fireEvent.change(busca, { target: { value } });
    expect(screen.getByRole('button', { name: /João Silva/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Maria Souza/ })).not.toBeInTheDocument();
  }

  fireEvent.change(busca, { target: { value: 'Cliente ausente' } });
  expect(screen.getByRole('status')).toHaveTextContent('Nenhum cliente encontrado.');
  fireEvent.change(busca, { target: { value: '' } });
  expect(screen.getByRole('button', { name: /Maria Souza/ })).toBeInTheDocument();
});
