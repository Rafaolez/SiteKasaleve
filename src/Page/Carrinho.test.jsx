import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Carrinho from './Carrinho';
import { AuthContext } from './Context/AuthContext';
import { api } from '../services/api';
import { consultarCatalogo } from '../services/comercial';
import jsPDF from 'jspdf';

jest.mock('react-router-dom', () => ({ Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('../components/BTNVolta', () => () => null);
jest.mock('../components/MenuPage', () => () => null);
jest.mock('../services/api', () => ({ api: { get: jest.fn(), post: jest.fn() }, imagemProdutoUrl: img => img }));
jest.mock('../services/comercial', () => ({
  consultarCatalogo: jest.fn(),
}));
jest.mock('jspdf', () => ({ __esModule: true, default: jest.fn() }));

test('exibe o valor final e permite adicionar um produto sem variações', async () => {
  consultarCatalogo.mockResolvedValue([{ id: 10, nome: 'Cadeira', status: 'Cadeira', valorFinal: 250, valorLogista: 140, variacoes: [] }]);
  api.get.mockResolvedValue([]);
  api.post.mockResolvedValue({});
  render(<AuthContext.Provider value={{ loggedin: true }}><Carrinho /></AuthContext.Provider>);
  expect(await screen.findByText(/250,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /personalizar/i }));
  expect(screen.queryByText('Tipo de Tampo:')).not.toBeInTheDocument();
  expect(screen.queryByText('Medida:')).not.toBeInTheDocument();
  expect(screen.getByText(/250,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao Carrinho' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/carrinho', { produtoId: 10, quantidade: 1 }));
});

test('mantém a cor do produto ao trocar a medida do carrinho', async () => {
  consultarCatalogo.mockResolvedValue([{
    id: 10, nome: 'Cadeira', status: 'Cadeira', valorFinal: 250, cor: { nome: 'Azul', hex: '#1E40AF' }, variacoes: [
      { produtoVariacaoId: 11, tampo: 'Pizza', medida: '120x75', preco: 250 },
      { produtoVariacaoId: 12, tampo: 'Pizza', medida: '150x75', preco: 320 },
    ],
  }]);
  api.get.mockResolvedValue([]);
  api.post.mockResolvedValue({});
  render(<AuthContext.Provider value={{ loggedin: true }}><Carrinho /></AuthContext.Provider>);
  fireEvent.click(await screen.findByRole('button', { name: /personalizar/i }));
  expect(screen.getByRole('button', { name: 'Pizza' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '120x75' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Alterar cores' })).not.toBeInTheDocument();
  const azul = screen.getByText('Azul');
  expect(azul.querySelector('span')).toHaveStyle({ background: '#1E40AF' });
  fireEvent.click(screen.getByRole('button', { name: '150x75' }));
  expect(screen.getByText('Azul')).toBeInTheDocument();
  expect(screen.getByText(/320,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao Carrinho' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/carrinho', { produtoVariacaoId: 12, quantidade: 1 }));
});

test('exibe frete a combinar na tela e no PDF e só permite selecionar clientes ativos', async () => {
  const pdf = {
    text: jest.fn(), save: jest.fn(), getNumberOfPages: () => 1, splitTextToSize: texto => [texto],
  };
  for (const metodo of ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize',
    'setTextColor', 'setFillColor', 'rect', 'addPage']) pdf[metodo] = jest.fn();
  jsPDF.mockImplementation(() => pdf);
  consultarCatalogo.mockResolvedValue([]);
  api.get.mockImplementation(async rota => rota === '/api/clientes'
    ? [{ id: 1, nome: 'Cliente ativo', status: 'Ativo' }, { id: 2, nome: 'Cliente bloqueado', status: 'Bloqueado' }]
    : [{ id: 4, nome: 'Mesa', produtoVariacaoId: 5, quantidade: 2, valorUnitario: 100 }]);
  api.post.mockResolvedValue({ orcamentoId: 9 });
  render(<AuthContext.Provider value={{ loggedin: true }}><Carrinho /></AuthContext.Provider>);
  fireEvent.click(await screen.findByRole('button', { name: /Ver Carrinho/i }));
  expect(screen.getByText('A combinar')).toBeInTheDocument();
  expect(document.querySelector('.cart-summary__total-value')).toHaveTextContent(/200,00/);

  await screen.findByRole('option', { name: 'Cliente ativo' });
  expect(screen.queryByRole('option', { name: 'Cliente bloqueado' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Prévia em PDF' }));
  await waitFor(() => expect(pdf.save).toHaveBeenCalled());
  expect(pdf.text.mock.calls.map(([texto]) => texto)).toContain('A combinar');

  fireEvent.change(screen.getByLabelText('Cliente da cotação'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar e salvar orçamento' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/carrinho/finalizar', { clienteId: 1, observacoes: null }));
});
