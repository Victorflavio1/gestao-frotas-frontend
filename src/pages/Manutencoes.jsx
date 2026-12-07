import React, { useState, useEffect, useMemo } from 'react';
import {
  getManutencoes,
  createManutencao,
  updateManutencao,
  deleteManutencao,
} from '../services/manutencaoService';
import { getVeiculos } from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  OPCOES_PREVENTIVA,
  identificarComponenteManutencao,
  sugerirProximaRevisao,
  formatarDescricaoComComponente,
} from '../utils/preventivaUtils';
import {
  Plus,
  Trash2,
  Edit,
  Search,
  Wrench,
  CheckCircle2,
  Clock,
  AlertCircle,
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

export default function Manutencoes() {
  const nivelAcesso = (
    localStorage.getItem('nivel_acesso') ||
    JSON.parse(localStorage.getItem('usuario') || '{}')?.nivel_acesso ||
    JSON.parse(localStorage.getItem('usuario') || '{}')?.nivel ||
    'MOTORISTA'
  )
    .toUpperCase()
    .trim();

  const podeGerenciarManutencao =
    nivelAcesso === 'GESTOR' || nivelAcesso === 'ADMIN';
  const podeExportar = podeGerenciarManutencao;

  const [manutencoes, setManutencoes] = useState([]);
  const [veiculos, setVeiculos] = useState([]);

  // Estados dos Filtros
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [showDetalhesModal, setShowDetalhesModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedManutencao, setSelectedManutencao] = useState(null);

  // Campos do Formulário
  const [veiculoId, setVeiculoId] = useState('');
  const [tipoManutencao, setTipoManutencao] = useState('PREVENTIVA');
  const [status, setStatus] = useState('CONCLUIDA');
  const [dataManutencao, setDataManutencao] = useState('');
  const [kmAtual, setKmAtual] = useState('');
  const [oficina, setOficina] = useState('');
  const [valorMaoObra, setValorMaoObra] = useState('');
  const [valorPecas, setValorPecas] = useState('');
  const [componentePreventivo, setComponentePreventivo] =
    useState('TROCA_DE_OLEO');
  const [regimeUso, setRegimeUso] = useState('NORMAL');
  const [descricaoServico, setDescricaoServico] = useState('');
  const [proximaKm, setProximaKm] = useState('');
  const [proximaData, setProximaData] = useState('');

  const carregarDados = async () => {
    try {
      const [dataManut, dataVeic] = await Promise.all([
        getManutencoes().catch(() => []),
        getVeiculos().catch(() => []),
      ]);
      setManutencoes(dataManut || []);
      setVeiculos(dataVeic || []);
    } catch (err) {
      console.error('Erro ao carregar dados de manutenções:', err);
    }
  };

  useEffect(() => {
    carregarDados();
  }, [podeGerenciarManutencao]);

  const custoTotalCalculado = useMemo(() => {
    const maoObra = Number(valorMaoObra) || 0;
    const pecas = Number(valorPecas) || 0;
    return maoObra + pecas;
  }, [valorMaoObra, valorPecas]);

  const aplicarSugestaoPreventiva = ({
    novoVeiculoId = veiculoId,
    novoTipo = tipoManutencao,
    novoComponente = componentePreventivo,
    novoRegime = regimeUso,
    novoKm = kmAtual,
    novaData = dataManutencao,
    forcarSobrescrita = false,
  }) => {
    if (String(novoTipo || '').toUpperCase() !== 'PREVENTIVA') return;
    const veic = veiculos.find((v) => String(v.id) === String(novoVeiculoId));
    const sugestao = sugerirProximaRevisao({
      veiculo: veic,
      componenteValue: novoComponente,
      regimeUso: novoRegime,
      kmBase: novoKm,
      dataBaseIso: novaData,
    });
    if (sugestao.proximaKm && (forcarSobrescrita || !proximaKm)) {
      setProximaKm(String(sugestao.proximaKm));
    }
    if (sugestao.proximaData && (forcarSobrescrita || !proximaData)) {
      setProximaData(sugestao.proximaData);
    }
  };

  const handleSelecionarVeiculo = (novoVeiculoId) => {
    setVeiculoId(novoVeiculoId);
    let kmBase = kmAtual;
    if (!editingId && novoVeiculoId) {
      const selecionado = veiculos.find(
        (v) => String(v.id) === String(novoVeiculoId),
      );
      if (selecionado?.km_atual != null && !kmAtual) {
        kmBase = String(selecionado.km_atual);
        setKmAtual(kmBase);
      }
    }
    if (!editingId) {
      aplicarSugestaoPreventiva({
        novoVeiculoId,
        novoKm: kmBase,
        forcarSobrescrita: true,
      });
    }
  };

  const handleOpenModalNovo = () => {
    if (!podeGerenciarManutencao) return;
    setEditingId(null);
    setVeiculoId('');
    const hojeIso = new Date().toISOString().split('T')[0];
    setTipoManutencao('PREVENTIVA');
    setStatus('CONCLUIDA');
    setDataManutencao(hojeIso);
    setKmAtual('');
    setOficina('');
    setValorMaoObra('');
    setValorPecas('');
    setComponentePreventivo('TROCA_DE_OLEO');
    setRegimeUso('NORMAL');
    setDescricaoServico('');
    setProximaKm('');
    setProximaData('');
    setShowModal(true);
  };

  const handleOpenModalEditar = (m) => {
    if (!podeGerenciarManutencao) return;
    setEditingId(m.id);
    setVeiculoId(m.veiculo_id);
    const opIdentificada = identificarComponenteManutencao(m);
    const descLimpa = String(m.descricao_servico || '')
      .replace(/^\[[^\]]+\]\s*/, '')
      .trim();
    setTipoManutencao(m.tipo_manutencao);
    setStatus(m.status);
    setDataManutencao(extrairDataIso(m.data_manutencao));
    setKmAtual(m.km_atual);
    setOficina(m.oficina || '');
    setValorMaoObra(m.valor_mao_obra || '');
    setValorPecas(m.valor_pecas || '');
    setComponentePreventivo(opIdentificada.value);
    setRegimeUso('NORMAL');
    setDescricaoServico(descLimpa);
    setProximaKm(m.proxima_km || '');
    setProximaData(extrairDataIso(m.proxima_data));
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!podeGerenciarManutencao) return;

    const payload = {
      veiculo_id: veiculoId,
      tipo_manutencao: tipoManutencao,
      status,
      data_manutencao: dataManutencao,
      km_atual: Number(kmAtual),
      oficina,
      valor_mao_obra: Number(valorMaoObra) || 0,
      valor_pecas: Number(valorPecas) || 0,
      descricao_servico:
        String(tipoManutencao || '').toUpperCase() === 'PREVENTIVA'
          ? formatarDescricaoComComponente(
              componentePreventivo,
              descricaoServico,
            )
          : descricaoServico,
      proxima_km: proximaKm ? Number(proximaKm) : null,
      proxima_data: proximaData || null,
    };

    try {
      if (editingId) {
        await updateManutencao(editingId, payload);
        alert('Manutenção atualizada com sucesso!');
      } else {
        await createManutencao(payload);
        alert('Manutenção cadastrada com sucesso!');
      }
      setShowModal(false);
      carregarDados();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao salvar manutenção.');
    }
  };

  const handleDelete = async (id) => {
    if (!podeGerenciarManutencao) return;
    if (confirm('Deseja realmente excluir este registro de manutenção?')) {
      try {
        await deleteManutencao(id);
        carregarDados();
      } catch (err) {
        alert('Erro ao excluir manutenção.');
      }
    }
  };

  const manutencoesFiltradas = useMemo(() => {
    const termo = busca.toLowerCase().trim();

    return manutencoes.filter((m) => {
      const { placa, marca, modelo } = extrairPlacaMarcaModelo(m, veiculos);
      const placaLower = placa.toLowerCase();
      const marcaLower = marca.toLowerCase();
      const modeloLower = modelo.toLowerCase();
      const oficinaNome = String(m.oficina || '').toLowerCase();
      const tipo = String(m.tipo_manutencao || '').toUpperCase();
      const st = String(m.status || '').toUpperCase();
      const dataIso = extrairDataIso(m.data_manutencao);

      const combinaBusca =
        !termo ||
        placaLower.includes(termo) ||
        marcaLower.includes(termo) ||
        modeloLower.includes(termo) ||
        oficinaNome.includes(termo);

      const combinaTipo = filtroTipo === 'TODOS' || tipo === filtroTipo;
      const combinaStatus = filtroStatus === 'TODOS' || st === filtroStatus;
      const combinaDataInicio =
        !dataInicio || (dataIso && dataIso >= dataInicio);
      const combinaDataFim = !dataFim || (dataIso && dataIso <= dataFim);

      return (
        combinaBusca &&
        combinaTipo &&
        combinaStatus &&
        combinaDataInicio &&
        combinaDataFim
      );
    });
  }, [
    manutencoes,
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

  const getCustoTotalItem = (m) => {
    if (m.custo_total != null && m.custo_total !== '') {
      return Number(m.custo_total) || 0;
    }
    return (Number(m.valor_mao_obra) || 0) + (Number(m.valor_pecas) || 0);
  };

  const renderTipoBadge = (tipoValue) => {
    const tipo = String(tipoValue || '')
      .toUpperCase()
      .trim();
    const isPreventiva = tipo === 'PREVENTIVA';
    return (
      <span
        style={{
          fontSize: '0.75rem',
          padding: '3px 9px',
          borderRadius: '4px',
          backgroundColor: isPreventiva ? '#1e3a8a' : '#7f1d1d',
          color: isPreventiva ? '#93c5fd' : '#fca5a5',
          fontWeight: 'bold',
          display: 'inline-block',
        }}
      >
        {formatarTextoLimpo(tipo)}
      </span>
    );
  };

  const renderStatusBadge = (statusValue) => {
    const st = String(statusValue || '')
      .toUpperCase()
      .trim();
    if (st === 'CONCLUIDA') {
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
          <CheckCircle2 size={14} /> CONCLUÍDA
        </span>
      );
    }
    if (st === 'EM_ANDAMENTO') {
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
          <Clock size={14} /> EM ANDAMENTO
        </span>
      );
    }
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
        <AlertCircle size={14} /> AGENDADA
      </span>
    );
  };

  const infoDetalhes = useMemo(() => {
    if (!selectedManutencao) return null;
    const { placa, marca, modelo } = extrairPlacaMarcaModelo(
      selectedManutencao,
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

    const maoObra = Number(selectedManutencao.valor_mao_obra || 0);
    const pecas = Number(selectedManutencao.valor_pecas || 0);
    const total = getCustoTotalItem(selectedManutencao);

    const proxKmTexto =
      selectedManutencao.proxima_km != null &&
      selectedManutencao.proxima_km !== ''
        ? `${Number(selectedManutencao.proxima_km).toLocaleString('pt-BR')} km`
        : '-';
    const proxDataTexto = selectedManutencao.proxima_data
      ? formatarDataPtBr(selectedManutencao.proxima_data)
      : '-';

    return {
      veiculoResumo,
      dataFormatada: formatarDataPtBr(selectedManutencao.data_manutencao),
      kmFormatado:
        selectedManutencao.km_atual != null &&
        selectedManutencao.km_atual !== ''
          ? `${Number(selectedManutencao.km_atual).toLocaleString('pt-BR')} km`
          : '-',
      oficina: selectedManutencao.oficina || '-',
      maoObraFormatada: maoObra.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }),
      pecasFormatada: pecas.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }),
      totalFormatado: total.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }),
      descricao: selectedManutencao.descricao_servico || '-',
      proxKmTexto,
      proxDataTexto,
    };
  }, [selectedManutencao, veiculos]);

  const colunasExportacao = useMemo(
    () => [
      {
        header: 'DATA',
        align: 'left',
        accessor: (m) => formatarDataPtBr(m.data_manutencao),
      },
      {
        header: 'PLACA',
        align: 'left',
        destaquePlaca: true,
        accessor: (m) => extrairPlacaMarcaModelo(m, veiculos).placa,
      },
      {
        header: 'MARCA',
        align: 'left',
        accessor: (m) => extrairPlacaMarcaModelo(m, veiculos).marca,
      },
      {
        header: 'MODELO',
        align: 'left',
        accessor: (m) => extrairPlacaMarcaModelo(m, veiculos).modelo,
      },
      {
        header: 'TIPO',
        align: 'left',
        accessor: (m) => formatarTextoLimpo(m.tipo_manutencao),
      },
      {
        header: 'OFICINA',
        align: 'left',
        accessor: (m) => formatarTextoLimpo(m.oficina),
      },
      {
        header: 'KM ATUAL',
        align: 'right',
        accessor: (m) =>
          m.km_atual ? `${Number(m.km_atual).toLocaleString('pt-BR')} km` : '-',
      },
      {
        header: 'MÃO DE OBRA',
        align: 'right',
        tipoSoma: 'moeda',
        rawValue: (m) => Number(m.valor_mao_obra || 0),
        accessor: (m) =>
          Number(m.valor_mao_obra || 0).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }),
      },
      {
        header: 'PEÇAS',
        align: 'right',
        tipoSoma: 'moeda',
        rawValue: (m) => Number(m.valor_pecas || 0),
        accessor: (m) =>
          Number(m.valor_pecas || 0).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }),
      },
      {
        header: 'CUSTO TOTAL',
        align: 'right',
        destaqueTotal: true,
        tipoSoma: 'moeda',
        rawValue: (m) => getCustoTotalItem(m),
        accessor: (m) =>
          getCustoTotalItem(m).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }),
      },
      {
        header: 'STATUS',
        align: 'center',
        accessor: (m) => formatarTextoLimpo(m.status),
      },
    ],
    [veiculos],
  );

  const totaisExportacao = useMemo(() => {
    const totais = {};
    colunasExportacao.forEach((col) => {
      if (col.tipoSoma && col.rawValue) {
        totais[col.header] = manutencoesFiltradas.reduce(
          (acc, row) => acc + (Number(col.rawValue(row)) || 0),
          0,
        );
      }
    });
    return totais;
  }, [colunasExportacao, manutencoesFiltradas]);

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
        `Período: ${dataInicio ? formatarDataPtBr(dataInicio) : 'Início'} até ${
          dataFim ? formatarDataPtBr(dataFim) : 'Atual'
        }`,
      );
    }
    return partes.join(' | ');
  };

  const handleExportarExcel = () => {
    if (!podeExportar || manutencoesFiltradas.length === 0) return;

    const tituloCompleto = podeGerenciarManutencao
      ? 'Sistema Gestão de Frotas - Relatório: Gestão de Manutenções'
      : 'Sistema Gestão de Frotas - Relatório: Manutenções (Consulta)';
    const subtitulo = montarSubtituloFiltros(true);
    const headers = colunasExportacao.map((c) => c.header);

    const linhasDados = manutencoesFiltradas.map((m) =>
      colunasExportacao.map((col) => {
        if (col.tipoSoma === 'moeda') {
          return Number(col.rawValue(m) || 0);
        }
        return col.accessor(m);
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
    XLSX.utils.book_append_sheet(wb, ws, 'Manutencoes');
    XLSX.writeFile(wb, 'relatorio_manutencoes.xlsx');
  };

  const handleExportarPDF = async () => {
    if (!podeExportar || manutencoesFiltradas.length === 0) return;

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
      doc.text(
        podeGerenciarManutencao
          ? 'Relatório: Gestão de Manutenções'
          : 'Relatório: Manutenções (Consulta)',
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

      const body = manutencoesFiltradas.map((m) =>
        colunasExportacao.map((c) => c.accessor(m)),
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

      doc.save('relatorio_manutencoes.pdf');
    } catch (err) {
      console.error('Erro ao exportar PDF de manutenções:', err);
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
            gap: '10px',
          }}
        >
          <Wrench size={24} />
          {podeGerenciarManutencao
            ? 'Gestão de Manutenções'
            : 'Manutenções (Consulta)'}
        </h1>
        <div className="header-actions-container">
          {podeExportar && (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleExportarExcel}
                disabled={manutencoesFiltradas.length === 0}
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
                onClick={handleExportarPDF}
                disabled={manutencoesFiltradas.length === 0}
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

          {podeGerenciarManutencao && (
            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenModalNovo}
            >
              <Plus size={18} /> Nova Manutenção
            </button>
          )}
        </div>
      </div>

      {/* BARRA DE FILTROS NO PADRÃO DO SISTEMA */}
      <div className="filter-card">
        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-busca-manut"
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
            id="filtro-busca-manut"
            className="input-control"
            placeholder="Placa, modelo ou oficina..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-tipo-manut"
            className="form-label"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
              color: '#ffffff',
            }}
          >
            <Filter size={14} /> Tipo
          </label>
          <select
            id="filtro-tipo-manut"
            className="input-control"
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
          >
            <option value="TODOS">Todos os Tipos</option>
            <option value="PREVENTIVA">Preventiva</option>
            <option value="CORRETIVA">Corretiva</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-status-manut"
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
            id="filtro-status-manut"
            className="input-control"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
          >
            <option value="TODOS">Todos os Status</option>
            <option value="CONCLUIDA">Concluída</option>
            <option value="EM_ANDAMENTO">Em Andamento</option>
            <option value="AGENDADA">Agendada</option>
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-manut-data-inicio"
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
            id="filtro-manut-data-inicio"
            type="date"
            className="input-control"
            value={dataInicio}
            max={dataFim || undefined}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label
            htmlFor="filtro-manut-data-fim"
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
            id="filtro-manut-data-fim"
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
              <th style={{ ...thStyle, textAlign: 'left' }}>TIPO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>OFICINA</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>KM ATUAL</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>CUSTO TOTAL</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>STATUS</th>
              <th
                style={{
                  ...thStyle,
                  textAlign: 'center',
                  width: '140px',
                }}
              >
                {podeGerenciarManutencao ? 'AÇÕES' : 'DETALHES'}
              </th>
            </tr>
          </thead>
          <tbody>
            {manutencoesFiltradas.length > 0 ? (
              manutencoesFiltradas.map((m) => {
                const { placa, modelo } = extrairPlacaMarcaModelo(m, veiculos);
                const dataFormatada = m.data_manutencao
                  ? new Date(m.data_manutencao).toLocaleDateString('pt-BR')
                  : '-';
                const custoFormatado = getCustoTotalItem(m).toLocaleString(
                  'pt-BR',
                  {
                    style: 'currency',
                    currency: 'BRL',
                  },
                );

                return (
                  <tr key={m.id}>
                    <td
                      data-label="DATA"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {dataFormatada}
                    </td>
                    <td
                      data-label="VEÍCULO"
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
                    <td
                      data-label="TIPO"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {renderTipoBadge(m.tipo_manutencao)}
                    </td>
                    <td data-label="OFICINA" style={tdStyle}>
                      {m.oficina || '-'}
                    </td>
                    <td
                      data-label="KM ATUAL"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {m.km_atual
                        ? `${Number(m.km_atual).toLocaleString('pt-BR')} km`
                        : '-'}
                    </td>
                    <td
                      data-label="CUSTO TOTAL"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                        fontWeight: 700,
                        color: '#34d399',
                      }}
                    >
                      {custoFormatado}
                    </td>
                    <td
                      data-label="STATUS"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderStatusBadge(m.status)}
                    </td>
                    <td
                      data-label={
                        podeGerenciarManutencao ? 'AÇÕES' : 'DETALHES'
                      }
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
                            setSelectedManutencao(m);
                            setShowDetalhesModal(true);
                          }}
                          className="btn-icon-primary"
                          title="Visualizar Detalhes"
                        >
                          <Eye size={18} />
                        </button>
                        {podeGerenciarManutencao && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenModalEditar(m)}
                              className="btn-icon-secondary"
                              title="Editar Manutenção"
                            >
                              <Edit size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id)}
                              className="btn-icon-danger"
                              title="Excluir Manutenção"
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
                  Nenhuma manutenção encontrada para os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL DE CADASTRO / EDIÇÃO */}
      {podeGerenciarManutencao && showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <Wrench size={22} style={{ marginRight: '8px' }} />
                {editingId ? 'Editar Manutenção' : 'Nova Manutenção'}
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
              {/* 1. DADOS DO SERVIÇO */}
              <div>
                <div style={sectionTitleStyle}>Dados do Serviço</div>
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
                    <label style={fieldLabelStyle}>Tipo de Manutenção *</label>
                    <select
                      className="input-control"
                      value={tipoManutencao}
                      onChange={(e) => {
                        const novoTipo = e.target.value;
                        setTipoManutencao(novoTipo);
                        if (novoTipo === 'PREVENTIVA') {
                          aplicarSugestaoPreventiva({
                            novoTipo,
                            forcarSobrescrita: !editingId,
                          });
                        }
                      }}
                      required
                    >
                      <option value="PREVENTIVA">Preventiva</option>
                      <option value="CORRETIVA">Corretiva</option>
                    </select>
                  </div>

                  {tipoManutencao === 'PREVENTIVA' && (
                    <div>
                      <label style={fieldLabelStyle}>
                        Componente / Serviço *
                      </label>
                      <select
                        className="input-control"
                        value={componentePreventivo}
                        onChange={(e) => {
                          const novoComp = e.target.value;
                          setComponentePreventivo(novoComp);
                          aplicarSugestaoPreventiva({
                            novoComponente: novoComp,
                            forcarSobrescrita: true,
                          });
                        }}
                      >
                        {OPCOES_PREVENTIVA.map((op) => (
                          <option key={op.value} value={op.value}>
                            {op.label} ({op.grupo})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {tipoManutencao === 'PREVENTIVA' && (
                    <div>
                      <label style={fieldLabelStyle}>Regime de Uso</label>
                      <select
                        className="input-control"
                        value={regimeUso}
                        onChange={(e) => {
                          const novoReg = e.target.value;
                          setRegimeUso(novoReg);
                          aplicarSugestaoPreventiva({
                            novoRegime: novoReg,
                            forcarSobrescrita: true,
                          });
                        }}
                      >
                        <option value="NORMAL">Uso Normal</option>
                        <option value="SEVERO">
                          Uso Severo / Estrada de Terra
                        </option>
                      </select>
                    </div>
                  )}

                  <div>
                    <label style={fieldLabelStyle}>Status *</label>
                    <select
                      className="input-control"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      required
                    >
                      <option value="CONCLUIDA">Concluída</option>
                      <option value="EM_ANDAMENTO">Em Andamento</option>
                      <option value="AGENDADA">Agendada</option>
                    </select>
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Data do Serviço *</label>
                    <input
                      type="date"
                      className="input-control"
                      value={dataManutencao}
                      onChange={(e) => setDataManutencao(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* 2. QUILOMETRAGEM E OFICINA */}
              <div>
                <div style={sectionTitleStyle}>Quilometragem e Local</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>KM Atual do Veículo *</label>
                    <input
                      type="number"
                      className="input-control"
                      placeholder="Ex: 54000"
                      value={kmAtual}
                      onChange={(e) => setKmAtual(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Oficina / Fornecedor</label>
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Nome da oficina"
                      value={oficina}
                      onChange={(e) => setOficina(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* 3. CUSTOS E DETALHES */}
              <div>
                <div style={sectionTitleStyle}>Custos e Detalhes</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>
                      Valor Mão de Obra (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className="input-control"
                      placeholder="0.00"
                      value={valorMaoObra}
                      onChange={(e) => setValorMaoObra(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>Valor das Peças (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input-control"
                      placeholder="0.00"
                      value={valorPecas}
                      onChange={(e) => setValorPecas(e.target.value)}
                    />
                  </div>
                </div>

                {/* Custo Total Calculado */}
                <div
                  style={{
                    backgroundColor: '#1e293b',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '12px',
                  }}
                >
                  <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>
                    Custo Total Calculado:
                  </span>
                  <strong style={{ fontSize: '1.1rem', color: '#34d399' }}>
                    {custoTotalCalculado.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
                  </strong>
                </div>

                <div>
                  <label style={fieldLabelStyle}>
                    Descrição dos Serviços / Peças Trocadas
                  </label>
                  <textarea
                    className="input-control"
                    rows={3}
                    placeholder="Detalhe o que foi feito..."
                    value={descricaoServico}
                    onChange={(e) => setDescricaoServico(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                </div>
              </div>

              {/* 4. PRÓXIMA REVISÃO */}
              <div>
                <div style={sectionTitleStyle}>Próxima Revisão</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                  }}
                >
                  <div>
                    <label style={fieldLabelStyle}>Próxima Revisão (KM)</label>
                    <input
                      type="number"
                      className="input-control"
                      placeholder="Ex: 60000"
                      value={proximaKm}
                      onChange={(e) => setProximaKm(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>
                      Próxima Revisão (Data)
                    </label>
                    <input
                      type="date"
                      className="input-control"
                      value={proximaData}
                      onChange={(e) => setProximaData(e.target.value)}
                    />
                  </div>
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
                  {editingId ? 'Salvar Alterações' : 'Cadastrar Manutenção'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE DETALHES */}
      {selectedManutencao && showDetalhesModal && infoDetalhes && (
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
                paddingBottom: '11px',
                marginBottom: '12px',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  Detalhes da Manutenção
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
              style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
            >
              {/* 1. VEÍCULO E SERVIÇO */}
              <div>
                <div style={sectionTitleStyle}>Veículo e Serviço</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: '7px',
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
                    <div style={detailLabelStyle}>Tipo</div>
                    <div style={{ marginTop: '4px' }}>
                      {renderTipoBadge(selectedManutencao.tipo_manutencao)}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Status</div>
                    <div style={{ marginTop: '4px' }}>
                      {renderStatusBadge(selectedManutencao.status)}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Data</div>
                    <div style={detailValueStyle}>
                      {infoDetalhes.dataFormatada}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. QUILOMETRAGEM E LOCAL */}
              <div>
                <div style={sectionTitleStyle}>Quilometragem e Local</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>KM Atual</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.kmFormatado}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Oficina</div>
                    <div style={detailValueStyle}>{infoDetalhes.oficina}</div>
                  </div>
                </div>
              </div>

              {/* 3. CUSTOS */}
              <div>
                <div style={sectionTitleStyle}>Custos</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Mão de Obra</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.maoObraFormatada}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Peças</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.pecasFormatada}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Custo Total</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        color: '#34d399',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.totalFormatado}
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

              {/* 5. PRÓXIMA REVISÃO */}
              <div>
                <div style={sectionTitleStyle}>Próxima Revisão</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Próxima Revisão (KM)</div>
                    <div
                      style={{
                        ...detailValueStyle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {infoDetalhes.proxKmTexto}
                    </div>
                  </div>

                  <div style={detailCardStyle}>
                    <div style={detailLabelStyle}>Próxima Revisão (Data)</div>
                    <div style={detailValueStyle}>
                      {infoDetalhes.proxDataTexto}
                    </div>
                  </div>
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
