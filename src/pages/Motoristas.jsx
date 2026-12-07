import React, { useState, useEffect, useMemo } from 'react';
import {
  getMotoristas,
  updateMotorista,
  deleteMotorista,
} from '../services/motoristaService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  Trash2,
  Pencil,
  Users,
  X,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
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

const labelStyle = {
  display: 'block',
  marginBottom: '4px',
  color: '#cbd5e1',
  fontSize: '0.875rem',
};

const formatarEmissaoCompleta = (data = new Date()) => {
  const dataStr = data.toLocaleDateString('pt-BR');
  const horaStr = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataStr} às ${horaStr}`;
};

export default function Motoristas() {
  const [motoristas, setMotoristas] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // ESTADOS DE FILTRO
  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [filtroStatusCnh, setFiltroStatusCnh] = useState('TODOS');

  // ESTADOS DE PAGINAÇÃO (10 por página)
  const [paginaAtual, setPaginaAtual] = useState(1);
  const itensPorPagina = 10;

  // Estados do Formulário de Edição
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [cnh, setCnh] = useState('');
  const [categoriaCnh, setCategoriaCnh] = useState('B');
  const [vencimentoCnh, setVencimentoCnh] = useState('');

  const carregarMotoristas = async () => {
    try {
      const data = await getMotoristas();
      setMotoristas(Array.isArray(data) ? data : []);
    } catch (err) {
      const msg =
        err.response?.data?.erro || err.response?.data?.mensagem || err.message;
      alert(`Erro ao carregar motoristas: ${msg}`);
    }
  };

  useEffect(() => {
    carregarMotoristas();
  }, []);

  useEffect(() => {
    setPaginaAtual(1);
  }, [busca, filtroCategoria, filtroStatusCnh]);

  const formatarCPF = (val) => {
    if (!val) return '';
    const apenasNumeros = String(val).replace(/\D/g, '').slice(0, 11);
    return apenasNumeros
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  };

  const handleCpfChange = (e) => setCpf(formatarCPF(e.target.value));
  const handleCnhChange = (e) =>
    setCnh(e.target.value.replace(/\D/g, '').slice(0, 11));

  const formatarDataOuAno = (val) => {
    if (!val) return null;
    const str = val.toString().trim();
    if (
      str.includes('1899-11-30') ||
      str.startsWith('0000') ||
      str.startsWith('1899')
    )
      return null;
    if (/^\d{4}$/.test(str)) return str;
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : str;
  };

  const getStatusCnh = (val) => {
    if (!val) return 'normal';
    const str = val.toString().trim();
    if (
      str.includes('1899-11-30') ||
      str.startsWith('0000') ||
      str.startsWith('1899')
    )
      return 'normal';

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const [, ano, mes, dia] = match.map(Number);
      const dataVenc = new Date(ano, mes - 1, dia);
      dataVenc.setHours(0, 0, 0, 0);

      const diferencaDias = Math.ceil(
        (dataVenc - hoje) / (1000 * 60 * 60 * 24),
      );

      if (diferencaDias < 0) return 'vencida';
      if (diferencaDias <= 45) return 'alerta';
      return 'ok';
    }
    return 'normal';
  };

  const getSituacaoCnhLabel = (val) => {
    const status = getStatusCnh(val);
    if (status === 'vencida') return 'CNH VENCIDA';
    if (status === 'alerta') return 'VENCE EM 45 DIAS';
    if (status === 'ok') return 'CNH REGULAR';
    return '-';
  };

  // FILTRAGEM
  const motoristasFiltrados = useMemo(() => {
    return motoristas.filter((m) => {
      const termo = busca.toLowerCase().trim();
      const cpfRaw = m.cpf || m.CPF || '';
      const combinaTexto =
        !termo ||
        (m.nome && m.nome.toLowerCase().includes(termo)) ||
        (cpfRaw && String(cpfRaw).toLowerCase().includes(termo)) ||
        (m.cnh && String(m.cnh).toLowerCase().includes(termo));

      const catAtual = String(m.categoria_cnh || '')
        .trim()
        .toUpperCase();
      const combinaCategoria =
        filtroCategoria === 'TODAS' || catAtual === filtroCategoria;

      const statusCnh = getStatusCnh(m.vencimento_cnh);
      const combinaStatus =
        filtroStatusCnh === 'TODOS' || statusCnh === filtroStatusCnh;

      return combinaTexto && combinaCategoria && combinaStatus;
    });
  }, [motoristas, busca, filtroCategoria, filtroStatusCnh]);

  const temFiltroAtivo = Boolean(
    busca.trim() || filtroCategoria !== 'TODAS' || filtroStatusCnh !== 'TODOS',
  );

  const limparFiltros = () => {
    setBusca('');
    setFiltroCategoria('TODAS');
    setFiltroStatusCnh('TODOS');
  };

  // PAGINAÇÃO
  const totalPaginas =
    Math.ceil(motoristasFiltrados.length / itensPorPagina) || 1;
  const motoristasPaginados = useMemo(() => {
    const inicio = (paginaAtual - 1) * itensPorPagina;
    return motoristasFiltrados.slice(inicio, inicio + itensPorPagina);
  }, [motoristasFiltrados, paginaAtual]);

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'NOME',
        align: 'left',
        destaqueNome: true,
        accessor: (m) =>
          String(m.nome || '-')
            .trim()
            .replace(/_/g, ' ') || '-',
      },
      {
        header: 'CPF',
        align: 'left',
        accessor: (m) => {
          const cpfVal = m.cpf || m.CPF;
          return cpfVal ? formatarCPF(cpfVal) : '-';
        },
      },
      {
        header: 'CNH',
        align: 'left',
        accessor: (m) => String(m.cnh || '-').trim() || '-',
      },
      {
        header: 'CATEGORIA',
        align: 'center',
        accessor: (m) =>
          String(m.categoria_cnh || '-')
            .trim()
            .replace(/_/g, ' ')
            .toUpperCase() || '-',
      },
      {
        header: 'VENCIMENTO CNH',
        align: 'center',
        accessor: (m) => formatarDataOuAno(m.vencimento_cnh) || '-',
      },
      {
        header: 'SITUAÇÃO CNH',
        align: 'center',
        accessor: (m) => getSituacaoCnhLabel(m.vencimento_cnh),
      },
    ],
    [],
  );

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (busca.trim()) {
      partes.push(`Busca: "${busca.trim()}"`);
    }
    if (filtroCategoria !== 'TODAS') {
      partes.push(`Categoria: ${filtroCategoria.replace(/_/g, ' ')}`);
    }
    if (filtroStatusCnh !== 'TODOS') {
      const mapaStatus = {
        ok: 'CNH REGULAR',
        alerta: 'VENCE EM 45 DIAS',
        vencida: 'CNH VENCIDA',
      };
      partes.push(
        `Situação da CNH: ${mapaStatus[filtroStatusCnh] || filtroStatusCnh}`,
      );
    }
    return partes.join(' | ');
  };

  const handleExportarExcel = () => {
    if (motoristasFiltrados.length === 0) return;

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Gestão de Motoristas';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);
    const linhasDados = motoristasFiltrados.map((m) =>
      colunasExportacao.map((col) => col.accessor(m)),
    );

    const matriz = [[tituloCompleto], [subtitulo], [], headers, ...linhasDados];

    const ws = XLSX.utils.aoa_to_sheet(matriz);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 18) }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Motoristas');
    XLSX.writeFile(wb, 'relatorio_motoristas.xlsx');
  };

  const handleExportarPDF = async () => {
    if (motoristasFiltrados.length === 0) return;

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
      doc.text('Relatório: Gestão de Motoristas', headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = motoristasFiltrados.map((m) =>
        colunasExportacao.map((c) => c.accessor(m)),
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
            if (col.destaqueNome) {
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

      doc.save('relatorio_motoristas.pdf');
    } catch (err) {
      console.error('Erro ao exportar PDF de motoristas:', err);
      alert('Erro ao gerar o PDF.');
    }
  };

  const handleEdit = (m) => {
    setEditingId(m.id);
    setNome(m.nome || '');
    const cpfAtual = m.cpf || m.CPF || '';
    setCpf(cpfAtual ? formatarCPF(cpfAtual) : '');
    setCnh(m.cnh || '');
    setCategoriaCnh(m.categoria_cnh || 'B');

    let dataFormatted = '';
    if (m.vencimento_cnh) {
      const str = m.vencimento_cnh.toString();
      if (!str.startsWith('1899') && !str.startsWith('0000')) {
        const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
        dataFormatted = match ? match[1] : str.slice(0, 4);
      }
    }
    setVencimentoCnh(dataFormatted);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!editingId) return;

    const dados = {
      nome,
      cpf,
      cnh,
      categoria_cnh: categoriaCnh,
      vencimento_cnh: vencimentoCnh || null,
    };

    try {
      await updateMotorista(editingId, dados);
      alert('Motorista atualizado com sucesso!');
      setShowModal(false);
      carregarMotoristas();
    } catch (err) {
      const msg =
        err.response?.data?.erro || err.response?.data?.mensagem || err.message;
      alert(`Erro: ${msg}`);
    }
  };

  const handleDelete = async (id) => {
    if (
      confirm(
        'Deseja remover este usuário da listagem de motoristas? A conta de usuário será mantida.',
      )
    ) {
      try {
        await deleteMotorista(id);
        carregarMotoristas();
      } catch (err) {
        const msg =
          err.response?.data?.erro ||
          err.response?.data?.mensagem ||
          err.message;
        alert(`Erro ao remover motorista: ${msg}`);
      }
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
          <Users size={24} />
          Gestão de Motoristas
        </h1>
        <div className="header-actions-container">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleExportarExcel}
            disabled={motoristasFiltrados.length === 0}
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
            onClick={handleExportarPDF}
            disabled={motoristasFiltrados.length === 0}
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
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-motorista"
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
            id="filtro-busca-motorista"
            className="input-control"
            placeholder="Buscar por nome, CPF ou CNH..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-categoria-cnh"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Filter size={14} /> Categoria
          </label>
          <select
            id="filtro-categoria-cnh"
            className="input-control"
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
          >
            <option value="TODAS">Todas as Categorias</option>
            <option value="A">Categoria A</option>
            <option value="B">Categoria B</option>
            <option value="C">Categoria C</option>
            <option value="D">Categoria D</option>
            <option value="E">Categoria E</option>
            <option value="AB">Categoria AB</option>
            <option value="AC">Categoria AC</option>
            <option value="AD">Categoria AD</option>
            <option value="AE">Categoria AE</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-status-cnh"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Filter size={14} /> Situação da CNH
          </label>
          <select
            id="filtro-status-cnh"
            className="input-control"
            value={filtroStatusCnh}
            onChange={(e) => setFiltroStatusCnh(e.target.value)}
          >
            <option value="TODOS">Todas as CNHs</option>
            <option value="ok">CNH Regular</option>
            <option value="alerta">Vence em 45 Dias</option>
            <option value="vencida">CNH Vencida</option>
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
              <th style={{ ...thStyle, textAlign: 'left' }}>CPF</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>CNH</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>CATEGORIA</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>VENCIMENTO CNH</th>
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
            {motoristasPaginados.length > 0 ? (
              motoristasPaginados.map((m) => {
                const cpfExibicao = m.cpf || m.CPF;
                const dataExibicao = formatarDataOuAno(m.vencimento_cnh);
                const status = getStatusCnh(m.vencimento_cnh);

                let badgeStyle = {
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  whiteSpace: 'nowrap',
                };

                if (status === 'vencida')
                  badgeStyle = {
                    ...badgeStyle,
                    backgroundColor: '#381e28',
                    color: '#ff4d4d',
                  };
                else if (status === 'alerta')
                  badgeStyle = {
                    ...badgeStyle,
                    backgroundColor: '#3a2e1e',
                    color: '#ffb84d',
                  };
                else if (status === 'ok')
                  badgeStyle = {
                    ...badgeStyle,
                    backgroundColor: '#1b3323',
                    color: '#4dff88',
                  };

                return (
                  <tr key={m.id}>
                    <td
                      data-label="NOME"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: 'inherit',
                      }}
                    >
                      {m.nome}
                    </td>
                    <td
                      data-label="CPF"
                      style={{
                        ...tdStyle,
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {cpfExibicao ? formatarCPF(cpfExibicao) : '-'}
                    </td>
                    <td
                      data-label="CNH"
                      style={{
                        ...tdStyle,
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {m.cnh || '-'}
                    </td>
                    <td
                      data-label="CATEGORIA"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                      }}
                    >
                      {m.categoria_cnh || '-'}
                    </td>
                    <td
                      data-label="VENCIMENTO CNH"
                      style={{
                        ...tdStyle,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {dataExibicao ? (
                        <span style={badgeStyle}>
                          {status === 'vencida' && (
                            <AlertTriangle
                              size={15}
                              color="#ff4d4d"
                              title="CNH Vencida!"
                            />
                          )}
                          {status === 'alerta' && (
                            <AlertTriangle
                              size={15}
                              color="#ffb84d"
                              title="Vencimento em até 45 dias"
                            />
                          )}
                          {status === 'ok' && (
                            <CheckCircle2
                              size={15}
                              color="#4dff88"
                              title="CNH Regular"
                            />
                          )}
                          {dataExibicao}
                        </span>
                      ) : (
                        '-'
                      )}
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
                          onClick={() => handleEdit(m)}
                          className="btn-icon-primary"
                          title="Editar Motorista"
                        >
                          <Pencil size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m.id)}
                          className="btn-icon-danger"
                          title="Remover da listagem de motoristas"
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
                  colSpan="6"
                  style={{ ...tdStyle, textAlign: 'center', padding: '24px' }}
                >
                  Nenhum motorista encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* CONTROLES DE PAGINAÇÃO */}
      {motoristasFiltrados.length > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '16px',
            color: '#94a3b8',
            fontSize: '0.875rem',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <span>
            Exibindo {motoristasPaginados.length} de{' '}
            {motoristasFiltrados.length} motoristas
          </span>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={paginaAtual === 1}
              onClick={() => setPaginaAtual((p) => Math.max(p - 1, 1))}
              style={{
                padding: '6px 12px',
                opacity: paginaAtual === 1 ? 0.5 : 1,
              }}
            >
              <ChevronLeft size={16} /> Anterior
            </button>
            <span>
              Página {paginaAtual} de {totalPaginas}
            </span>
            <button
              type="button"
              className="btn-secondary"
              disabled={paginaAtual === totalPaginas}
              onClick={() =>
                setPaginaAtual((p) => Math.min(p + 1, totalPaginas))
              }
              style={{
                padding: '6px 12px',
                opacity: paginaAtual === totalPaginas ? 0.5 : 1,
              }}
            >
              Próxima <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE EDIÇÃO */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Editar Motorista</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowModal(false)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Nome Completo <span className="required-star">*</span>
                </label>
                <input
                  className="input-control"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  CPF
                </label>
                <input
                  className="input-control"
                  value={cpf}
                  onChange={handleCpfChange}
                  maxLength={14}
                />
              </div>
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Número da CNH
                </label>
                <input
                  className="input-control"
                  value={cnh}
                  onChange={handleCnhChange}
                  maxLength={11}
                />
              </div>
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Categoria CNH
                </label>
                <select
                  className="input-control"
                  value={categoriaCnh}
                  onChange={(e) => setCategoriaCnh(e.target.value)}
                >
                  <option value="A">Categoria A</option>
                  <option value="B">Categoria B</option>
                  <option value="C">Categoria C</option>
                  <option value="D">Categoria D</option>
                  <option value="E">Categoria E</option>
                  <option value="AB">Categoria AB</option>
                  <option value="AC">Categoria AC</option>
                  <option value="AD">Categoria AD</option>
                  <option value="AE">Categoria AE</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Vencimento da CNH
                </label>
                <input
                  type="date"
                  className="input-control"
                  value={vencimentoCnh}
                  onChange={(e) => setVencimentoCnh(e.target.value)}
                />
              </div>
              <div className="modal-actions" style={{ gridColumn: '1 / -1' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ backgroundColor: '#ef4444', color: '#fff' }}
                  onClick={() => setShowModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  Atualizar Motorista
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
