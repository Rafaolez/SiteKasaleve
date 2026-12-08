import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import Clienti from './Clienti';
import AuthProvider from './Context/AuthContext';
import { api } from '../services/api';

jest.mock('../components/MenuPage', () => () => null);
jest.mock('../components/MenuDeLado', () => () => null);
jest.mock('../components/BTNVolta', () => () => null);
jest.mock('react-router-dom', () => ({ Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('../services/api', () => ({ api: { get: jest.fn() } }));
jest.mock('../components/CadastroDeClienete', () => ({ onCriado }) => (
  <button onClick={() => onCriado({ clienteId: 3, nome: 'Cliente novo', status: 'Ativo' })}>Confirmar cadastro</button>
));

const registros = [
  { clienteId: 1, nome: 'José Ativo', email: 'ativo@example.test', status: 'Ativo' },
  { clienteId: 2, nome: 'Maria Inativa', status: ' inativo ' }
];

test('filtra status e busca, volta à lista e inclui o cliente salvo antes de uma nova consulta', async () => {
  api.get.mockImplementation(path => Promise.resolve(path === '/api/auth/me' ? { usuarioId: 1 } : registros));
  render(<AuthProvider><Clienti /></AuthProvider>);
  await screen.findByText('José Ativo');

  fireEvent.click(screen.getByRole('button', { name: 'Inativo' }));
  expect(screen.getByText('Maria Inativa')).toBeInTheDocument();
  expect(screen.queryByText('José Ativo')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'jose' } });
  expect(screen.getByText('José Ativo')).toBeInTheDocument();
  expect(screen.queryByText('Maria Inativa')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /novo cliente/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cadastro' }));
  expect(screen.getByText('Cliente novo')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('foi cadastrado com sucesso');
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(api.get.mock.calls.filter(([path]) => path === '/api/clientes')).toHaveLength(1);
});

test('consulta em segundo plano apenas quando a lista está visível', async () => {
  jest.useFakeTimers();
  const visibilidade = jest.spyOn(document, 'visibilityState', 'get');
  visibilidade.mockReturnValue('hidden');
  api.get.mockClear();
  api.get.mockImplementation(path => Promise.resolve(path === '/api/auth/me' ? { usuarioId: 1 } : registros));
  try {
    render(<AuthProvider><Clienti /></AuthProvider>);
    await act(async () => {});
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(api.get.mock.calls.filter(([path]) => path === '/api/clientes')).toHaveLength(1);

    visibilidade.mockReturnValue('visible');
    api.get.mockImplementation(path => Promise.resolve(path === '/api/clientes'
      ? [...registros, { clienteId: 4, nome: 'Cliente externo', status: 'Ativo' }]
      : { usuarioId: 1 }));
    await act(async () => { fireEvent(document, new Event('visibilitychange')); });
    expect(screen.getByText('Cliente externo')).toBeInTheDocument();
    expect(api.get.mock.calls.filter(([path]) => path === '/api/clientes')).toHaveLength(2);
  } finally {
    visibilidade.mockRestore();
    jest.useRealTimers();
  }
});
