import React, { useState, useEffect, useMemo } from 'react';
import {
  getAvarias,
  createAvaria,
  updateAvaria,
  deleteAvaria,
} from '../services/avariaService';
import { getVeiculos } from '../services/veiculoService';
import api from '../services/api';
import {
  Plus,
  Trash2,
  Edit,
  Search,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  Clock,
  X,
  Eye,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const sectionTitleStyle = {
  fontSize: '0.78rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: '#60a5fa',
  borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
  paddingBottom: '4px',
  marginBottom: '8px',
};

const fieldLabelStyle = {
  display: 'block',
  marginBottom: '4px',
  fontSize: '0.82rem',
  color: '#cbd5e1',
};

const formatarDataInput = (valor) => {
  if (!valor) return '';
  return String(valor).slice(0, 10);
};

export default function Avarias() {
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
    usuarioLogado.nivel ||
    'MOTORISTA'
  )
    .toUpperCase()
    .trim();

  const ehGestao = nivelLogado === 'GESTOR' || nivelLogado === 'ADMIN';

  const [avarias, setAvarias] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [filtroSeveridade, setFiltroSeveridade] = useState('TODAS');

  const [showModal, setShowModal] = useState(false);
  const [showDetalhesModal, setShowDetalhesModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedAvaria, setSelectedAvaria] = useState(null);

  // Campos do formulário (espelhando a tabela avarias)
  const [veiculoId, setVeiculoId] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [dataOcorrencia, setDataOcorrencia] = useState('');
  const [kmAtual, setKmAtual] = useState('');
  const [severidade, setSeveridade] = useState('MEDIA');
  const [status, setStatus] = useState('ABERTA');
  const [descricao, setDescricao] = useState('');

  const carregarDados = async () => {
    try {
      const [dataAvarias, dataVeic, resUsuarios] = await Promise.all([
        getAvarias().catch(() => []),
        getVeiculos().catch(() => []),
        ehGestao
          ? api.get('/api/usuarios').catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] }),
      ]);

      setAvarias(dataAvarias || []);
      setVeiculos(dataVeic || []);
      const listaUsuarios = Array.isArray(resUsuarios.data)
        ? resUsuarios.data
        : resUsuarios.data?.usuarios || [];
      setUsuarios(listaUsuarios);
    } catch (err) {
      console.error('Erro ao carregar avarias:', err);
    }
  };

  useEffect(() => {
    carregarDados();
  }, [ehGestao]);

  const handleSelecionarVeiculo = (novoVeiculoId) => {
    setVeiculoId(novoVeiculoId);
    if (!editingId && novoVeiculoId && !kmAtual) {
      const selecionado = veiculos.find(
        (v) => String(v.id) === String(novoVeiculoId),
      );
      if (selecionado?.km_atual) {
        setKmAtual(String(selecionado.km_atual));
      }
    }
  };

  const handleOpenModalNovo = () => {
    setEditingId(null);
    setVeiculoId('');
    setUsuarioId(usuarioLogado?.id ? String(usuarioLogado.id) : '');
    setDataOcorrencia(new Date().toISOString().split('T')[0]);
    setKmAtual('');
    setSeveridade('MEDIA');
    setStatus('ABERTA');
    setDescricao('');
    setShowModal(true);
  };

  const handleOpenModalEditar = (a) => {
    setEditingId(a.id);
    setVeiculoId(a.veiculo_id ? String(a.veiculo_id) : '');
    setUsuarioId(a.usuario_id ? String(a.usuario_id) : '');
    setDataOcorrencia(formatarDataInput(a.data_ocorrencia));
    setKmAtual(
      a.km_atual !== null && a.km_atual !== undefined ? String(a.km_atual) : '',
    );
    setSeveridade((a.severidade || 'MEDIA').toUpperCase().trim());
    setStatus((a.status || 'ABERTA').toUpperCase().trim());
    setDescricao(a.descricao || '');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      veiculo_id: Number(veiculoId),
      usuario_id:
        nivelLogado === 'MOTORISTA'
          ? usuarioLogado?.id || null
          : usuarioId
            ? Number(usuarioId)
            : null,
      data_ocorrencia: dataOcorrencia,
      km_atual: kmAtual !== '' ? Number(kmAtual) : null,
      severidade,
      status,
      descricao: descricao.trim(),
    };

    try {
      if (editingId) {
        await updateAvaria(editingId, payload);
        alert('Avaria atualizada com sucesso!');
      } else {
        await createAvaria(payload);
        alert('Avaria registrada com sucesso!');
      }
      setShowModal(false);
      carregarDados();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao salvar avaria.');
    }
  };

  const handleDelete = async (id) => {
    if (!ehGestao) return;
    if (confirm('Deseja realmente excluir este registro de avaria?')) {
      try {
        await deleteAvaria(id);
        carregarDados();
      } catch (err) {
        alert(err.response?.data?.erro || 'Erro ao excluir avaria.');
      }
    }
  };

  const avariasFiltradas = useMemo(() => {
    const termo = busca.toLowerCase();

    return avarias.filter((a) => {
      if (nivelLogado === 'MOTORISTA' && usuarioLogado?.id) {
        if (String(a.usuario_id) !== String(usuarioLogado.id)) {
          return false;
        }
      }

      const placa = a.veiculo_placa || '';
      const modelo = a.veiculo_modelo || '';
      const responsavel = a.usuario_nome || a.motorista_nome || '';
      const desc = a.descricao || '';

      const combinaTexto =
        placa.toLowerCase().includes(termo) ||
        modelo.toLowerCase().includes(termo) ||
        responsavel.toLowerCase().includes(termo) ||
        desc.toLowerCase().includes(termo);

      const st = (a.status || 'ABERTA').toUpperCase();
      const combinaStatus = filtroStatus === 'TODOS' || st === filtroStatus;

      const sev = (a.severidade || 'MEDIA').toUpperCase();
      const combinaSeveridade =
        filtroSeveridade === 'TODAS' || sev === filtroSeveridade;

      return combinaTexto && combinaStatus && combinaSeveridade;
    });
  }, [
    avarias,
    busca,
    filtroStatus,
    filtroSeveridade,
    nivelLogado,
    usuarioLogado,
  ]);

  const exportarExcel = () => {
    const dados = avariasFiltradas.map((a) => ({
      Data: a.data_ocorrencia
        ? new Date(a.data_ocorrencia).toLocaleDateString('pt-BR')
        : '-',
      Veículo: `${a.veiculo_placa || '-'} (${a.veiculo_modelo || '-'})`,
      Responsável: a.usuario_nome || a.motorista_nome || 'Não informado',
      'KM Atual':
        a.km_atual !== null && a.km_atual !== undefined
          ? Number(a.km_atual)
          : '-',
      Severidade: a.severidade || '-',
      Status: a.status || '-',
      Descrição: a.descricao || '-',
    }));

    const worksheet = XLSX.utils.json_to_sheet(dados);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Avarias');
    XLSX.writeFile(workbook, 'relatorio_avarias_frota.xlsx');
  };

  const exportarPDF = () => {
    try {
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text('Relatório de Avarias da Frota', 14, 20);

      const colunas = [
        'Data',
        'Veículo',
        'Responsável',
        'KM Atual',
        'Severidade',
        'Status',
        'Descrição',
      ];

      const linhas = avariasFiltradas.map((a) => [
        a.data_ocorrencia
          ? new Date(a.data_ocorrencia).toLocaleDateString('pt-BR')
          : '-',
        `${a.veiculo_placa || '-'} (${a.veiculo_modelo || '-'})`,
        a.usuario_nome || a.motorista_nome || 'Não informado',
        a.km_atual !== null && a.km_atual !== undefined
          ? `${Number(a.km_atual).toLocaleString('pt-BR')} km`
          : '-',
        a.severidade || '-',
        a.status || '-',
        a.descricao || '-',
      ]);

      autoTable(doc, {
        head: [colunas],
        body: linhas,
        startY: 28,
        theme: 'grid',
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [41, 128, 185] },
      });

      doc.save('relatorio_avarias_frota.pdf');
    } catch (err) {
      console.error('Erro ao gerar PDF de avarias:', err);
      alert('Erro ao gerar o arquivo PDF.');
    }
  };

  const renderSeveridadeBadge = (sevValue) => {
    const sev = (sevValue || 'MEDIA').toUpperCase().trim();
    if (sev === 'CRITICA' || sev === 'ALTA') {
      return (
        <span
          className="status-badge"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.2)',
            color: '#f87171',
          }}
        >
          {sev}
        </span>
      );
    }
    if (sev === 'BAIXA') {
      return (
        <span
          className="status-badge"
          style={{
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            color: '#60a5fa',
          }}
        >
          BAIXA
        </span>
      );
    }
    return (
      <span
        className="status-badge"
        style={{
          backgroundColor: 'rgba(234, 179, 8, 0.2)',
          color: '#eab308',
        }}
      >
        MÉDIA
      </span>
    );
  };

  const renderStatusBadge = (statusValue) => {
    const st = (statusValue || 'ABERTA').toUpperCase().trim();
    if (st === 'RESOLVIDA') {
      return (
        <span
          className="status-badge"
          style={{
            backgroundColor: 'rgba(34, 197, 94, 0.2)',
            color: '#22c55e',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <CheckCircle2 size={14} /> RESOLVIDA
        </span>
      );
    }
    if (st === 'EM_REPARO') {
      return (
        <span
          className="status-badge"
          style={{
            backgroundColor: 'rgba(234, 179, 8, 0.2)',
            color: '#eab308',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <Wrench size={14} /> EM REPARO
        </span>
      );
    }
    return (
      <span
        className="status-badge"
        style={{
          backgroundColor: 'rgba(239, 68, 68, 0.2)',
          color: '#f87171',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
        }}
      >
        <Clock size={14} /> ABERTA
      </span>
    );
  };

  return (
    <>
      <div className="page-header">
        <h1 className="page-title" style={{ margin: 0 }}>
          Controle de Avarias
        </h1>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            className="btn-secondary btn-export-excel"
            onClick={exportarExcel}
            title="Exportar Filtrados para Excel"
          >
            <FileSpreadsheet size={18} /> Excel
          </button>

          <button
            className="btn-secondary btn-export-pdf"
            onClick={exportarPDF}
            title="Exportar Filtrados para PDF"
          >
            <FileText size={18} /> PDF
          </button>

          <button className="btn-primary" onClick={handleOpenModalNovo}>
            <Plus size={18} /> Registrar Avaria
          </button>
        </div>
      </div>

      {/* BARRA DE BUSCA E FILTROS */}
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
            placeholder="Buscar por placa, modelo, responsável ou descrição..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <select
          className="input-control"
          style={{ width: 'auto', minWidth: '160px' }}
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value)}
        >
          <option value="TODOS">Todos os Status</option>
          <option value="ABERTA">Aberta</option>
          <option value="EM_REPARO">Em Reparo</option>
          <option value="RESOLVIDA">Resolvida</option>
        </select>

        <select
          className="input-control"
          style={{ width: 'auto', minWidth: '170px' }}
          value={filtroSeveridade}
          onChange={(e) => setFiltroSeveridade(e.target.value)}
        >
          <option value="TODAS">Todas Severidades</option>
          <option value="BAIXA">Baixa</option>
          <option value="MEDIA">Média</option>
          <option value="ALTA">Alta</option>
          <option value="CRITICA">Crítica</option>
        </select>
      </div>

      {/* TABELA */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Veículo</th>
              <th>Responsável</th>
              <th>KM Atual</th>
              <th>Severidade</th>
              <th>Status</th>
              <th>Descrição</th>
              <th style={{ textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {avariasFiltradas.length > 0 ? (
              avariasFiltradas.map((a) => {
                const dataFormatada = a.data_ocorrencia
                  ? new Date(a.data_ocorrencia).toLocaleDateString('pt-BR')
                  : '-';
                const podeEditarLinha =
                  ehGestao ||
                  (usuarioLogado?.id &&
                    String(a.usuario_id) === String(usuarioLogado.id));

                return (
                  <tr key={a.id}>
                    <td data-label="Data">{dataFormatada}</td>
                    <td
                      data-label="Veículo"
                      style={{ fontWeight: 'bold', color: '#60a5fa' }}
                    >
                      {a.veiculo_placa}{' '}
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                        ({a.veiculo_modelo})
                      </span>
                    </td>
                    <td data-label="Responsável">
                      {a.usuario_nome || a.motorista_nome || (
                        <span style={{ color: '#94a3b8' }}>Não informado</span>
                      )}
                    </td>
                    <td data-label="KM Atual" style={{ whiteSpace: 'nowrap' }}>
                      {a.km_atual !== null && a.km_atual !== undefined
                        ? `${Number(a.km_atual).toLocaleString('pt-BR')} km`
                        : '-'}
                    </td>
                    <td data-label="Severidade">
                      {renderSeveridadeBadge(a.severidade)}
                    </td>
                    <td data-label="Status">{renderStatusBadge(a.status)}</td>
                    <td
                      data-label="Descrição"
                      style={{
                        maxWidth: '240px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={a.descricao}
                    >
                      {a.descricao || '-'}
                    </td>
                    <td data-label="Ações" style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAvaria(a);
                            setShowDetalhesModal(true);
                          }}
                          className="btn-icon-primary"
                          title="Visualizar Detalhes"
                        >
                          <Eye size={18} />
                        </button>
                        {podeEditarLinha && (
                          <button
                            type="button"
                            onClick={() => handleOpenModalEditar(a)}
                            className="btn-icon-secondary"
                            title="Editar Avaria"
                          >
                            <Edit size={18} />
                          </button>
                        )}
                        {ehGestao && (
                          <button
                            type="button"
                            onClick={() => handleDelete(a.id)}
                            className="btn-icon-danger"
                            title="Excluir Avaria"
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
                  colSpan="8"
                  style={{ textAlign: 'center', padding: '24px' }}
                >
                  Nenhuma avaria registrada.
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
            style={{ maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <AlertTriangle size={22} style={{ marginRight: '8px' }} />
                {editingId ? `Editar Avaria #${editingId}` : 'Registrar Avaria'}
              </h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}
            >
              {/* 1. VEÍCULO E RESPONSÁVEL */}
              <div>
                <div style={sectionTitleStyle}>Veículo e Responsável</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Veículo *</label>
                    <select
                      className="input-control"
                      value={veiculoId}
                      onChange={(e) => handleSelecionarVeiculo(e.target.value)}
                      required
                    >
                      <option value="">Selecione o veículo...</option>
                      {veiculos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.placa} - {v.modelo} (
                          {Number(v.km_atual || 0).toLocaleString('pt-BR')} km)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Usuário Responsável</label>
                    {ehGestao ? (
                      <select
                        className="input-control"
                        value={usuarioId}
                        onChange={(e) => setUsuarioId(e.target.value)}
                      >
                        <option value="">Não informado</option>
                        {usuarios.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nome} ({u.nivel_acesso})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        className="input-control"
                        value={usuarioLogado?.nome || 'Usuário atual'}
                        disabled
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* 2. OCORRÊNCIA E QUILOMETRAGEM */}
              <div>
                <div style={sectionTitleStyle}>Ocorrência e Quilometragem</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Data da Ocorrência *</label>
                    <input
                      type="date"
                      className="input-control"
                      value={dataOcorrencia}
                      onChange={(e) => setDataOcorrencia(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>KM Atual</label>
                    <input
                      type="number"
                      className="input-control"
                      placeholder="Ex: 45200"
                      value={kmAtual}
                      onChange={(e) => setKmAtual(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* 3. CLASSIFICAÇÃO E DESCRIÇÃO */}
              <div>
                <div style={sectionTitleStyle}>Classificação e Descrição</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Severidade *</label>
                    <select
                      className="input-control"
                      value={severidade}
                      onChange={(e) => setSeveridade(e.target.value)}
                      required
                    >
                      <option value="BAIXA">Baixa</option>
                      <option value="MEDIA">Média</option>
                      <option value="ALTA">Alta</option>
                      <option value="CRITICA">Crítica</option>
                    </select>
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Status *</label>
                    <select
                      className="input-control"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      required
                    >
                      <option value="ABERTA">Aberta</option>
                      <option value="EM_REPARO">Em Reparo</option>
                      <option value="RESOLVIDA">Resolvida</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={fieldLabelStyle}>Descrição da Avaria *</label>
                  <textarea
                    className="input-control"
                    rows={3}
                    placeholder="Descreva o dano, peça afetada ou circunstância..."
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    required
                    style={{ resize: 'vertical' }}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  {editingId ? 'Salvar Alterações' : 'Registrar Avaria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE DETALHES */}
      {selectedAvaria && showDetalhesModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowDetalhesModal(false)}
        >
          <div
            className="modal-content"
            style={{ maxWidth: '580px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Detalhes da Avaria #{selectedAvaria.id}</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowDetalhesModal(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                fontSize: '0.9rem',
              }}
            >
              <div>
                <strong>Veículo:</strong> {selectedAvaria.veiculo_placa} -{' '}
                {selectedAvaria.veiculo_modelo}
              </div>
              <div>
                <strong>Responsável:</strong>{' '}
                {selectedAvaria.usuario_nome ||
                  selectedAvaria.motorista_nome ||
                  'Não informado'}
              </div>
              <div>
                <strong>Data da Ocorrência:</strong>{' '}
                {selectedAvaria.data_ocorrencia
                  ? new Date(selectedAvaria.data_ocorrencia).toLocaleDateString(
                      'pt-BR',
                    )
                  : '-'}
              </div>
              <div>
                <strong>KM Atual:</strong>{' '}
                {selectedAvaria.km_atual !== null &&
                selectedAvaria.km_atual !== undefined
                  ? `${Number(selectedAvaria.km_atual).toLocaleString('pt-BR')} km`
                  : '-'}
              </div>
              <div>
                <strong>Severidade:</strong> {selectedAvaria.severidade}
              </div>
              <div>
                <strong>Status:</strong> {selectedAvaria.status}
              </div>
              <div>
                <strong>Descrição:</strong> {selectedAvaria.descricao || '-'}
              </div>
            </div>
            <div className="modal-actions" style={{ marginTop: '20px' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowDetalhesModal(false)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
