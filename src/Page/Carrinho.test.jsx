import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Carrinho from './Carrinho';
import { AuthContext } from './Context/AuthContext';
import { api } from '../services/api';
import { consultarCatalogo } from '../services/comercial';

jest.mock('react-router-dom', () => ({ Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('../components/BTNVolta', () => () => null);
jest.mock('../components/MenuPage', () => () => null);
jest.mock('../services/api', () => ({ api: { get: jest.fn(), post: jest.fn() }, imagemProdutoUrl: img => img }));
jest.mock('../services/comercial', () => ({
  consultarCatalogo: jest.fn(),
}));

test('exibe o valor final e permite adicionar um produto sem variações', async () => {
  consultarCatalogo.mockResolvedValue([{ id: 10, nome: 'Cadeira', status: 'Cadeira', valorFinal: 250, valorLogista: 140, variacoes: [] }]);
  api.get.mockResolvedValue([]);
  api.post.mockResolvedValue({});
  render(<AuthContext.Provider value={{ loggedin: true }}><Carrinho /></AuthContext.Provider>);
  expect(await screen.findByText(/250,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /personalizar/i }));
  expect(screen.getByText(/250,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao Carrinho' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/carrinho', { produtoId: 10, quantidade: 1 }));
});

test('troca a variação, o preço e o item enviado ao escolher uma cor', async () => {
  consultarCatalogo.mockResolvedValue([{
    id: 10, nome: 'Cadeira', status: 'Cadeira', valorFinal: 250, variacoes: [
      { produtoVariacaoId: 11, preco: 250, cores: [{ material: 'Alumínio', id: 1, nome: 'Preto', hex: '#000000' }] },
      { produtoVariacaoId: 12, preco: 320, cores: [{ material: 'Alumínio', id: 2, nome: 'Azul', hex: '#1E40AF' }] },
    ],
  }]);
  api.get.mockResolvedValue([]);
  api.post.mockResolvedValue({});
  render(<AuthContext.Provider value={{ loggedin: true }}><Carrinho /></AuthContext.Provider>);
  fireEvent.click(await screen.findByRole('button', { name: /personalizar/i }));
  const azul = screen.getByRole('button', { name: 'Azul' });
  expect(azul.querySelector('span')).toHaveStyle({ background: '#1E40AF' });
  fireEvent.click(azul);
  expect(azul).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText(/320,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao Carrinho' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/carrinho', { produtoVariacaoId: 12, quantidade: 1 }));
});
