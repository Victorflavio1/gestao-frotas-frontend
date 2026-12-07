import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { getVeiculos } from '../services/veiculoService';
import { adicionarLogoCabecalhoPdf } from '../utils/pdfLogo';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  X,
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

const ITENS_INSPECAO = [
  { key: 'cartao_combustivel', label: 'Cartão Combustível' },
  { key: 'documento_crlv', label: 'Documento CRLV' },
  { key: 'triangulo', label: 'Triângulo' },
  { key: 'chave_roda', label: 'Chave de Roda' },
  { key: 'macaco', label: 'Macaco' },
  { key: 'extintor', label: 'Extintor' },
  { key: 'tacografos_faixas', label: 'Tacógrafo / Faixas' },
  { key: 'nivel_oleo', label: 'Nível de Óleo' },
  { key: 'liquido_arrefecimento', label: 'Líquido de Arrefecimento' },
  { key: 'sistema_freio', label: 'Sistema de Freio' },
  { key: 'suspensao_transmissao', label: 'Suspensão / Transmissão' },
  { key: 'hidraulico_munck', label: 'Hidráulico / Munck' },
  { key: 'pneu_dd', label: 'Pneu Dianteiro Direito (DD)' },
  { key: 'pneu_de', label: 'Pneu Dianteiro Esquerdo (DE)' },
  { key: 'pneu_td', label: 'Pneu Traseiro Direito (TD)' },
  { key: 'pneu_te', label: 'Pneu Traseiro Esquerdo (TE)' },
  { key: 'estepe', label: 'Estepe' },
  { key: 'eletrica_farois', label: 'Elétrica / Faróis' },
  { key: 'parabrisa_limpadores', label: 'Para-brisa / Limpadores' },
];

const CATEGORIAS_INSPECAO = [
  {
    titulo: 'Documentação e Equipamentos de Segurança',
    chaves: [
      'cartao_combustivel',
      'documento_crlv',
      'triangulo',
      'chave_roda',
      'macaco',
      'extintor',
      'tacografos_faixas',
    ],
  },
  {
    titulo: 'Mecânica e Fluidos',
    chaves: [
      'nivel_oleo',
      'liquido_arrefecimento',
      'sistema_freio',
      'suspensao_transmissao',
      'hidraulico_munck',
    ],
  },
  {
    titulo: 'Pneus',
    chaves: ['pneu_dd', 'pneu_de', 'pneu_td', 'pneu_te', 'estepe'],
  },
  {
    titulo: 'Elétrica e Visibilidade',
    chaves: ['eletrica_farois', 'parabrisa_limpadores'],
  },
];

const OPCOES_ITEM = ['OK', 'REGULAR', 'RUIM', 'AUSENTE', 'N/A'];

const lerUsuarioStorage = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario') || '{}') || {};
  } catch {
    return {};
  }
};

const obterNivelAcesso = () => {
  try {
    const usuario = lerUsuarioStorage();
    const bruto =
      localStorage.getItem('nivel_acesso') ||
      localStorage.getItem('nivel') ||
      localStorage.getItem('perfil') ||
      usuario?.nivel_acesso ||
      usuario?.nivel ||
      usuario?.perfil ||
      usuario?.role ||
      'MOTORISTA';
    return String(bruto).toUpperCase().trim();
  } catch {
    return String(localStorage.getItem('nivel_acesso') || 'MOTORISTA')
      .toUpperCase()
      .trim();
  }
};

const formatarTextoLimpo = (valor) => {
  if (valor == null || valor === '') return '-';
  const texto = String(valor).trim().replace(/_/g, ' ');
  return texto || '-';
};

const obterEstiloBadgeItem = (valor) => {
  const statusRaw = String(valor || '')
    .toUpperCase()
    .trim();

  if (statusRaw === 'OK' || statusRaw === 'BOM') {
    return {
      cor: '#4ade80',
      bg: 'rgba(74, 222, 128, 0.12)',
      border: 'rgba(74, 222, 128, 0.25)',
    };
  }
  if (statusRaw === 'REGULAR') {
    return {
      cor: '#facc15',
      bg: 'rgba(250, 204, 21, 0.14)',
      border: 'rgba(250, 204, 21, 0.28)',
    };
  }
  if (statusRaw === 'RUIM' || statusRaw === 'AUSENTE') {
    return {
      cor: '#f87171',
      bg: 'rgba(248, 113, 113, 0.15)',
      border: 'rgba(248, 113, 113, 0.3)',
    };
  }
  return {
    cor: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.22)',
  };
};

const extrairDataIso = (item) => {
  const raw =
    item.data_checklist || item.data_hora || item.data || item.criado_em || '';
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
    item.data_checklist || item.data_hora || item.data || item.criado_em || '';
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

const criarEstadoInicialForm = (motoristaPadrao = '') => ({
  tipo_checklist: 'ABERTURA',
  veiculo_id: '',
  motorista_id: motoristaPadrao ? String(motoristaPadrao) : '',
  km_atual: '',
  nivel_combustivel: '100',
  cartao_combustivel: 'OK',
  documento_crlv: 'OK',
  triangulo: 'OK',
  chave_roda: 'OK',
  macaco: 'OK',
  extintor: 'OK',
  tacografos_faixas: 'OK',
  nivel_oleo: 'OK',
  liquido_arrefecimento: 'OK',
  sistema_freio: 'OK',
  suspensao_transmissao: 'OK',
  hidraulico_munck: 'N/A',
  pneu_dd: 'OK',
  pneu_de: 'OK',
  pneu_td: 'OK',
  pneu_te: 'OK',
  estepe: 'OK',
  eletrica_farois: 'OK',
  parabrisa_limpadores: 'OK',
  observacoes: '',
});

export default function Checklists() {
  const usuarioAtual = useMemo(() => lerUsuarioStorage(), []);
  const nivelAcesso = useMemo(() => obterNivelAcesso(), []);
  const ehGestao =
    nivelAcesso === 'GESTOR' ||
    nivelAcesso === 'ADMIN' ||
    nivelAcesso === 'ADMINISTRADOR';
  const podeExportar = ehGestao;
  const podeEditar = ehGestao;
  const podeExcluir = ehGestao;

  const [checklists, setChecklists] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [motoristasLista, setMotoristasLista] = useState([]);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [filtroPlaca, setFiltroPlaca] = useState('');
  const [filtroMotorista, setFiltroMotorista] = useState('');
  const [carregando, setCarregando] = useState(false);

  // Modal de Novo Checklist
  const [showModalNovo, setShowModalNovo] = useState(false);
  const [formNovo, setFormNovo] = useState(() =>
    criarEstadoInicialForm(usuarioAtual?.id),
  );
  const [salvandoNovo, setSalvandoNovo] = useState(false);

  // Modal de Visualização
  const [checklistVisualizando, setChecklistVisualizando] = useState(null);

  // Modal de Edição
  const [showModalEdicao, setShowModalEdicao] = useState(false);
  const [checklistEditando, setChecklistEditando] = useState(null);
  const [formEdicao, setFormEdicao] = useState(() =>
    criarEstadoInicialForm(usuarioAtual?.id),
  );
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  const carregarChecklists = async () => {
    setCarregando(true);
    try {
      const requisicoes = [
        api.get('/api/checklists'),
        getVeiculos().catch(() => []),
      ];

      if (ehGestao) {
        requisicoes.push(
          api
            .get('/api/usuarios')
            .then((res) =>
              Array.isArray(res.data)
                ? res.data
                : res.data?.usuarios || res.data?.dados || [],
            )
            .catch(() => []),
        );
      }

      const [resChecklists, listaVeic, listaUsuarios = []] =
        await Promise.all(requisicoes);
      const lista = Array.isArray(resChecklists.data)
        ? resChecklists.data
        : resChecklists.data?.checklists || resChecklists.data?.dados || [];

      setChecklists(lista);
      setVeiculos(Array.isArray(listaVeic) ? listaVeic : []);
      if (ehGestao) {
        setMotoristasLista(Array.isArray(listaUsuarios) ? listaUsuarios : []);
      }
    } catch (err) {
      console.error('Erro ao carregar checklists:', err);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregarChecklists();
  }, [ehGestao]);

  const resumoVisualizacao = useMemo(() => {
    if (!checklistVisualizando) {
      return { ok: 0, regular: 0, critico: 0, na: 0 };
    }

    return ITENS_INSPECAO.reduce(
      (acc, { key }) => {
        const st = String(checklistVisualizando[key] || '')
          .toUpperCase()
          .trim();
        if (st === 'OK' || st === 'BOM') acc.ok += 1;
        else if (st === 'REGULAR') acc.regular += 1;
        else if (st === 'RUIM' || st === 'AUSENTE') acc.critico += 1;
        else acc.na += 1;
        return acc;
      },
      { ok: 0, regular: 0, critico: 0, na: 0 },
    );
  }, [checklistVisualizando]);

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

  const handleAbrirNovoChecklist = () => {
    setFormNovo(criarEstadoInicialForm(usuarioAtual?.id));
    setShowModalNovo(true);
  };

  const handleFecharNovoChecklist = () => {
    setShowModalNovo(false);
    setSalvandoNovo(false);
  };

  const handleCampoNovoChange = (campo, valor) => {
    setFormNovo((prev) => {
      const atualizado = { ...prev, [campo]: valor };
      if (campo === 'veiculo_id' && valor) {
        const veicSel = veiculos.find((v) => String(v.id) === String(valor));
        if (veicSel && veicSel.km_atual != null && !prev.km_atual) {
          atualizado.km_atual = String(veicSel.km_atual);
        }
      }
      return atualizado;
    });
  };

  const handleSalvarNovoChecklist = async (e) => {
    e.preventDefault();
    if (!formNovo.veiculo_id) {
      alert('Selecione um veículo.');
      return;
    }

    setSalvandoNovo(true);
    try {
      const payload = {
        ...formNovo,
        veiculo_id: Number(formNovo.veiculo_id),
        motorista_id: ehGestao
          ? formNovo.motorista_id
            ? Number(formNovo.motorista_id)
            : usuarioAtual?.id || null
          : usuarioAtual?.id || null,
        km_atual: formNovo.km_atual !== '' ? Number(formNovo.km_atual) : 0,
        nivel_combustivel:
          formNovo.nivel_combustivel !== ''
            ? `${String(formNovo.nivel_combustivel).replace(/%/g, '').trim()}%`
            : '100%',
        observacoes: formNovo.observacoes.trim() || null,
      };

      await api.post('/api/checklists', payload);
      alert('Checklist registrado com sucesso!');
      handleFecharNovoChecklist();
      carregarChecklists();
    } catch (err) {
      alert(
        err.response?.data?.erro ||
          err.response?.data?.mensagem ||
          'Erro ao salvar checklist.',
      );
    } finally {
      setSalvandoNovo(false);
    }
  };

  const handleAbrirVisualizacao = async (item) => {
    setChecklistVisualizando(item);
    try {
      const res = await api.get(`/api/checklists/${item.id}`);
      const detalhe = res.data?.checklist || res.data?.dados || res.data;
      if (detalhe && typeof detalhe === 'object' && detalhe.id) {
        setChecklistVisualizando((prev) => ({ ...prev, ...detalhe }));
      }
    } catch {
      // Se não existir GET /api/checklists/:id, mantém o item já carregado da lista
    }
  };

  const handleAbrirEdicao = (item) => {
    if (!podeEditar) return;

    const base = criarEstadoInicialForm(usuarioAtual?.id);
    const kmBruto = item.km_atual ?? item.km;
    const combBruto = item.nivel_combustivel ?? item.combustivel;

    const preenchido = {
      tipo_checklist: String(
        item.tipo_checklist || item.tipo || 'ABERTURA',
      ).toUpperCase(),
      veiculo_id: item.veiculo_id ?? item.veiculo?.id ?? '',
      motorista_id: item.motorista_id ?? item.usuario_id ?? '',
      km_atual:
        kmBruto !== null && kmBruto !== undefined ? String(kmBruto) : '',
      nivel_combustivel:
        combBruto !== null && combBruto !== undefined
          ? String(combBruto).replace(/%/g, '').trim()
          : '',
      observacoes: item.observacoes || item.observacao || '',
    };

    ITENS_INSPECAO.forEach(({ key }) => {
      preenchido[key] = item[key] || base[key];
    });

    setChecklistEditando(item);
    setFormEdicao(preenchido);
    setShowModalEdicao(true);
  };

  const handleFecharEdicao = () => {
    setShowModalEdicao(false);
    setChecklistEditando(null);
    setSalvandoEdicao(false);
  };

  const handleCampoEdicaoChange = (campo, valor) => {
    setFormEdicao((prev) => ({
      ...prev,
      [campo]: valor,
    }));
  };

  const handleSalvarEdicao = async (e) => {
    e.preventDefault();
    if (!podeEditar || !checklistEditando?.id) return;

    setSalvandoEdicao(true);
    try {
      const payload = {
        ...formEdicao,
        veiculo_id: formEdicao.veiculo_id
          ? Number(formEdicao.veiculo_id)
          : null,
        motorista_id: formEdicao.motorista_id
          ? Number(formEdicao.motorista_id)
          : null,
        km_atual:
          formEdicao.km_atual !== '' ? Number(formEdicao.km_atual) : null,
        nivel_combustivel:
          formEdicao.nivel_combustivel !== ''
            ? Number(formEdicao.nivel_combustivel)
            : null,
        observacoes: formEdicao.observacoes.trim() || null,
      };

      await api.put(`/api/checklists/${checklistEditando.id}`, payload);
      alert('Checklist atualizado com sucesso!');
      handleFecharEdicao();
      carregarChecklists();
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao atualizar checklist.');
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const handleExcluir = async (id) => {
    if (!podeExcluir) return;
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
    if (!podeExportar || !checklistsFiltrados.length) return;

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
    if (!podeExportar || !checklistsFiltrados.length) return;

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

        .checklists-table-wrap {
          width: 100%;
          overflow-x: auto;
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
          {podeExportar && (
            <>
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
            </>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={handleAbrirNovoChecklist}
          >
            <Plus size={18} /> Novo Checklist
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS */}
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
      <div className="table-container checklists-table-wrap">
        <table className="custom-table">
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'left' }}>VEÍCULO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>TIPO</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>DATA / HORA</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>MOTORISTA</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>KM</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>COMBUSTÍVEL</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>OBSERVAÇÕES</th>
              <th
                style={{
                  ...thStyle,
                  textAlign: 'center',
                  minWidth: '120px',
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
                          gap: '10px',
                        }}
                      >
                        <button
                          type="button"
                          className="btn-icon-primary"
                          title="Visualizar checklist"
                          onClick={() => handleAbrirVisualizacao(item)}
                        >
                          <Eye size={18} />
                        </button>

                        {podeEditar && (
                          <button
                            type="button"
                            className="btn-icon-secondary"
                            title="Editar checklist"
                            onClick={() => handleAbrirEdicao(item)}
                          >
                            <Pencil size={18} />
                          </button>
                        )}

                        {podeExcluir && (
                          <button
                            type="button"
                            className="btn-icon-danger"
                            title="Excluir checklist"
                            onClick={() => handleExcluir(item.id)}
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
                  {carregando
                    ? 'Carregando checklists...'
                    : 'Nenhum checklist encontrado para os filtros selecionados.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL DE NOVO CHECKLIST */}
      {showModalNovo && (
        <div className="modal-overlay" onClick={handleFecharNovoChecklist}>
          <div
            className="modal-content"
            style={{ maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Novo Checklist</h2>
              <button
                type="button"
                className="btn-close"
                onClick={handleFecharNovoChecklist}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSalvarNovoChecklist} className="form-grid">
              <div style={sectionTitleStyle}>Dados Gerais</div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Tipo de Checklist *
                </label>
                <select
                  className="input-control"
                  value={formNovo.tipo_checklist}
                  onChange={(e) =>
                    handleCampoNovoChange('tipo_checklist', e.target.value)
                  }
                  required
                >
                  <option value="ABERTURA">ABERTURA</option>
                  <option value="FECHAMENTO">FECHAMENTO</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Veículo *
                </label>
                <select
                  className="input-control"
                  value={formNovo.veiculo_id}
                  onChange={(e) =>
                    handleCampoNovoChange('veiculo_id', e.target.value)
                  }
                  required
                >
                  <option value="">Selecione o veículo</option>
                  {veiculos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.placa} - {v.modelo}
                    </option>
                  ))}
                </select>
              </div>

              {ehGestao && (
                <div className="form-group">
                  <label className="form-label" style={labelStyle}>
                    Motorista
                  </label>
                  <select
                    className="input-control"
                    value={formNovo.motorista_id}
                    onChange={(e) =>
                      handleCampoNovoChange('motorista_id', e.target.value)
                    }
                  >
                    <option value="">
                      {usuarioAtual?.nome
                        ? `${usuarioAtual.nome} (Atual)`
                        : 'Selecione o motorista'}
                    </option>
                    {motoristasLista.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome} ({u.nivel_acesso || 'USUARIO'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  KM Atual *
                </label>
                <input
                  type="number"
                  className="input-control"
                  value={formNovo.km_atual}
                  onChange={(e) =>
                    handleCampoNovoChange('km_atual', e.target.value)
                  }
                  placeholder="Ex: 56500"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Nível de Combustível (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="input-control"
                  value={formNovo.nivel_combustivel}
                  onChange={(e) =>
                    handleCampoNovoChange('nivel_combustivel', e.target.value)
                  }
                  placeholder="Ex: 75"
                />
              </div>

              <div style={sectionTitleStyle}>Itens de Inspeção</div>

              {ITENS_INSPECAO.map(({ key, label }) => (
                <div key={key} className="form-group">
                  <label className="form-label" style={labelStyle}>
                    {label}
                  </label>
                  <select
                    className="input-control"
                    value={formNovo[key]}
                    onChange={(e) => handleCampoNovoChange(key, e.target.value)}
                  >
                    {OPCOES_ITEM.map((opcao) => (
                      <option key={opcao} value={opcao}>
                        {opcao}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              <div style={sectionTitleStyle}>Observações</div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label" style={labelStyle}>
                  Observações
                </label>
                <textarea
                  rows={3}
                  className="input-control"
                  value={formNovo.observacoes}
                  onChange={(e) =>
                    handleCampoNovoChange('observacoes', e.target.value)
                  }
                  placeholder="Observações do checklist..."
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleFecharNovoChecklist}
                  disabled={salvandoNovo}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={salvandoNovo}
                >
                  {salvandoNovo ? 'Salvando...' : 'Salvar Checklist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE VISUALIZAÇÃO */}
      {checklistVisualizando && (
        <div
          className="modal-overlay"
          onClick={() => setChecklistVisualizando(null)}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '840px',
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
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
                  Detalhes do Checklist{' '}
                </h2>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}></span>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setChecklistVisualizando(null)}
              >
                <X size={20} />
              </button>
            </div>

            {/* RESUMO GERAL */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.75)',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.12)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Tipo
                </div>
                <div style={{ fontWeight: 700, marginTop: '2px' }}>
                  {formatarTextoLimpo(
                    checklistVisualizando.tipo ||
                      checklistVisualizando.tipo_checklist,
                  ).toUpperCase()}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.75)',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.12)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Motorista
                </div>
                <div style={{ fontWeight: 700, marginTop: '2px' }}>
                  {obterMotorista(checklistVisualizando)}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.75)',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.12)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  KM Registrado
                </div>
                <div style={{ fontWeight: 700, marginTop: '2px' }}>
                  {(checklistVisualizando.km ??
                    checklistVisualizando.km_atual) != null
                    ? `${Number(
                        checklistVisualizando.km ??
                          checklistVisualizando.km_atual,
                      ).toLocaleString('pt-BR')} km`
                    : '-'}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.75)',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.12)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Combustível
                </div>
                <div style={{ fontWeight: 700, marginTop: '2px' }}>
                  {formatarCombustivel(
                    checklistVisualizando.combustivel ??
                      checklistVisualizando.nivel_combustivel,
                  )}
                </div>
              </div>
            </div>

            {/* CONTAGEM DE ITENS POR CONDIÇÃO */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: '20px',
              }}
            >
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#4ade80',
                  backgroundColor: 'rgba(74, 222, 128, 0.12)',
                  border: '1px solid rgba(74, 222, 128, 0.24)',
                }}
              >
                OK: {resumoVisualizacao.ok}
              </span>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#facc15',
                  backgroundColor: 'rgba(250, 204, 21, 0.14)',
                  border: '1px solid rgba(250, 204, 21, 0.28)',
                }}
              >
                REGULAR: {resumoVisualizacao.regular}
              </span>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#f87171',
                  backgroundColor: 'rgba(248, 113, 113, 0.15)',
                  border: '1px solid rgba(248, 113, 113, 0.3)',
                }}
              >
                RUIM / AUSENTE: {resumoVisualizacao.critico}
              </span>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  backgroundColor: 'rgba(148, 163, 184, 0.12)',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                }}
              >
                N/A: {resumoVisualizacao.na}
              </span>
            </div>

            {/* ITENS AGRUPADOS POR CATEGORIA */}
            {CATEGORIAS_INSPECAO.map((grupo) => {
              const itensGrupo = ITENS_INSPECAO.filter((i) =>
                grupo.chaves.includes(i.key),
              );

              return (
                <div key={grupo.titulo} style={{ marginBottom: '18px' }}>
                  <div style={sectionTitleStyle}>{grupo.titulo}</div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '8px 12px',
                      marginTop: '10px',
                    }}
                  >
                    {itensGrupo.map(({ key, label }) => {
                      const statusLimpo = formatarTextoLimpo(
                        checklistVisualizando[key],
                      );
                      const badge = obterEstiloBadgeItem(
                        checklistVisualizando[key],
                      );

                      return (
                        <div
                          key={key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            padding: '8px 12px',
                            backgroundColor: 'rgba(30, 41, 59, 0.65)',
                            border: '1px solid rgba(148, 163, 184, 0.12)',
                            borderRadius: '8px',
                            fontSize: '0.85rem',
                          }}
                        >
                          <span style={{ color: '#e2e8f0' }}>{label}</span>
                          <span
                            style={{
                              padding: '2px 9px',
                              borderRadius: '999px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              color: badge.cor,
                              backgroundColor: badge.bg,
                              border: `1px solid ${badge.border}`,
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                            }}
                          >
                            {statusLimpo}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* OBSERVAÇÕES */}
            <div
              style={{
                backgroundColor: 'rgba(30, 41, 59, 0.55)',
                border: '1px solid rgba(148, 163, 184, 0.14)',
                borderRadius: '8px',
                padding: '12px 14px',
                fontSize: '0.88rem',
              }}
            >
              <strong style={{ color: '#cbd5e1' }}>Observações:</strong>{' '}
              <span style={{ color: '#f8fafc' }}>
                {formatarTextoLimpo(
                  checklistVisualizando.observacoes ||
                    checklistVisualizando.observacao,
                )}
              </span>
            </div>

            <div className="modal-actions" style={{ marginTop: '20px' }}></div>
          </div>
        </div>
      )}

      {/* MODAL DE EDIÇÃO (GESTOR E ADMIN) */}
      {podeEditar && showModalEdicao && checklistEditando && (
        <div className="modal-overlay" onClick={handleFecharEdicao}>
          <div
            className="modal-content"
            style={{ maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Editar Checklist</h2>
              <button
                type="button"
                className="btn-close"
                onClick={handleFecharEdicao}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSalvarEdicao} className="form-grid">
              <div style={sectionTitleStyle}>Dados Gerais</div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Tipo de Checklist *
                </label>
                <select
                  className="input-control"
                  value={formEdicao.tipo_checklist}
                  onChange={(e) =>
                    handleCampoEdicaoChange('tipo_checklist', e.target.value)
                  }
                  required
                >
                  <option value="ABERTURA">ABERTURA</option>
                  <option value="FECHAMENTO">FECHAMENTO</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Veículo *
                </label>
                <select
                  className="input-control"
                  value={formEdicao.veiculo_id}
                  onChange={(e) =>
                    handleCampoEdicaoChange('veiculo_id', e.target.value)
                  }
                  required
                >
                  <option value="">Selecione o veículo</option>
                  {veiculos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.placa} - {v.modelo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  KM Atual
                </label>
                <input
                  type="number"
                  className="input-control"
                  value={formEdicao.km_atual}
                  onChange={(e) =>
                    handleCampoEdicaoChange('km_atual', e.target.value)
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={labelStyle}>
                  Nível de Combustível (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="input-control"
                  value={formEdicao.nivel_combustivel}
                  onChange={(e) =>
                    handleCampoEdicaoChange('nivel_combustivel', e.target.value)
                  }
                />
              </div>

              <div style={sectionTitleStyle}>Itens de Inspeção</div>

              {ITENS_INSPECAO.map(({ key, label }) => (
                <div key={key} className="form-group">
                  <label className="form-label" style={labelStyle}>
                    {label}
                  </label>
                  <select
                    className="input-control"
                    value={formEdicao[key]}
                    onChange={(e) =>
                      handleCampoEdicaoChange(key, e.target.value)
                    }
                  >
                    {OPCOES_ITEM.map((opcao) => (
                      <option key={opcao} value={opcao}>
                        {opcao}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              <div style={sectionTitleStyle}>Observações</div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label" style={labelStyle}>
                  Observações
                </label>
                <textarea
                  rows={3}
                  className="input-control"
                  value={formEdicao.observacoes}
                  onChange={(e) =>
                    handleCampoEdicaoChange('observacoes', e.target.value)
                  }
                  placeholder="Observações do checklist..."
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleFecharEdicao}
                  disabled={salvandoEdicao}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={salvandoEdicao}
                >
                  {salvandoEdicao ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
