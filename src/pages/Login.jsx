import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  BarChart3,
  Users,
  Mail,
  Lock,
  ArrowRight,
} from 'lucide-react';
import api from '../services/api';

const formatarCPF = (valor = '') => {
  const digitos = String(valor).replace(/\D/g, '').slice(0, 11);

  return digitos
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  // Estados do modal de recuperação / reset de senha via CPF
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCpf, setResetCpf] = useState('');
  const [resetNovaSenha, setResetNovaSenha] = useState('');
  const [resetMensagem, setResetMensagem] = useState('');
  const [resetErro, setResetErro] = useState('');
  const [carregandoReset, setCarregandoReset] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      const response = await api.post('/api/auth/login', { email, senha });

      const usuario = response.data.usuario || {};
      const nivel = (usuario.nivel_acesso || usuario.nivel || 'MOTORISTA')
        .toUpperCase()
        .trim();

      localStorage.setItem('token', response.data.token);
      localStorage.setItem(
        'usuario',
        JSON.stringify({ ...usuario, nivel_acesso: nivel }),
      );
      localStorage.setItem('nivel_acesso', nivel);

      if (nivel === 'MOTORISTA') {
        navigate('/checklists', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      if (err.response && err.response.data && err.response.data.mensagem) {
        setErro(err.response.data.mensagem);
      } else if (err.response && err.response.data && err.response.data.erro) {
        setErro(err.response.data.erro);
      } else {
        setErro(
          'Erro ao ligar ao servidor. Verifique se o back-end está em execução.',
        );
      }
    } finally {
      setCarregando(false);
    }
  };

  const abrirModalReset = () => {
    setResetEmail(email);
    setResetCpf('');
    setResetNovaSenha('');
    setResetMensagem('');
    setResetErro('');
    setShowResetModal(true);
  };

  const handleResetarSenha = async (e) => {
    e.preventDefault();
    setResetMensagem('');
    setResetErro('');
    setCarregandoReset(true);

    try {
      const response = await api.post('/api/auth/resetar-senha', {
        email: resetEmail.trim(),
        cpf: resetCpf.trim(),
        novaSenha: resetNovaSenha,
      });

      setResetMensagem(
        response.data?.mensagem ||
          'Senha redefinida com sucesso! Já pode iniciar sessão.',
      );
      setEmail(resetEmail.trim());
      setSenha('');
      setResetCpf('');
      setResetNovaSenha('');
    } catch (err) {
      setResetErro(
        err.response?.data?.erro ||
          err.response?.data?.mensagem ||
          'Não foi possível redefinir a senha.',
      );
    } finally {
      setCarregandoReset(false);
    }
  };

  return (
    <>
      <style>{`
        .login-wrapper {
          position: relative;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          padding: 24px 16px;
          background-color: #0b1e3b;
          background-image: linear-gradient(
              135deg,
              rgba(7, 25, 54, 0.86) 0%,
              rgba(11, 35, 74, 0.72) 50%,
              rgba(7, 25, 54, 0.82) 100%
            ),
            url('/bg-login.png');
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          box-sizing: border-box;
        }

        .login-side-branding {
          position: absolute;
          top: 36px;
          left: 44px;
          color: #ffffff;
          max-width: 240px;
          z-index: 2;
        }

        .login-side-branding h1 {
          margin: 0;
          font-size: 1.55rem;
          font-weight: 700;
          line-height: 1.25;
          letter-spacing: -0.01em;
        }

        .login-side-divider {
          width: 36px;
          height: 3px;
          background-color: #3b82f6;
          border-radius: 2px;
          margin: 14px 0 22px;
        }

        .login-pillars {
          display: flex;
          flex-direction: column;
          gap: 14px;
          font-size: 0.92rem;
          color: #e2e8f0;
        }

        .login-pillar-item {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .login-card {
          position: relative;
          z-index: 2;
          background-color: #ffffff;
          padding: 36px 36px 28px;
          border-radius: 16px;
          box-shadow: 0 20px 45px rgba(2, 12, 27, 0.45);
          width: 100%;
          max-width: 400px;
          box-sizing: border-box;
        }

        .login-logo-box {
          display: flex;
          justify-content: center;
          align-items: center;
          margin-bottom: 8px;
        }

        .login-logo-box img {
          max-width: 250px;
          max-height: 155px;
          width: auto;
          height: auto;
          object-fit: contain;
        }

        .login-input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .login-input-icon {
          position: absolute;
          left: 12px;
          color: #64748b;
          pointer-events: none;
        }

        .login-input {
          width: 100%;
          padding: 11px 12px 11px 38px;
          border-radius: 8px;
          border: 1px solid #cbd5e1;
          background-color: #eef2f6;
          color: #0f172a;
          font-size: 0.94rem;
          box-sizing: border-box;
          outline: none;
          transition: border-color 0.2s, background-color 0.2s;
        }

        .login-input:focus {
          border-color: #2563eb;
          background-color: #ffffff;
        }

        .login-footer {
          position: relative;
          z-index: 2;
          margin-top: 24px;
          text-align: center;
          color: #cbd5e1;
          font-size: 0.78rem;
          line-height: 1.5;
        }

        @media (max-width: 900px) {
          .login-side-branding {
            display: none;
          }
        }
      `}</style>

      <div className="login-wrapper">
        {/* Texto e pilares laterais */}
        <div className="login-side-branding">
          <h1>Mais quilômetros para o seu negócio</h1>
          <div className="login-side-divider" />
          <div className="login-pillars">
            <div className="login-pillar-item">
              <ShieldCheck size={18} color="#60a5fa" />
              <span>Segurança</span>
            </div>
            <div className="login-pillar-item">
              <BarChart3 size={18} color="#60a5fa" />
              <span>Eficiência</span>
            </div>
            <div className="login-pillar-item">
              <Users size={18} color="#60a5fa" />
              <span>Controle</span>
            </div>
          </div>
        </div>

        {/* Card Central de Login */}
        <div className="login-card">
          <div className="login-logo-box">
            <img src="/logo-frota-604x432.png" alt="Logo Gestão de Frotas" />
          </div>

          <h2
            style={{
              textAlign: 'center',
              color: '#0f172a',
              fontSize: '1.65rem',
              fontWeight: 700,
              margin: '0 0 4px',
            }}
          >
            Gestão de Frotas
          </h2>
          <p
            style={{
              textAlign: 'center',
              color: '#64748b',
              fontSize: '0.9rem',
              margin: '0 0 22px',
            }}
          >
            Faça login para acessar o sistema
          </p>

          {erro && (
            <div
              style={{
                backgroundColor: '#fef2f2',
                color: '#dc2626',
                padding: '10px',
                borderRadius: '6px',
                marginBottom: '16px',
                fontSize: '0.85rem',
                textAlign: 'center',
                border: '1px solid #fecaca',
              }}
            >
              {erro}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: '16px' }}>
              <label
                style={{
                  display: 'block',
                  color: '#1e293b',
                  fontSize: '0.875rem',
                  marginBottom: '6px',
                  fontWeight: 700,
                }}
              >
                E-mail
              </label>
              <div className="login-input-wrapper">
                <Mail size={17} className="login-input-icon" />
                <input
                  type="email"
                  className="login-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="seu.email@empresa.com"
                />
              </div>
            </div>

            <div style={{ marginBottom: '10px' }}>
              <label
                style={{
                  display: 'block',
                  color: '#1e293b',
                  fontSize: '0.875rem',
                  marginBottom: '6px',
                  fontWeight: 700,
                }}
              >
                Senha
              </label>
              <div className="login-input-wrapper">
                <Lock size={17} className="login-input-icon" />
                <input
                  type="password"
                  className="login-input"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  required
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginBottom: '20px',
              }}
            >
              <button
                type="button"
                onClick={abrirModalReset}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#1d4ed8',
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'underline',
                }}
              >
                Esqueci a senha
              </button>
            </div>

            <button
              type="submit"
              disabled={carregando}
              style={{
                width: '100%',
                backgroundColor: carregando ? '#93c5fd' : '#1d63dc',
                color: '#ffffff',
                padding: '12px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 600,
                cursor: carregando ? 'not-allowed' : 'pointer',
                fontSize: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              {carregando ? (
                'A entrar...'
              ) : (
                <>
                  <span>Entrar</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <p
            style={{
              textAlign: 'center',
              color: '#64748b',
              fontSize: '0.78rem',
              margin: '20px 0 0',
            }}
          >
            Ou contacte o administrador em caso de dúvidas.
          </p>
        </div>

        {/* Rodapé */}
        <footer className="login-footer">
          <div>© 2026 Gestão de Frotas &nbsp;|&nbsp; Versão 1.0</div>
          <div>Movendo o seu negócio para o futuro</div>
        </footer>

        {/* MODAL: ESQUECI A SENHA */}
        {showResetModal && (
          <div
            onClick={() => setShowResetModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.7)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '16px',
              zIndex: 50,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: '#ffffff',
                padding: '28px',
                borderRadius: '10px',
                width: '100%',
                maxWidth: '400px',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
                color: '#0f172a',
              }}
            >
              <h3 style={{ marginTop: 0, marginBottom: '8px' }}>
                Redefinir Senha
              </h3>
              <p
                style={{
                  fontSize: '0.82rem',
                  color: '#64748b',
                  marginTop: 0,
                  marginBottom: '16px',
                  lineHeight: 1.4,
                }}
              >
                Confirme o seu e-mail e o seu CPF cadastrado para definir uma
                nova senha.
              </p>

              {resetMensagem && (
                <div
                  style={{
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    padding: '10px',
                    borderRadius: '6px',
                    marginBottom: '12px',
                    fontSize: '0.85rem',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  {resetMensagem}
                </div>
              )}

              {resetErro && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    color: '#dc2626',
                    padding: '10px',
                    borderRadius: '6px',
                    marginBottom: '12px',
                    fontSize: '0.85rem',
                    border: '1px solid #fecaca',
                  }}
                >
                  {resetErro}
                </div>
              )}

              <form onSubmit={handleResetarSenha}>
                <div style={{ marginBottom: '12px' }}>
                  <label
                    style={{
                      display: 'block',
                      color: '#334155',
                      fontSize: '0.85rem',
                      marginBottom: '4px',
                      fontWeight: 'bold',
                    }}
                  >
                    E-mail *
                  </label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    placeholder="seu.email@empresa.com"
                    style={{
                      width: '100%',
                      padding: '9px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <label
                    style={{
                      display: 'block',
                      color: '#334155',
                      fontSize: '0.85rem',
                      marginBottom: '4px',
                      fontWeight: 'bold',
                    }}
                  >
                    CPF *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={resetCpf}
                    onChange={(e) => setResetCpf(formatarCPF(e.target.value))}
                    required
                    placeholder="Ex: 119.073.866-02"
                    style={{
                      width: '100%',
                      padding: '9px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '18px' }}>
                  <label
                    style={{
                      display: 'block',
                      color: '#334155',
                      fontSize: '0.85rem',
                      marginBottom: '4px',
                      fontWeight: 'bold',
                    }}
                  >
                    Nova Senha *
                  </label>
                  <input
                    type="password"
                    value={resetNovaSenha}
                    onChange={(e) => setResetNovaSenha(e.target.value)}
                    required
                    minLength={4}
                    placeholder="Mínimo 4 caracteres"
                    style={{
                      width: '100%',
                      padding: '9px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '8px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowResetModal(false)}
                    style={{
                      padding: '9px 14px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#da1818',
                      color: '#ffff',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Fechar
                  </button>
                  <button
                    type="submit"
                    disabled={carregandoReset}
                    style={{
                      padding: '9px 14px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: carregandoReset ? '#93c5fd' : '#2563eb',
                      color: '#ffffff',
                      fontWeight: 600,
                      cursor: carregandoReset ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {carregandoReset ? 'A guardar...' : 'Redefinir'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
