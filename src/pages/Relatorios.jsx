import React, { useState, useEffect, useMemo } from 'react';
import { getRelatorio } from '../services/relatorioService';
import { getVeiculos } from '../services/veiculoService';
import api from '../services/api';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  FileBarChart2,
  Search,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Calendar,
  Car,
  User,
  Filter,
  AlertTriangle,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const getCellStyle = (isConsolidado) => ({
  verticalAlign: 'middle',
  padding: isConsolidado ? '10px 8px' : '11px 10px',
  fontSize: isConsolidado ? '0.84rem' : '0.88rem',
});

const TIPOS_RELATORIO = [
  { value: 'consolidado', label: 'Consolidado por Veículo' },
  { value: 'abastecimentos', label: 'Abastecimentos e Custos' },
  { value: 'manutencoes', label: 'Manutenções e Custos' },
  { value: 'avarias', label: 'Avarias e Ocorrências' },
];

const formatarStatus = (status) => {
  if (!status) return '-';
  const limpo = String(status).trim().replace(/_/g, ' ');
  return limpo || '-';
};

const formatarMoeda = (valor) =>
  Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const formatarNumero = (valor, decimais = 2) =>
  Number(valor || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimais,
  });

const formatarData = (valor) => {
  if (!valor) return '-';
  const texto = String(valor);
  const dataObj =
    texto.length === 10 ? new Date(`${texto}T00:00:00`) : new Date(texto);
  return Number.isNaN(dataObj.getTime())
    ? texto
    : dataObj.toLocaleDateString('pt-BR');
};

const formatarEmissaoCompleta = (data = new Date()) => {
  const dataStr = data.toLocaleDateString('pt-BR');
  const horaStr = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataStr} às ${horaStr}`;
};

const extrairPlacaMarcaModelo = (row, veiculosLista = []) => {
  const placaDireta = String(row.placa || row.veiculo_placa || '')
    .trim()
    .toUpperCase();

  const veicMatch = veiculosLista.find(
    (v) =>
      (row.veiculo_id && String(v.id) === String(row.veiculo_id)) ||
      (placaDireta && String(v.placa || '').trim().toUpperCase() === placaDireta),
  );

  const placa =
    placaDireta || String(veicMatch?.placa || '').trim().toUpperCase() || '-';

  let marca = String(
    row.marca || row.veiculo_marca || veicMatch?.marca || '',
  ).trim();
  let modelo = String(
    row.modelo || row.veiculo_modelo || veicMatch?.modelo || '',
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

const formatarResumoVeiculo = (row, veiculosLista = []) => {
  const { placa, marca, modelo } = extrairPlacaMarcaModelo(row, veiculosLista);
  const detalhes = [marca, modelo]
    .filter((item) => item && item !== '-')
    .join(' / ');
  return detalhes ? `${placa} (${detalhes})` : placa;
};

export default function Relatorios() {
  const [tipo, setTipo] = useState('consolidado');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [veiculoId, setVeiculoId] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('TODOS');
  const [severidadeFiltro, setSeveridadeFiltro] = useState('TODAS');

  const [veiculos, setVeiculos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [dados, setDados] = useState([]);
  const [carregando, setCarregando] = useState(false);

  const isConsolidado = tipo === 'consolidado';
  const cellStyle = useMemo(() => getCellStyle(isConsolidado), [isConsolidado]);

  useEffect(() => {
    Promise.all([
      getVeiculos().catch(() => []),
      api.get('/api/usuarios').catch(() => ({ data: [] })),
    ]).then(([listaVeic, resUsu]) => {
      setVeiculos(listaVeic || []);
      const listaUsu = Array.isArray(resUsu.data)
        ? resUsu.data
        : resUsu.data?.usuarios || [];
      setUsuarios(listaUsu);
    });
  }, []);

  const buscarRelatorio = async (tipoAtual = tipo) => {
    setCarregando(true);
    try {
      const rows = await getRelatorio(tipoAtual, {
        data_inicio: dataInicio,
        data_fim: dataFim,
        veiculo_id: veiculoId,
        usuario_id: usuarioId,
        status: statusFiltro,
        severidade: severidadeFiltro,
      });
      setDados(rows);
    } catch (err) {
      console.error('Erro ao carregar relatório:', err);
      alert(err.response?.data?.erro || 'Erro ao carregar relatório.');
      setDados([]);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    buscarRelatorio(tipo);
  }, [tipo]);

  const limparFiltros = () => {
    setDataInicio('');
    setDataFim('');
    setVeiculoId('');
    setUsuarioId('');
    setStatusFiltro('TODOS');
    setSeveridadeFiltro('TODAS');
  };

  // tipoSoma: 'moeda' | 'litros' | 'inteiro'
  // align: 'left' | 'right' | 'center'
  const colunas = useMemo(() => {
    if (tipo === 'consolidado') {
      return [
        {
          header: 'PLACA',
          align: 'left',
          destaquePlaca: true,
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).placa,
        },
        {
          header: 'MARCA',
          align: 'left',
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).marca,
        },
        {
          header: 'MODELO',
          align: 'left',
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).modelo,
        },
        {
          header: 'KM ATUAL',
          align: 'right',
          accessor: (r) => `${formatarNumero(r.km_atual, 0)} km`,
        },
        {
          header: 'LITROS',
          align: 'right',
          tipoSoma: 'litros',
          rawValue: (r) => Number(r.litros || 0),
          accessor: (r) => `${formatarNumero(r.litros, 2)} L`,
        },
        {
          header: 'ABASTEC.',
          align: 'right',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_abastecimento || 0),
          accessor: (r) => formatarMoeda(r.custo_abastecimento),
        },
        {
          header: 'MANUT.',
          align: 'right',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_manutencao || 0),
          accessor: (r) => formatarMoeda(r.custo_manutencao),
        },
        {
          header: 'MULTAS',
          align: 'right',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_multas || 0),
          accessor: (r) => formatarMoeda(r.custo_multas),
        },
        {
          header: 'AVARIAS',
          align: 'right',
          tipoSoma: 'inteiro',
          rawValue: (r) => Number(r.avarias_abertas ?? 0),
          accessor: (r) => String(r.avarias_abertas ?? 0),
        },
        {
          header: 'CUSTO TOTAL',
          align: 'right',
          destaqueTotal: true,
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_total || 0),
          accessor: (r) => formatarMoeda(r.custo_total),
        },
      ];
    }

    if (tipo === 'abastecimentos') {
      return [
        {
          header: 'DATA',
          align: 'left',
          accessor: (r) => formatarData(r.data),
        },
        {
          header: 'PLACA',
          align: 'left',
          destaquePlaca: true,
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).placa,
        },
        {
          header: 'MARCA',
          align: 'left',
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).marca,
        },
        {
          header: 'MODELO',
          align: 'left',
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).modelo,
        },
        {
          header: 'RESPONSÁVEL',
          align: 'left',
          accessor: (r) => r.usuario_nome || '-',
        },
        {
          header: 'KM',
          align: 'right',
          accessor: (r) =>
            r.km_atual != null ? `${formatarNumero(r.km_atual, 0)} km` : '-',
        },
        {
          header: 'LITROS',
          align: 'right',
          tipoSoma: 'litros',
          rawValue: (r) => Number(r.litros || 0),
          accessor: (r) =>
            r.litros != null ? `${formatarNumero(r.litros, 2)} L` : '-',
        },
        {
          header: 'VALOR',
          align: 'right',
          destaqueTotal: true,
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.valor_total || 0),
          accessor: (r) => formatarMoeda(r.valor_total),
        },
      ];
    }

    if (tipo === 'manutencoes') {
      return [
        {
          header: 'DATA',
          align: 'left',
          accessor: (r) => formatarData(r.data),
        },
        {
          header: 'PLACA',
          align: 'left',
          destaquePlaca: true,
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).placa,
        },
        {
          header: 'MARCA',
          align: 'left',
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).marca,
        },
        {
          header: 'MODELO',
          align: 'left',
          accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).modelo,
        },
        {
          header: 'TIPO',
          align: 'left',
          accessor: (r) => formatarStatus(r.tipo),
        },
        {
          header: 'STATUS',
          align: 'center',
          accessor: (r) => formatarStatus(r.status),
        },
        {
          header: 'KM',
          align: 'right',
          accessor: (r) =>
            r.km_atual != null ? `${formatarNumero(r.km_atual, 0)} km` : '-',
        },
        {
          header: 'VALOR',
          align: 'right',
          destaqueTotal: true,
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.valor || 0),
          accessor: (r) => formatarMoeda(r.valor),
        },
        {
          header: 'DESCRIÇÃO',
          align: 'left',
          quebraTexto: true,
          accessor: (r) => r.descricao || '-',
        },
      ];
    }

    return [
      {
        header: 'DATA',
        align: 'left',
        accessor: (r) => formatarData(r.data),
      },
      {
        header: 'PLACA',
        align: 'left',
        destaquePlaca: true,
        accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).placa,
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).marca,
      },
      {
        header: 'MODELO',
        align: 'left',
        accessor: (r) => extrairPlacaMarcaModelo(r, veiculos).modelo,
      },
      {
        header: 'RESPONSÁVEL',
        align: 'left',
        accessor: (r) => r.usuario_nome || '-',
      },
      {
        header: 'KM',
        align: 'right',
        accessor: (r) =>
          r.km_atual != null ? `${formatarNumero(r.km_atual, 0)} km` : '-',
      },
      {
        header: 'SEVERIDADE',
        align: 'center',
        accessor: (r) => formatarStatus(r.severidade),
      },
      {
        header: 'STATUS',
        align: 'center',
        accessor: (r) => formatarStatus(r.status),
      },
      {
        header: 'DESCRIÇÃO',
        align: 'left',
        quebraTexto: true,
        accessor: (r) => r.descricao || '-',
      },
    ];
  }, [tipo, veiculos]);

  const totaisPorColuna = useMemo(() => {
    const totais = {};
    colunas.forEach((col) => {
      if (col.tipoSoma && col.rawValue) {
        totais[col.header] = dados.reduce(
          (acc, row) => acc + (Number(col.rawValue(row)) || 0),
          0,
        );
      }
    });
    return totais;
  }, [colunas, dados]);

  const temAlgumaSoma = useMemo(
    () => colunas.some((col) => Boolean(col.tipoSoma)),
    [colunas],
  );

  const formatarCelulaTotal = (col) => {
    const soma = totaisPorColuna[col.header] ?? 0;
    if (col.tipoSoma === 'moeda') return formatarMoeda(soma);
    if (col.tipoSoma === 'litros') return `${formatarNumero(soma, 2)} L`;
    if (col.tipoSoma === 'inteiro') return String(formatarNumero(soma, 0));
    return '';
  };

  const tituloRelatorio =
    TIPOS_RELATORIO.find((item) => item.value === tipo)?.label || 'Relatório';

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (dataInicio || dataFim) {
      partes.push(
        `Período: ${dataInicio ? formatarData(dataInicio) : 'Início'} até ${
          dataFim ? formatarData(dataFim) : 'Atual'
        }`,
      );
    }
    if (veiculoId) {
      const v = veiculos.find((item) => String(item.id) === String(veiculoId));
      partes.push(
        `Veículo: ${v ? formatarResumoVeiculo(v, veiculos) : veiculoId}`,
      );
    }
    if (usuarioId && (tipo === 'abastecimentos' || tipo === 'avarias')) {
      const u = usuarios.find((item) => String(item.id) === String(usuarioId));
      partes.push(`Responsável: ${u ? u.nome : usuarioId}`);
    }
    if (
      statusFiltro !== 'TODOS' &&
      (tipo === 'manutencoes' || tipo === 'avarias')
    ) {
      partes.push(`Status: ${formatarStatus(statusFiltro)}`);
    }
    if (severidadeFiltro !== 'TODAS' && tipo === 'avarias') {
      partes.push(`Severidade: ${formatarStatus(severidadeFiltro)}`);
    }
    return partes.join(' | ');
  };

  const exportarExcel = () => {
    if (!dados.length) return;

    const tituloCompleto = `Sistema Gestão de Frotas - Relatório: ${tituloRelatorio}`;
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunas.map((c) => c.header);

    const linhasDados = dados.map((row) =>
      colunas.map((col) => {
        if (
          col.tipoSoma === 'moeda' ||
          col.tipoSoma === 'litros' ||
          col.tipoSoma === 'inteiro'
        ) {
          return Number(col.rawValue(row) || 0);
        }
        return col.accessor(row);
      }),
    );

    const matriz = [[tituloCompleto], [subtitulo], [], headers, ...linhasDados];

    if (temAlgumaSoma) {
      const linhaTotal = colunas.map((col, idx) => {
        if (idx === 0) return 'TOTAL';
        if (col.tipoSoma) {
          return Number(totaisPorColuna[col.header] || 0);
        }
        return '';
      });
      matriz.push(linhaTotal);
    }

    const ws = XLSX.utils.aoa_to_sheet(matriz);

    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];

    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 16) }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Relatorio');
    XLSX.writeFile(wb, `relatorio_${tipo}.xlsx`);
  };

  const exportarPDF = async () => {
    if (!dados.length) return;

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
      doc.text(`Relatório: ${tituloRelatorio}`, headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = dados.map((row) => colunas.map((c) => c.accessor(row)));

      if (temAlgumaSoma) {
        body.push(
          colunas.map((col, idx) =>
            idx === 0 ? 'TOTAL' : col.tipoSoma ? formatarCelulaTotal(col) : '',
          ),
        );
      }

      const startY = Math.max(textoY, logoBottomY + 5);
      const totalRowIndex = temAlgumaSoma ? body.length - 1 : -1;

      autoTable(doc, {
        head: [colunas.map((c) => c.header)],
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
          const col = colunas[data.column.index];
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
            const isTotalRow = temAlgumaSoma && data.row.index === totalRowIndex;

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

      doc.save(`relatorio_${tipo}.pdf`);
    } catch (err) {
      console.error('Erro ao exportar PDF:', err);
      alert('Erro ao gerar o PDF.');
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

        .filter-card--ocorrencias {
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 8px;
          padding: 14px;
        }

        .filter-card--ocorrencias .form-label {
          font-size: 0.74rem !important;
          white-space: nowrap;
        }

        .filter-card--ocorrencias .input-control {
          padding-left: 8px;
          padding-right: 8px;
          font-size: 0.82rem;
          min-width: 0;
        }

        .relatorio-table-wrapper {
          width: 100%;
          max-width: 100%;
          min-width: 0;
        }

        .relatorio-table {
          width: 100%;
          max-width: 100%;
          table-layout: auto;
        }

        .relatorio-table th,
        .relatorio-table td {
          box-sizing: border-box;
        }

        .relatorio-table--consolidado th {
          white-space: normal;
          line-height: 1.2;
          font-size: 0.75rem;
          letter-spacing: 0.03em;
        }

        @media (max-width: 1280px) {
          .filter-card--ocorrencias {
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 12px;
            padding: 16px;
          }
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
          <FileBarChart2 size={24} /> Relatórios Gerenciais
        </h1>

        <div className="header-actions-container">
          <button
            type="button"
            className="btn-secondary"
            onClick={exportarExcel}
            disabled={dados.length === 0}
            title="Exportar Relatório para Excel"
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
            disabled={dados.length === 0}
            title="Exportar Relatório para PDF"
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
        </div>
      </div>

      {/* FILTROS NO PADRÃO DO SISTEMA */}
      <div
        className={`filter-card ${tipo === 'avarias' ? 'filter-card--ocorrencias' : ''}`}
      >
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-tipo-relatorio"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <FileBarChart2 size={14} /> Tipo de Relatório
          </label>
          <select
            id="filtro-tipo-relatorio"
            className="input-control"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
          >
            {TIPOS_RELATORIO.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-rel-data-inicio"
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
            id="filtro-rel-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-rel-data-fim"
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
            id="filtro-rel-data-fim"
            type="date"
            className="input-control"
            value={dataFim}
            min={dataInicio || undefined}
            onChange={(e) => setDataFim(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-rel-veiculo"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Car size={14} /> Veículo
          </label>
          <select
            id="filtro-rel-veiculo"
            className="input-control"
            value={veiculoId}
            onChange={(e) => setVeiculoId(e.target.value)}
          >
            <option value="">Todos os Veículos</option>
            {veiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {formatarResumoVeiculo(v, veiculos)}
              </option>
            ))}
          </select>
        </div>

        {(tipo === 'abastecimentos' || tipo === 'avarias') && (
          <div className="form-group" style={{ margin: 0 }}>
            <label
              htmlFor="filtro-rel-responsavel"
              className="form-label"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.8rem',
                color: '#ffffff',
              }}
            >
              <User size={14} /> Responsável
            </label>
            <select
              id="filtro-rel-responsavel"
              className="input-control"
              value={usuarioId}
              onChange={(e) => setUsuarioId(e.target.value)}
            >
              <option value="">Todos os Responsáveis</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </select>
          </div>
        )}

        {(tipo === 'manutencoes' || tipo === 'avarias') && (
          <div className="form-group" style={{ margin: 0 }}>
            <label
              htmlFor="filtro-rel-status"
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
              id="filtro-rel-status"
              className="input-control"
              value={statusFiltro}
              onChange={(e) => setStatusFiltro(e.target.value)}
            >
              <option value="TODOS">Todos os Status</option>
              {tipo === 'avarias' ? (
                <>
                  <option value="ABERTA">Aberta</option>
                  <option value="EM_REPARO">Em Reparo</option>
                  <option value="RESOLVIDA">Resolvida</option>
                </>
              ) : (
                <>
                  <option value="PENDENTE">Pendente</option>
                  <option value="EM_ANDAMENTO">Em Andamento</option>
                  <option value="CONCLUIDA">Concluída</option>
                </>
              )}
            </select>
          </div>
        )}

        {tipo === 'avarias' && (
          <div className="form-group" style={{ margin: 0 }}>
            <label
              htmlFor="filtro-rel-severidade"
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
              id="filtro-rel-severidade"
              className="input-control"
              value={severidadeFiltro}
              onChange={(e) => setSeveridadeFiltro(e.target.value)}
            >
              <option value="TODAS">Todas Severidades</option>
              <option value="BAIXA">Baixa</option>
              <option value="MEDIA">Média</option>
              <option value="ALTA">Alta</option>
              <option value="CRITICA">Crítica</option>
            </select>
          </div>
        )}
      </div>

      {/* AÇÕES DO RELATÓRIO */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '16px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className="btn-secondary"
          onClick={limparFiltros}
        >
          <RotateCcw size={16} /> Limpar
        </button>
        <button
          type="button"
          className="btn-primary"
          onClick={() => buscarRelatorio(tipo)}
          disabled={carregando}
        >
          <Search size={16} /> {carregando ? 'Gerando...' : 'Gerar Relatório'}
        </button>
      </div>

      {/* TABELA */}
      <div className="table-container relatorio-table-wrapper">
        <table
          className={`custom-table relatorio-table ${isConsolidado ? 'relatorio-table--consolidado' : ''}`}
        >
          <thead>
            <tr>
              {colunas.map((col) => (
                <th
                  key={col.header}
                  style={{
                    ...cellStyle,
                    textAlign: col.align || 'left',
                    whiteSpace: col.quebraTexto ? 'normal' : 'nowrap',
                    minWidth: col.quebraTexto ? '180px' : undefined,
                  }}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dados.length > 0 ? (
              dados.map((row, idx) => (
                <tr key={row.id ?? idx}>
                  {colunas.map((col) => (
                    <td
                      key={col.header}
                      data-label={col.header}
                      style={{
                        ...cellStyle,
                        textAlign: col.align || 'left',
                        whiteSpace: col.quebraTexto
                          ? 'normal'
                          : col.align === 'right' || col.align === 'center'
                            ? 'nowrap'
                            : undefined,
                        overflowWrap: col.quebraTexto ? 'anywhere' : undefined,
                        wordBreak: col.quebraTexto ? 'break-word' : undefined,
                        minWidth: col.quebraTexto ? '180px' : undefined,
                        fontVariantNumeric:
                          col.align === 'right' ? 'tabular-nums' : undefined,
                        fontWeight: col.destaquePlaca
                          ? 700
                          : col.destaqueTotal
                            ? 700
                            : undefined,
                        color: col.destaquePlaca ? '#d1d5db' : undefined,
                      }}
                    >
                      {col.accessor(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={colunas.length}
                  style={{ ...cellStyle, textAlign: 'center', padding: '24px' }}
                >
                  {carregando
                    ? 'Carregando dados do relatório...'
                    : 'Nenhum registro encontrado para os filtros selecionados.'}
                </td>
              </tr>
            )}
          </tbody>

          {dados.length > 0 && temAlgumaSoma && (
            <tfoot>
              <tr
                className="total-row"
                style={{
                  fontWeight: 800,
                  backgroundColor: '#374151',
                  borderTop: '2px solid rgba(209, 213, 219, 0.45)',
                }}
              >
                {colunas.map((col, idx) => (
                  <td
                    key={col.header}
                    data-label={col.header}
                    style={{
                      ...cellStyle,
                      paddingTop: isConsolidado ? '12px' : '14px',
                      paddingBottom: isConsolidado ? '12px' : '14px',
                      textAlign: col.align || 'left',
                      whiteSpace: col.quebraTexto
                        ? 'normal'
                        : col.align === 'right'
                          ? 'nowrap'
                          : undefined,
                      fontVariantNumeric:
                        col.align === 'right' ? 'tabular-nums' : undefined,
                      color: '#f9fafb',
                      fontSize: isConsolidado ? '0.84rem' : '0.92rem',
                      letterSpacing: idx === 0 ? '0.04em' : undefined,
                    }}
                  >
                    {idx === 0
                      ? 'TOTAL'
                      : col.tipoSoma
                        ? formatarCelulaTotal(col)
                        : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
