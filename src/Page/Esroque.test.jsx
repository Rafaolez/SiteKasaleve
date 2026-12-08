import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Estoque from './Esroque';
import { AuthContext } from './Context/AuthContext';
import { api } from '../services/api';

jest.mock('../components/MenuPage', () => () => null);
jest.mock('../components/MenuDeLado', () => () => null);
jest.mock('../components/tipo_acao_estoque', () => () => <p>Formulário de movimentação</p>);
jest.mock('react-router-dom', () => ({ Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('../services/api', () => ({ api: { get: jest.fn(), listAll: jest.fn() } }));

beforeEach(() => {
    jest.clearAllMocks();
    api.get.mockResolvedValue([]);
    api.listAll.mockImplementation(async path => path === '/api/estoques' ? [{
        estoqueId: 1, produtoVariacaoId: 2, produto: 'Cadeira', localizacao: 'Depósito',
        sku: '1234', quantidade: 7, estoqueMinimo: 1, dataModificacao: '2026-01-01'
    }] : []);
});

function abrirEstoque(role, loggedin = true) {
    render(<AuthContext.Provider value={{ loggedin, role }}><Estoque /></AuthContext.Provider>);
}

test.each(['Vendedora', 'Vendedor'])('%s pode filtrar o estoque com acesso somente leitura', async role => {
    abrirEstoque(role);
    expect(await screen.findByText('Cadeira · Depósito')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /movimentar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /cadastrar/i })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/api/tipos-movimentacao');

    fireEvent.change(screen.getByPlaceholderText('Buscar produto...'), { target: { value: 'Mesa' } });
    expect(screen.queryByText('Cadeira · Depósito')).not.toBeInTheDocument();
});

test('administrador pode abrir o formulário de movimentação', async () => {
    abrirEstoque('Administrador');
    fireEvent.click(await screen.findByRole('button', { name: 'Movimentar' }));
    expect(screen.getByText('Formulário de movimentação')).toBeInTheDocument();
});

test('estoque exige login', () => {
    abrirEstoque('Vendedora', false);
    expect(screen.getByText(/precisa estar logado/)).toBeInTheDocument();
    expect(api.listAll).not.toHaveBeenCalled();
});
