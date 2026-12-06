import React, { useState, useEffect } from 'react';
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
  UserCog,
  X,
} from 'lucide-react';
import api from '../services/api';
import './Layout.css';

const lerUsuarioStorage = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario') || '{}') || {};
  } catch {
    return {};
  }
};

const obterIniciais = (nome = '') => {
  const partes = String(nome).trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'US';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
};

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [usuarioLogado, setUsuarioLogado] = useState(lerUsuarioStorage);
  const [showPerfilModal, setShowPerfilModal] = useState(false);

  const [nomePerfil, setNomePerfil] = useState('');
  const [emailPerfil, setEmailPerfil] = useState('');
  const [cpfPerfil, setCpfPerfil] = useState('');
  const [novaSenhaPerfil, setNovaSenhaPerfil] = useState('');
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroPerfil, setErroPerfil] = useState('');
  const [sucessoPerfil, setSucessoPerfil] = useState('');

  useEffect(() => {
    setUsuarioLogado(lerUsuarioStorage());
  }, [location.pathname]);

  const nivelAcesso = (
    usuarioLogado?.nivel_acesso ||
    usuarioLogado?.nivel ||
    localStorage.getItem('nivel_acesso') ||
    'MOTORISTA'
  )
    .toUpperCase()
    .trim();

  const nomeExibido = usuarioLogado?.nome || 'Usuário';
  const isMotorista = nivelAcesso === 'MOTORISTA';
  const podeGerenciar = nivelAcesso === 'GESTOR' || nivelAcesso === 'ADMIN';
  const podeVerVeiculos = podeGerenciar || isMotorista;

  const abrirModalPerfil = async () => {
    setErroPerfil('');
    setSucessoPerfil('');
    setNovaSenhaPerfil('');
    setNomePerfil(usuarioLogado?.nome || '');
    setEmailPerfil(usuarioLogado?.email || '');
    setCpfPerfil(usuarioLogado?.CPF || usuarioLogado?.cpf || '');
    setShowPerfilModal(true);

    try {
      const { data } = await api.get('/api/usuarios/perfil');
      if (data) {
        setNomePerfil(data.nome || '');
        setEmailPerfil(data.email || '');
        setCpfPerfil(data.CPF || '');
      }
    } catch {
      // Mantém os dados já carregados do localStorage caso a rota GET não exista ainda
    }
  };

  const handleSalvarPerfil = async (e) => {
    e.preventDefault();
    setErroPerfil('');
    setSucessoPerfil('');
    setSalvandoPerfil(true);

    try {
      const payload = {
        nome: nomePerfil.trim(),
        email: emailPerfil.trim(),
        cpf: cpfPerfil.trim(),
      };
      if (novaSenhaPerfil.trim()) {
        payload.senha = novaSenhaPerfil.trim();
      }

      const { data } = await api.put('/api/usuarios/perfil', payload);
      const atualizado = {
        ...usuarioLogado,
        nome: data.nome ?? payload.nome,
        email: data.email ?? payload.email,
        CPF: data.CPF ?? cpfPerfil.trim(),
      };

      localStorage.setItem('usuario', JSON.stringify(atualizado));
      setUsuarioLogado(atualizado);
      setNovaSenhaPerfil('');
      setSucessoPerfil(data.mensagem || 'Dados atualizados com sucesso!');
    } catch (err) {
      setErroPerfil(
        err.response?.data?.erro ||
          err.response?.data?.mensagem ||
          'Erro ao atualizar dados do perfil.',
      );
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    localStorage.removeItem('nivel_acesso');
    navigate('/');
  };

  return (
    <div className="layout-container">
      {/* Sidebar */}
      <aside className="layout-sidebar">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <img
              src="/logo-frota-604x432.png"
              alt="Logo Sistema Gestão de Frotas"
              className="sidebar-logo"
            />
            <h2 className="sidebar-title">
              Gestão de
              <br />
              Frotas
            </h2>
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

            {podeVerVeiculos && (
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

            {podeGerenciar && (
              <button
                type="button"
                onClick={() => navigate('/manutencoes')}
                className="nav-btn"
                style={{
                  backgroundColor:
                    location.pathname === '/manutencoes'
                      ? '#2563eb'
                      : '#334155',
                }}
              >
                <Wrench size={17} /> Manutenções
              </button>
            )}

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

        {/* Rodapé do usuário + Sair */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            marginTop: '12px',
          }}
        >
          <button
            type="button"
            onClick={abrirModalPerfil}
            title="Editar meus dados"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '10px',
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              backgroundColor: '#1e293b',
              color: '#f8fafc',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                minWidth: 0,
              }}
            >
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {obterIniciais(nomeExibido)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {nomeExibido}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                  {nivelAcesso}
                </div>
              </div>
            </div>
            <UserCog size={16} color="#94a3b8" style={{ flexShrink: 0 }} />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="nav-btn logout-btn"
            style={{ backgroundColor: '#ef4444' }}
          >
            <LogOut size={17} /> Sair
          </button>
        </div>
      </aside>

      {/* Conteúdo Renderizado */}
      <main className="layout-content">{children}</main>

      {/* Modal: Meu Perfil */}
      {showPerfilModal && (
        <div
          onClick={() => setShowPerfilModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '16px',
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#1e293b',
              color: '#f8fafc',
              padding: '24px',
              borderRadius: '10px',
              width: '100%',
              maxWidth: '420px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              boxShadow: '0 18px 40px rgba(0, 0, 0, 0.45)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Meus Dados</h3>
              <button
                type="button"
                onClick={() => setShowPerfilModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {erroPerfil && (
              <div
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(248, 113, 113, 0.4)',
                  color: '#fca5a5',
                  padding: '10px',
                  borderRadius: '6px',
                  fontSize: '0.84rem',
                  marginBottom: '12px',
                }}
              >
                {erroPerfil}
              </div>
            )}

            {sucessoPerfil && (
              <div
                style={{
                  backgroundColor: 'rgba(34, 197, 94, 0.16)',
                  border: '1px solid rgba(74, 222, 128, 0.4)',
                  color: '#86efac',
                  padding: '10px',
                  borderRadius: '6px',
                  fontSize: '0.84rem',
                  marginBottom: '12px',
                }}
              >
                {sucessoPerfil}
              </div>
            )}

            <form
              onSubmit={handleSalvarPerfil}
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.82rem',
                    color: '#cbd5e1',
                    marginBottom: '4px',
                  }}
                >
                  Nome completo *
                </label>
                <input
                  type="text"
                  className="input-control"
                  value={nomePerfil}
                  onChange={(e) => setNomePerfil(e.target.value)}
                  required
                />
              </div>

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.82rem',
                    color: '#cbd5e1',
                    marginBottom: '4px',
                  }}
                >
                  E-mail *
                </label>
                <input
                  type="email"
                  className="input-control"
                  value={emailPerfil}
                  onChange={(e) => setEmailPerfil(e.target.value)}
                  required
                />
              </div>

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.82rem',
                    color: '#cbd5e1',
                    marginBottom: '4px',
                  }}
                >
                  CPF
                </label>
                <input
                  type="text"
                  className="input-control"
                  value={cpfPerfil}
                  onChange={(e) => setCpfPerfil(e.target.value)}
                  placeholder="000.000.000-00"
                />
              </div>

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.82rem',
                    color: '#cbd5e1',
                    marginBottom: '4px',
                  }}
                >
                  Nova senha (opcional)
                </label>
                <input
                  type="password"
                  className="input-control"
                  value={novaSenhaPerfil}
                  onChange={(e) => setNovaSenhaPerfil(e.target.value)}
                  placeholder="Deixe em branco para manter a atual"
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowPerfilModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={salvandoPerfil}
                >
                  {salvandoPerfil ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
