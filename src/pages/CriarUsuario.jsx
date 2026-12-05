import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { Plus, Pencil, Trash2, Search, X, UserPlus } from 'lucide-react';

const formatarDataInput = (valor) => {
  if (!valor) return '';
  return String(valor).slice(0, 10);
};

export default function CriarUsuario() {
  const usuarioLogado = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('usuario') || '{}');
    } catch {
      return {};
    }
  }, []);

  const nivelLogado = (
    localStorage.getItem('nivel_acesso') ||
    usuarioLogado.nivel_acesso ||
    'GESTOR'
  )
    .toUpperCase()
    .trim();

  const isAdmin = nivelLogado === 'ADMIN';
  const podeGerirUsuarios = isAdmin || nivelLogado === 'GESTOR';

  const [usuarios, setUsuarios] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroPerfil, setFiltroPerfil] = useState('TODOS');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Campos do formulário (cadastro e edição)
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
    try {
      const res = await api.get('/api/usuarios');
      setUsuarios(
        Array.isArray(res.data) ? res.data : res.data?.usuarios || [],
      );
    } catch (err) {
      console.warn('Listagem de usuários indisponível:', err.message);
    }
  };

  useEffect(() => {
    carregarUsuarios();
  }, []);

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
    setMensagem('');
    setErro('');
    limparFormulario();
    setShowModal(true);
  };

  const handleAbrirEdicao = (u) => {
    setMensagem('');
    setErro('');
    setEditingId(u.id);
    setNome(u.nome || '');
    setEmail(u.email || '');
    setNivelAcesso((u.nivel_acesso || 'MOTORISTA').toUpperCase().trim());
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
    setMensagem('');
    setErro('');
    setSalvando(true);

    const nivelParaEnviar =
      !isAdmin && nivelAcesso === 'ADMIN' ? 'MOTORISTA' : nivelAcesso;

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
        setMensagem(res.data?.mensagem || 'Usuário atualizado com sucesso!');
      } else {
        const res = await api.post('/api/usuarios', payload);
        setMensagem(res.data?.mensagem || 'Usuário criado com sucesso!');
      }
      setShowModal(false);
      limparFormulario();
      carregarUsuarios();
    } catch (err) {
      setErro(
        err.response?.data?.mensagem ||
          err.response?.data?.erro ||
          (editingId ? 'Erro ao atualizar usuário.' : 'Erro ao criar usuário.'),
      );
    } finally {
      setSalvando(false);
    }
  };

  const handleDelete = async (u) => {
    if (!podeGerirUsuarios) return;

    if (usuarioLogado?.id && String(u.id) === String(usuarioLogado.id)) {
      alert('Não é possível excluir o próprio usuário atualmente autenticado.');
      return;
    }

    if (!isAdmin && (u.nivel_acesso || '').toUpperCase().trim() === 'ADMIN') {
      alert('Apenas um ADMIN pode excluir um usuário ADMIN.');
      return;
    }

    if (confirm(`Deseja realmente excluir o usuário "${u.nome}"?`)) {
      setMensagem('');
      setErro('');
      try {
        const res = await api.delete(`/api/usuarios/${u.id}`);
        setMensagem(res.data?.mensagem || 'Usuário excluído com sucesso!');
        carregarUsuarios();
      } catch (err) {
        const msgErro =
          err.response?.data?.mensagem ||
          err.response?.data?.erro ||
          'Erro ao excluir usuário.';
        setErro(msgErro);
        alert(msgErro);
      }
    }
  };

  const usuariosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase();
    return usuarios.filter((u) => {
      const combinaTexto =
        (u.nome && u.nome.toLowerCase().includes(termo)) ||
        (u.email && u.email.toLowerCase().includes(termo)) ||
        (u.nivel_acesso && u.nivel_acesso.toLowerCase().includes(termo));

      const nivel = (u.nivel_acesso || '').toUpperCase();
      let combinaPerfil = true;
      if (filtroPerfil === 'MOTORISTA_SIM') {
        combinaPerfil = Boolean(u.eh_motorista);
      } else if (filtroPerfil !== 'TODOS') {
        combinaPerfil = nivel === filtroPerfil;
      }

      return combinaTexto && combinaPerfil;
    });
  }, [usuarios, busca, filtroPerfil]);

  return (
    <>
      <div className="page-header">
        <h1 className="page-title" style={{ margin: 0 }}>
          Gestão de Usuários
        </h1>

        {podeGerirUsuarios && (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-primary" onClick={handleOpenModalNovo}>
              <Plus size={18} /> Novo Usuário
            </button>
          </div>
        )}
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

      {/* BARRA DE FILTROS */}
      <div
        style={{
          display: 'flex',
          gap: '12px',
          marginBottom: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
          <Search
            size={18}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94a3b8',
            }}
          />
          <input
            className="input-control"
            style={{ paddingLeft: '38px' }}
            placeholder="Buscar por nome, e-mail ou função..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <select
          className="input-control"
          style={{ width: 'auto', minWidth: '180px' }}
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

      {/* TABELA DE LISTAGEM */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Nível de Acesso</th>
              <th>Motorista</th>
              {podeGerirUsuarios && (
                <th style={{ textAlign: 'center' }}>Ações</th>
              )}
            </tr>
          </thead>
          <tbody>
            {usuariosFiltrados.length > 0 ? (
              usuariosFiltrados.map((u) => {
                const ehProprioUsuario =
                  usuarioLogado?.id &&
                  String(u.id) === String(usuarioLogado.id);
                const alvoEhAdmin =
                  (u.nivel_acesso || '').toUpperCase().trim() === 'ADMIN';
                const podeExcluirLinha =
                  podeGerirUsuarios &&
                  !ehProprioUsuario &&
                  (isAdmin || !alvoEhAdmin);

                return (
                  <tr key={u.id}>
                    <td
                      data-label="Nome"
                      style={{ fontWeight: 'bold', color: '#60a5fa' }}
                    >
                      {u.nome}
                    </td>
                    <td data-label="E-mail">{u.email}</td>
                    <td
                      data-label="Nível de Acesso"
                      style={{ fontWeight: 600 }}
                    >
                      {u.nivel_acesso}
                    </td>
                    <td data-label="Motorista">
                      {u.eh_motorista ? (
                        <span className="status-badge status-disponivel">
                          SIM
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>Não</span>
                      )}
                    </td>
                    {podeGerirUsuarios && (
                      <td data-label="Ações" style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(u)}
                            className="btn-icon-primary"
                            title="Editar Usuário"
                          >
                            <Pencil size={18} />
                          </button>
                          {podeExcluirLinha && (
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              className="btn-icon-danger"
                              title="Excluir Usuário"
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={podeGerirUsuarios ? '5' : '4'}
                  style={{ textAlign: 'center', padding: '24px' }}
                >
                  Nenhum usuário encontrado.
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
                  ? `Editar Usuário #${editingId}`
                  : 'Cadastrar Novo Usuário'}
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
                  <label
                    className="form-label"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      color: '#cbd5e1',
                    }}
                  >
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
                  <label
                    className="form-label"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      color: '#cbd5e1',
                    }}
                  >
                    E-mail *
                  </label>
                  <input
                    className="input-control"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="usuario@empresa.com"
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
                  <label
                    className="form-label"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      color: '#cbd5e1',
                    }}
                  >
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
                  <label
                    className="form-label"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      color: '#cbd5e1',
                    }}
                  >
                    Função / Nível de Acesso *
                  </label>
                  <select
                    className="input-control"
                    value={nivelAcesso}
                    onChange={(e) => setNivelAcesso(e.target.value)}
                  >
                    <option value="MOTORISTA">MOTORISTA</option>
                    <option value="GESTOR">GESTOR</option>
                    {isAdmin && <option value="ADMIN">ADMIN</option>}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label
                  className="form-label"
                  style={{
                    display: 'block',
                    marginBottom: '4px',
                    color: '#cbd5e1',
                  }}
                >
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
                Usuário atua como motorista (aparecerá na listagem de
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
                    <label
                      className="form-label"
                      style={{
                        display: 'block',
                        marginBottom: '4px',
                        color: '#cbd5e1',
                      }}
                    >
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
                    <label
                      className="form-label"
                      style={{
                        display: 'block',
                        marginBottom: '4px',
                        color: '#cbd5e1',
                      }}
                    >
                      Categoria CNH
                    </label>
                    <input
                      className="input-control"
                      type="text"
                      value={categoriaCnh}
                      onChange={(e) => setCategoriaCnh(e.target.value)}
                      placeholder="Ex: B, D, AE"
                      maxLength={5}
                    />
                  </div>

                  <div className="form-group">
                    <label
                      className="form-label"
                      style={{
                        display: 'block',
                        marginBottom: '4px',
                        color: '#cbd5e1',
                      }}
                    >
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
                  ? 'Como ADMIN, você pode criar, editar e excluir usuários MOTORISTA, GESTOR ou ADMIN e definir quem atua como motorista.'
                  : 'Como GESTOR, você pode criar, editar e excluir usuários MOTORISTA ou GESTOR e definir quem atua como motorista.'}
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
                    ? 'Salvando...'
                    : editingId
                      ? 'Atualizar Usuário'
                      : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
