import React, { useState, useEffect, useMemo } from 'react';
import {
  getAbastecimentos,
  createAbastecimento,
  updateAbastecimento,
  deleteAbastecimento,
} from '../services/abastecimentoService';

import { getVeiculos } from '../services/veiculoService';
import { getMotoristas } from '../services/motoristaService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  Trash2,
  Pencil,
  Plus,
  X,
  Fuel,
  FileSpreadsheet,
  FileText,
  Search,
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

const labelStyle = {
  display: 'block',
  marginBottom: '4px',
  color: '#cbd5e1',
  fontSize: '0.875rem',
};

const lerUsuarioLogado = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario') || '{}') || {};
  } catch {
    return {};
  }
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
    item.placa || item.veiculo_placa || item.veiculo?.placa || '',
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

export default function Abastecimentos() {
  const usuarioLogado = useMemo(() => lerUsuarioLogado(), []);

  const [abastecimentos, setAbastecimentos] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [motoristas, setMotoristas] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Estados dos Filtros
  const [buscaGeral, setBuscaGeral] = useState('');
  const [filtroCombustivel, setFiltroCombustivel] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  // Estados do Formulário
  const [veiculoId, setVeiculoId] = useState('');
  const [motoristaId, setMotoristaId] = useState('');
  const [dataAbastecimento, setDataAbastecimento] = useState('');
  const [kmAbastecimento, setKmAbastecimento] = useState('');
  const [litros, setLitros] = useState('');
  const [valorUnitario, setValorUnitario] = useState('');
  const [valorTotal, setValorTotal] = useState('');
  const [posto, setPosto] = useState('');
  const [tipoCombustivel, setTipoCombustivel] = useState('GASOLINA COMUM');

  const nivelAcesso = useMemo(() => {
    const bruto =
      localStorage.getItem('nivel_acesso') ||
      usuarioLogado?.nivel_acesso ||
      usuarioLogado?.nivel ||
      'MOTORISTA';
    return String(bruto).toUpperCase().trim();
  }, [usuarioLogado]);

  const podeGerenciar = nivelAcesso === 'GESTOR' || nivelAcesso === 'ADMIN';
  const isMotoristaLogado = !podeGerenciar;
  const podeExcluir = podeGerenciar;
  const podeExportar = podeGerenciar;

  const carregarDados = async () => {
    try {
      const [dataAbast, dataVeic, dataMot] = await Promise.all([
        getAbastecimentos(),
        getVeiculos().catch(() => []),
        podeGerenciar ? getMotoristas().catch(() => []) : Promise.resolve([]),
      ]);

      setAbastecimentos(dataAbast || []);
      setVeiculos(dataVeic || []);
      setMotoristas(dataMot || []);
    } catch (err) {
      alert('Erro ao carregar dados de abastecimentos.');
    }
  };

  useEffect(() => {
    carregarDados();
  }, [podeGerenciar]);

  // Lógica de Filtragem Dinâmica
  const abastecimentosFiltrados = useMemo(() => {
    return abastecimentos.filter((a) => {
      const termo = buscaGeral.toLowerCase().trim();
      const { placa, marca, modelo } = extrairPlacaMarcaModelo(a, veiculos);
      const placaLower = placa.toLowerCase();
      const marcaLower = marca.toLowerCase();
      const modeloLower = modelo.toLowerCase();
      const motorista = (a.motorista_nome || a.motorista || '').toLowerCase();
      const postoNome = (a.posto_nome || a.posto || '').toLowerCase();

      const bateBusca =
        !termo ||
        placaLower.includes(termo) ||
        marcaLower.includes(termo) ||
        modeloLower.includes(termo) ||
        motorista.includes(termo) ||
        postoNome.includes(termo);

      const bateCombustivel =
        !filtroCombustivel || a.tipo_combustivel === filtroCombustivel;

      const dataReg = a.data_abastecimento
        ? a.data_abastecimento.split('T')[0]
        : '';
      const bateDataInicio = !dataInicio || (dataReg && dataReg >= dataInicio);
      const bateDataFim = !dataFim || (dataReg && dataReg <= dataFim);

      return bateBusca && bateCombustivel && bateDataInicio && bateDataFim;
    });
  }, [
    abastecimentos,
    veiculos,
    buscaGeral,
    filtroCombustivel,
    dataInicio,
    dataFim,
  ]);

  const temFiltroAtivo = Boolean(
    buscaGeral.trim() || filtroCombustivel || dataInicio || dataFim,
  );

  const limparFiltros = () => {
    setBuscaGeral('');
    setFiltroCombustivel('');
    setDataInicio('');
    setDataFim('');
  };

  const formatarData = (dataStr) => {
    if (!dataStr) return '-';
    const apenasData = dataStr.split('T')[0];
    const [ano, mes, dia] = apenasData.split('-');
    if (!ano || !mes || !dia) return '-';
    return `${dia}/${mes}/${ano}`;
  };

  const formatarKM = (value) => {
    if (!value) return '';
    const apenasNumeros = value.toString().replace(/\D/g, '');
    if (!apenasNumeros) return '';
    return Number(apenasNumeros).toLocaleString('pt-BR');
  };

  const handleKmChange = (e) => {
    const valorFormatado = formatarKM(e.target.value);
    setKmAbastecimento(valorFormatado);
  };

  const handleOpenModalNovo = () => {
    setEditingId(null);
    setVeiculoId('');
    setMotoristaId(
      isMotoristaLogado && usuarioLogado?.id != null
        ? String(usuarioLogado.id)
        : '',
    );
    setDataAbastecimento(new Date().toISOString().split('T')[0]);
    setKmAbastecimento('');
    setLitros('');
    setValorUnitario('');
    setValorTotal('');
    setPosto('');
    setTipoCombustivel('GASOLINA COMUM');
    setShowModal(true);
  };

  const handleEdit = (a) => {
    const idParaEditar = a.id || a.id_abastecimento;

    if (!idParaEditar) {
      alert('Erro: ID do abastecimento não foi encontrado.');
      return;
    }

    setEditingId(idParaEditar);
    setVeiculoId(a.veiculo_id || '');
    setMotoristaId(a.motorista_id || '');

    const dataFormatada = a.data_abastecimento
      ? new Date(a.data_abastecimento).toISOString().split('T')[0]
      : '';
    setDataAbastecimento(dataFormatada);

    setKmAbastecimento(
      a.km_abastecimento ? formatarKM(a.km_abastecimento) : '',
    );
    setLitros(a.litros || '');
    setValorUnitario(a.valor_unitario || '');
    setValorTotal(a.valor_total || '');
    setPosto(a.posto || '');
    setTipoCombustivel(a.tipo_combustivel || 'GASOLINA COMUM');
    setShowModal(true);
  };

  const handleLitrosChange = (val) => {
    setLitros(val);
    const l = parseFloat(val.toString().replace(',', '.'));
    const t = parseFloat(valorTotal.toString().replace(',', '.'));
    const u = parseFloat(valorUnitario.toString().replace(',', '.'));

    if (l > 0 && t > 0) {
      setValorUnitario((t / l).toFixed(3));
    } else if (l > 0 && u > 0) {
      setValorTotal((l * u).toFixed(2));
    }
  };

  const handleTotalChange = (val) => {
    setValorTotal(val);
    const t = parseFloat(val.toString().replace(',', '.'));
    const l = parseFloat(litros.toString().replace(',', '.'));

    if (l > 0 && t > 0) {
      setValorUnitario((t / l).toFixed(3));
    } else {
      setValorUnitario('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const kmLimpo = Number(kmAbastecimento.toString().replace(/\D/g, ''));
    const motoristaFinalId = isMotoristaLogado
      ? (usuarioLogado?.id ?? (motoristaId || null))
      : motoristaId || null;

    const dados = {
      veiculo_id: Number(veiculoId),
      motorista_id: motoristaFinalId ? Number(motoristaFinalId) : null,
      data_abastecimento: dataAbastecimento,
      km_abastecimento: kmLimpo,
      litros: Number(litros.toString().replace(',', '.')),
      valor_unitario: Number(valorUnitario.toString().replace(',', '.')),
      valor_total: Number(valorTotal.toString().replace(',', '.')),
      posto,
      tipo_combustivel: tipoCombustivel,
    };

    try {
      if (editingId) {
        await updateAbastecimento(editingId, dados);
        alert('Abastecimento atualizado com sucesso!');
      } else {
        await createAbastecimento(dados);
        alert('Abastecimento registrado com sucesso!');
      }

      setShowModal(false);
      carregarDados();
    } catch (err) {
      const detalheErro =
        err.response?.data?.erro ||
        err.response?.data?.mensagem ||
        err.message ||
        'Erro ao salvar abastecimento.';
      alert(`Atenção: ${detalheErro}`);
    }
  };

  const handleDelete = async (id) => {
    if (!podeExcluir) return;
    if (confirm('Deseja remover este registro de abastecimento?')) {
      try {
        await deleteAbastecimento(id);
        carregarDados();
      } catch (err) {
        alert('Erro ao excluir abastecimento.');
      }
    }
  };

  const colunasExportacao = useMemo(
    () => [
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
        header: 'MOTORISTA',
        align: 'left',
        accessor: (a) => formatarTextoLimpo(a.motorista_nome || a.motorista),
      },
      {
        header: 'DATA',
        align: 'left',
        accessor: (a) => formatarData(a.data_abastecimento),
      },
      {
        header: 'POSTO',
        align: 'left',
        accessor: (a) => formatarTextoLimpo(a.posto_nome || a.posto),
      },
      {
        header: 'COMBUSTÍVEL',
        align: 'left',
        accessor: (a) => formatarTextoLimpo(a.tipo_combustivel),
      },
      {
        header: 'LITROS',
        align: 'right',
        tipoSoma: 'litros',
        rawValue: (a) => Number(a.litros || 0),
        accessor: (a) =>
          a.litros != null
            ? `${Number(a.litros).toLocaleString('pt-BR', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 3,
              })} L`
            : '-',
      },
      {
        header: 'R$/L',
        align: 'right',
        accessor: (a) =>
          `R$ ${Number(a.valor_unitario || 0).toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 3,
          })}`,
      },
      {
        header: 'TOTAL',
        align: 'right',
        destaqueTotal: true,
        tipoSoma: 'moeda',
        rawValue: (a) => Number(a.valor_total || 0),
        accessor: (a) =>
          Number(a.valor_total || 0).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }),
      },
      {
        header: 'KM',
        align: 'right',
        accessor: (a) =>
          a.km_abastecimento
            ? `${Number(a.km_abastecimento).toLocaleString('pt-BR')} km`
            : '-',
      },
    ],
    [veiculos],
  );

  const totaisExportacao = useMemo(() => {
    const totais = {};
    colunasExportacao.forEach((col) => {
      if (col.tipoSoma && col.rawValue) {
        totais[col.header] = abastecimentosFiltrados.reduce(
          (acc, row) => acc + (Number(col.rawValue(row)) || 0),
          0,
        );
      }
    });
    return totais;
  }, [colunasExportacao, abastecimentosFiltrados]);

  const formatarCelulaTotal = (col) => {
    const soma = totaisExportacao[col.header] ?? 0;
    if (col.tipoSoma === 'moeda') {
      return Number(soma).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      });
    }
    if (col.tipoSoma === 'litros') {
      return `${Number(soma).toLocaleString('pt-BR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 3,
      })} L`;
    }
    return '';
  };

  const montarSubtituloFiltros = (incluirEmissao = true) => {
    const partes = [];
    if (incluirEmissao) {
      partes.push(`Emitido em: ${new Date().toLocaleString('pt-BR')}`);
    }
    if (buscaGeral.trim()) {
      partes.push(`Busca: "${buscaGeral.trim()}"`);
    }
    if (filtroCombustivel) {
      partes.push(`Combustível: ${formatarTextoLimpo(filtroCombustivel)}`);
    }
    if (dataInicio || dataFim) {
      partes.push(
        `Período: ${dataInicio ? formatarData(dataInicio) : 'Início'} até ${
          dataFim ? formatarData(dataFim) : 'Atual'
        }`,
      );
    }
    return partes.join(' | ');
  };

  const handleExportExcel = () => {
    if (!podeExportar) return;
    if (abastecimentosFiltrados.length === 0) {
      alert('Nenhum dado disponível para exportar.');
      return;
    }

    const tituloCompleto =
      'Sistema Gestão de Frotas - Relatório: Gestão de Abastecimentos';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);

    const linhasDados = abastecimentosFiltrados.map((a) =>
      colunasExportacao.map((col) => {
        if (col.tipoSoma === 'moeda' || col.tipoSoma === 'litros') {
          return Number(col.rawValue(a) || 0);
        }
        return col.accessor(a);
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

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Abastecimentos');
    XLSX.writeFile(wb, 'relatorio_abastecimentos.xlsx');
  };

  const handleExportPDF = async () => {
    if (!podeExportar) return;
    if (abastecimentosFiltrados.length === 0) {
      alert('Nenhum dado disponível para exportar.');
      return;
    }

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
      doc.text('Relatório: Gestão de Abastecimentos', headerStartX, 22.5);

      let textoY = 28.5;
      if (subtituloFiltros) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(subtituloFiltros, headerStartX, 28.5);
        textoY = 34.5;
      }

      const body = abastecimentosFiltrados.map((a) =>
        colunasExportacao.map((c) => c.accessor(a)),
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

      doc.save('relatorio_abastecimentos.pdf');
    } catch (err) {
      console.error('Erro ao exportar PDF de abastecimentos:', err);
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

        .table-container-responsive {
          width: 100%;
        }

        .desktop-view {
          display: block;
          width: 100%;
        }

        .mobile-view {
          display: none;
        }

        @media (max-width: 900px) {
          .desktop-view {
            display: none !important;
          }

          .mobile-view {
            display: flex !important;
            flex-direction: column;
            gap: 12px;
            width: 100%;
          }

          .abast-card {
            background-color: #1e293b;
            border-radius: 8px;
            padding: 16px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            box-sizing: border-box;
          }

          .abast-card-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
            padding-bottom: 8px;
            margin-bottom: 12px;
          }

          .abast-card-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px 12px;
            font-size: 0.9rem;
          }

          .abast-field-label {
            color: #94a3b8;
            font-size: 0.75rem;
            display: block;
            margin-bottom: 2px;
          }

          .abast-card-actions {
            display: flex;
            justify-content: flex-end;
            gap: 12px;
            margin-top: 12px;
            padding-top: 8px;
            border-top: 1px solid rgba(255, 255, 255, 0.08);
          }
        }
      `}</style>

      {/* CABEÇALHO COM BOTÕES DE EXPORTAÇÃO E NOVO REGISTRO */}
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
          <Fuel size={24} />
          Gestão de Abastecimentos
        </h1>
        <div className="header-actions-container">
          {podeExportar && (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleExportExcel}
                disabled={abastecimentosFiltrados.length === 0}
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
                onClick={handleExportPDF}
                disabled={abastecimentosFiltrados.length === 0}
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
            </>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenModalNovo}
          >
            <Plus size={18} /> Novo Abastecimento
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-abast"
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
            id="filtro-busca-abast"
            className="input-control"
            placeholder="Placa, motorista ou posto..."
            value={buscaGeral}
            onChange={(e) => setBuscaGeral(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-combustivel"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Filter size={14} /> Combustível
          </label>
          <select
            id="filtro-combustivel"
            className="input-control"
            value={filtroCombustivel}
            onChange={(e) => setFiltroCombustivel(e.target.value)}
          >
            <option value="">Todos os Combustíveis</option>
            <option value="GASOLINA COMUM">GASOLINA COMUM</option>
            <option value="GASOLINA ADITIVADA">GASOLINA ADITIVADA</option>
            <option value="ETANOL COMUM">ETANOL COMUM</option>
            <option value="ETANOL ADITIVADO">ETANOL ADITIVADO</option>
            <option value="DIESEL S10">DIESEL S10</option>
            <option value="DIESEL S500">DIESEL S500</option>
            <option value="ELÉTRICO">ELÉTRICO</option>
            <option value="GNV">GNV</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-abast-data-inicio"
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
            id="filtro-abast-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-abast-data-fim"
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
            id="filtro-abast-data-fim"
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

      <div className="table-container-responsive">
        {/* TABELA DE DESKTOP */}
        <div className="desktop-view table-container">
          <table className="custom-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, textAlign: 'left' }}>VEÍCULO</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>MOTORISTA</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>DATA</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>POSTO</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>COMBUSTÍVEL</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>LITROS</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>R$/L</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>TOTAL</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>KM</th>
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
              {abastecimentosFiltrados.length === 0 ? (
                <tr>
                  <td
                    colSpan="10"
                    style={{
                      ...tdStyle,
                      textAlign: 'center',
                      padding: '24px',
                    }}
                  >
                    Nenhum abastecimento encontrado para os filtros
                    selecionados.
                  </td>
                </tr>
              ) : (
                abastecimentosFiltrados.map((a) => (
                  <tr key={a.id}>
                    <td
                      data-label="VEÍCULO"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#60a5fa',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {String(
                        a.placa || a.veiculo_placa || a.veiculo_id || '-',
                      ).toUpperCase()}
                    </td>
                    <td
                      data-label="MOTORISTA"
                      style={{ ...tdStyle, fontWeight: 500 }}
                    >
                      {a.motorista_nome || a.motorista || '-'}
                    </td>
                    <td
                      data-label="DATA"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {formatarData(a.data_abastecimento)}
                    </td>
                    <td data-label="POSTO" style={tdStyle}>
                      {a.posto_nome || a.posto || '-'}
                    </td>
                    <td
                      data-label="COMBUSTÍVEL"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {formatarTextoLimpo(a.tipo_combustivel)}
                    </td>
                    <td
                      data-label="LITROS"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {a.litros != null ? `${a.litros} L` : '-'}
                    </td>
                    <td
                      data-label="R$/L"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      R$ {Number(a.valor_unitario || 0).toFixed(2)}
                    </td>
                    <td
                      data-label="TOTAL"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                        fontWeight: 600,
                      }}
                    >
                      R$ {Number(a.valor_total || 0).toFixed(2)}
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
                      {a.km_abastecimento
                        ? `${Number(a.km_abastecimento).toLocaleString('pt-BR')} km`
                        : '-'}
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
                        {podeGerenciar && (
                          <button
                            type="button"
                            onClick={() => handleEdit(a)}
                            className="btn-icon-primary"
                            title="Editar Abastecimento"
                          >
                            <Pencil size={18} />
                          </button>
                        )}
                        {podeExcluir && (
                          <button
                            type="button"
                            onClick={() => handleDelete(a.id)}
                            className="btn-icon-danger"
                            title="Remover Abastecimento"
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* CARDS APENAS NO MOBILE */}
        <div className="mobile-view">
          {abastecimentosFiltrados.length === 0 ? (
            <div
              className="abast-card"
              style={{ textAlign: 'center', color: '#94a3b8' }}
            >
              Nenhum abastecimento encontrado.
            </div>
          ) : (
            abastecimentosFiltrados.map((a) => (
              <div key={a.id} className="abast-card">
                <div className="abast-card-header">
                  <span
                    style={{
                      fontWeight: 700,
                      color: '#60a5fa',
                      fontSize: '1.1rem',
                    }}
                  >
                    {String(
                      a.placa || a.veiculo_placa || a.veiculo_id || '-',
                    ).toUpperCase()}
                  </span>
                  <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                    {formatarData(a.data_abastecimento)}
                  </span>
                </div>

                <div className="abast-card-grid">
                  <div>
                    <span className="abast-field-label">Motorista</span>
                    <strong>{a.motorista_nome || a.motorista || '-'}</strong>
                  </div>

                  <div>
                    <span className="abast-field-label">Posto</span>
                    <strong>{a.posto_nome || a.posto || '-'}</strong>
                  </div>

                  <div>
                    <span className="abast-field-label">
                      Combustível / Litros
                    </span>
                    <strong>
                      {formatarTextoLimpo(a.tipo_combustivel)} ({a.litros} L)
                    </strong>
                  </div>

                  <div>
                    <span className="abast-field-label">Valor Total</span>
                    <strong style={{ color: '#4ade80' }}>
                      R$ {Number(a.valor_total || 0).toFixed(2)}
                    </strong>
                  </div>

                  <div>
                    <span className="abast-field-label">Preço/Litro</span>
                    <span>R$ {Number(a.valor_unitario || 0).toFixed(2)}</span>
                  </div>

                  <div>
                    <span className="abast-field-label">Quilometragem</span>
                    <span>
                      {a.km_abastecimento
                        ? `${Number(a.km_abastecimento).toLocaleString('pt-BR')} km`
                        : '-'}
                    </span>
                  </div>
                </div>

                {podeGerenciar && (
                  <div className="abast-card-actions">
                    <button
                      type="button"
                      onClick={() => handleEdit(a)}
                      className="btn-icon-primary"
                      title="Editar"
                    >
                      <Pencil size={18} />
                    </button>
                    {podeExcluir && (
                      <button
                        type="button"
                        onClick={() => handleDelete(a.id)}
                        className="btn-icon-danger"
                        title="Remover"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* MODAL DE CADASTRO / EDIÇÃO */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {editingId ? 'Editar Abastecimento' : 'Registrar Abastecimento'}
              </h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="form-grid">
              {/* Veículo */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Veículo <span className="required-star">*</span>
                </label>
                <select
                  className="input-control"
                  value={veiculoId}
                  onChange={(e) => setVeiculoId(e.target.value)}
                  required
                >
                  <option value="">Selecione o Veículo</option>
                  {veiculos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.placa} - {v.modelo} (KM Atual:{' '}
                      {v.km_atual
                        ? Number(v.km_atual).toLocaleString('pt-BR')
                        : 0}
                      )
                    </option>
                  ))}
                </select>
              </div>

              {/* Motorista */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Motorista
                </label>
                {isMotoristaLogado && !editingId ? (
                  <input
                    className="input-control"
                    type="text"
                    value={usuarioLogado?.nome || 'Motorista logado'}
                    readOnly
                    disabled
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      color: '#e2e8f0',
                      cursor: 'not-allowed',
                      opacity: 0.9,
                    }}
                  />
                ) : (
                  <select
                    className="input-control"
                    value={motoristaId}
                    onChange={(e) => setMotoristaId(e.target.value)}
                  >
                    <option value="">Selecione (Opcional)</option>
                    {motoristas.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Data */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Data do Abastecimento <span className="required-star">*</span>
                </label>
                <input
                  className="input-control"
                  type="date"
                  value={dataAbastecimento}
                  onChange={(e) => setDataAbastecimento(e.target.value)}
                  required
                />
              </div>

              {/* KM Atual */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  KM <span className="required-star">*</span>
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: 125.523"
                  type="text"
                  value={kmAbastecimento}
                  onChange={handleKmChange}
                  required
                />
              </div>

              {/* Combustível */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Tipo de Combustível
                </label>
                <select
                  className="input-control"
                  value={tipoCombustivel}
                  onChange={(e) => setTipoCombustivel(e.target.value)}
                >
                  <option value="GASOLINA COMUM">GASOLINA COMUM</option>
                  <option value="GASOLINA ADITIVADA">GASOLINA ADITIVADA</option>
                  <option value="ETANOL COMUM">ETANOL COMUM</option>
                  <option value="ETANOL ADITIVADO">ETANOL ADITIVADO</option>
                  <option value="DIESEL S10">DIESEL S10</option>
                  <option value="DIESEL S500">DIESEL S500</option>
                  <option value="ELÉTRICO">ELÉTRICO</option>
                  <option value="GNV">GNV</option>
                </select>
              </div>

              {/* Litros */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Litros <span className="required-star">*</span>
                </label>
                <input
                  className="input-control"
                  placeholder="0.00"
                  type="number"
                  step="0.001"
                  value={litros}
                  onChange={(e) => handleLitrosChange(e.target.value)}
                  required
                />
              </div>

              {/* Preço por Litro */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Preço / Litro
                </label>
                <input
                  className="input-control"
                  placeholder="Automático"
                  type="number"
                  step="0.001"
                  value={valorUnitario}
                  readOnly
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    cursor: 'not-allowed',
                  }}
                />
              </div>

              {/* Valor Total */}
              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Valor Total (R$) <span className="required-star">*</span>
                </label>
                <input
                  className="input-control"
                  placeholder="0.00"
                  type="number"
                  step="0.01"
                  value={valorTotal}
                  onChange={(e) => handleTotalChange(e.target.value)}
                  required
                />
              </div>

              {/* Posto / Local */}
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label" style={labelStyle}>
                  Posto / Localização
                </label>
                <input
                  className="input-control"
                  placeholder="Ex: Posto Shell Centenário"
                  value={posto}
                  onChange={(e) => setPosto(e.target.value)}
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
                  {editingId
                    ? 'Atualizar Abastecimento'
                    : 'Salvar Abastecimento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
