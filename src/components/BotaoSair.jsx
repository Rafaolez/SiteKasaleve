import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../Page/Context/AuthContext';

export default function BotaoSair({ className, onSair }) {
  const { loggedin, Logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState('');

  if (!loggedin) return null;

  async function sair() {
    if (saindo) return;
    setSaindo(true);
    setErro('');
    try {
      await Logout();
      onSair?.();
      navigate('/Login', { replace: true });
    } catch (err) {
      setErro(err.message || 'Não foi possível sair. Tente novamente.');
    } finally {
      setSaindo(false);
    }
  }

  return (
    <div className="sessao-menu-rodape">
      {erro && <p className="sessao-menu-erro" role="alert">{erro}</p>}
      <button type="button" className={className} onClick={sair} disabled={saindo}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5m5 5H9" />
        </svg>
        {saindo ? 'Saindo…' : 'Sair'}
      </button>
    </div>
  );
}
