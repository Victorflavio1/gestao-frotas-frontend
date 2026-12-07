import React, { useState, useEffect, useMemo } from 'react';
import {
  getMultas,
  createMulta,
  updateMulta,
  deleteMulta,
} from '../services/multaService';
import { getVeiculos } from '../services/veiculoService';
import { getMotoristas } from '../services/motoristaService';
import {
  Plus,
  Trash2,
  Edit,
  Search,
  AlertOctagon,
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Calendar,
  RotateCcw,
} from 'lucide-react';
import { exportarMultasPDF, exportarMultasExcel } from '../utils/exportUtils';

const thStyle = {
  verticalAlign: 'middle',
  padding: '12px 16px',
};

const tdStyle = {
  verticalAlign: 'middle',
  padding: '12px 16px',
};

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

const detailCardStyle = {
  backgroundColor: 'rgba(30, 41, 59, 0.72)',
  padding: '10px 12px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.12)',
};

const detailLabelStyle = {
  fontSize: '0.74rem',
  color: '#94a3b8',
  marginBottom: '3px',
};

const detailValueStyle = {
  fontWeight: 600,
  color: '#f8fafc',
  fontSize: '0.9rem',
};

const extrairDataIso = (valor) => {
  if (!valor) return '';
  const str = String(valor).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

const formatarDataPtBr = (valor) => {
  const iso = extrairDataIso(valor);
  if (!iso) return '-';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
};

export default function Multas() {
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

  const [multas, setMultas] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [motoristas, setMotoristas] = useState([]);

  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [showDetalhesModal, setShowDetalhesModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedMulta, setSelectedMulta] = useState(null);

  // Campos do Formulário
  const [veiculoId, setVeiculoId] = useState('');
  const [motoristaId, setMotoristaId] = useState('');
  const [autoInfracao, setAutoInfracao] = useState('');
  const [dataInfracao, setDataInfracao] = useState('');
  const [horaInfracao, setHoraInfracao] = useState('');
  const [localizacao, setLocalizacao] = useState('');
  const [descricaoInfracao, setDescricaoInfracao] = useState('');
  const [valor, setValor] = useState('');
  const [pontos, setPontos] = useState('');
  const [status, setStatus] = useState('PENDENTE');
  const [vencimento, setVencimento] = useState('');

  const carregarDados = async () => {
    try {
      const [dataMultas, dataVeic, dataMot] = await Promise.all([
        getMultas().catch(() => []),
        getVeiculos().catch(() => []),
        getMotoristas().catch(() => []),
      ]);
      setMultas(dataMultas || []);
      setVeiculos(dataVeic || []);
      setMotoristas(dataMot || []);
    } catch (err) {
      console.error('Erro ao carregar dados de multas:', err);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const handleOpenModalNovo = () => {
    setEditingId(null);
    setVeiculoId('');
    setMotoristaId(
      nivelLogado === 'MOTORISTA' && usuarioLogado?.id
        ? String(usuarioLogado.id)
        : '',
    );
    setAutoInfracao('');
    setDataInfracao(new Date().toISOString().split('T')[0]);
    setHoraInfracao('');
    setLocalizacao('');
    setDescricaoInfracao('');
    setValor('');
    setPontos('');
    setStatus('PENDENTE');
    setVencimento('');
    setShowModal(true);
  };

  const handleOpenModalEditar = (m) => {
    setEditingId(m.id);
    setVeiculoId(m.veiculo_id);
    setMotoristaId(m.motorista_id || '');
    setAutoInfracao(m.auto_infracao || '');
    setDataInfracao(extrairDataIso(m.data_infracao));
    setHoraInfracao(m.hora_infracao || '');
    setLocalizacao(m.localizacao || '');
    setDescricaoInfracao(m.descricao_infracao || '');
    setValor(m.valor || '');
    setPontos(m.pontos || '');
    setStatus(m.status || 'PENDENTE');
    setVencimento(extrairDataIso(m.vencimento));
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      veiculo_id: veiculoId,
      motorista_id:
        nivelLogado === 'MOTORISTA'
          ? usuarioLogado?.id
          : motoristaId
            ? Number(motoristaId)
            : null,
      auto_infracao: autoInfracao,
      data_infracao: dataInfracao,
      hora_infracao: horaInfracao || null,
      localizacao,
      descricao_infracao: descricaoInfracao,
      valor: Number(valor) || 0,
      pontos: pontos ? Number(pontos) : 0,
      status,
      vencimento: vencimento || null,
    };

    try {
      if (editingId) {
        await updateMulta(editingId, payload);
        alert('Multa atualizada com sucesso!');
      } else {
        await createMulta(payload);
        alert('Multa cadastrada com sucesso!');
      }
      setShowModal(false);
      carregarDados();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao salvar multa.');
    }
  };

  const handleDelete = async (id) => {
    if (!ehGestao) return;
    if (confirm('Deseja realmente excluir este registro de multa?')) {
      try {
        await deleteMulta(id);
        carregarDados();
      } catch (err) {
        alert('Erro ao excluir multa.');
      }
    }
  };

  const renderStatusBadge = (statusValue) => {
    const st = String(statusValue || 'PENDENTE')
      .toUpperCase()
      .trim();

    if (st === 'PAGA') {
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
          <CheckCircle2 size={14} /> PAGA
        </span>
      );
    }
    if (st === 'RECURSO') {
      return (
        <span
          className="status-badge"
          style={{
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            color: '#3b82f6',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <AlertTriangle size={14} /> RECURSO
        </span>
      );
    }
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
        <Clock size={14} /> PENDENTE
      </span>
    );
  };

  const infoDetalhes = useMemo(() => {
    if (!selectedMulta) return null;
    const placa = String(selectedMulta.veiculo_placa || '')
      .trim()
      .toUpperCase();
    const modelo = String(selectedMulta.veiculo_modelo || '').trim();
    const veiculoResumo = [placa, modelo].filter(Boolean).join(' - ') || '-';

    const dataPt = formatarDataPtBr(selectedMulta.data_infracao);
    const dataHoraTexto = selectedMulta.hora_infracao
      ? `${dataPt} às ${selectedMulta.hora_infracao}`
      : dataPt;

    return {
      veiculoResumo,
      motorista: selectedMulta.motorista_nome || 'Não informado',
      autoInfracao: selectedMulta.auto_infracao || '-',
      dataHoraTexto,
      local: selectedMulta.localizacao || '-',
      valorFormatado: Number(selectedMulta.valor || 0).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }),
      pontosTexto:
        selectedMulta.pontos !== null && selectedMulta.pontos !== undefined
          ? `${selectedMulta.pontos} pts`
          : '-',
      vencimentoTexto: formatarDataPtBr(selectedMulta.vencimento),
      descricao: selectedMulta.descricao_infracao || '-',
    };
  }, [selectedMulta]);

  const multasFiltradas = useMemo(() => {
    const termo = busca.toLowerCase().trim();

    return multas.filter((m) => {
      if (nivelLogado === 'MOTORISTA' && usuarioLogado?.id) {
        if (String(m.motorista_id) !== String(usuarioLogado.id)) {
          return false;
        }
      }

      const placa = String(m.veiculo_placa || '').toLowerCase();
      const modelo = String(m.veiculo_modelo || '').toLowerCase();
      const auto = String(m.auto_infracao || '').toLowerCase();
      const motorista = String(m.motorista_nome || '').toLowerCase();
      const st = String(m.status || 'PENDENTE')
        .toUpperCase()
        .trim();
      const dataIso = extrairDataIso(m.data_infracao);

      const combinaTexto =
        !termo ||
        placa.includes(termo) ||
        modelo.includes(termo) ||
        auto.includes(termo) ||
        motorista.includes(termo);

      const combinaStatus = filtroStatus === 'TODOS' || st === filtroStatus;
      const combinaDataInicio =
        !dataInicio || (dataIso && dataIso >= dataInicio);
      const combinaDataFim = !dataFim || (dataIso && dataIso <= dataFim);

      return (
        combinaTexto && combinaStatus && combinaDataInicio && combinaDataFim
      );
    });
  }, [
    multas,
    busca,
    filtroStatus,
    dataInicio,
    dataFim,
    nivelLogado,
    usuarioLogado,
  ]);

  const temFiltroAtivo = Boolean(
    busca.trim() || filtroStatus !== 'TODOS' || dataInicio || dataFim,
  );

  const limparFiltros = () => {
    setBusca('');
    setFiltroStatus('TODOS');
    setDataInicio('');
    setDataFim('');
  };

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
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
          <AlertOctagon size={24} />
          Gestão de Multas e Infrações
        </h1>
        <div className="header-actions-container">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => exportarMultasExcel(multasFiltradas)}
            disabled={multasFiltradas.length === 0}
            title="Exportar Filtrados para Excel"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#166534',
              color: '#fff',
            }}
          >
            <FileSpreadsheet size={18} />
            Excel
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => exportarMultasPDF(multasFiltradas)}
            disabled={multasFiltradas.length === 0}
            title="Exportar Filtrados para PDF"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#991b1b',
              color: '#fff',
            }}
          >
            <FileText size={18} /> PDF
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenModalNovo}
          >
            <Plus size={18} /> Nova Multa
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-multa"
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
            id="filtro-busca-multa"
            className="input-control"
            placeholder="Placa, auto ou motorista..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-status-multa"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Filter size={14} /> Status
          </label>
          <select
            id="filtro-status-multa"
            className="input-control"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
          >
            <option value="TODOS">Todos os Status</option>
            <option value="PENDENTE">Pendente</option>
            <option value="PAGA">Paga</option>
            <option value="RECURSO">Em Recurso</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-multa-data-inicio"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Calendar size={14} /> Data Inicial
          </label>
          <input
            id="filtro-multa-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-multa-data-fim"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Calendar size={14} /> Data Final
          </label>
          <input
            id="filtro-multa-data-fim"
            type="date"
            className="input-control"
            value={dataFim}
            min={dataInicio || undefined}
            onChange={(e) => setDataFim(e.target.value)}
          />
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

      {/* TABELA */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'left' }}>DATA</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>AUTO / INFRAÇÃO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>VEÍCULO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>MOTORISTA</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>VALOR</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>PONTOS</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>STATUS</th>
              <th
                style={{
                  ...thStyle,
                  textAlign: 'center',
                  width: '140px',
                }}
              >
                AÇÕES
              </th>
            </tr>
          </thead>
          <tbody>
            {multasFiltradas.length > 0 ? (
              multasFiltradas.map((m) => {
                const dataFormatada = m.data_infracao
                  ? new Date(m.data_infracao).toLocaleDateString('pt-BR')
                  : '-';
                const valorFormatado = Number(m.valor || 0).toLocaleString(
                  'pt-BR',
                  {
                    style: 'currency',
                    currency: 'BRL',
                  },
                );

                return (
                  <tr key={m.id}>
                    <td
                      data-label="Data"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {dataFormatada}
                    </td>
                    <td
                      data-label="Auto"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {m.auto_infracao}
                    </td>
                    <td
                      data-label="Veículo"
                      style={{
                        ...tdStyle,
                        color: '#60a5fa',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {String(m.veiculo_placa || '').toUpperCase()}{' '}
                      <span
                        style={{
                          fontSize: '0.8rem',
                          color: '#94a3b8',
                          fontWeight: 400,
                        }}
                      >
                        ({m.veiculo_modelo})
                      </span>
                    </td>
                    <td data-label="Motorista" style={tdStyle}>
                      {m.motorista_nome || (
                        <span style={{ color: '#94a3b8' }}>Não informado</span>
                      )}
                    </td>
                    <td
                      data-label="Valor"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                        fontWeight: 700,
                        color: '#f87171',
                      }}
                    >
                      {valorFormatado}
                    </td>
                    <td
                      data-label="Pontos"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {m.pontos} pts
                    </td>
                    <td
                      data-label="Status"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderStatusBadge(m.status)}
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
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMulta(m);
                            setShowDetalhesModal(true);
                          }}
                          className="btn-icon-primary"
                          title="Visualizar Detalhes"
                        >
                          <Eye size={18} />
                        </button>
                        {ehGestao && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenModalEditar(m)}
                              className="btn-icon-secondary"
                              title="Editar Multa"
                            >
                              <Edit size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id)}
                              className="btn-icon-danger"
                              title="Excluir Multa"
                            >
                              <Trash2 size={18} />
                            </button>
                          </>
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
                  style={{ ...tdStyle, textAlign: 'center', padding: '24px' }}
                >
                  Nenhuma multa encontrada para os filtros selecionados.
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
            style={{ maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <AlertOctagon size={22} style={{ marginRight: '8px' }} />
                {editingId ? 'Editar Multa' : 'Nova Multa'}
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
              {/* 1. IDENTIFICAÇÃO E RESPONSÁVEIS */}
              <div>
                <div style={sectionTitleStyle}>
                  Identificação e Responsáveis
                </div>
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
                      onChange={(e) => setVeiculoId(e.target.value)}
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
                    <label style={fieldLabelStyle}>Motorista Responsável</label>
                    <select
                      className="input-control"
                      value={motoristaId}
                      onChange={(e) => setMotoristaId(e.target.value)}
                      disabled={nivelLogado === 'MOTORISTA'}
                    >
                      <option value="">Nenhum / Não identificado</option>
                      {motoristas.map((mot) => (
                        <option key={mot.id} value={mot.id}>
                          {mot.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Auto de Infração *</label>
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Ex: A123456789"
                      value={autoInfracao}
                      onChange={(e) => setAutoInfracao(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Status *</label>
                    <select
                      className="input-control"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      required
                    >
                      <option value="PENDENTE">Pendente</option>
                      <option value="PAGA">Paga</option>
                      <option value="RECURSO">Em Recurso</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. DATA, HORA E LOCAL */}
              <div>
                <div style={sectionTitleStyle}>Data, Hora e Local</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Data da Infração *</label>
                    <input
                      type="date"
                      className="input-control"
                      value={dataInfracao}
                      onChange={(e) => setDataInfracao(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Hora da Infração</label>
                    <input
                      type="time"
                      className="input-control"
                      value={horaInfracao}
                      onChange={(e) => setHoraInfracao(e.target.value)}
                    />
                  </div>

                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={fieldLabelStyle}>Localização</label>
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Ex: Av. Brasil, 1500"
                      value={localizacao}
                      onChange={(e) => setLocalizacao(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* 3. VALORES, PONTUAÇÃO E VENCIMENTO */}
              <div>
                <div style={sectionTitleStyle}>
                  Valores, Pontuação e Vencimento
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Valor (R$) *</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input-control"
                      placeholder="0.00"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Pontos na CNH</label>
                    <input
                      type="number"
                      className="input-control"
                      placeholder="Ex: 4"
                      value={pontos}
                      onChange={(e) => setPontos(e.target.value)}
                    />
                  </div>

                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={fieldLabelStyle}>Data de Vencimento</label>
                    <input
                      type="date"
                      className="input-control"
                      value={vencimento}
                      onChange={(e) => setVencimento(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label style={fieldLabelStyle}>
                    Descrição / Infração Cometida
                  </label>
                  <textarea
                    className="input-control"
                    rows={2}
                    placeholder="Detalhes da infração..."
                    value={descricaoInfracao}
                    onChange={(e) => setDescricaoInfracao(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ backgroundColor: '#ef4444', color: '#fff' }}
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  {editingId ? 'Salvar Alterações' : 'Cadastrar Multa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE DETALHES */}
      {selectedMulta && showDetalhesModal && infoDetalhes && (
        <div
          className="modal-overlay"
          onClick={() => setShowDetalhesModal(false)}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '680px',
              maxHeight: '90vh',
              overflowY: 'auto',
              backgroundColor: '#0f172a',
              color: '#f8fafc',
              border: '1px solid rgba(148, 163, 184, 0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-header"
              style={{
                borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
                paddingBottom: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  Detalhes da Multa
                </h2>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowDetalhesModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              {/* 1. IDENTIFICAÇÃO E RESPONSÁVEIS */}
              <div>
                <div style={sectionTitleStyle}>
                  Identificação e Responsáveis
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={{ ...detailCardStyle, gridColumn: '1 / -1' }}>
                    <div style={detailLabelStyle}>Veículo</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        color: '#60a5fa',
                        fontWeight: 700,
                      }}
                    >
                      {infoDetalhes.veiculoResumo}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Motorista</div>
                    <div style={detailValueStyle}>{infoDetalhes.motorista}</div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Auto de Infração</div>
                    <div style={detailValueStyle}>
                      {infoDetalhes.autoInfracao}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Status</div>
                    <div style={{ marginTop: '4px' }}>
                      {renderStatusBadge(selectedMulta.status)}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. DATA, HORA E LOCAL */}
              <div>
                <div style={sectionTitleStyle}>Data, Hora e Local</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Data / Hora</div>
                    <div style={detailValueStyle}>
                      {infoDetalhes.dataHoraTexto}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Local</div>
                    <div style={detailValueStyle}>{infoDetalhes.local}</div>
                  </div>
                </div>
              </div>

              {/* 3. VALORES, PONTUAÇÃO E VENCIMENTO */}
              <div>
                <div style={sectionTitleStyle}>
                  Valores, Pontuação e Vencimento
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Valor</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        color: '#f87171',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.valorFormatado}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Pontos na CNH</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.pontosTexto}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Vencimento</div>
                    <div style={detailValueStyle}>
                      {infoDetalhes.vencimentoTexto}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. DESCRIÇÃO */}
              <div>
                <div style={sectionTitleStyle}>Descrição</div>
                <div
                  style={{
                    ...detailCardStyle,
                    backgroundColor: 'rgba(30, 41, 59, 0.55)',
                    lineHeight: 1.5,
                    fontSize: '0.9rem',
                    color: '#f8fafc',
                    whiteSpace: 'pre-line',
                  }}
                >
                  {infoDetalhes.descricao}
                </div>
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
