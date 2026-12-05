import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  // Estados do modal de recuperação / reset de palavra-passe via CPF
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
          'Palavra-passe redefinida com sucesso! Já pode iniciar sessão.',
      );
      setEmail(resetEmail.trim());
      setSenha('');
      setResetCpf('');
      setResetNovaSenha('');
    } catch (err) {
      setResetErro(
        err.response?.data?.erro ||
          err.response?.data?.mensagem ||
          'Não foi possível redefinir a palavra-passe.',
      );
    } finally {
      setCarregandoReset(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#0f172a',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          padding: '40px',
          borderRadius: '8px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          width: '100%',
          maxWidth: '380px',
        }}
      >
        <h2
          style={{ textAlign: 'center', color: '#0f172a', marginBottom: '8px' }}
        >
          🚚 Gestão de Frotas
        </h2>
        <p
          style={{
            textAlign: 'center',
            color: '#64748b',
            fontSize: '0.9rem',
            marginBottom: '24px',
          }}
        >
          Introduza os seus dados para aceder ao sistema
        </p>

        {erro && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              color: '#dc2626',
              padding: '10px',
              borderRadius: '4px',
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
                color: '#334155',
                fontSize: '0.875rem',
                marginBottom: '6px',
                fontWeight: 'bold',
              }}
            >
              E-mail
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="seu.email@empresa.com"
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label
              style={{
                display: 'block',
                color: '#334155',
                fontSize: '0.875rem',
                marginBottom: '6px',
                fontWeight: 'bold',
              }}
            >
              Palavra-passe
            </label>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              placeholder="••••••••"
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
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
                color: '#2563eb',
                fontSize: '0.85rem',
                cursor: 'pointer',
                padding: 0,
                textDecoration: 'underline',
              }}
            >
              Esqueci a palavra-passe
            </button>
          </div>

          <button
            type="submit"
            disabled={carregando}
            style={{
              width: '100%',
              backgroundColor: carregando ? '#93c5fd' : '#2563eb',
              color: '#ffffff',
              padding: '12px',
              borderRadius: '6px',
              border: 'none',
              fontWeight: 'bold',
              cursor: carregando ? 'not-allowed' : 'pointer',
              fontSize: '1rem',
            }}
          >
            {carregando ? 'A entrar...' : 'Entrar'}
          </button>
        </form>
      </div>

      {/* MODAL: ESQUECI A PALAVRA-PASSE */}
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
              borderRadius: '8px',
              width: '100%',
              maxWidth: '400px',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
              color: '#0f172a',
            }}
          >
            <h3 style={{ marginTop: 0, marginBottom: '8px' }}>
              Redefinir Palavra-passe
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
              Como este ambiente académico não envia e-mails, confirme o seu
              e-mail e o seu CPF cadastrado para definir uma nova palavra-passe.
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
                  value={resetCpf}
                  onChange={(e) => setResetCpf(e.target.value)}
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
                  Nova Palavra-passe *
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
                    backgroundColor: '#f1f5f9',
                    color: '#334155',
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
  );
}
