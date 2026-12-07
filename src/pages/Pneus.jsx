import React, { useState, useEffect, useMemo } from 'react';
import {
  getPneus,
  createPneu,
  updatePneu,
  deletePneu,
} from '../services/pneuService';
import { getVeiculos } from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  calcularMetricasPneu,
  obterLimiteKmPneu,
  LIMITE_KM_POR_ESTADO,
} from '../utils/pneusUtils';
import {
  Plus,
  Trash2,
  Edit,
  Search,
  Disc,
  X,
  FileSpreadsheet,
  FileText,
  Filter,
  Tag,
  Ruler,
  RotateCcw,
  Gauge,
  PackageCheck,
  AlertTriangle,
  DollarSign,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const thStyle = {
  verticalAlign: 'middle',
  padding: '10px 8px',
  fontSize: '0.75rem',
};

const tdStyle = {
  verticalAlign: 'middle',
  padding: '10px 8px',
  fontSize: '0.84rem',
};

const fieldLabelStyle = {
  display: 'block',
  marginBottom: '4px',
  fontSize: '0.82rem',
  color: '#cbd5e1',
};

const formatarTextoLimpo = (valor) => {
  if (valor == null || valor === '') return '-';
  const texto = String(valor).trim().replace(/_/g, ' ');
  return texto || '-';
};

const formatarMoeda = (valor) =>
  Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const formatarDataPtBr = (valor) => {
  if (!valor) return '-';
  const iso = String(valor).trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
  }
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('pt-BR');
};

const formatarEmissaoCompleta = (data = new Date()) => {
  const dataStr = data.toLocaleDateString('pt-BR');
  const horaStr = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataStr} às ${horaStr}`;
};

const obterEstiloStatusPneu = (status) => {
  const s = String(status || '')
    .toLowerCase()
    .trim();
  if (s.includes('uso')) {
    return {
      backgroundColor: 'rgba(34, 197, 94, 0.18)',
      color: '#4ade80',
    };
  }
  if (s.includes('estoque')) {
    return {
      backgroundColor: 'rgba(59, 130, 246, 0.18)',
      color: '#60a5fa',
    };
  }
  if (s.includes('reform')) {
    return {
      backgroundColor: 'rgba(234, 179, 8, 0.18)',
      color: '#facc15',
    };
  }
  if (s.includes('descart')) {
    return {
      backgroundColor: 'rgba(239, 68, 68, 0.18)',
      color: '#f87171',
    };
  }
  return {
    backgroundColor: 'rgba(148, 163, 184, 0.18)',
    color: '#cbd5e1',
  };
};

export default function Pneus() {
  const [pneus, setPneus] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [filtroBusca, setFiltroBusca] = useState('');
  const [filtroMarca, setFiltroMarca] = useState('');
  const [filtroMedida, setFiltroMedida] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  // Campos do Formulário
  const [identificadorPreview, setIdentificadorPreview] = useState('');
  const [veiculoId, setVeiculoId] = useState('');
  const [marca, setMarca] = useState('');
  const [medida, setMedida] = useState('');
  const [estadoGeral, setEstadoGeral] = useState('Novo');
  const [status, setStatus] = useState('Em Uso');
  const [valorAquisicao, setValorAquisicao] = useState('');
  const [kmInstalacao, setKmInstalacao] = useState('');
  const [limiteKm, setLimiteKm] = useState(String(LIMITE_KM_POR_ESTADO.NOVO));
  const [dataCadastro, setDataCadastro] = useState('');

  const carregarDados = async () => {
    try {
      const [dataPneus, todosVeiculos] = await Promise.all([
        getPneus().catch(() => []),
        getVeiculos().catch(() => []),
      ]);
      setPneus(dataPneus || []);
      setVeiculos(todosVeiculos || []);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const veiculosAtivosModal = useMemo(
    () =>
      veiculos.filter((v) => {
        const st = (v.status || '').toLowerCase().trim();
        return (
          st.includes('ativ') ||
          st.includes('uso') ||
          st.includes('disp') ||
          st.includes('manut') ||
          !st
        );
      }),
    [veiculos],
  );

  const gerarProximoIdentificador = (listaPneus) => {
    let maiorNum = listaPneus.length;
    listaPneus.forEach((p) => {
      const match = String(p.identificador || '').match(/(\d+)$/);
      if (match) {
        const num = Number(match[1]);
        if (!Number.isNaN(num) && num > maiorNum) {
          maiorNum = num;
        }
      }
    });
    return `PNEU-${String(maiorNum + 1).padStart(4, '0')}`;
  };

  const handleSelecionarVeiculoModal = (novoVeiculoId) => {
    setVeiculoId(novoVeiculoId);
    if (!novoVeiculoId) {
      if (!editingId) {
        setStatus('Estoque');
        setKmInstalacao('0');
      }
      return;
    }

    const veic = veiculos.find((v) => String(v.id) === String(novoVeiculoId));
    setStatus('Em Uso');
    if (!editingId && veic?.km_atual != null) {
      setKmInstalacao(String(veic.km_atual));
    }
  };

  const handleAlterarEstadoGeral = (novoEstado) => {
    setEstadoGeral(novoEstado);
    if (!editingId) {
      const sugestaoLimite = obterLimiteKmPneu({ estado_geral: novoEstado });
      setLimiteKm(String(sugestaoLimite));
    }
  };

  const handleOpenModalNovo = () => {
    const primeiroVeiculo = veiculosAtivosModal[0] || veiculos[0] || null;
    setEditingId(null);
    setIdentificadorPreview(gerarProximoIdentificador(pneus));
    setVeiculoId(primeiroVeiculo ? String(primeiroVeiculo.id) : '');
    setMarca('');
    setMedida('');
    setEstadoGeral('Novo');
    setStatus(primeiroVeiculo ? 'Em Uso' : 'Estoque');
    setValorAquisicao('');
    setKmInstalacao(
      primeiroVeiculo && primeiroVeiculo.km_atual != null
        ? String(primeiroVeiculo.km_atual)
        : '0',
    );
    setLimiteKm(String(LIMITE_KM_POR_ESTADO.NOVO));
    setDataCadastro(new Date().toISOString().split('T')[0]);
    setShowModal(true);
  };

  const handleOpenModalEditar = (p) => {
    setEditingId(p.id);
    setIdentificadorPreview(p.identificador);
    setVeiculoId(p.veiculo_id ? String(p.veiculo_id) : '');
    setMarca(p.marca || '');
    setMedida(p.medida || '');
    setEstadoGeral(p.estado_geral || 'Novo');
    setStatus(p.status || 'Em Uso');
    setValorAquisicao(p.valor_aquisicao ?? '');
    setKmInstalacao(p.km_instalacao ?? '0');
    setLimiteKm(String(obterLimiteKmPneu(p)));
    setDataCadastro(
      p.data_cadastro
        ? p.data_cadastro.split('T')[0]
        : new Date().toISOString().split('T')[0],
    );
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const statusLower = String(status || '')
      .toLowerCase()
      .trim();
    const deveLimparVeiculo =
      statusLower.includes('estoque') || statusLower.includes('descart');

    const limiteKmNumerico = Number(limiteKm);
    const limiteKmFinal =
      !Number.isNaN(limiteKmNumerico) && limiteKmNumerico > 0
        ? limiteKmNumerico
        : obterLimiteKmPneu({ estado_geral: estadoGeral });

    const payload = {
      identificador: identificadorPreview,
      veiculo_id: deveLimparVeiculo ? null : veiculoId || null,
      marca: marca.trim(),
      medida: medida.trim(),
      estado_geral: estadoGeral,
      status,
      valor_aquisicao: Number(valorAquisicao) || 0,
      km_instalacao: Number(kmInstalacao) || 0,
      limite_km: limiteKmFinal,
      data_cadastro: dataCadastro,
    };

    try {
      if (editingId) {
        await updatePneu(editingId, payload);
        alert('Pneu atualizado com sucesso!');
      } else {
        await createPneu(payload);
        alert(`Pneu ${identificadorPreview} cadastrado com sucesso!`);
      }
      setShowModal(false);
      carregarDados();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao salvar pneu.');
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Deseja realmente excluir este pneu?')) {
      try {
        await deletePneu(id);
        carregarDados();
      } catch (err) {
        alert('Erro ao excluir pneu.');
      }
    }
  };

  const marcasDisponiveis = useMemo(
    () => [...new Set(pneus.map((p) => p.marca).filter(Boolean))],
    [pneus],
  );

  const medidasDisponiveis = useMemo(
    () => [...new Set(pneus.map((p) => p.medida).filter(Boolean))],
    [pneus],
  );

  const pneusFiltrados = useMemo(() => {
    const termo = filtroBusca.toLowerCase().trim();

    return pneus.filter((p) => {
      const ident = p.identificador ? p.identificador.toLowerCase() : '';
      const { veiculo } = calcularMetricasPneu(p, veiculos);
      const placaLower = String(veiculo?.placa || '').toLowerCase();
      const modeloLower = String(veiculo?.modelo || '').toLowerCase();
      const marcaVeicLower = String(veiculo?.marca || '').toLowerCase();

      const matchBusca =
        !termo ||
        ident.includes(termo) ||
        placaLower.includes(termo) ||
        modeloLower.includes(termo) ||
        marcaVeicLower.includes(termo) ||
        String(p.marca || '')
          .toLowerCase()
          .includes(termo) ||
        String(p.medida || '')
          .toLowerCase()
          .includes(termo);
      const matchMarca = filtroMarca ? p.marca === filtroMarca : true;
      const matchMedida = filtroMedida ? p.medida === filtroMedida : true;
      const matchStatus = filtroStatus ? p.status === filtroStatus : true;
      const matchEstado = filtroEstado ? p.estado_geral === filtroEstado : true;

      return (
        matchBusca && matchMarca && matchMedida && matchStatus && matchEstado
      );
    });
  }, [
    pneus,
    veiculos,
    filtroBusca,
    filtroMarca,
    filtroMedida,
    filtroStatus,
    filtroEstado,
  ]);

  const resumoPneus = useMemo(() => {
    let total = pneusFiltrados.length;
    let emUso = 0;
    let emEstoque = 0;
    let emAlerta = 0;
    let valorTotal = 0;
    let kmRodadosTotal = 0;

    pneusFiltrados.forEach((p) => {
      const metricas = calcularMetricasPneu(p, veiculos);
      const st = String(p.status || '')
        .toLowerCase()
        .trim();
      if (st.includes('uso')) emUso += 1;
      else if (st.includes('estoque')) emEstoque += 1;

      if (metricas.nivelAlerta) emAlerta += 1;
      valorTotal += metricas.valorAquisicao;
      kmRodadosTotal += metricas.kmRodados;
    });

    return {
      total,
      emUso,
      emEstoque,
      emAlerta,
      valorTotal,
      kmRodadosTotal,
    };
  }, [pneusFiltrados, veiculos]);

  const temFiltroAtivo = Boolean(
    filtroBusca.trim() ||
    filtroMarca ||
    filtroMedida ||
    filtroStatus ||
    filtroEstado,
  );

  const limparFiltros = () => {
    setFiltroBusca('');
    setFiltroMarca('');
    setFiltroMedida('');
    setFiltroStatus('');
    setFiltroEstado('');
  };

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'IDENTIFICADOR',
        align: 'left',
        accessor: (p) => formatarTextoLimpo(p.identificador),
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (p) => formatarTextoLimpo(p.marca),
      },
      {
        header: 'MEDIDA',
        align: 'left',
        accessor: (p) => formatarTextoLimpo(p.medida),
      },
      {
        header: 'ESTADO GERAL',
        align: 'left',
        accessor: (p) => formatarTextoLimpo(p.estado_geral),
      },
      {
        header: 'STATUS',
        align: 'center',
        accessor: (p) => formatarTextoLimpo(p.status),
      },
      {
        header: 'VEÍCULO',
        align: 'left',
        destaquePlaca: true,
        accessor: (p) => {
          const { veiculo } = calcularMetricasPneu(p, veiculos);
          return veiculo?.placa
            ? `${String(veiculo.placa).toUpperCase()} (${veiculo.modelo || '-'})`
            : 'ESTOQUE';
        },
      },
      {
        header: 'KM INST.',
        align: 'right',
        accessor: (p) =>
          `${Number(p.km_instalacao || 0).toLocaleString('pt-BR')} km`,
      },
      {
        header: 'KM RODADOS',
        align: 'right',
        tipoSoma: 'km',
        rawValue: (p) => calcularMetricasPneu(p, veiculos).kmRodados,
        accessor: (p) =>
          `${calcularMetricasPneu(p, veiculos).kmRodados.toLocaleString('pt-BR')} km`,
      },
      {
        header: 'LIMITE KM',
        align: 'right',
        accessor: (p) =>
          `${calcularMetricasPneu(p, veiculos).limiteKm.toLocaleString('pt-BR')} km`,
      },
      {
        header: 'DATA CADASTRO',
        align: 'left',
        accessor: (p) => formatarDataPtBr(p.data_cadastro),
      },
      {
        header: 'VALOR (R$)',
        align: 'right',
        destaqueTotal: true,
        tipoSoma: 'moeda',
        rawValue: (p) => Number(p.valor_aquisicao || 0),
        accessor: (p) => formatarMoeda(p.valor_aquisicao),
      },
    ],
    [veiculos],
  );

  const totaisExportacao = useMemo(() => {
    const totais = {};
    colunasExportacao.forEach((col) => {
      if (col.tipoSoma && col.rawValue) {
        totais[col.header] = pneusFiltrados.reduce(
          (acc, row) => acc + (Number(col.rawValue(row)) || 0),
          0,
        );
      }
    });
    return totais;
  }, [colunasExportacao, pneusFiltrados]);

  const formatarCelulaTotal = (col) => {
    const soma = totaisExportacao[col.header] ?? 0;
    if (col.tipoSoma === 'moeda') {
      return formatarMoeda(soma);
    }
    if (col.tipoSoma === 'km') {
      return `${Number(soma).toLocaleString('pt-BR')} km`;
    }
    return '';
  };

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (filtroBusca.trim()) {
      partes.push(`Busca: "${filtroBusca.trim()}"`);
    }
    if (filtroMarca) {
      partes.push(`Marca: ${formatarTextoLimpo(filtroMarca)}`);
    }
    if (filtroMedida) {
      partes.push(`Medida: ${formatarTextoLimpo(filtroMedida)}`);
    }
    if (filtroStatus) {
      partes.push(`Status: ${formatarTextoLimpo(filtroStatus)}`);
    }
    if (filtroEstado) {
      partes.push(`Estado Geral: ${formatarTextoLimpo(filtroEstado)}`);
    }
    return partes.join(' | ');
  };

  const exportarExcel = () => {
    if (pneusFiltrados.length === 0) return;

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Controle e Gestão de Pneus';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);

    const linhasDados = pneusFiltrados.map((p) =>
      colunasExportacao.map((col) => {
        if (col.tipoSoma === 'moeda' || col.tipoSoma === 'km') {
          return Number(col.rawValue(p) || 0);
        }
        return col.accessor(p);
      }),
    );

    const linhaTotal = colunasExportacao.map((col, idx) => {
      if (idx === 0) return 'TOTAL';
      if (col.tipoSoma) return Number(totaisExportacao[col.header] || 0);
      return '';
    });

    const matriz = [
      [tituloCompleto],
      [subtitulo],
      [],
      headers,
      ...linhasDados,
      linhaTotal,
    ];

    const ws = XLSX.utils.aoa_to_sheet(matriz);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 16) }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, ws, 'Pneus');
    XLSX.writeFile(workbook, 'relatorio_pneus_frota.xlsx');
  };

  const exportarPDF = async () => {
    if (pneusFiltrados.length === 0) return;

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
      doc.text('Relatório: Controle e Gestão de Pneus', headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = pneusFiltrados.map((p) =>
        colunasExportacao.map((c) => c.accessor(p)),
      );

      body.push(
        colunasExportacao.map((col, idx) =>
          idx === 0 ? 'TOTAL' : col.tipoSoma ? formatarCelulaTotal(col) : '',
        ),
      );

      const startY = Math.max(textoY, logoBottomY + 5);
      const totalRowIndex = body.length - 1;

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
            const isTotalRow = data.row.index === totalRowIndex;

            if (isTotalRow) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.fillColor = [229, 231, 235];
              data.cell.styles.textColor = [17, 24, 39];
            } else if (col.destaquePlaca) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.textColor = [55, 65, 81];
            } else if (col.destaqueTotal) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.textColor = [17, 24, 39];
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

      doc.save('relatorio_pneus_frota.pdf');
    } catch (err) {
      console.error('Erro ao gerar PDF de pneus:', err);
      alert('Erro ao gerar o arquivo PDF.');
    }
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

        .pneus-summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 14px;
          margin-bottom: 16px;
        }

        .pneus-summary-card {
          background-color: #1e293b;
          border-radius: 8px;
          padding: 14px 16px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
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

        .table-container {
          overflow-x: auto;
        }

        .custom-table {
          width: 100%;
          table-layout: auto;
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
          <Disc size={24} />
          Controle e Gestão de Pneus
        </h1>
        <div className="header-actions-container">
          <button
            type="button"
            className="btn-secondary"
            onClick={exportarExcel}
            disabled={pneusFiltrados.length === 0}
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
            disabled={pneusFiltrados.length === 0}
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
            <Plus size={18} /> Novo Pneu
          </button>
        </div>
      </div>

      {/* RESUMO DE FROTA, KM E ALERTAS */}
      <div className="pneus-summary-grid">
        <div className="pneus-summary-card">
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8' }}>
              Pneus em Uso / Estoque
            </p>
            <strong style={{ fontSize: '1.25rem', color: '#f8fafc' }}>
              {resumoPneus.emUso} em uso
            </strong>
            <div
              style={{
                fontSize: '0.78rem',
                color: '#60a5fa',
                marginTop: '2px',
              }}
            >
              {resumoPneus.emEstoque} em estoque • {resumoPneus.total} total
            </div>
          </div>
          <PackageCheck size={22} color="#38bdf8" />
        </div>

        <div className="pneus-summary-card">
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8' }}>
              KM Rodados (Em Uso)
            </p>
            <strong
              style={{
                fontSize: '1.25rem',
                color: '#f8fafc',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {resumoPneus.kmRodadosTotal.toLocaleString('pt-BR')} km
            </strong>
            <div
              style={{
                fontSize: '0.78rem',
                color: '#94a3b8',
                marginTop: '2px',
              }}
            >
              Calculado pelo KM atual do veículo
            </div>
          </div>
          <Gauge size={22} color="#22c55e" />
        </div>

        <div className="pneus-summary-card">
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8' }}>
              Alertas no Dashboard
            </p>
            <strong
              style={{
                fontSize: '1.25rem',
                color: resumoPneus.emAlerta > 0 ? '#fbbf24' : '#4ade80',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {resumoPneus.emAlerta}{' '}
              {resumoPneus.emAlerta === 1 ? 'pneu' : 'pneus'}
            </strong>
            <div
              style={{
                fontSize: '0.78rem',
                color: '#94a3b8',
                marginTop: '2px',
              }}
            >
              Próximos ou no limite de KM
            </div>
          </div>
          <AlertTriangle
            size={22}
            color={resumoPneus.emAlerta > 0 ? '#fbbf24' : '#4ade80'}
          />
        </div>

        <div className="pneus-summary-card">
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8' }}>
              Investimento Total
            </p>
            <strong
              style={{
                fontSize: '1.25rem',
                color: '#34d399',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatarMoeda(resumoPneus.valorTotal)}
            </strong>
            <div
              style={{
                fontSize: '0.78rem',
                color: '#94a3b8',
                marginTop: '2px',
              }}
            >
              Soma dos pneus listados
            </div>
          </div>
          <DollarSign size={22} color="#34d399" />
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-pneu"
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
            id="filtro-busca-pneu"
            className="input-control"
            placeholder="Identificador, placa, marca ou medida..."
            value={filtroBusca}
            onChange={(e) => setFiltroBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-marca-pneu"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Tag size={14} /> Marca
          </label>
          <select
            id="filtro-marca-pneu"
            className="input-control"
            value={filtroMarca}
            onChange={(e) => setFiltroMarca(e.target.value)}
          >
            <option value="">Todas as Marcas</option>
            {marcasDisponiveis.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-medida-pneu"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Ruler size={14} /> Medida
          </label>
          <select
            id="filtro-medida-pneu"
            className="input-control"
            value={filtroMedida}
            onChange={(e) => setFiltroMedida(e.target.value)}
          >
            <option value="">Todas as Medidas</option>
            {medidasDisponiveis.map((med) => (
              <option key={med} value={med}>
                {med}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-status-pneu"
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
            id="filtro-status-pneu"
            className="input-control"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
          >
            <option value="">Todos os Status</option>
            <option value="Em Uso">Em Uso</option>
            <option value="Estoque">Estoque</option>
            <option value="Reformando">Reformando</option>
            <option value="Descartado">Descartado</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-estado-pneu"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Disc size={14} /> Estado Geral
          </label>
          <select
            id="filtro-estado-pneu"
            className="input-control"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
          >
            <option value="">Todos os Estados</option>
            <option value="Novo">Novo</option>
            <option value="Meia-Vida">Meia-Vida</option>
            <option value="Recapado">Recapado</option>
            <option value="Desgastado">Desgastado</option>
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

      {/* TABELA */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'left' }}>IDENTIFICADOR</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>MARCA / MEDIDA</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>ESTADO GERAL</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>STATUS</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>
                VEÍCULO VINCULADO
              </th>
              <th style={{ ...thStyle, textAlign: 'right' }}>KM INST.</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>
                RODADO / LIMITE
              </th>
              <th style={{ ...thStyle, textAlign: 'left' }}>DATA CADASTRO</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>VALOR (R$)</th>
              <th
                style={{
                  ...thStyle,
                  textAlign: 'center',
                  width: '84px',
                }}
              >
                AÇÕES
              </th>
            </tr>
          </thead>
          <tbody>
            {pneusFiltrados.length > 0 ? (
              pneusFiltrados.map((p) => {
                const metricas = calcularMetricasPneu(p, veiculos);
                const placa = metricas.veiculo?.placa
                  ? String(metricas.veiculo.placa).trim().toUpperCase()
                  : '';
                const modelo = metricas.veiculo?.modelo
                  ? String(metricas.veiculo.modelo).trim()
                  : '';
                const badgeStyle = obterEstiloStatusPneu(p.status);

                const corVidaUtil =
                  metricas.nivelAlerta === 'VENCIDO'
                    ? '#f87171'
                    : metricas.nivelAlerta === 'PROXIMA'
                      ? '#fbbf24'
                      : metricas.estaEmUso
                        ? '#4ade80'
                        : '#94a3b8';

                return (
                  <tr key={p.id}>
                    <td
                      data-label="Identificador"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#38bdf8',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.identificador}
                    </td>
                    <td
                      data-label="Marca / Medida"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {p.marca}{' '}
                      <span style={{ color: '#94a3b8' }}>({p.medida})</span>
                    </td>
                    <td
                      data-label="Estado Geral"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {formatarTextoLimpo(p.estado_geral)}
                    </td>
                    <td
                      data-label="Status"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span className="status-badge" style={badgeStyle}>
                        {formatarTextoLimpo(p.status)}
                      </span>
                    </td>
                    <td
                      data-label="Veículo Vinculado"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {placa ? (
                        <span style={{ color: '#60a5fa', fontWeight: 700 }}>
                          {placa} {modelo ? `(${modelo})` : ''}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>Sem vínculo</span>
                      )}
                    </td>
                    <td
                      data-label="Km Inst."
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {metricas.kmInstalacao.toLocaleString('pt-BR')} km
                    </td>
                    <td
                      data-label="Rodado / Limite"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <div style={{ color: corVidaUtil, fontWeight: 600 }}>
                        {metricas.kmRodados.toLocaleString('pt-BR')} km
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        Limite: {metricas.limiteKm.toLocaleString('pt-BR')} km
                      </div>
                    </td>
                    <td
                      data-label="Data Cadastro"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {formatarDataPtBr(p.data_cadastro)}
                    </td>
                    <td
                      data-label="Valor (R$)"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {formatarMoeda(metricas.valorAquisicao)}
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
                          gap: '6px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenModalEditar(p)}
                          className="btn-icon-secondary"
                          title="Editar"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="btn-icon-danger"
                          title="Excluir"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan="10"
                  style={{
                    ...tdStyle,
                    textAlign: 'center',
                    padding: '24px',
                    color: '#94a3b8',
                  }}
                >
                  Nenhum pneu registrado para os filtros selecionados.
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
            style={{ maxWidth: '540px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <Disc size={20} style={{ marginRight: '8px' }} />
                {editingId ? 'Editar Pneu' : 'Vincular / Cadastrar Pneu'}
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
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1.6fr',
                  gap: '12px',
                }}
              >
                <div>
                  <label
                    style={{
                      ...fieldLabelStyle,
                      color: '#38bdf8',
                      fontWeight: 'bold',
                    }}
                  >
                    Identificador
                  </label>
                  <input
                    type="text"
                    className="input-control"
                    value={identificadorPreview}
                    disabled
                    style={{
                      backgroundColor: 'rgba(56, 189, 248, 0.1)',
                      color: '#38bdf8',
                      fontWeight: 'bold',
                      cursor: 'not-allowed',
                    }}
                  />
                </div>

                <div>
                  <label style={fieldLabelStyle}>Veículo Vinculado</label>
                  <select
                    className="input-control"
                    value={veiculoId}
                    onChange={(e) =>
                      handleSelecionarVeiculoModal(e.target.value)
                    }
                  >
                    <option value="">Sem veículo (Estoque)</option>
                    {veiculosAtivosModal.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.placa} - {v.modelo} (KM:{' '}
                        {Number(v.km_atual || 0).toLocaleString('pt-BR')})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                <div>
                  <label style={fieldLabelStyle}>Marca *</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Ex: Michelin"
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>Medida *</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Ex: 265/65 R17"
                    value={medida}
                    onChange={(e) => setMedida(e.target.value)}
                    required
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
                <div>
                  <label style={fieldLabelStyle}>Estado Geral *</label>
                  <select
                    className="input-control"
                    value={estadoGeral}
                    onChange={(e) => handleAlterarEstadoGeral(e.target.value)}
                    required
                  >
                    <option value="Novo">Novo</option>
                    <option value="Meia-Vida">Meia-Vida</option>
                    <option value="Recapado">Recapado</option>
                    <option value="Desgastado">Desgastado</option>
                  </select>
                </div>

                <div>
                  <label style={fieldLabelStyle}>Status *</label>
                  <select
                    className="input-control"
                    value={status}
                    onChange={(e) => {
                      const novoStatus = e.target.value;
                      setStatus(novoStatus);
                      const lower = novoStatus.toLowerCase();
                      if (
                        lower.includes('estoque') ||
                        lower.includes('descart')
                      ) {
                        setVeiculoId('');
                      }
                    }}
                    required
                  >
                    <option value="Em Uso">Em Uso</option>
                    <option value="Estoque">Estoque</option>
                    <option value="Reformando">Reformando</option>
                    <option value="Descartado">Descartado</option>
                  </select>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                <div>
                  <label style={fieldLabelStyle}>KM de Instalação</label>
                  <input
                    type="number"
                    className="input-control"
                    placeholder="0"
                    value={kmInstalacao}
                    onChange={(e) => setKmInstalacao(e.target.value)}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>
                    Limite de KM (Vida Útil)
                  </label>
                  <input
                    type="number"
                    className="input-control"
                    placeholder="60000"
                    value={limiteKm}
                    onChange={(e) => setLimiteKm(e.target.value)}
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
                <div>
                  <label style={fieldLabelStyle}>Valor de Aquisição (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input-control"
                    placeholder="0.00"
                    value={valorAquisicao}
                    onChange={(e) => setValorAquisicao(e.target.value)}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>Data de Cadastro</label>
                  <input
                    type="date"
                    className="input-control"
                    value={dataCadastro}
                    onChange={(e) => setDataCadastro(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="modal-actions" style={{ marginTop: '10px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ backgroundColor: '#ef4444', color: '#fff' }}
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  {editingId ? 'Salvar Alterações' : 'Salvar Pneu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
