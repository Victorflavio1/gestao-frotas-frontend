import React, { useState, useEffect, useMemo } from 'react';
import {
  getVeiculos,
  createVeiculo,
  updateVeiculo,
  deleteVeiculo,
} from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  Trash2,
  Pencil,
  Plus,
  X,
  Eye,
  FileSpreadsheet,
  FileText,
  Search,
  Truck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const TIPOS_COMBUSTIVEL = [
  'GASOLINA COMUM',
  'GASOLINA ADITIVADA',
  'ETANOL COMUM',
  'ETANOL ADITIVADO',
  'DIESEL S10',
  'DIESEL S500',
  'ELÉTRICO',
];

const sectionTitleStyle = {
  gridColumn: '1 / -1',
  fontSize: '0.78rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: '#60a5fa',
  borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
  paddingBottom: '4px',
  marginTop: '6px',
};

const labelStyle = {
  display: 'block',
  marginBottom: '4px',
  color: '#cbd5e1',
  fontSize: '0.875rem',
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

const obterNivelAcesso = () => {
  try {
    const usuario = JSON.parse(localStorage.getItem('usuario') || '{}') || {};
    return String(
      localStorage.getItem('nivel_acesso') ||
        usuario?.nivel_acesso ||
        usuario?.nivel ||
        'MOTORISTA',
    )
      .toUpperCase()
      .trim();
  } catch {
    return String(localStorage.getItem('nivel_acesso') || 'MOTORISTA')
      .toUpperCase()
      .trim();
  }
};

const formatarStatusLabel = (statusValue) => {
  const val = statusValue
    ? String(statusValue).trim().toUpperCase()
    : 'DISPONIVEL';

  if (val.includes('USO') || val.includes('OCUP')) return 'EM USO';
  if (val.includes('MANUTEN')) return 'MANUTENÇÃO';
  if (val.includes('INATIV') || val.includes('DESATIV')) return 'INATIVO';
  return 'DISPONÍVEL';
};

const formatarEmissaoCompleta = (data = new Date()) => {
  const dataStr = data.toLocaleDateString('pt-BR');
  const horaStr = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataStr} às ${horaStr}`;
};

export default function Veiculos() {
  const nivelAcesso = useMemo(() => obterNivelAcesso(), []);
  const podeGerenciar = nivelAcesso === 'GESTOR' || nivelAcesso === 'ADMIN';
  const podeExportar = podeGerenciar;

  const [veiculos, setVeiculos] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [veiculoVisualizando, setVeiculoVisualizando] = useState(null);

  // ESTADOS DE FILTRO
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');

  // ESTADOS DE PAGINAÇÃO (10 por página)
  const [paginaAtual, setPaginaAtual] = useState(1);
  const itensPorPagina = 10;

  const anoAtual = new Date().getFullYear();

  // Estados do Formulário
  const [placa, setPlaca] = useState('');
  const [modelo, setModelo] = useState('');
  const [marca, setMarca] = useState('');
  const [ano, setAno] = useState('');
  const [cor, setCor] = useState('');
  const [renavam, setRenavam] = useState('');
  const [chassi, setChassi] = useState('');
  const [kmAtual, setKmAtual] = useState('');
  const [anoCrlv, setAnoCrlv] = useState('');
  const [status, setStatus] = useState('DISPONIVEL');
  const [numeracao, setNumeracao] = useState('');
  const [tipoCombustivel, setTipoCombustivel] = useState('GASOLINA COMUM');
  const [tipoVeiculo, setTipoVeiculo] = useState('Carro');

  const carregarVeiculos = async () => {
    try {
      const data = await getVeiculos();
      setVeiculos(data);
    } catch (err) {
      alert('Erro ao carregar veículos.');
    }
  };

  useEffect(() => {
    carregarVeiculos();
  }, []);

  // Resetar página ao alterar filtros
  useEffect(() => {
    setPaginaAtual(1);
  }, [busca, filtroStatus]);

  // LÓGICA DE FILTRAGEM
  const veiculosFiltrados = useMemo(() => {
    return veiculos.filter((v) => {
      const termo = busca.toLowerCase();
      const combinaTexto =
        (v.placa && v.placa.toLowerCase().includes(termo)) ||
        (v.modelo && v.modelo.toLowerCase().includes(termo)) ||
        (v.marca && v.marca.toLowerCase().includes(termo));

      const st = (v.status || 'DISPONIVEL').toUpperCase();
      let combinaStatus = true;

      if (filtroStatus !== 'TODOS') {
        combinaStatus = st.includes(filtroStatus);
      }

      return combinaTexto && combinaStatus;
    });
  }, [veiculos, busca, filtroStatus]);

  // LÓGICA DE PAGINAÇÃO (Fatia os 10 itens da página atual)
  const totalPaginas =
    Math.ceil(veiculosFiltrados.length / itensPorPagina) || 1;
  const veiculosPaginados = useMemo(() => {
    const inicio = (paginaAtual - 1) * itensPorPagina;
    return veiculosFiltrados.slice(inicio, inicio + itensPorPagina);
  }, [veiculosFiltrados, paginaAtual]);

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'PLACA',
        align: 'left',
        destaquePlaca: true,
        accessor: (v) => String(v.placa || '-').toUpperCase(),
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (v) => String(v.marca || '-').trim() || '-',
      },
      {
        header: 'MODELO',
        align: 'left',
        accessor: (v) => String(v.modelo || '-').trim() || '-',
      },
      {
        header: 'TIPO',
        align: 'left',
        accessor: (v) => String(v.tipo_veiculo || '-').replace(/_/g, ' '),
      },
      {
        header: 'STATUS',
        align: 'center',
        accessor: (v) => formatarStatusLabel(v.status),
      },
      {
        header: 'ANO CRLV',
        align: 'center',
        accessor: (v) => (v.ano_crlv ? String(v.ano_crlv) : '-'),
      },
      {
        header: 'KM ATUAL',
        align: 'right',
        accessor: (v) =>
          `${Number(v.km_atual || 0).toLocaleString('pt-BR')} km`,
      },
      {
        header: 'ANO',
        align: 'center',
        accessor: (v) => (v.ano ? String(v.ano) : '-'),
      },
      {
        header: 'COR',
        align: 'left',
        accessor: (v) => String(v.cor || '-').trim() || '-',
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
    if (filtroStatus !== 'TODOS') {
      partes.push(`Status: ${formatarStatusLabel(filtroStatus)}`);
    }
    return partes.join(' | ');
  };

  const handleExportarExcel = () => {
    if (!podeExportar || !veiculosFiltrados.length) return;

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Cadastro de Veículos';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);

    const linhasDados = veiculosFiltrados.map((v) =>
      colunasExportacao.map((col) => col.accessor(v)),
    );

    const matriz = [[tituloCompleto], [subtitulo], [], headers, ...linhasDados];

    const ws = XLSX.utils.aoa_to_sheet(matriz);

    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];

    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 16) }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Veiculos');
    XLSX.writeFile(wb, 'relatorio_veiculos.xlsx');
  };

  const handleExportarPDF = async () => {
    if (!podeExportar || !veiculosFiltrados.length) return;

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
      doc.text('Relatório: Cadastro de Veículos', headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = veiculosFiltrados.map((v) =>
        colunasExportacao.map((c) => c.accessor(v)),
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

      doc.save('relatorio_veiculos.pdf');
    } catch (err) {
      console.error('Erro ao exportar PDF de veículos:', err);
      alert('Erro ao gerar o PDF.');
    }
  };

  const handleOpenModalNovo = () => {
    if (!podeGerenciar) return;
    setEditingId(null);
    setPlaca('');
    setModelo('');
    setMarca('');
    setAno('');
    setCor('');
    setRenavam('');
    setChassi('');
    setKmAtual('');
    setAnoCrlv('');
    setStatus('DISPONIVEL');
    setNumeracao('');
    setTipoCombustivel('GASOLINA COMUM');
    setTipoVeiculo('Carro');
    setShowModal(true);
  };

  const handleEdit = (veiculo) => {
    if (!podeGerenciar) return;
    setEditingId(veiculo.id);
    setPlaca(veiculo.placa || '');
    setModelo(veiculo.modelo || '');
    setMarca(veiculo.marca || '');
    setAno(veiculo.ano ? String(veiculo.ano) : '');
    setCor(veiculo.cor || '');
    setRenavam(veiculo.renavam || '');
    setChassi(veiculo.chassi || '');
    setKmAtual(veiculo.km_atual ? String(veiculo.km_atual) : '');
    setAnoCrlv(veiculo.ano_crlv ? String(veiculo.ano_crlv) : '');

    const st = (veiculo.status || 'DISPONIVEL').toString().toUpperCase();
    if (st.includes('MANUTEN')) setStatus('MANUTENCAO');
    else if (st.includes('INATIV') || st.includes('DESATIV'))
      setStatus('INATIVO');
    else if (st.includes('USO') || st.includes('OCUP')) setStatus('EM_USO');
    else setStatus('DISPONIVEL');

    setNumeracao(veiculo.numeracao || '');
    const comb = (veiculo.tipo_combustivel || 'GASOLINA COMUM')
      .toUpperCase()
      .trim();
    setTipoCombustivel(
      TIPOS_COMBUSTIVEL.includes(comb) ? comb : 'GASOLINA COMUM',
    );
    setTipoVeiculo(veiculo.tipo_veiculo || 'Carro');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!podeGerenciar) return;
    const dadosVeiculo = {
      placa,
      modelo,
      marca,
      ano: ano ? Number(ano) : null,
      cor,
      renavam,
      chassi,
      km_atual: kmAtual ? Number(kmAtual) : 0,
      ano_crlv: anoCrlv ? Number(anoCrlv) : null,
      status,
      numeracao,
      tipo_combustivel: tipoCombustivel,
      tipo_veiculo: tipoVeiculo,
    };

    try {
      if (editingId) {
        await updateVeiculo(editingId, dadosVeiculo);
        alert('Veículo atualizado com sucesso!');
      } else {
        await createVeiculo(dadosVeiculo);
        alert('Veículo cadastrado com sucesso!');
      }
      setShowModal(false);
      carregarVeiculos();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao salvar veículo.');
    }
  };

  const handleDelete = async (id) => {
    if (!podeGerenciar) return;
    if (confirm('Deseja realmente remover este veículo?')) {
      try {
        await deleteVeiculo(id);
        alert('Veículo removido com sucesso!');
        carregarVeiculos();
      } catch (err) {
        const msg =
          err.response?.data?.mensagem ||
          err.response?.data?.erro ||
          'Não foi possível excluir o veículo. Verifique se existem registros vinculados a ele.';
        alert(msg);
      }
    }
  };

  const renderStatusBadge = (statusValue) => {
    const val = statusValue
      ? statusValue.toString().trim().toUpperCase()
      : 'DISPONIVEL';

    const badgeStyle = {
      display: 'inline-block',
      minWidth: '112px',
      textAlign: 'center',
    };

    if (val.includes('USO') || val.includes('OCUP')) {
      return (
        <span className="status-badge status-em-uso" style={badgeStyle}>
          EM USO
        </span>
      );
    }
    if (val.includes('MANUTEN')) {
      return (
        <span className="status-badge status-manutencao" style={badgeStyle}>
          MANUTENÇÃO
        </span>
      );
    }
    if (val.includes('INATIV') || val.includes('DESATIV')) {
      return (
        <span className="status-badge status-inativo" style={badgeStyle}>
          INATIVO
        </span>
      );
    }

    return (
      <span className="status-badge status-disponivel" style={badgeStyle}>
        DISPONÍVEL
      </span>
    );
  };

  const crlvVisualizandoAtrasado = Boolean(
    veiculoVisualizando?.ano_crlv &&
    Number(veiculoVisualizando.ano_crlv) < anoAtual,
  );

  return (
    <>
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
          <Truck size={24} />
          {podeGerenciar ? 'Gestão de Veículos' : 'Veículos (Consulta)'}
        </h1>

        <div style={{ display: 'flex', gap: '10px' }}>
          {podeExportar && (
            <>
              <button
                type="button"
                className="btn-secondary btn-export-excel"
                onClick={handleExportarExcel}
                disabled={veiculosFiltrados.length === 0}
                title="Exportar Filtrados para Excel"
              >
                <FileSpreadsheet size={18} /> Excel
              </button>

              <button
                type="button"
                className="btn-secondary btn-export-pdf"
                onClick={handleExportarPDF}
                disabled={veiculosFiltrados.length === 0}
                title="Exportar Filtrados para PDF"
              >
                <FileText size={18} /> PDF
              </button>
            </>
          )}

          {podeGerenciar && (
            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenModalNovo}
            >
              <Plus size={18} /> Novo Veículo
            </button>
          )}
        </div>
      </div>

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
            placeholder="Buscar por placa, modelo ou marca..."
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
          <option value="DISPONIVEL">Disponível</option>
          <option value="USO">Em Uso</option>
          <option value="MANUTEN">Manutenção</option>
          <option value="INATIV">Inativo</option>
        </select>
      </div>

      {/* TABELA DE LISTAGEM */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left', verticalAlign: 'middle' }}>
                PLACA
              </th>
              <th style={{ textAlign: 'left', verticalAlign: 'middle' }}>
                MODELO
              </th>
              <th style={{ textAlign: 'left', verticalAlign: 'middle' }}>
                TIPO
              </th>
              <th style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                STATUS
              </th>
              <th style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                ANO CRLV
              </th>
              <th
                style={{
                  textAlign: 'right',
                  verticalAlign: 'middle',
                  paddingRight: '28px',
                }}
              >
                KM ATUAL
              </th>
              <th
                style={{
                  textAlign: 'left',
                  verticalAlign: 'middle',
                  paddingLeft: '28px',
                }}
              >
                MARCA
              </th>
              <th style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                ANO
              </th>
              <th style={{ textAlign: 'left', verticalAlign: 'middle' }}>
                COR
              </th>
              <th
                style={{
                  textAlign: 'center',
                  verticalAlign: 'middle',
                  width: podeGerenciar ? '120px' : '70px',
                }}
              >
                AÇÕES
              </th>
            </tr>
          </thead>
          <tbody>
            {veiculosPaginados.length > 0 ? (
              veiculosPaginados.map((v) => {
                const crlvAtrasado =
                  v.ano_crlv && Number(v.ano_crlv) < anoAtual;

                return (
                  <tr key={v.id}>
                    <td
                      data-label="Placa"
                      style={{
                        fontWeight: 'bold',
                        color: '#60a5fa',
                        textAlign: 'left',
                        verticalAlign: 'middle',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {v.placa}
                    </td>
                    <td
                      data-label="Modelo"
                      style={{ textAlign: 'left', verticalAlign: 'middle' }}
                    >
                      {v.modelo}
                    </td>
                    <td
                      data-label="Tipo"
                      style={{ textAlign: 'left', verticalAlign: 'middle' }}
                    >
                      {v.tipo_veiculo || '-'}
                    </td>
                    <td
                      data-label="Status"
                      style={{
                        textAlign: 'center',
                        verticalAlign: 'middle',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderStatusBadge(v.status)}
                    </td>
                    <td
                      data-label="Ano CRLV"
                      style={{
                        textAlign: 'center',
                        verticalAlign: 'middle',
                        whiteSpace: 'nowrap',
                        color: crlvAtrasado ? '#f87171' : 'inherit',
                        fontWeight: crlvAtrasado ? 600 : 'normal',
                      }}
                    >
                      {v.ano_crlv || '-'}
                    </td>
                    <td
                      data-label="KM Atual"
                      style={{
                        textAlign: 'right',
                        verticalAlign: 'middle',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                        paddingRight: '28px',
                      }}
                    >
                      {Number(v.km_atual || 0).toLocaleString('pt-BR')} km
                    </td>
                    <td
                      data-label="Marca"
                      style={{
                        textAlign: 'left',
                        verticalAlign: 'middle',
                        paddingLeft: '28px',
                      }}
                    >
                      {v.marca || '-'}
                    </td>
                    <td
                      data-label="Ano"
                      style={{
                        textAlign: 'center',
                        verticalAlign: 'middle',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {v.ano || '-'}
                    </td>
                    <td
                      data-label="Cor"
                      style={{ textAlign: 'left', verticalAlign: 'middle' }}
                    >
                      {v.cor || '-'}
                    </td>
                    <td
                      data-label="Ações"
                      style={{ textAlign: 'center', verticalAlign: 'middle' }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVeiculoVisualizando(v);
                          }}
                          className="btn-icon-secondary"
                          title="Visualizar Todos os Dados"
                        >
                          <Eye size={18} />
                        </button>
                        {podeGerenciar && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEdit(v)}
                              className="btn-icon-primary"
                              title="Editar Veículo"
                            >
                              <Pencil size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(v.id)}
                              className="btn-icon-danger"
                              title="Excluir Veículo"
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
                  colSpan="10"
                  style={{ textAlign: 'center', padding: '24px' }}
                >
                  Nenhum veículo encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* CONTROLES DE PAGINAÇÃO */}
      {veiculosFiltrados.length > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '16px',
            color: '#94a3b8',
            fontSize: '0.875rem',
          }}
        >
          <span>
            Exibindo {veiculosPaginados.length} de {veiculosFiltrados.length}{' '}
            veículos
          </span>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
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

      {/* MODAL DE VISUALIZAÇÃO COMPLETA */}
      {veiculoVisualizando && (
        <div
          className="modal-overlay"
          style={{ zIndex: 9999 }}
          onClick={() => setVeiculoVisualizando(null)}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '760px',
              maxHeight: '90vh',
              overflowY: 'auto',
              position: 'relative',
              zIndex: 10000,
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
                  Detalhes do Veículo
                </h2>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setVeiculoVisualizando(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              {/* 1. IDENTIFICAÇÃO */}
              <div>
                <div style={sectionTitleStyle}>Identificação</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: '08px',
                    marginTop: '08px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Placa</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        color: '#60a5fa',
                        fontWeight: 700,
                      }}
                    >
                      {veiculoVisualizando.placa || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Numeração</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.numeracao || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Marca</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.marca || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Modelo</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.modelo || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Ano de Fabricação</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.ano || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Cor</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.cor || '-'}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. OPERAÇÃO E COMBUSTÍVEL */}
              <div>
                <div style={sectionTitleStyle}>Operação e Combustível</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: '08px',
                    marginTop: '08px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Status</div>
                    <div style={{ marginTop: '4px' }}>
                      {renderStatusBadge(veiculoVisualizando.status)}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Tipo de Veículo</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.tipo_veiculo || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Combustível</div>
                    <div style={detailValueStyle}>
                      {veiculoVisualizando.tipo_combustivel || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>KM Atual</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {Number(veiculoVisualizando.km_atual || 0).toLocaleString(
                        'pt-BR',
                      )}{' '}
                      km
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. DOCUMENTAÇÃO E CHASSI */}
              <div>
                <div style={sectionTitleStyle}>Documentação e Chassi</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: '08px',
                    marginTop: '08px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Ano CRLV</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        color: crlvVisualizandoAtrasado ? '#f87171' : '#f8fafc',
                      }}
                    >
                      {veiculoVisualizando.ano_crlv || '-'}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Renavam</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {veiculoVisualizando.renavam || '-'}
                    </div>
                  </div>

                  <div
                    style={{
                      ...detailCardStyle,
                      gridColumn: '1 / -1',
                    }}
                  >
                    <div style={detailLabelStyle}>Chassi</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontFamily: 'monospace',
                        letterSpacing: '0.03em',
                        wordBreak: 'break-all',
                      }}
                    >
                      {veiculoVisualizando.chassi || '-'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-actions" style={{ marginTop: '20px' }}>
               
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CADASTRO / EDIÇÃO */}
      {podeGerenciar && showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingId ? 'Editar Veículo' : 'Cadastrar Novo Veículo'}</h2>
              <button className="btn-close" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="form-grid">
              {/* 1. IDENTIFICAÇÃO */}
              <div style={sectionTitleStyle}>Identificação</div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Placa *
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: ABC1D23"
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Marca
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: Toyota"
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Modelo *
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: Hilux"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Ano de Fabricação
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: 2024"
                  type="number"
                  value={ano}
                  onChange={(e) => setAno(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Cor
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: Prata"
                  value={cor}
                  onChange={(e) => setCor(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Numeração (Opcional)
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: 01"
                  value={numeracao}
                  onChange={(e) => setNumeracao(e.target.value)}
                />
              </div>

              {/* 2. OPERAÇÃO E COMBUSTÍVEL */}
              <div style={sectionTitleStyle}>Operação e Combustível</div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Status
                </label>
                <select
                  className="input-control"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="DISPONIVEL">Disponível</option>
                  <option value="EM_USO">Em Uso</option>
                  <option value="MANUTENCAO">Manutenção</option>
                  <option value="INATIVO">Inativo</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Tipo de Veículo
                </label>
                <select
                  className="input-control"
                  value={tipoVeiculo}
                  onChange={(e) => setTipoVeiculo(e.target.value)}
                >
                  <option value="Carro">Carro</option>
                  <option value="Moto">Moto</option>
                  <option value="Caminhonete">Caminhonete</option>
                  <option value="Caminhão">Caminhão</option>
                  <option value="Van">Van</option>
                  <option value="Ônibus">Ônibus</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Tipo de Combustível
                </label>
                <select
                  className="input-control"
                  value={tipoCombustivel}
                  onChange={(e) => setTipoCombustivel(e.target.value)}
                >
                  {TIPOS_COMBUSTIVEL.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  KM Atual
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: 45000"
                  type="number"
                  value={kmAtual}
                  onChange={(e) => setKmAtual(e.target.value)}
                />
              </div>

              {/* 3. DOCUMENTAÇÃO E CHASSI */}
              <div style={sectionTitleStyle}>Documentação e Chassi</div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Ano CRLV
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: 2026"
                  type="number"
                  value={anoCrlv}
                  onChange={(e) => setAnoCrlv(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Renavam
                </label>
                <input
                  className="input-control"
                  placeholder="Número do Renavam"
                  value={renavam}
                  onChange={(e) => setRenavam(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label" style={labelStyle}>
                  Chassi
                </label>
                <input
                  className="input-control"
                  placeholder="Número do Chassi"
                  value={chassi}
                  onChange={(e) => setChassi(e.target.value)}
                />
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
                  {editingId ? 'Atualizar Veículo' : 'Salvar Veículo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
