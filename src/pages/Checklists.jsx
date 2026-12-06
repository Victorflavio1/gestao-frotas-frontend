import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { getVeiculos } from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  Plus,
  Eye,
  Trash2,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Car,
  User,
  Calendar,
  CheckSquare,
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

const formatarTextoLimpo = (valor) => {
  if (valor == null || valor === '') return '-';
  const texto = String(valor).trim().replace(/_/g, ' ');
  return texto || '-';
};

const extrairDataIso = (item) => {
  const raw =
    item.data_checklist || item.data_hora || item.data || item.created_at || '';
  if (!raw) return '';
  const str = String(raw);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

const formatarDataHora = (item) => {
  const raw =
    item.data_checklist || item.data_hora || item.data || item.created_at || '';
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('pt-BR');
};

const formatarEmissaoCompleta = (data = new Date()) => {
  const dataStr = data.toLocaleDateString('pt-BR');
  const horaStr = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataStr} às ${horaStr}`;
};

const formatarCombustivel = (valor) => {
  if (valor == null || valor === '') return '-';
  const limpo = String(valor).replace(/%/g, '').trim();
  return limpo ? `${limpo}%` : '-';
};

const obterPlaca = (item) =>
  String(item.placa || item.veiculo_placa || item.veiculo?.placa || '')
    .trim()
    .toUpperCase();

const extrairPlacaMarcaModelo = (item, veiculosLista = []) => {
  const placaDireta = obterPlaca(item);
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
    '-';

  let marca = String(
    item.marca ||
      item.veiculo_marca ||
      item.veiculo?.marca ||
      veicMatch?.marca ||
      '',
  ).trim();

  let modelo = String(
    item.modelo ||
      item.veiculo_modelo ||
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

const obterMotorista = (item) =>
  String(
    item.motorista_nome ||
      item.motorista ||
      item.usuario_nome ||
      item.usuario?.nome ||
      '-',
  ).trim();

export default function Checklists() {
  const [checklists, setChecklists] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [filtroPlaca, setFiltroPlaca] = useState('');
  const [filtroMotorista, setFiltroMotorista] = useState('');
  const [carregando, setCarregando] = useState(false);

  const carregarChecklists = async () => {
    setCarregando(true);
    try {
      const [resChecklists, listaVeic] = await Promise.all([
        api.get('/api/checklists'),
        getVeiculos().catch(() => []),
      ]);
      const lista = Array.isArray(resChecklists.data)
        ? resChecklists.data
        : resChecklists.data?.checklists || resChecklists.data?.dados || [];
      setChecklists(lista);
      setVeiculos(Array.isArray(listaVeic) ? listaVeic : []);
    } catch (err) {
      console.error('Erro ao carregar checklists:', err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregarChecklists();
  }, []);

  const opcoesPlacas = useMemo(() => {
    const setPlacas = new Set();
    checklists.forEach((c) => {
      const p = extrairPlacaMarcaModelo(c, veiculos).placa;
      if (p && p !== '-') setPlacas.add(p);
    });
    return Array.from(setPlacas).sort();
  }, [checklists, veiculos]);

  const opcoesMotoristas = useMemo(() => {
    const setMot = new Set();
    checklists.forEach((c) => {
      const m = obterMotorista(c);
      if (m && m !== '-') setMot.add(m);
    });
    return Array.from(setMot).sort();
  }, [checklists]);

  const checklistsFiltrados = useMemo(() => {
    return checklists.filter((item) => {
      const placa = extrairPlacaMarcaModelo(item, veiculos).placa;
      const motorista = obterMotorista(item);
      const dataIso = extrairDataIso(item);

      const combinaDataInicio =
        !dataInicio || (dataIso && dataIso >= dataInicio);
      const combinaDataFim = !dataFim || (dataIso && dataIso <= dataFim);
      const combinaPlaca =
        !filtroPlaca || (placa !== '-' && placa === filtroPlaca);
      const combinaMotorista =
        !filtroMotorista || motorista === filtroMotorista;

      return (
        combinaDataInicio && combinaDataFim && combinaPlaca && combinaMotorista
      );
    });
  }, [checklists, veiculos, dataInicio, dataFim, filtroPlaca, filtroMotorista]);

  const limparFiltros = () => {
    setDataInicio('');
    setDataFim('');
    setFiltroPlaca('');
    setFiltroMotorista('');
  };

  const temFiltroAtivo = Boolean(
    dataInicio || dataFim || filtroPlaca || filtroMotorista,
  );

  const handleExcluir = async (id) => {
    if (!confirm('Deseja realmente excluir este checklist?')) return;
    try {
      await api.delete(`/api/checklists/${id}`);
      carregarChecklists();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao excluir checklist.');
    }
  };

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'PLACA',
        align: 'left',
        destaquePlaca: true,
        accessor: (item) => extrairPlacaMarcaModelo(item, veiculos).placa,
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (item) => extrairPlacaMarcaModelo(item, veiculos).marca,
      },
      {
        header: 'MODELO',
        align: 'left',
        accessor: (item) => extrairPlacaMarcaModelo(item, veiculos).modelo,
      },
      {
        header: 'TIPO',
        align: 'left',
        accessor: (item) =>
          formatarTextoLimpo(item.tipo || item.tipo_checklist).toUpperCase(),
      },
      {
        header: 'DATA / HORA',
        align: 'left',
        accessor: (item) => formatarDataHora(item),
      },
      {
        header: 'MOTORISTA',
        align: 'left',
        accessor: (item) => obterMotorista(item),
      },
      {
        header: 'KM',
        align: 'right',
        accessor: (item) => {
          const kmValor = item.km ?? item.km_atual;
          return kmValor != null
            ? `${Number(kmValor).toLocaleString('pt-BR')} km`
            : '-';
        },
      },
      {
        header: 'COMBUSTÍVEL',
        align: 'center',
        accessor: (item) =>
          formatarCombustivel(item.combustivel ?? item.nivel_combustivel),
      },
      {
        header: 'OBSERVAÇÕES',
        align: 'left',
        accessor: (item) =>
          formatarTextoLimpo(item.observacoes || item.observacao),
      },
    ],
    [veiculos],
  );

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (dataInicio || dataFim) {
      partes.push(
        `Período: ${
          dataInicio ? dataInicio.split('-').reverse().join('/') : 'Início'
        } até ${dataFim ? dataFim.split('-').reverse().join('/') : 'Atual'}`,
      );
    }
    if (filtroPlaca) {
      partes.push(`Placa: ${filtroPlaca}`);
    }
    if (filtroMotorista) {
      partes.push(`Motorista: ${filtroMotorista}`);
    }
    return partes.join(' | ');
  };

  const exportarExcel = () => {
    if (!checklistsFiltrados.length) return;

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Gestão de Checklists';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);
    const linhasDados = checklistsFiltrados.map((item) =>
      colunasExportacao.map((col) => col.accessor(item)),
    );

    const matriz = [[tituloCompleto], [subtitulo], [], headers, ...linhasDados];

    const ws = XLSX.utils.aoa_to_sheet(matriz);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 16) }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Checklists');
    XLSX.writeFile(wb, 'checklists.xlsx');
  };

  const exportarPDF = async () => {
    if (!checklistsFiltrados.length) return;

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
      doc.text('Relatório: Gestão de Checklists', headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = checklistsFiltrados.map((item) =>
        colunasExportacao.map((c) => c.accessor(item)),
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

      doc.save('checklists.pdf');
    } catch (err) {
      console.error('Erro ao exportar PDF de checklists:', err);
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
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 12px;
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
          <CheckSquare size={24} />
          Gestão de Checklists
        </h1>

        <div className="header-actions-container">
          <button
            type="button"
            className="btn-secondary"
            onClick={exportarExcel}
            disabled={checklistsFiltrados.length === 0}
            title="Exportar para Excel"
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
            disabled={checklistsFiltrados.length === 0}
            title="Exportar para PDF"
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
            onClick={() => {
              /* abre o modal ou rota de novo checklist */
            }}
          >
            <Plus size={18} /> Novo Checklist
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DE ABASTECIMENTOS */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-placa"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Car size={14} /> Placa
          </label>
          <select
            id="filtro-placa"
            className="input-control"
            value={filtroPlaca}
            onChange={(e) => setFiltroPlaca(e.target.value)}
          >
            <option value="">Todas as Placas</option>
            {opcoesPlacas.map((placa) => (
              <option key={placa} value={placa}>
                {placa}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-motorista"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <User size={14} /> Motorista
          </label>
          <select
            id="filtro-motorista"
            className="input-control"
            value={filtroMotorista}
            onChange={(e) => setFiltroMotorista(e.target.value)}
          >
            <option value="">Todos os Motoristas</option>
            {opcoesMotoristas.map((mot) => (
              <option key={mot} value={mot}>
                {mot}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-data-inicio"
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
            id="filtro-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-data-fim"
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
            id="filtro-data-fim"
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
              <th style={{ ...thStyle, textAlign: 'left' }}>VEÍCULO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>TIPO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>DATA / HORA</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>MOTORISTA</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>KM</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>COMBUSTÍVEL</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>OBSERVAÇÕES</th>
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
            {checklistsFiltrados.length > 0 ? (
              checklistsFiltrados.map((item) => {
                const tipoTexto = formatarTextoLimpo(
                  item.tipo || item.tipo_checklist,
                ).toUpperCase();
                const placaTexto = extrairPlacaMarcaModelo(
                  item,
                  veiculos,
                ).placa;
                const motoristaTexto = obterMotorista(item);
                const kmValor = item.km ?? item.km_atual;
                const combValor = item.combustivel ?? item.nivel_combustivel;
                const obsTexto = formatarTextoLimpo(
                  item.observacoes || item.observacao,
                );

                return (
                  <tr key={item.id}>
                    <td
                      data-label="VEÍCULO"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#60a5fa',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {placaTexto}
                    </td>
                    <td
                      data-label="TIPO"
                      style={{
                        ...tdStyle,
                        fontWeight: 500,
                        color: 'inherit',
                      }}
                    >
                      {tipoTexto}
                    </td>
                    <td
                      data-label="DATA / HORA"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {formatarDataHora(item)}
                    </td>
                    <td data-label="MOTORISTA" style={tdStyle}>
                      {motoristaTexto}
                    </td>
                    <td
                      data-label="KM"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {kmValor != null
                        ? `${Number(kmValor).toLocaleString('pt-BR')} km`
                        : '-'}
                    </td>
                    <td
                      data-label="COMBUSTÍVEL"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatarCombustivel(combValor)}
                    </td>
                    <td data-label="OBSERVAÇÕES" style={tdStyle}>
                      {obsTexto}
                    </td>
                    <td
                      data-label="AÇÕES"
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
                          className="btn-icon-primary"
                          title="Visualizar checklist"
                          onClick={() => {
                            /* abre detalhes ou visualização */
                          }}
                        >
                          <Eye size={18} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-danger"
                          title="Excluir checklist"
                          onClick={() => handleExcluir(item.id)}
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
                  {carregando
                    ? 'Carregando checklists...'
                    : 'Nenhum checklist encontrado para os filtros selecionados.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
