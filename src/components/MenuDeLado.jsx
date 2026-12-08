import BotaoSair from './BotaoSair';
import React, { useState, useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../Page/Context/AuthContext'; 
import '../css/MenuDeLado.css';

function MenuDeLado() {
  // 1. Pega o status de login e o cargo do Contexto
  const { loggedin, role } = useContext(AuthContext);
  const [menuAberto, setMenuAberto] = useState(false);

  const alternarMenu = () => setMenuAberto(!menuAberto);
  const fecharMenu = () => setMenuAberto(false);

  const TodaNavegacao = [
    { to: "/Estoque",    label:"Estoque", icon:"📦", desc:"Gerencie o seu Estoque" },
    { to: "/clienti", label: "Clientes", icon: "👥", desc: "Gerencie sua base de clientes" },
    { to: "/Orcamneto", label: "Orçamento", icon: "📋", desc: "Crie e acompanhe orçamentos" },
    { to: "/Foto", label: "Fotos", icon: "🖼️", desc: "Galeria de projetos e produtos" },
    { to: "/cadastroPro", label: "Cadastro de Produto", icon: "🏷️", desc: "Gerencie o catálogo de produtos" },
    { to: "/Carrinho", label: "Carrinho", icon: "🛒", desc: "Personalize e finalize pedidos" },
    { to: "/Monitoramento/IA", label: "Monitorar IA", icon: "🤖", desc: "Painel de IA do WhatsApp" },
    { to: "/Tarefas", label: "Tarefas", icon: "✅", desc: "Agenda e gestão de tarefas" },
 //   { to: "/Checklist", label: "Checklists", icon: "🗒️", desc: "Crie e acompanhe checklists" },
  ];

  const getItemsByRole = (roleUsuario, isLoggedIn) => {
    // Se não estiver logado, vê só o básico
    if (!isLoggedIn) {
      return TodaNavegacao.filter(item => ["/Foto", "/Orcamneto", "/Carrinho"].includes(item.to));
    }

    // Mapeamento de permissões por cargo
    const permissions = {
      "Programador": [
        "/Estoque", "/clienti", "/Orcamneto", "/Foto", "/cadastroPro", "/Carrinho", 
        "/Monitoramento/IA", "/Tarefas", "/Checklist" 
      ],
      "Chefa": [
        "/cadastroPro", "/clienti", "/Orcamneto", "/Carrinho", "/Foto", "/Estoque" 
      ],
      "GerenteVendas": [
        "/Orcamneto", "/cadastroPro", "/clienti", "/Carrinho", "/Foto", "/Estoque"
      ],
      "Vendedora": [
        "/Orcamneto", "/clienti", "/Foto", "/Carrinho", "/Estoque"
      ],
    };

    // Padroniza para evitar erros de maiúsculas/minúsculas
    const roleFormatado = (roleUsuario || '').toLowerCase().trim();
    
    // Encontra as permissões do cargo (tudo minúsculo para bater)
    const permissoesCargo = Object.keys(permissions).find(key => key.toLowerCase() === roleFormatado);
    const aliases = { administrador: 'Programador', adm: 'Programador', admin: 'Programador', gerente: 'GerenteVendas', vendedor: 'Vendedora' };
    const allowedRoutes = permissions[aliases[roleFormatado] || permissoesCargo] || [];

    // Filtra e retorna apenas os itens que o usuário tem permissão de ver
    return TodaNavegacao.filter(item => item.to === "/Checklist" || allowedRoutes.includes(item.to));
  };

  // 2. CHAMA A FUNÇÃO para gerar a lista final de links que vão aparecer
  const itensMenu = getItemsByRole(role, loggedin);

  return (
    <>
      {/* Botão flutuante para mobile */}
      <button className="botao-menu-mobile" onClick={alternarMenu} aria-label="Abrir menu">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {menuAberto ? <><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></> : <><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></>}
        </svg>
      </button>

      {/* Fundo escuro quando o menu está aberto no mobile */}
      {menuAberto && <div className="overlay-menu" onClick={fecharMenu}></div>}

      {/* Menu Lateral */}
      <aside className={`menu-lateral ${menuAberto ? 'aberto' : ''}`}>
        <div className="logo-area">
          <img className="orc-logo" src="/Imagens/LogoKasaLevePreto.png" alt="Kasaleve" />
        </div>

        <nav className="navegacao-menu">
          {/* 3. AQUI MUDOU: Agora mapeia sobre itensMenu (que já está filtrado) */}
          {itensMenu.map((link, index) => (
            <NavLink 
              key={index} 
              to={link.to} 
              className={({ isActive }) => isActive ? "link-menu ativo" : "link-menu"}
              onClick={fecharMenu} // Fecha o menu ao clicar em um link (usabilidade mobile)
            >
              <span className="icone-link">{link.icon}</span>
              <span className="texto-link">{link.label}</span>
            </NavLink>
          ))}

          <BotaoSair className="link-menu sair" onSair={fecharMenu} />
        </nav>
      </aside>
    </>
  );
}

export default MenuDeLado;
