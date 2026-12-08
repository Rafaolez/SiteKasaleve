import { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../../services/api';

export const AuthContext = createContext();

export function clientView(c) {
  const [firstname, ...rest] = c.nome.split(' ');
  return { ...c, id: c.clienteId, cpf: c.cpfCnpj, email: c.email || '', name: { firstname, lastname: rest.join(' ') },
    phone: c.telefone || '', address: { city: c.cidade || '', street: c.endereco || '', zipcode: c.cep || '' } };
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [carregandoSessao, setCarregandoSessao] = useState(true);
  const [error, setError] = useState(null);
  const [client, setCliente] = useState([]);
  const [IdPegaCliente, setIdPegaCliente] = useState(null);
  const loggedin = !!user;
  const [erroClientes, setErroClientes] = useState(null);
  const consultaClientes = useMemo(() => ({ ativa: !!user, pendente: null, revisao: 0 }), [user]);
  useEffect(() => {
    const clear = () => { setUser(null); setCliente([]); setIdPegaCliente(null); };
    window.addEventListener('kasaleve:unauthorized', clear);
    return () => window.removeEventListener('kasaleve:unauthorized', clear);
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/api/auth/me').then(u => { if (active) setUser(u); }).catch(e => { if (active && e.status !== 401) setError(e.message); })
      .finally(() => { if (active) setCarregandoSessao(false); });
    return () => { active = false; };
  }, []);

  async function Login(email, senha) {
    setError(null);
    try { setUser(await api.post('/api/auth/login', { email, senha })); }
    catch (e) { setUser(null); setError(e.message); }
  }
  async function Logout() {
    try { await api.post('/api/auth/logout'); }
    catch (e) { setError(e.message); throw e; }
    setUser(null); setCliente([]); setIdPegaCliente(null);
  }
  const getCliente = useCallback(() => {
    if (!user || !consultaClientes.ativa) return;
    if (consultaClientes.pendente) return consultaClientes.pendente;

    const revisao = consultaClientes.revisao;
    consultaClientes.pendente = api.get('/api/clientes')
      .then(lista => {
        if (consultaClientes.ativa && revisao === consultaClientes.revisao) {
          setCliente(lista.map(clientView));
          setErroClientes(null);
        }
      })
      .catch(err => {
        if (consultaClientes.ativa && err.status !== 401) setErroClientes(err.message);
      })
      .finally(() => { consultaClientes.pendente = null; });
    return consultaClientes.pendente;
  }, [user, consultaClientes]);

  const incluirCliente = useCallback(clienteSalvo => {
    const novo = clientView(clienteSalvo);
    consultaClientes.revisao += 1;
    setCliente(lista => [...lista.filter(c => c.id !== novo.id), novo]
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id - b.id));
  }, [consultaClientes]);

  useEffect(() => {
    consultaClientes.ativa = true;
    if (user) getCliente();
    return () => { consultaClientes.ativa = false; };
  }, [user, getCliente, consultaClientes]);

  return <AuthContext.Provider value={{ loggedin, carregandoSessao, Login, Logout, error, user,
    role: user?.cargo || null, id: user?.usuarioId || null, client, getCliente, incluirCliente, erroClientes, setIdPegaCliente, IdPegaCliente,
    clienteSelecionado: client.find(c => c.id === Number(IdPegaCliente)),
    setLoggedin: value => { if (!value) setUser(null); }
  }}>{children}</AuthContext.Provider>;
}
