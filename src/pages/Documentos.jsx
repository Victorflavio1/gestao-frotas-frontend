import React, { useState, useEffect, useMemo } from 'react';
import {
  getDocumentos,
  createDocumento,
  updateDocumento,
  deleteDocumento,
} from '../services/documentoService';
import { getVeiculos } from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  Plus,
  Trash2,
  Edit,
  Search,
  FileText,
  X,
  Eye,
  Download,
  FileSpreadsheet,
  Upload,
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

export default function Documentos() {
  const [documentos, setDocumentos] = useState([]);
  const [veiculos, setVeiculos] = useState([]);

  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Campos do Formulário
  const [veiculoId, setVeiculoId] = useState('');
  const [tipoDocumento, setTipoDocumento] = useState('IPVA');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [dataEmissao, setDataEmissao] = useState('');
  const [dataVencimento, setDataVencimento] = useState('');
  const [valor, setValor] = useState('');
  const [status, setStatus] = useState('PENDENTE');
  const [observacao, setObservacao] = useState('');
  const [arquivoFile, setArquivoFile] = useState(null);

  const carregarDados = async () => {
    try {
      const [dataDocs, dataVeic] = await Promise.all([
        getDocumentos().catch(() => []),
        getVeiculos().catch(() => []),
      ]);
      setDocumentos(dataDocs || []);
      setVeiculos(dataVeic || []);
    } catch (err) {
      console.error('Erro ao carregar documentos:', err);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const handleOpenModalNovo = () => {
    setEditingId(null);
    setVeiculoId('');
    setTipoDocumento('IPVA');
    setNumeroDocumento('');
    setDataEmissao('');
    setDataVencimento('');
    setValor('');
    setStatus('PENDENTE');
    setObservacao('');
    setArquivoFile(null);
    setShowModal(true);
  };

  const handleOpenModalEditar = (d) => {
    setEditingId(d.id);
    setVeiculoId(d.veiculo_id || '');
    setTipoDocumento(d.tipo_documento || 'IPVA');
    setNumeroDocumento(d.numero_documento || '');
    setDataEmissao(extrairDataIso(d.data_emissao));
    setDataVencimento(extrairDataIso(d.data_vencimento));
    setValor(d.valor || '');
    setStatus(d.status || 'PENDENTE');
    setObservacao(d.observacao || '');
    setArquivoFile(null);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('veiculo_id', veiculoId);
    formData.append('tipo_documento', tipoDocumento);
    formData.append('numero_documento', numeroDocumento || '');
    formData.append('data_emissao', dataEmissao || '');
    formData.append('data_vencimento', dataVencimento);
    formData.append('valor', valor || 0);
    formData.append('status', status);
    formData.append('observacao', observacao || '');
    if (arquivoFile) {
      formData.append('arquivo', arquivoFile);
    }

    try {
      if (editingId) {
        await updateDocumento(editingId, formData);
        alert('Documento atualizado com sucesso!');
      } else {
        await createDocumento(formData);
        alert('Documento cadastrado com sucesso!');
      }
      setShowModal(false);
      carregarDados();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao salvar documento.');
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Deseja realmente excluir este documento?')) {
      try {
        await deleteDocumento(id);
        carregarDados();
      } catch (err) {
        alert('Erro ao excluir documento.');
      }
    }
  };

  const documentosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase().trim();

    return documentos.filter((d) => {
      const tipo = String(d.tipo_documento || '')
        .toUpperCase()
        .trim();
      const tipoLower = tipo.toLowerCase();
      const { placa, marca, modelo } = extrairPlacaMarcaModelo(d, veiculos);
      const placaLower = placa.toLowerCase();
      const marcaLower = marca.toLowerCase();
      const modeloLower = modelo.toLowerCase();
      const num = String(d.numero_documento || '').toLowerCase();
      const st = String(d.status || 'PENDENTE')
        .toUpperCase()
        .trim();
      const vencIso = extrairDataIso(d.data_vencimento);

      const combinaBusca =
        !termo ||
        tipoLower.includes(termo) ||
        placaLower.includes(termo) ||
        marcaLower.includes(termo) ||
        modeloLower.includes(termo) ||
        num.includes(termo);

      const combinaTipo = filtroTipo === 'TODOS' || tipo === filtroTipo;
      const combinaStatus = filtroStatus === 'TODOS' || st === filtroStatus;
      const combinaDataInicio =
        !dataInicio || (vencIso && vencIso >= dataInicio);
      const combinaDataFim = !dataFim || (vencIso && vencIso <= dataFim);

      return (
        combinaBusca &&
        combinaTipo &&
        combinaStatus &&
        combinaDataInicio &&
        combinaDataFim
      );
    });
  }, [
    documentos,
    veiculos,
    busca,
    filtroTipo,
    filtroStatus,
    dataInicio,
    dataFim,
  ]);

  const temFiltroAtivo = Boolean(
    busca.trim() ||
    filtroTipo !== 'TODOS' ||
    filtroStatus !== 'TODOS' ||
    dataInicio ||
    dataFim,
  );

  const limparFiltros = () => {
    setBusca('');
    setFiltroTipo('TODOS');
    setFiltroStatus('TODOS');
    setDataInicio('');
    setDataFim('');
  };

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  const handleDownloadArquivo = async (urlArquivo) => {
    try {
      const response = await fetch(urlArquivo);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = urlArquivo.split('/').pop() || 'documento';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Erro ao baixar arquivo:', err);
      alert('Não foi possível baixar o arquivo.');
    }
  };

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'TIPO',
        align: 'left',
        accessor: (d) => formatarTextoLimpo(d.tipo_documento),
      },
      {
        header: 'PLACA',
        align: 'left',
        destaquePlaca: true,
        accessor: (d) => extrairPlacaMarcaModelo(d, veiculos).placa,
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (d) => extrairPlacaMarcaModelo(d, veiculos).marca,
      },
      {
        header: 'MODELO',
        align: 'left',
        accessor: (d) => extrairPlacaMarcaModelo(d, veiculos).modelo,
      },
      {
        header: 'Nº DOCUMENTO',
        align: 'left',
        accessor: (d) => formatarTextoLimpo(d.numero_documento),
      },
      {
        header: 'VENCIMENTO',
        align: 'left',
        accessor: (d) => formatarDataPtBr(d.data_vencimento),
      },
      {
        header: 'VALOR',
        align: 'right',
        destaqueTotal: true,
        tipoSoma: 'moeda',
        rawValue: (d) => Number(d.valor || 0),
        accessor: (d) =>
          Number(d.valor || 0).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }),
      },
      {
        header: 'STATUS',
        align: 'center',
        accessor: (d) => formatarTextoLimpo(d.status),
      },
    ],
    [veiculos],
  );

  const totaisExportacao = useMemo(() => {
    const totais = {};
    colunasExportacao.forEach((col) => {
      if (col.tipoSoma && col.rawValue) {
        totais[col.header] = documentosFiltrados.reduce(
          (acc, row) => acc + (Number(col.rawValue(row)) || 0),
          0,
        );
      }
    });
    return totais;
  }, [colunasExportacao, documentosFiltrados]);

  const formatarCelulaTotal = (col) => {
    const soma = totaisExportacao[col.header] ?? 0;
    if (col.tipoSoma === 'moeda') {
      return Number(soma).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      });
    }
    return '';
  };

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (busca.trim()) {
      partes.push(`Busca: "${busca.trim()}"`);
    }
    if (filtroTipo !== 'TODOS') {
      partes.push(`Tipo: ${formatarTextoLimpo(filtroTipo)}`);
    }
    if (filtroStatus !== 'TODOS') {
      partes.push(`Status: ${formatarTextoLimpo(filtroStatus)}`);
    }
    if (dataInicio || dataFim) {
      partes.push(
        `Vencimento: ${dataInicio ? formatarDataPtBr(dataInicio) : 'Início'} até ${
          dataFim ? formatarDataPtBr(dataFim) : 'Atual'
        }`,
      );
    }
    return partes.join(' | ');
  };

  const exportarExcel = () => {
    if (documentosFiltrados.length === 0) return;

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Controle de Documentos e Obrigações';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);

    const linhasDados = documentosFiltrados.map((d) =>
      colunasExportacao.map((col) => {
        if (col.tipoSoma === 'moeda') {
          return Number(col.rawValue(d) || 0);
        }
        return col.accessor(d);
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

    const worksheet = XLSX.utils.aoa_to_sheet(matriz);
    worksheet['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];
    worksheet['!cols'] = headers.map((h) => ({
      wch: Math.max(h.length + 6, 16),
    }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Documentos');
    XLSX.writeFile(workbook, 'relatorio_documentos_frota.xlsx');
  };

  const exportarPDF = async () => {
    if (documentosFiltrados.length === 0) return;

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

      // Tons de cinza no cabeçalho, subtítulo, tabela e rodapé
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(17);
      doc.setTextColor(31, 41, 55);
      doc.text('Sistema Gestão de Frotas', headerStartX, 15.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(75, 85, 99);
      doc.text(
        'Relatório: Controle de Documentos e Obrigações',
        headerStartX,
        22.5,
      );

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = documentosFiltrados.map((d) =>
        colunasExportacao.map((c) => c.accessor(d)),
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

      doc.save('relatorio_documentos_frota.pdf');
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      alert('Erro ao gerar o arquivo PDF. Verifique o console.');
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
          <FileText size={24} />
          Controle de Documentos e Obrigações
        </h1>
        <div className="header-actions-container">
          <button
            type="button"
            className="btn-secondary"
            onClick={exportarExcel}
            disabled={documentosFiltrados.length === 0}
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
            disabled={documentosFiltrados.length === 0}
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
            <Plus size={18} /> Novo Documento
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-doc"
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
            id="filtro-busca-doc"
            className="input-control"
            placeholder="Tipo, placa ou nº documento..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-tipo-doc"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <FileText size={14} /> Tipo
          </label>
          <select
            id="filtro-tipo-doc"
            className="input-control"
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
          >
            <option value="TODOS">Todos os Tipos</option>
            <option value="IPVA">IPVA</option>
            <option value="LICENCIAMENTO">Licenciamento Anual</option>
            <option value="SEGURO">Seguro Obrigatório / Frota</option>
            <option value="INSPECAO">Inspeção / Vistoria</option>
            <option value="CRLV">CRLV</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-status-doc"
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
            id="filtro-status-doc"
            className="input-control"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
          >
            <option value="TODOS">Todos os Status</option>
            <option value="PENDENTE">Pendente</option>
            <option value="PAGO">Pago</option>
            <option value="VENCIDO">Vencido</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-doc-data-inicio"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Calendar size={14} /> Vencimento De
          </label>
          <input
            id="filtro-doc-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-doc-data-fim"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Calendar size={14} /> Vencimento Até
          </label>
          <input
            id="filtro-doc-data-fim"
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
              <th style={{ ...thStyle, textAlign: 'left' }}>TIPO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>VEÍCULO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>Nº DOCUMENTO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>VENCIMENTO</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>VALOR</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>STATUS</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>ARQUIVO</th>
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
            {documentosFiltrados.length > 0 ? (
              documentosFiltrados.map((d) => {
                const { placa, modelo } = extrairPlacaMarcaModelo(d, veiculos);
                const vencimentoFormatado = formatarDataPtBr(d.data_vencimento);
                const valorFormatado = Number(d.valor || 0).toLocaleString(
                  'pt-BR',
                  {
                    style: 'currency',
                    currency: 'BRL',
                  },
                );

                return (
                  <tr key={d.id}>
                    <td
                      data-label="Tipo"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#60a5fa',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatarTextoLimpo(d.tipo_documento)}
                    </td>
                    <td
                      data-label="Veículo"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      <span style={{ color: '#60a5fa', fontWeight: 700 }}>
                        {placa}
                      </span>{' '}
                      {modelo && modelo !== '-' && (
                        <span style={{ color: '#94a3b8' }}>({modelo})</span>
                      )}
                    </td>
                    <td
                      data-label="Nº Documento"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {d.numero_documento || '-'}
                    </td>
                    <td
                      data-label="Vencimento"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {vencimentoFormatado}
                    </td>
                    <td
                      data-label="Valor"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                        fontWeight: 700,
                      }}
                    >
                      {valorFormatado}
                    </td>
                    <td
                      data-label="Status"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {d.status === 'PAGO' && (
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: 'rgba(34, 197, 94, 0.2)',
                            color: '#22c55e',
                          }}
                        >
                          PAGO
                        </span>
                      )}
                      {d.status === 'PENDENTE' && (
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: 'rgba(234, 179, 8, 0.2)',
                            color: '#eab308',
                          }}
                        >
                          PENDENTE
                        </span>
                      )}
                      {d.status === 'VENCIDO' && (
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.2)',
                            color: '#ef4444',
                          }}
                        >
                          VENCIDO
                        </span>
                      )}
                    </td>
                    <td
                      data-label="Arquivo"
                      style={{ ...tdStyle, textAlign: 'center' }}
                    >
                      {d.arquivo ? (
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: '10px',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <a
                            href={`${API_URL}${d.arquivo}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Visualizar Documento"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '6px',
                              borderRadius: '6px',
                              backgroundColor: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                            }}
                          >
                            <Eye size={16} />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadArquivo(`${API_URL}${d.arquivo}`)
                            }
                            title="Baixar Documento"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '6px',
                              borderRadius: '6px',
                              backgroundColor: 'rgba(34, 197, 94, 0.15)',
                              color: '#22c55e',
                              border: '1px solid rgba(34, 197, 94, 0.3)',
                              cursor: 'pointer',
                            }}
                          >
                            <Download size={16} />
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                          Sem anexo
                        </span>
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
                        <button
                          type="button"
                          onClick={() => handleOpenModalEditar(d)}
                          className="btn-icon-secondary"
                          title="Editar Documento"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id)}
                          className="btn-icon-danger"
                          title="Excluir Documento"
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
                  colSpan="8"
                  style={{ ...tdStyle, textAlign: 'center', padding: '24px' }}
                >
                  Nenhum documento encontrado para os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>{editingId ? 'Editar Documento' : 'Novo Documento'}</h2>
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
              {/* 1. VEÍCULO E DOCUMENTO */}
              <div>
                <div style={sectionTitleStyle}>Veículo e Documento</div>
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
                    <label style={fieldLabelStyle}>Tipo de Documento *</label>
                    <select
                      className="input-control"
                      value={tipoDocumento}
                      onChange={(e) => setTipoDocumento(e.target.value)}
                      required
                    >
                      <option value="IPVA">IPVA</option>
                      <option value="LICENCIAMENTO">Licenciamento Anual</option>
                      <option value="SEGURO">Seguro Obrigatório / Frota</option>
                      <option value="INSPECAO">Inspeção / Vistoria</option>
                      <option value="CRLV">CRLV</option>
                    </select>
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>
                      Nº do Documento / Apólice
                    </label>
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Ex: 123456789"
                      value={numeroDocumento}
                      onChange={(e) => setNumeroDocumento(e.target.value)}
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
                      <option value="PAGO">Pago / Regular</option>
                      <option value="VENCIDO">Vencido</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. DATAS E PRAZOS */}
              <div>
                <div style={sectionTitleStyle}>Datas e Prazos</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Data de Emissão</label>
                    <input
                      type="date"
                      className="input-control"
                      value={dataEmissao}
                      onChange={(e) => setDataEmissao(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Data de Vencimento *</label>
                    <input
                      type="date"
                      className="input-control"
                      value={dataVencimento}
                      onChange={(e) => setDataVencimento(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* 3. VALOR, ANEXO E OBSERVAÇÕES */}
              <div>
                <div style={sectionTitleStyle}>Valor, Anexo e Observações</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Valor (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input-control"
                      placeholder="0.00"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>
                      Anexar Arquivo (PDF / Imagem)
                    </label>
                    <label
                      className="input-control"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        cursor: 'pointer',
                        overflow: 'hidden',
                      }}
                    >
                      <span
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          fontSize: '0.85rem',
                          color: arquivoFile ? '#e2e8f0' : '#94a3b8',
                        }}
                      >
                        {arquivoFile
                          ? arquivoFile.name
                          : 'Selecionar PDF ou imagem...'}
                      </span>
                      <Upload
                        size={16}
                        style={{ flexShrink: 0, color: '#60a5fa' }}
                      />
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) =>
                          setArquivoFile(e.target.files?.[0] || null)
                        }
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label style={fieldLabelStyle}>Observações</label>
                  <textarea
                    className="input-control"
                    rows={2}
                    placeholder="Detalhes adicionais..."
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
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
                  {editingId ? 'Salvar Alterações' : 'Cadastrar Documento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
