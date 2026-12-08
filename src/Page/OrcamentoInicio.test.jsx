import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import Orcamento from './testetstet';
import { AuthContext } from './Context/AuthContext';
import { api } from '../services/api';
import { consultarCatalogo } from '../services/comercial';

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
}));

beforeEach(() => consultarCatalogo.mockResolvedValue([]));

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

test('seleciona a cor da variação ao montar o orçamento', async () => {
  api.get.mockResolvedValue([{ id: 1, clienteId: 1, nome: 'Cliente teste' }]);
  api.listAll.mockResolvedValue([]);
  consultarCatalogo.mockResolvedValueOnce([{
    id: 10, nome: 'Mesa de teste', descricao: 'Mesa', status: 'Mesa',
    variacoes: [
      { produtoVariacaoId: 11, preco: 250, precoLojista: 180, cores: [{ material: 'Alumínio', id: 1, nome: 'Preto', hex: '#000000' }] },
      { produtoVariacaoId: 12, preco: 320, precoLojista: 220, cores: [{ material: 'Alumínio', id: 2, nome: 'Azul', hex: '#1E40AF' }] },
    ],
  }]);
  const showModal = HTMLDialogElement.prototype.showModal;
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  try {
    render(<AuthContext.Provider value={{ loggedin: true }}><Orcamento /></AuthContext.Provider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Selecionar cliente cadastrado' }));
    fireEvent.click(await screen.findByRole('button', { name: /Cliente teste/ }));
    fireEvent.click(screen.getByRole('button', { name: /Selecionar do catálogo/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Mesa de teste/ }));
    const modal = within(screen.getByRole('dialog'));
    fireEvent.click(modal.getByRole('button', { name: 'Azul' }));
    expect(modal.getByRole('button', { name: 'Azul' })).toHaveAttribute('aria-pressed', 'true');
    expect(modal.getByText(/320,00/)).toBeInTheDocument();
    fireEvent.click(modal.getByRole('button', { name: 'Confirmar Seleção' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  } finally {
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
