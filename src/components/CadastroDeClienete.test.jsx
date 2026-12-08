import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CadastroDeCliente from './CadastroDeClienete';
import { atualizarCliente } from '../services/comercial';

jest.mock('../services/comercial', () => ({
  cadastrarCliente: jest.fn(),
  atualizarCliente: jest.fn(),
  STATUS_CLIENTE: ['Ativo', 'Inativo', 'Pendente', 'Bloqueado']
}));

test('edição reutiliza os campos do cadastro e envia as mudanças com o status selecionado', async () => {
  const cliente = {
    id: 37, nome: 'Maria da Silva', name: { firstname: 'Maria', lastname: 'da Silva' },
    status: 'Ativo', cpfCnpj: '529.982.247-25', rg: '11.222.333-4', telefone: '(14) 99999-0000',
    email: 'maria@example.test', endereco: 'Rua da Silva, 9', bairro: 'Centro', cidade: 'Bauru',
    cep: '17000-000', estado: 'SP'
  };
  const salvo = { ...cliente, status: 'Bloqueado', endereco: 'Rua Nova, 10' };
  atualizarCliente.mockResolvedValue(salvo);
  const onAtualizado = jest.fn();
  render(<CadastroDeCliente cliente={cliente} onAtualizado={onAtualizado} />);

  expect(screen.getByRole('radio', { name: 'Ativo' })).toBeChecked();
  expect(screen.getByDisplayValue(cliente.cpfCnpj)).toBeInTheDocument();
  expect(screen.getByDisplayValue(cliente.rg)).toBeInTheDocument();
  expect(screen.getByDisplayValue(cliente.telefone)).toBeInTheDocument();
  fireEvent.change(screen.getByDisplayValue(cliente.endereco), { target: { value: salvo.endereco } });
  fireEvent.click(screen.getByRole('radio', { name: 'Bloqueado' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

  expect(atualizarCliente).toHaveBeenCalledWith(cliente.id, expect.objectContaining({
    nome: 'Maria', sobrenome: 'da Silva', status: 'Bloqueado', endereco: 'Rua Nova, 10',
    cpfCnpj: cliente.cpfCnpj, rg: cliente.rg, telefone: cliente.telefone, cep: cliente.cep, bairro: cliente.bairro
  }));
  await waitFor(() => expect(onAtualizado).toHaveBeenCalledWith(salvo));
  expect(await screen.findByText('Alterações salvas com sucesso!')).toBeInTheDocument();
});
