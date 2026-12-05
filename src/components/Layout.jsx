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
import './Layout.css'; // Importação das regras de CSS e Responsividade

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
        <div>
          <h2 className="sidebar-title">🚚 Gestão de Frotas</h2>
          <nav className="sidebar-nav">
            {podeGerenciar && (
              <button
                onClick={() => navigate('/dashboard')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/dashboard' ? '#2563eb' : '#334155',
                }}
              >
                <LayoutDashboard size={18} /> Dashboard
              </button>
            )}

            {podeGerenciar && (
              <button
                onClick={() => navigate('/veiculos')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/veiculos' ? '#2563eb' : '#334155',
                }}
              >
                <Truck size={18} /> Veículos
              </button>
            )}

            <button
              onClick={() => navigate('/checklists')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/checklists' ? '#2563eb' : '#334155',
              }}
            >
              <CheckSquare size={18} /> Checklists
            </button>

            <button
              onClick={() => navigate('/abastecimentos')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/abastecimentos'
                    ? '#2563eb'
                    : '#334155',
              }}
            >
              <Fuel size={18} /> Abastecimentos
            </button>

            {podeGerenciar && (
              <button
                onClick={() => navigate('/motoristas')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/motoristas' ? '#2563eb' : '#334155',
                }}
              >
                <Users size={18} /> Motoristas
              </button>
            )}

            <button
              onClick={() => navigate('/manutencoes')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/manutencoes' ? '#2563eb' : '#334155',
              }}
            >
              <Wrench size={18} /> Manutenções
            </button>

            <button
              onClick={() => navigate('/avarias')}
              className="nav-btn"
              style={{
                backgroundColor:
                  location.pathname === '/avarias' ? '#2563eb' : '#334155',
              }}
            >
              <AlertTriangle size={18} /> Avarias
            </button>

            {podeGerenciar && (
              <button
                onClick={() => navigate('/pneus')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/pneus' ? '#2563eb' : '#334155',
                }}
              >
                <Disc size={18} /> Pneus
              </button>
            )}

            {podeGerenciar && (
              <button
                onClick={() => navigate('/multas')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/multas' ? '#2563eb' : '#334155',
                }}
              >
                <AlertOctagon size={18} /> Multas
              </button>
            )}

            {podeGerenciar && (
              <button
                onClick={() => navigate('/documentos')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/documentos' ? '#2563eb' : '#334155',
                }}
              >
                <FileText size={18} /> Documentos
              </button>
            )}

            {podeGerenciar && (
              <button
                onClick={() => navigate('/relatorios')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/relatorios' ? '#2563eb' : '#334155',
                }}
              >
                <FileBarChart2 size={18} /> Relatórios
              </button>
            )}

            {podeGerenciar && (
              <button
                onClick={() => navigate('/criar-usuario')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/criar-usuario'
                      ? '#2563eb'
                      : '#334155',
                }}
              >
                <UserPlus size={18} />
                Usuários
              </button>
            )}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="nav-btn"
          style={{ backgroundColor: '#ef4444' }}
        >
          <LogOut size={18} /> Sair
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
