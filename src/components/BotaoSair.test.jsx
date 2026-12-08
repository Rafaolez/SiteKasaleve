import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BotaoSair from './BotaoSair';
import MenuHome from './MenuHome';
import { AuthContext } from '../Page/Context/AuthContext';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  Link: ({ to, children }) => <a href={to}>{children}</a>,
  useNavigate: () => mockNavigate
}), { virtual: true });

test('Entrar aparece apenas depois de confirmar que não há sessão', () => {
  const menu = (loggedin, carregandoSessao) => (
    <AuthContext.Provider value={{ loggedin, carregandoSessao }}><MenuHome /></AuthContext.Provider>
  );
  const { rerender } = render(menu(false, true));
  expect(screen.queryByRole('link', { name: /entrar/i })).not.toBeInTheDocument();
  rerender(menu(true, false));
  expect(screen.queryByRole('link', { name: /entrar/i })).not.toBeInTheDocument();
  rerender(menu(false, false));
  expect(screen.getByRole('link', { name: /entrar/i })).toBeInTheDocument();
});

test('Sair encerra a sessão antes de fechar o menu e abrir o login', async () => {
  const Logout = jest.fn().mockResolvedValue(undefined);
  const onSair = jest.fn();
  render(<AuthContext.Provider value={{ loggedin: true, Logout }}><BotaoSair onSair={onSair} /></AuthContext.Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
  expect(Logout).toHaveBeenCalledTimes(1);
  expect(mockNavigate).not.toHaveBeenCalled();
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/Login', { replace: true }));
  expect(onSair).toHaveBeenCalledTimes(1);
});
