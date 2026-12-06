import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  UserPlus,
  Shield,
  RotateCcw,
} from 'lucide-react';

const thStyle = {
  verticalAlign: 'middle',
  padding: '12px 16px',
};

const tdStyle = {
  verticalAlign: 'middle',
  padding: '12px 16px',
};

const fieldLabelStyle = {
  display: 'block',
  marginBottom: '4px',
  fontSize: '0.82rem',
  color: '#cbd5e1',
};

const CATEGORIAS_CNH = ['ACC', 'A', 'B', 'C', 'D', 'E', 'AB', 'AC', 'AD', 'AE'];

const formatarDataInput = (valor) => {
  if (!valor) return '';
  return String(valor).slice(0, 10);
};

export default function CriarUsuario() {
  const usuarioLogado = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('usuario') || '{}') || {};
    } catch {
      return {};
    }
  }, []);

  const nivelLogado = useMemo(() => {
    const bruto =
      localStorage.getItem('nivel_acesso') ||
      usuarioLogado?.nivel_acesso ||
      usuarioLogado?.nivel ||
      'MOTORISTA';
    return String(bruto).toUpperCase().trim();
  }, [usuarioLogado]);

  const isAdmin = nivelLogado === 'ADMIN';
  const isGestor = nivelLogado === 'GESTOR';
  const podeGerirUsuarios = isAdmin || isGestor;

  const [usuarios, setUsuarios] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroPerfil, setFiltroPerfil] = useState('TODOS');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nivelAcesso, setNivelAcesso] = useState('MOTORISTA');
  const [cpf, setCpf] = useState('');
  const [ehMotorista, setEhMotorista] = useState(false);
  const [cnh, setCnh] = useState('');
  const [categoriaCnh, setCategoriaCnh] = useState('');
  const [vencimentoCnh, setVencimentoCnh] = useState('');

  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregarUsuarios = async () => {
    if (!podeGerirUsuarios) {
      setUsuarios([]);
      return;
    }
    try {
      const res = await api.get('/api/usuarios');
      setUsuarios(
        Array.isArray(res.data) ? res.data : res.data?.usuarios || [],
      );
    } catch (err) {
      console.warn('Listagem de utilizadores indisponível:', err.message);
    }
  };

  useEffect(() => {
    carregarUsuarios();
  }, [podeGerirUsuarios]);

  const limparFormulario = () => {
    setEditingId(null);
    setNome('');
    setEmail('');
    setSenha('');
    setNivelAcesso('MOTORISTA');
    setCpf('');
    setEhMotorista(false);
    setCnh('');
    setCategoriaCnh('');
    setVencimentoCnh('');
  };

  const handleOpenModalNovo = () => {
    if (!podeGerirUsuarios) return;
    setMensagem('');
    setErro('');
    limparFormulario();
    setNivelAcesso('MOTORISTA');
    setShowModal(true);
  };

  const handleAbrirEdicao = (u) => {
    if (!podeEditarUsuario(u)) {
      alert('Você só pode editar o próprio cadastro ou usuários MOTORISTA.');
      return;
    }
    setMensagem('');
    setErro('');
    setEditingId(u.id);
    setNome(u.nome || '');
    setEmail(u.email || '');
    const nivelAtual = String(u.nivel_acesso || 'MOTORISTA')
      .toUpperCase()
      .trim();
    setNivelAcesso(nivelAtual);
    setCpf(u.CPF || u.cpf || '');
    setSenha('');
    const marcado = Boolean(u.eh_motorista);
    setEhMotorista(marcado);
    setCnh(u.cnh || '');
    setCategoriaCnh(u.categoria_cnh || '');
    setVencimentoCnh(formatarDataInput(u.vencimento_cnh));
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!podeGerirUsuarios) return;

    setMensagem('');
    setErro('');
    setSalvando(true);

    const nivelSolicitado = String(nivelAcesso || 'MOTORISTA')
      .toUpperCase()
      .trim();

    const editandoProprioUsuario =
      editingId &&
      usuarioLogado?.id &&
      String(editingId) === String(usuarioLogado.id);

    const nivelParaEnviar = isGestor
      ? editandoProprioUsuario
        ? 'GESTOR'
        : 'MOTORISTA'
      : nivelSolicitado;

    const payload = {
      nome: nome.trim(),
      email: email.trim(),
      nivel_acesso: nivelParaEnviar,
      cpf: cpf.trim() || null,
      eh_motorista: ehMotorista ? 1 : 0,
      cnh: ehMotorista ? cnh.trim() || null : null,
      categoria_cnh: ehMotorista ? categoriaCnh.trim() || null : null,
      vencimento_cnh: ehMotorista ? vencimentoCnh || null : null,
    };

    if (!editingId) {
      payload.senha = senha;
    } else if (senha.trim()) {
      payload.senha = senha;
    }

    try {
      if (editingId) {
        const res = await api.put(`/api/usuarios/${editingId}`, payload);
        setMensagem(res.data?.mensagem || 'Utilizador atualizado com sucesso!');
      } else {
        const res = await api.post('/api/usuarios', payload);
        setMensagem(res.data?.mensagem || 'Utilizador criado com sucesso!');
      }
      setShowModal(false);
      limparFormulario();
      carregarUsuarios();
    } catch (err) {
      setErro(
        err.response?.data?.mensagem ||
          err.response?.data?.erro ||
          (editingId
            ? 'Erro ao atualizar utilizador.'
            : 'Erro ao criar utilizador.'),
      );
    } finally {
      setSalvando(false);
    }
  };

  const podeEditarUsuario = (u) => {
    if (!podeGerirUsuarios) return false;
    if (isAdmin) return true;
    if (isGestor) {
      const ehProprio =
        usuarioLogado?.id && String(u.id) === String(usuarioLogado.id);
      const nivelAlvo = String(u.nivel_acesso || '')
        .toUpperCase()
        .trim();
      return Boolean(ehProprio) || nivelAlvo === 'MOTORISTA';
    }
    return false;
  };

  const podeExcluirUsuario = (u) => {
    if (!podeGerirUsuarios) return false;
    if (usuarioLogado?.id && String(u.id) === String(usuarioLogado.id)) {
      return false;
    }
    const nivelAlvo = String(u.nivel_acesso || '')
      .toUpperCase()
      .trim();
    if (isAdmin) return true;
    if (isGestor) return nivelAlvo === 'MOTORISTA';
    return false;
  };

  const handleDelete = async (u) => {
    if (!podeExcluirUsuario(u)) {
      alert('Você não tem permissão para excluir este utilizador.');
      return;
    }

    if (confirm(`Deseja realmente excluir o utilizador "${u.nome}"?`)) {
      setMensagem('');
      setErro('');
      try {
        const res = await api.delete(`/api/usuarios/${u.id}`);
        setMensagem(res.data?.mensagem || 'Utilizador excluído com sucesso!');
        carregarUsuarios();
      } catch (err) {
        const msgErro =
          err.response?.data?.mensagem ||
          err.response?.data?.erro ||
          'Erro ao excluir utilizador.';
        setErro(msgErro);
        alert(msgErro);
      }
    }
  };

  const usuariosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    return usuarios.filter((u) => {
      const combinaTexto =
        !termo ||
        (u.nome && u.nome.toLowerCase().includes(termo)) ||
        (u.email && u.email.toLowerCase().includes(termo)) ||
        (u.nivel_acesso && u.nivel_acesso.toLowerCase().includes(termo));

      const nivel = String(u.nivel_acesso || '').toUpperCase();
      let combinaPerfil = true;
      if (filtroPerfil === 'MOTORISTA_SIM') {
        combinaPerfil = Boolean(u.eh_motorista);
      } else if (filtroPerfil !== 'TODOS') {
        combinaPerfil = nivel === filtroPerfil;
      }

      return combinaTexto && combinaPerfil;
    });
  }, [usuarios, busca, filtroPerfil]);

  const temFiltroAtivo = Boolean(busca.trim() || filtroPerfil !== 'TODOS');

  const limparFiltros = () => {
    setBusca('');
    setFiltroPerfil('TODOS');
  };

  if (!podeGerirUsuarios) {
    return (
      <div className="page-header" style={{ marginBottom: '16px' }}>
        <h1 className="page-title" style={{ margin: 0 }}>
          Acesso restrito
        </h1>
        <p style={{ color: '#94a3b8', marginTop: '8px' }}>
          Seu perfil (MOTORISTA) não possui permissão para gerenciar
          utilizadores.
        </p>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .header-actions-container {
          display: flex;
          gap: 10px;
          align-items: center;
          flex-wrap: wrap;
        }

        .filter-card {
          background-color: #1e293b;
          border-radius: 8px;
          padding: 16px;
          margin-bottom: 16px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 12px;
        }

        input[type="date"] {
          color-scheme: dark;
        }

        input[type="date"]::-webkit-calendar-picker-indicator {
          filter: invert(1) brightness(1.1);
          opacity: 0.9;
          cursor: pointer;
        }

        input[type="date"]::-webkit-calendar-picker-indicator:hover {
          opacity: 1;
        }
      `}</style>

      <div className="page-header" style={{ marginBottom: '16px' }}>
        <h1
          className="page-title"
          style={{
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <UserPlus size={24} />
          Gestão de Utilizadores
        </h1>

        <div className="header-actions-container">
          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenModalNovo}
          >
            <Plus size={18} /> Novo Utilizador
          </button>
        </div>
      </div>

      {mensagem && (
        <div
          style={{
            backgroundColor: 'rgba(34, 197, 94, 0.15)',
            color: '#4ade80',
            padding: '10px 14px',
            borderRadius: '8px',
            marginBottom: '14px',
            border: '1px solid rgba(34, 197, 94, 0.35)',
          }}
        >
          {mensagem}
        </div>
      )}

      {erro && !showModal && (
        <div
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.15)',
            color: '#f87171',
            padding: '10px 14px',
            borderRadius: '8px',
            marginBottom: '14px',
            border: '1px solid rgba(239, 68, 68, 0.35)',
          }}
        >
          {erro}
        </div>
      )}

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-usuario"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Search size={14} /> Pesquisa
          </label>
          <input
            id="filtro-busca-usuario"
            className="input-control"
            placeholder="Buscar por nome, e-mail ou função..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-perfil-usuario"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Shield size={14} /> Perfil
          </label>
          <select
            id="filtro-perfil-usuario"
            className="input-control"
            value={filtroPerfil}
            onChange={(e) => setFiltroPerfil(e.target.value)}
          >
            <option value="TODOS">Todos os Perfis</option>
            <option value="ADMIN">ADMIN</option>
            <option value="GESTOR">GESTOR</option>
            <option value="MOTORISTA">MOTORISTA</option>
            <option value="MOTORISTA_SIM">Atua como Motorista</option>
          </select>
        </div>
      </div>

      {temFiltroAtivo && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginBottom: '12px',
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={limparFiltros}
            style={{ padding: '6px 12px' }}
          >
            <RotateCcw size={15} /> Limpar Filtros
          </button>
        </div>
      )}

      {/* TABELA DE LISTAGEM */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'left' }}>NOME</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>E-MAIL</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>
                NÍVEL DE ACESSO
              </th>
              <th style={{ ...thStyle, textAlign: 'center' }}>
                MOTORISTA / CNH
              </th>
              <th
                style={{
                  ...thStyle,
                  textAlign: 'center',
                  width: '120px',
                }}
              >
                AÇÕES
              </th>
            </tr>
          </thead>
          <tbody>
            {usuariosFiltrados.length > 0 ? (
              usuariosFiltrados.map((u) => {
                const podeExcluirLinha = podeExcluirUsuario(u);
                const nivel = String(u.nivel_acesso || '')
                  .toUpperCase()
                  .trim();
                const badgeNivelStyle =
                  nivel === 'ADMIN'
                    ? {
                        backgroundColor: 'rgba(59, 130, 246, 0.16)',
                        color: '#60a5fa',
                        border: '1px solid rgba(59, 130, 246, 0.35)',
                      }
                    : nivel === 'GESTOR'
                      ? {
                          backgroundColor: 'rgba(245, 158, 11, 0.16)',
                          color: '#fbbf24',
                          border: '1px solid rgba(245, 158, 11, 0.35)',
                        }
                      : {
                          backgroundColor: 'rgba(148, 163, 184, 0.14)',
                          color: '#cbd5e1',
                          border: '1px solid rgba(148, 163, 184, 0.25)',
                        };

                return (
                  <tr key={u.id}>
                    <td
                      data-label="Nome"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#60a5fa',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {u.nome}
                    </td>

                    <td data-label="E-mail" style={tdStyle}>
                      {u.email}
                    </td>

                    <td
                      data-label="Nível de Acesso"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span
                        className="status-badge"
                        style={{
                          ...badgeNivelStyle,
                          display: 'inline-block',
                          minWidth: '92px',
                          textAlign: 'center',
                        }}
                      >
                        {nivel || '-'}
                      </span>
                    </td>

                    <td
                      data-label="Motorista / CNH"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {u.eh_motorista ? (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            flexWrap: 'wrap',
                            justifyContent: 'center',
                          }}
                        >
                          <span className="status-badge status-disponivel">
                            SIM
                          </span>
                          {u.categoria_cnh && (
                            <span
                              style={{
                                fontSize: '0.82rem',
                                fontWeight: 600,
                                color: '#e2e8f0',
                                backgroundColor: 'rgba(30, 41, 59, 0.85)',
                                padding: '2px 7px',
                                borderRadius: '6px',
                                border: '1px solid rgba(148, 163, 184, 0.25)',
                              }}
                            >
                              Cat. {String(u.categoria_cnh).toUpperCase()}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>Não</span>
                      )}
                    </td>

                    <td
                      data-label="Ações"
                      style={{ ...tdStyle, textAlign: 'center' }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '12px',
                        }}
                      >
                        {podeEditarUsuario(u) && (
                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(u)}
                            className="btn-icon-primary"
                            title="Editar Utilizador"
                          >
                            <Pencil size={18} />
                          </button>
                        )}

                        {podeExcluirLinha && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u)}
                            className="btn-icon-danger"
                            title="Excluir Utilizador"
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan="5"
                  style={{ ...tdStyle, textAlign: 'center', padding: '24px' }}
                >
                  Nenhum utilizador encontrado para os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL DE CADASTRO / EDIÇÃO */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <UserPlus size={20} style={{ marginRight: '8px' }} />
                {editingId
                  ? `Editar Utilizador #${editingId}`
                  : 'Cadastrar Novo Utilizador'}
              </h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            {erro && (
              <div
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  marginBottom: '12px',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                }}
              >
                {erro}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                <div className="form-group">
                  <label className="form-label" style={fieldLabelStyle}>
                    Nome completo *
                  </label>
                  <input
                    className="input-control"
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    placeholder="Ex: João da Silva"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={fieldLabelStyle}>
                    E-mail *
                  </label>
                  <input
                    className="input-control"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="utilizador@empresa.com"
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                <div className="form-group">
                  <label className="form-label" style={fieldLabelStyle}>
                    {editingId ? 'Nova Senha (opcional)' : 'Senha *'}
                  </label>
                  <input
                    className="input-control"
                    type="password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    required={!editingId}
                    minLength={senha || !editingId ? 4 : undefined}
                    placeholder={
                      editingId
                        ? 'Deixe em branco para manter'
                        : 'Mínimo 4 caracteres'
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={fieldLabelStyle}>
                    Função / Nível de Acesso *
                  </label>
                  <select
                    className="input-control"
                    value={isGestor ? 'MOTORISTA' : nivelAcesso}
                    onChange={(e) => setNivelAcesso(e.target.value)}
                    disabled={isGestor}
                  >
                    <option value="MOTORISTA">MOTORISTA</option>
                    {isAdmin && <option value="GESTOR">GESTOR</option>}
                    {isAdmin && <option value="ADMIN">ADMIN</option>}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" style={fieldLabelStyle}>
                  CPF (confirmação para recuperação de senha)
                </label>
                <input
                  className="input-control"
                  type="text"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value)}
                  placeholder="Ex: 119.073.866-02"
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  color: '#e2e8f0',
                }}
              >
                <input
                  type="checkbox"
                  checked={ehMotorista}
                  onChange={(e) => setEhMotorista(e.target.checked)}
                />
                Utilizador atua como motorista (aparecerá na listagem de
                motoristas)
              </label>

              {ehMotorista && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr',
                    gap: '12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.55)',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                  }}
                >
                  <div className="form-group">
                    <label className="form-label" style={fieldLabelStyle}>
                      CNH
                    </label>
                    <input
                      className="input-control"
                      type="text"
                      value={cnh}
                      onChange={(e) => setCnh(e.target.value)}
                      placeholder="Número da CNH"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={fieldLabelStyle}>
                      Categoria CNH
                    </label>
                    <select
                      className="input-control"
                      value={categoriaCnh}
                      onChange={(e) => setCategoriaCnh(e.target.value)}
                    >
                      <option value="">Selecione</option>
                      {CATEGORIAS_CNH.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={fieldLabelStyle}>
                      Vencimento CNH
                    </label>
                    <input
                      className="input-control"
                      type="date"
                      value={vencimentoCnh}
                      onChange={(e) => setVencimentoCnh(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <small style={{ color: '#94a3b8' }}>
                {isAdmin
                  ? 'Como ADMIN, pode criar, editar e excluir utilizadores MOTORISTA, GESTOR ou ADMIN e definir quem atua como motorista.'
                  : 'Como GESTOR, pode criar e excluir apenas utilizadores MOTORISTA e definir quem atua como motorista.'}
              </small>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={salvando}
                >
                  {salvando
                    ? 'A guardar...'
                    : editingId
                      ? 'Atualizar Utilizador'
                      : 'Criar Utilizador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
