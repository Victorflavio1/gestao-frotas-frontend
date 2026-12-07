import React, { useState, useEffect, useMemo } from 'react';
import {
  getAvarias,
  createAvaria,
  updateAvaria,
  deleteAvaria,
} from '../services/avariaService';
import { getVeiculos } from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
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
  Filter,
  Calendar,
  RotateCcw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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

const detailCardLabelStyle = {
  fontSize: '0.74rem',
  color: '#94a3b8',
  marginBottom: '3px',
};

const detailCardValueStyle = {
  fontWeight: 600,
  color: '#f8fafc',
  fontSize: '0.9rem',
};

const formatarDataInput = (valor) => {
  if (!valor) return '';
  return String(valor).slice(0, 10);
};

const formatarDataPtBr = (valor) => {
  const iso = formatarDataInput(valor);
  if (!iso) return '-';
  const partes = iso.split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('pt-BR');
};

const formatarTextoLimpo = (valor) => {
  if (valor == null || valor === '') return '-';
  const texto = String(valor).trim().replace(/_/g, ' ');
  return texto || '-';
};

const formatarEmissaoCompleta = (data = new Date()) => {
  const dataStr = data.toLocaleDateString('pt-BR');
  const horaStr = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataStr} às ${horaStr}`;
};

const extrairPlacaMarcaModelo = (item, veiculosLista = []) => {
  const placaDireta = String(
    item.veiculo_placa || item.placa || item.veiculo?.placa || '',
  )
    .trim()
    .toUpperCase();
  const veiculoId = item.veiculo_id ?? item.veiculo?.id;

  const veicMatch = veiculosLista.find(
    (v) =>
      (veiculoId != null && String(v.id) === String(veiculoId)) ||
      (placaDireta &&
        String(v.placa || '')
          .trim()
          .toUpperCase() === placaDireta),
  );

  const placa =
    placaDireta ||
    String(veicMatch?.placa || '')
      .trim()
      .toUpperCase() ||
    (veiculoId != null ? String(veiculoId) : '-');

  let marca = String(
    item.veiculo_marca ||
      item.marca ||
      item.veiculo?.marca ||
      veicMatch?.marca ||
      '',
  ).trim();

  let modelo = String(
    item.veiculo_modelo ||
      item.modelo ||
      item.veiculo?.modelo ||
      veicMatch?.modelo ||
      '',
  ).trim();

  if (marca && modelo) {
    const marcaUpper = marca.toUpperCase();
    const modeloUpper = modelo.toUpperCase();
    if (modeloUpper.startsWith(`${marcaUpper} `)) {
      const restModelo = modelo.slice(marca.length).trim();
      if (restModelo) modelo = restModelo;
    }
    return { placa, marca, modelo };
  }

  const combinado = modelo || marca;
  if (!combinado) {
    return { placa, marca: '-', modelo: '-' };
  }

  const partes = combinado.split(/\s+/);
  if (partes.length >= 2) {
    return {
      placa,
      marca: partes[0],
      modelo: partes.slice(1).join(' '),
    };
  }

  return { placa, marca: combinado, modelo: '-' };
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
  const podeExportar = ehGestao;

  const [avarias, setAvarias] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [filtroSeveridade, setFiltroSeveridade] = useState('TODAS');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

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
    const termo = busca.toLowerCase().trim();

    return avarias.filter((a) => {
      if (nivelLogado === 'MOTORISTA' && usuarioLogado?.id) {
        if (String(a.usuario_id) !== String(usuarioLogado.id)) {
          return false;
        }
      }

      const { placa, marca, modelo } = extrairPlacaMarcaModelo(a, veiculos);
      const placaLower = placa.toLowerCase();
      const marcaLower = marca.toLowerCase();
      const modeloLower = modelo.toLowerCase();
      const responsavel = String(
        a.usuario_nome || a.motorista_nome || '',
      ).toLowerCase();
      const desc = String(a.descricao || '').toLowerCase();
      const dataIso = formatarDataInput(a.data_ocorrencia);

      const combinaTexto =
        !termo ||
        placaLower.includes(termo) ||
        marcaLower.includes(termo) ||
        modeloLower.includes(termo) ||
        responsavel.includes(termo) ||
        desc.includes(termo);

      const st = (a.status || 'ABERTA').toUpperCase().trim();
      const combinaStatus = filtroStatus === 'TODOS' || st === filtroStatus;

      const sev = (a.severidade || 'MEDIA').toUpperCase().trim();
      const combinaSeveridade =
        filtroSeveridade === 'TODAS' || sev === filtroSeveridade;

      const combinaDataInicio =
        !dataInicio || (dataIso && dataIso >= dataInicio);
      const combinaDataFim = !dataFim || (dataIso && dataIso <= dataFim);

      return (
        combinaTexto &&
        combinaStatus &&
        combinaSeveridade &&
        combinaDataInicio &&
        combinaDataFim
      );
    });
  }, [
    avarias,
    veiculos,
    busca,
    filtroStatus,
    filtroSeveridade,
    dataInicio,
    dataFim,
    nivelLogado,
    usuarioLogado,
  ]);

  const temFiltroAtivo = Boolean(
    busca.trim() ||
    filtroStatus !== 'TODOS' ||
    filtroSeveridade !== 'TODAS' ||
    dataInicio ||
    dataFim,
  );

  const limparFiltros = () => {
    setBusca('');
    setFiltroStatus('TODOS');
    setFiltroSeveridade('TODAS');
    setDataInicio('');
    setDataFim('');
  };

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'DATA',
        align: 'left',
        accessor: (a) => formatarDataPtBr(a.data_ocorrencia),
      },
      {
        header: 'PLACA',
        align: 'left',
        destaquePlaca: true,
        accessor: (a) => extrairPlacaMarcaModelo(a, veiculos).placa,
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (a) => extrairPlacaMarcaModelo(a, veiculos).marca,
      },
      {
        header: 'MODELO',
        align: 'left',
        accessor: (a) => extrairPlacaMarcaModelo(a, veiculos).modelo,
      },
      {
        header: 'RESPONSÁVEL',
        align: 'left',
        accessor: (a) =>
          formatarTextoLimpo(
            a.usuario_nome || a.motorista_nome || 'Não informado',
          ),
      },
      {
        header: 'KM ATUAL',
        align: 'right',
        accessor: (a) =>
          a.km_atual !== null && a.km_atual !== undefined
            ? `${Number(a.km_atual).toLocaleString('pt-BR')} km`
            : '-',
      },
      {
        header: 'SEVERIDADE',
        align: 'center',
        accessor: (a) => formatarTextoLimpo(a.severidade),
      },
      {
        header: 'STATUS',
        align: 'center',
        accessor: (a) => formatarTextoLimpo(a.status),
      },
      {
        header: 'DESCRIÇÃO',
        align: 'left',
        accessor: (a) => formatarTextoLimpo(a.descricao),
      },
    ],
    [veiculos],
  );

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (busca.trim()) {
      partes.push(`Busca: "${busca.trim()}"`);
    }
    if (filtroStatus !== 'TODOS') {
      partes.push(`Status: ${formatarTextoLimpo(filtroStatus)}`);
    }
    if (filtroSeveridade !== 'TODAS') {
      partes.push(`Severidade: ${formatarTextoLimpo(filtroSeveridade)}`);
    }
    if (dataInicio || dataFim) {
      partes.push(
        `Período: ${dataInicio ? formatarDataPtBr(dataInicio) : 'Início'} até ${
          dataFim ? formatarDataPtBr(dataFim) : 'Atual'
        }`,
      );
    }
    return partes.join(' | ');
  };

  const exportarExcel = () => {
    if (!podeExportar || avariasFiltradas.length === 0) return;

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Controle de Avarias';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);
    const linhasDados = avariasFiltradas.map((a) =>
      colunasExportacao.map((col) => col.accessor(a)),
    );

    const matriz = [[tituloCompleto], [subtitulo], [], headers, ...linhasDados];

    const ws = XLSX.utils.aoa_to_sheet(matriz);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 16) }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, ws, 'Avarias');
    XLSX.writeFile(workbook, 'relatorio_avarias_frota.xlsx');
  };

  const exportarPDF = async () => {
    if (!podeExportar || avariasFiltradas.length === 0) return;

    try {
      const doc = new jsPDF({ orientation: 'landscape' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const emitidoEm = formatarEmissaoCompleta(new Date());

      const { textX, logoBottomY } = await adicionarLogoCabecalhoPdf(doc, {
        src: '/logo-frota.png',
        x: 14,
        y: 8,
        maxHeight: 26,
        maxWidth: 38,
        gap: 7,
      });

      const headerStartX = textX > 14 ? textX : 14;
      const subtituloFiltros = montarSubtituloFiltros(false);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(17);
      doc.setTextColor(31, 41, 55);
      doc.text('Sistema Gestão de Frotas', headerStartX, 15.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(75, 85, 99);
      doc.text('Relatório: Controle de Avarias', headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = avariasFiltradas.map((a) =>
        colunasExportacao.map((c) => c.accessor(a)),
      );

      const startY = Math.max(textoY, logoBottomY + 5);

      autoTable(doc, {
        head: [colunasExportacao.map((c) => c.header)],
        body,
        startY,
        margin: { left: 14, right: 14, bottom: 20 },
        theme: 'grid',
        styles: {
          fontSize: 8,
          cellPadding: { top: 3.5, right: 4, bottom: 3.5, left: 4 },
          textColor: [31, 41, 55],
          lineColor: [209, 213, 219],
          lineWidth: 0.2,
          valign: 'middle',
        },
        headStyles: {
          fillColor: [55, 65, 81],
          textColor: [249, 250, 251],
          fontStyle: 'bold',
          halign: 'left',
        },
        alternateRowStyles: {
          fillColor: [249, 250, 251],
        },
        didParseCell: (data) => {
          const col = colunasExportacao[data.column.index];
          if (!col) return;

          if (data.section === 'head') {
            data.cell.styles.halign = col.align || 'left';
            data.cell.styles.cellPadding = {
              top: 4,
              right: 4,
              bottom: 4,
              left: 4,
            };
            return;
          }

          if (data.section === 'body') {
            data.cell.styles.halign = col.align || 'left';
            if (col.destaquePlaca) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.textColor = [55, 65, 81];
            }
          }
        },
      });

      const totalPaginas = doc.getNumberOfPages();
      for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
        doc.setPage(pagina);
        const footerY = pageHeight - 10;

        doc.setDrawColor(209, 213, 219);
        doc.setLineWidth(0.3);
        doc.line(14, footerY - 4, pageWidth - 14, footerY - 4);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(55, 65, 81);
        doc.text('Sistema Gestão de Frotas', 14, footerY);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(107, 114, 128);
        doc.text(
          `Página ${pagina} de ${totalPaginas}  |  Emitido em ${emitidoEm}`,
          pageWidth - 14,
          footerY,
          { align: 'right' },
        );
      }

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
          {formatarTextoLimpo(sev)}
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

  const infoDetalhes = useMemo(() => {
    if (!selectedAvaria) return null;
    const { placa, marca, modelo } = extrairPlacaMarcaModelo(
      selectedAvaria,
      veiculos,
    );
    const veiculoResumo =
      [
        placa !== '-' ? placa : '',
        marca !== '-' ? marca : '',
        modelo !== '-' ? modelo : '',
      ]
        .filter(Boolean)
        .join(' • ') || '-';

    return {
      veiculoResumo,
      responsavel:
        selectedAvaria.usuario_nome ||
        selectedAvaria.motorista_nome ||
        'Não informado',
      dataOcorrencia: formatarDataPtBr(selectedAvaria.data_ocorrencia),
      kmAtual:
        selectedAvaria.km_atual !== null &&
        selectedAvaria.km_atual !== undefined
          ? `${Number(selectedAvaria.km_atual).toLocaleString('pt-BR')} km`
          : '-',
      descricao: selectedAvaria.descricao || '-',
    };
  }, [selectedAvaria, veiculos]);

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
          <AlertTriangle size={24} />
          Controle de Avarias
        </h1>

        <div className="header-actions-container">
          {podeExportar && (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={exportarExcel}
                disabled={avariasFiltradas.length === 0}
                title="Exportar Filtrados para Excel"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#166534',
                  color: '#fff',
                }}
              >
                <FileSpreadsheet size={18} /> Excel
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={exportarPDF}
                disabled={avariasFiltradas.length === 0}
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
            </>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenModalNovo}
          >
            <Plus size={18} /> Registrar Avaria
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-avaria"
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
            id="filtro-busca-avaria"
            className="input-control"
            placeholder="Placa, modelo, responsável ou descrição..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-status-avaria"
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
            id="filtro-status-avaria"
            className="input-control"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
          >
            <option value="TODOS">Todos os Status</option>
            <option value="ABERTA">Aberta</option>
            <option value="EM_REPARO">Em Reparo</option>
            <option value="RESOLVIDA">Resolvida</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-severidade-avaria"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <AlertTriangle size={14} /> Severidade
          </label>
          <select
            id="filtro-severidade-avaria"
            className="input-control"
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

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-avaria-data-inicio"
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
            id="filtro-avaria-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-avaria-data-fim"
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
            id="filtro-avaria-data-fim"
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
              <th style={{ ...thStyle, textAlign: 'left' }}>VEÍCULO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>RESPONSÁVEL</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>KM</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>SEVERIDADE</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>STATUS</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>DESCRIÇÃO</th>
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
            {avariasFiltradas.length > 0 ? (
              avariasFiltradas.map((a) => {
                const { placa, modelo } = extrairPlacaMarcaModelo(a, veiculos);
                const dataFormatada = formatarDataPtBr(a.data_ocorrencia);
                const podeEditarLinha =
                  ehGestao ||
                  (usuarioLogado?.id &&
                    String(a.usuario_id) === String(usuarioLogado.id));

                return (
                  <tr key={a.id}>
                    <td
                      data-label="Data"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {dataFormatada}
                    </td>
                    <td
                      data-label="Veículo"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#60a5fa',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {placa}{' '}
                      {modelo && modelo !== '-' && (
                        <span
                          style={{
                            fontSize: '0.8rem',
                            color: '#94a3b8',
                            fontWeight: 400,
                          }}
                        >
                          ({modelo})
                        </span>
                      )}
                    </td>
                    <td data-label="Responsável" style={tdStyle}>
                      {a.usuario_nome || a.motorista_nome || (
                        <span style={{ color: '#94a3b8' }}>Não informado</span>
                      )}
                    </td>
                    <td
                      data-label="KM Atual"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {a.km_atual !== null && a.km_atual !== undefined
                        ? `${Number(a.km_atual).toLocaleString('pt-BR')} km`
                        : '-'}
                    </td>
                    <td
                      data-label="Severidade"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderSeveridadeBadge(a.severidade)}
                    </td>
                    <td
                      data-label="Status"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderStatusBadge(a.status)}
                    </td>
                    <td
                      data-label="Descrição"
                      style={{
                        ...tdStyle,
                        maxWidth: '240px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={a.descricao}
                    >
                      {a.descricao || '-'}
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
                  style={{ ...tdStyle, textAlign: 'center', padding: '24px' }}
                >
                  Nenhuma avaria encontrada para os filtros selecionados.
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
              <h2>{editingId ? `Editar Avaria  ` : 'Registrar Avaria'}</h2>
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
                    <label style={fieldLabelStyle}>KM da Ocorrência *</label>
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
                  style={{ backgroundColor: '#ef4444', color: '#fff' }}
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
      {selectedAvaria && showDetalhesModal && infoDetalhes && (
        <div
          className="modal-overlay"
          onClick={() => setShowDetalhesModal(false)}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '640px',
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
                  Detalhes da Avaria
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
              {/* BLOCO 1: VEÍCULO E RESPONSÁVEL */}
              <div>
                <div style={sectionTitleStyle}>Veículo e Responsável</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailCardLabelStyle}>Veículo</div>
                    <div
                      style={{
                        ...detailCardValueStyle,
                        color: '#60a5fa',
                        fontWeight: 700,
                      }}
                    >
                      {infoDetalhes.veiculoResumo}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailCardLabelStyle}>Responsável</div>
                    <div style={detailCardValueStyle}>
                      {infoDetalhes.responsavel}
                    </div>
                  </div>
                </div>
              </div>

              {/* BLOCO 2: OCORRÊNCIA E ESTADO */}
              <div>
                <div style={sectionTitleStyle}>Ocorrência e Estado</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailCardLabelStyle}>Data da Ocorrência</div>
                    <div style={detailCardValueStyle}>
                      {infoDetalhes.dataOcorrencia}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailCardLabelStyle}>KM Atual</div>
                    <div
                      style={{
                        ...detailCardValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.kmAtual}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailCardLabelStyle}>Severidade</div>
                    <div style={{ marginTop: '4px' }}>
                      {renderSeveridadeBadge(selectedAvaria.severidade)}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailCardLabelStyle}>Status</div>
                    <div style={{ marginTop: '4px' }}>
                      {renderStatusBadge(selectedAvaria.status)}
                    </div>
                  </div>
                </div>
              </div>

              {/* BLOCO 3: DESCRIÇÃO */}
              <div>
                <div style={sectionTitleStyle}>Descrição da Avaria</div>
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

            <div className="modal-actions" style={{ marginTop: '20px' }}></div>
          </div>
        </div>
      )}
    </>
  );
}
