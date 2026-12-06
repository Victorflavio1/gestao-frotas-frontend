import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Truck,
  CheckSquare,
  Fuel,
  LogOut,
  LayoutDashboard,
  Users,
  AlertOctagon,
  AlertTriangle,
  Wrench,
  Disc,
  FileText,
  FileBarChart2,
  UserPlus,
} from 'lucide-react';
import './Layout.css';

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const nivelAcesso = (
    localStorage.getItem('nivel_acesso') ||
    JSON.parse(localStorage.getItem('usuario') || '{}')?.nivel_acesso ||
    JSON.parse(localStorage.getItem('usuario') || '{}')?.nivel ||
    'MOTORISTA'
  )
    .toUpperCase()
    .trim();

  const isMotorista = nivelAcesso === 'MOTORISTA';
  const podeGerenciar = nivelAcesso === 'GESTOR' || nivelAcesso === 'ADMIN';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    localStorage.removeItem('nivel_acesso');
    navigate('/login');
  };

  return (
    <div className="layout-container">
      {/* Sidebar */}
      <aside className="layout-sidebar">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <img
              src="/android-chrome-192x192.png"
              alt="Logo Sistema Gestão de Frotas"
              className="sidebar-logo"
            />
            <h2 className="sidebar-title">Sistema Gestão de Frotas</h2>
          </div>

          <nav className="sidebar-nav" aria-label="Menu principal">
            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/dashboard' ? '#2563eb' : '#334155',
                }}
              >
                <LayoutDashboard size={17} /> Dashboard
              </button>
            )}

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/veiculos')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/veiculos' ? '#2563eb' : '#334155',
                }}
              >
                <Truck size={17} /> Veículos
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/checklists')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/checklists' ? '#2563eb' : '#334155',
              }}
            >
              <CheckSquare size={17} /> Checklists
            </button>

            <button
              type="button"
              onClick={() => navigate('/abastecimentos')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/abastecimentos'
                    ? '#2563eb'
                    : '#334155',
              }}
            >
              <Fuel size={17} /> Abastecimentos
            </button>

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/motoristas')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/motoristas' ? '#2563eb' : '#334155',
                }}
              >
                <Users size={17} /> Motoristas
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/manutencoes')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/manutencoes' ? '#2563eb' : '#334155',
              }}
            >
              <Wrench size={17} /> Manutenções
            </button>

            <button
              type="button"
              onClick={() => navigate('/avarias')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/avarias' ? '#2563eb' : '#334155',
              }}
            >
              <AlertTriangle size={17} /> Avarias
            </button>

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/pneus')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/pneus' ? '#2563eb' : '#334155',
                }}
              >
                <Disc size={17} /> Pneus
              </button>
            )}

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/multas')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/multas' ? '#2563eb' : '#334155',
                }}
              >
                <AlertOctagon size={17} /> Multas
              </button>
            )}

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/documentos')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/documentos' ? '#2563eb' : '#334155',
                }}
              >
                <FileText size={17} /> Documentos
              </button>
            )}

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/relatorios')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/relatorios' ? '#2563eb' : '#334155',
                }}
              >
                <FileBarChart2 size={17} /> Relatórios
              </button>
            )}

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/criar-usuario')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/criar-usuario'
                      ? '#2563eb'
                      : '#334155',
                }}
              >
                <UserPlus size={17} />
                Usuários
              </button>
            )}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="nav-btn logout-btn"
          style={{ backgroundColor: '#ef4444' }}
        >
          <LogOut size={17} /> Sair
        </button>
      </aside>

      {/* Conteúdo Renderizado */}
      <main className="layout-content">
        {isMotorista && location.pathname === '/manutencoes' ? null : null}
        {children}
      </main>
    </div>
  );
}
