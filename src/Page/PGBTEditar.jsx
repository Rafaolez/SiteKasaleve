import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from './Context/AuthContext';
import CadastroDeCliente from '../components/CadastroDeClienete';
import '../css/PGBTEditarC.css';

export default function PGBTEditar() {
  const { clienteSelecionado, incluirCliente } = useContext(AuthContext);

  return (
    <main className="edit-detail-page">
      <div className="edit-detail-container">
        <nav className="edit-cliente-navegacao" aria-label="Navegação de clientes">
          <Link to="/clienti">← Lista de clientes</Link>
          {clienteSelecionado && <Link to="/DetalheCliente">Ver detalhes</Link>}
        </nav>
        {clienteSelecionado ? (
          <CadastroDeCliente key={clienteSelecionado.id} cliente={clienteSelecionado} onAtualizado={incluirCliente} />
        ) : (
          <p className="edit-cliente-vazio">Selecione um cliente na lista para editar o cadastro.</p>
        )}
      </div>
    </main>
  );
}
