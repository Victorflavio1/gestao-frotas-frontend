import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wrench,
  Truck,
  Fuel,
  DollarSign,
  AlertTriangle,
  LayoutDashboard,
  Clock,
  Gauge,
  FileWarning,
  CalendarClock,
} from 'lucide-react';
import api from '../services/api';
import { getVeiculos } from '../services/veiculoService';
import { getAbastecimentos } from '../services/abastecimentoService';
import { getManutencoes } from '../services/manutencaoService';
import { getPneus } from '../services/pneuService';
import { gerarAlertasPreventivosDashboard } from '../utils/preventivaUtils';
import { gerarAlertasPneus } from '../utils/pneusUtils';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const CORES_PIE = ['#3b82f6', '#22c55e', '#eab308', '#ef4444', '#a855f7'];
const PRAZO_ALERTA_DIAS = 45;

const cardStyle = {
  backgroundColor: 'var(--bg-card)',
  padding: '20px',
  borderRadius: '8px',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  boxSizing: 'border-box',
  minWidth: 0,
  maxWidth: '100%',
};

const thStyle = {
  verticalAlign: 'middle',
  padding: '12px 16px',
};

const tdStyle = {
  verticalAlign: 'middle',
  padding: '12px 16px',
};

const formatarMoeda = (valor) =>
  Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const formatarDataCurta = (valor) => {
  if (!valor) return '-';
  const texto = String(valor).trim();
  const iso = texto.length >= 10 ? texto.slice(0, 10) : texto;
  const dataObj = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T00:00:00`)
    : new Date(texto);
  return Number.isNaN(dataObj.getTime())
    ? texto
    : dataObj.toLocaleDateString('pt-BR');
};

const calcularDiasRestantes = (dataVencimento) => {
  if (!dataVencimento) return null;
  const texto = String(dataVencimento).trim();
  const iso = texto.length >= 10 ? texto.slice(0, 10) : texto;

  let alvo;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [ano, mes, dia] = iso.split('-').map(Number);
    alvo = new Date(ano, mes - 1, dia);
  } else {
    const parsed = new Date(texto);
    if (Number.isNaN(parsed.getTime())) return null;
    alvo = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }

  const hoje = new Date();
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const msPorDia = 1000 * 60 * 60 * 24;
  return Math.round((alvo - inicioHoje) / msPorDia);
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [veiculos, setVeiculos] = useState([]);
  const [abastecimentos, setAbastecimentos] = useState([]);
  const [manutencoes, setManutencoes] = useState([]);
  const [pneus, setPneus] = useState([]);
  const [documentos, setDocumentos] = useState([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    async function carregarDados() {
      try {
        const [dataVeic, dataAbast, dataManut, dataPneus, resDocs] =
          await Promise.all([
            getVeiculos().catch(() => []),
            getAbastecimentos().catch(() => []),
            getManutencoes().catch(() => []),
            getPneus().catch(() => []),
            api.get('/api/documentos').catch(() => ({ data: [] })),
          ]);

        const listaDocs = Array.isArray(resDocs?.data)
          ? resDocs.data
          : resDocs?.data?.documentos || resDocs?.data?.dados || [];

        setVeiculos(dataVeic || []);
        setAbastecimentos(dataAbast || []);
        setManutencoes(dataManut || []);
        setPneus(dataPneus || []);
        setDocumentos(listaDocs);
      } catch (err) {
        console.error('Erro ao carregar dados do dashboard:', err);
      } finally {
        setCarregando(false);
      }
    }
    carregarDados();
  }, []);

  // CÁLCULO DOS KPIS
  const kpis = useMemo(() => {
    const agora = new Date();
    const hojeIso = agora.toISOString().split('T')[0];
    const mesAtual = agora.getMonth();
    const anoAtual = agora.getFullYear();
    const fimDeHoje = new Date(`${hojeIso}T23:59:59`);

    const ativos = veiculos.filter((v) => {
      const st = (v.status || '').toUpperCase();
      return st.includes('DISP') || st.includes('USO') || st.includes('OCUP');
    }).length;

    let abastecimentosHoje = 0;
    let abastecimentosMes = 0;
    let totalGastoAbastMes = 0;
    let valorTotalAbastecimentos = 0;

    abastecimentos.forEach((a) => {
      const valor = Number(a.valor_total || a.valor || 0);
      valorTotalAbastecimentos += valor;

      const dataRaw = a.data_abastecimento || a.data;
      if (!dataRaw) return;

      const dataIso = dataRaw.toString().split('T')[0];
      if (dataIso === hojeIso) {
        abastecimentosHoje += 1;
      }

      const d = /^\d{4}-\d{2}-\d{2}$/.test(dataIso)
        ? new Date(`${dataIso}T00:00:00`)
        : new Date(dataRaw);

      if (
        !Number.isNaN(d.getTime()) &&
        d.getMonth() === mesAtual &&
        d.getFullYear() === anoAtual
      ) {
        abastecimentosMes += 1;
        totalGastoAbastMes += valor;
      }
    });

    let totalGastoManutMes = 0;
    let manutencoesMes = 0;
    const proximasRevisoes = [];

    manutencoes.forEach((m) => {
      const dataRaw = m.data_manutencao;
      if (dataRaw) {
        const isoManut = dataRaw.toString().split('T')[0];
        const d = /^\d{4}-\d{2}-\d{2}$/.test(isoManut)
          ? new Date(`${isoManut}T00:00:00`)
          : new Date(dataRaw);

        if (
          !Number.isNaN(d.getTime()) &&
          d.getMonth() === mesAtual &&
          d.getFullYear() === anoAtual
        ) {
          manutencoesMes += 1;
          totalGastoManutMes += Number(m.custo_total || m.valor || 0);
        }
      }

      const statusUpper = String(m.status || '')
        .toUpperCase()
        .trim();
      const isConcluidaOuCancelada =
        statusUpper.includes('CONCLUID') ||
        statusUpper.includes('CANCEL') ||
        statusUpper.includes('FINALIZ');

      const proxIso = m.proxima_data
        ? String(m.proxima_data).split('T')[0]
        : '';
      const proxDataObj = proxIso ? new Date(`${proxIso}T23:59:59`) : null;

      if (
        !isConcluidaOuCancelada &&
        (statusUpper === 'AGENDADA' ||
          statusUpper === 'EM_ANDAMENTO' ||
          (proxDataObj &&
            !Number.isNaN(proxDataObj.getTime()) &&
            proxDataObj >= fimDeHoje))
      ) {
        proximasRevisoes.push(m);
      }
    });

    return {
      veiculosAtivos: ativos,
      totalVeiculos: veiculos.length,
      abastecimentosHoje,
      abastecimentosMes,
      manutencoesMes,
      totalAbastecimentos: abastecimentos.length,
      valorTotalAbastecimentos,
      totalGastoMes: totalGastoAbastMes + totalGastoManutMes,
      totalGastoManutMes,
      proximasRevisoes: proximasRevisoes.slice(0, 5),
    };
  }, [veiculos, abastecimentos, manutencoes]);

  // ALERTAS DE DOCUMENTOS (VENCIDOS E PRÓXIMOS DO VENCIMENTO EM ATÉ 45 DIAS)
  const alertasDocumentos = useMemo(() => {
    const mapaVeiculos = new Map();
    veiculos.forEach((v) => {
      if (v?.id != null) {
        mapaVeiculos.set(String(v.id), v);
      }
    });

    return documentos
      .map((doc) => {
        const diasRestantes = calcularDiasRestantes(doc.data_vencimento);
        if (diasRestantes === null || diasRestantes > PRAZO_ALERTA_DIAS) {
          return null;
        }

        const veic =
          mapaVeiculos.get(String(doc.veiculo_id ?? doc.veiculo?.id ?? '')) ||
          null;

        const placa = String(
          doc.placa || doc.veiculo_placa || veic?.placa || '-',
        )
          .trim()
          .toUpperCase();

        const modelo = String(
          doc.modelo || doc.veiculo_modelo || veic?.modelo || '',
        ).trim();

        const vencido = diasRestantes < 0;

        return {
          id: doc.id,
          placa,
          modelo,
          tipoDocumento: String(doc.tipo_documento || 'DOCUMENTO').trim(),
          numeroDocumento: String(doc.numero_documento || '').trim(),
          dataVencimento: doc.data_vencimento,
          diasRestantes,
          severidade: vencido ? 'VENCIDO' : 'PROXIMO',
          rotuloStatus: vencido ? 'VENCIDO' : 'PRÓXIMO DO VENCIMENTO',
          descricaoPrazo: vencido
            ? `Vencido há ${Math.abs(diasRestantes)} ${
                Math.abs(diasRestantes) === 1 ? 'dia' : 'dias'
              }`
            : diasRestantes === 0
              ? 'Vence hoje'
              : `Vence em ${diasRestantes} ${
                  diasRestantes === 1 ? 'dia' : 'dias'
                }`,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.diasRestantes - b.diasRestantes);
  }, [documentos, veiculos]);

  // ALERTAS PREVENTIVOS (SOMENTE NO DASHBOARD: ÓLEO + DEMAIS COMPONENTES POR KM OU DATA)
  const alertasPreventivos = useMemo(
    () => gerarAlertasPreventivosDashboard({ veiculos, manutencoes }),
    [veiculos, manutencoes],
  );

  // ALERTAS DE VIDA ÚTIL DE PNEUS VINCULADOS (PRÓXIMOS OU NO LIMITE DE KM RODADOS)
  const alertasPneus = useMemo(
    () => gerarAlertasPneus(pneus, veiculos),
    [pneus, veiculos],
  );

  // GRÁFICO 1: Top 5 Veículos por Maior Gasto (Abastecimento)
  const dadosGastosPorVeiculo = useMemo(() => {
    const mapa = {};
    abastecimentos.forEach((a) => {
      const placa = String(
        a.placa || a.veiculo_placa || `ID ${a.veiculo_id || '-'}`,
      ).toUpperCase();
      const modelo = a.veiculo_modelo || a.modelo || '';
      const valor = Number(a.valor_total || a.valor || 0);

      if (!mapa[placa]) {
        mapa[placa] = { placa, modelo, total: 0 };
      }
      mapa[placa].total += valor;
      if (!mapa[placa].modelo && modelo) {
        mapa[placa].modelo = modelo;
      }
    });

    return Object.values(mapa)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [abastecimentos]);

  // GRÁFICO 2: Distribuição por Tipo de Combustível
  const dadosCombustivel = useMemo(() => {
    const mapa = {};
    let somaGeral = 0;

    abastecimentos.forEach((a) => {
      const tipo = String(
        a.tipo_combustivel || a.combustivel || 'FLEX',
      ).toUpperCase();
      const valor = Number(a.valor_total || a.valor || 0);
      mapa[tipo] = (mapa[tipo] || 0) + valor;
      somaGeral += valor;
    });

    return Object.keys(mapa)
      .map((tipo) => ({
        name: tipo,
        value: mapa[tipo],
        percentual: somaGeral > 0 ? (mapa[tipo] / somaGeral) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [abastecimentos]);

  if (carregando) {
    return (
      <div style={{ padding: '20px', color: 'var(--text-muted)' }}>
        Carregando estatísticas do dashboard...
      </div>
    );
  }

  return (
    <>
      <style>{`
        .dashboard-kpis-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 20px;
          margin-bottom: 24px;
          width: 100%;
          min-width: 0;
        }

        .dashboard-charts-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
          margin-bottom: 24px;
          width: 100%;
          min-width: 0;
        }

        .dashboard-chart-box {
          width: 100%;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
        }

        @media (max-width: 900px) {
          .dashboard-charts-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 16px;
          }
        }

        @media (max-width: 640px) {
          .dashboard-kpis-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 14px;
          }

          .dashboard-card {
            padding: 14px !important;
          }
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
          <LayoutDashboard size={24} />
          Dashboard
        </h1>
      </div>

      {/* CARDS DE KPIS */}
      <div className="dashboard-kpis-grid">
        <Card
          title="Veículos Ativos"
          value={`${kpis.veiculosAtivos} / ${kpis.totalVeiculos}`}
          subtitle={
            kpis.totalVeiculos === 1
              ? '1 veículo na frota'
              : `${kpis.totalVeiculos} veículos na frota`
          }
          icon={<Truck color="#3b82f6" size={26} />}
        />

        <Card
          title="Manutenções (Mês)"
          value={formatarMoeda(kpis.totalGastoManutMes)}
          subtitle={
            kpis.manutencoesMes === 1
              ? '1 registo no mês atual'
              : `${kpis.manutencoesMes} registos no mês atual`
          }
          icon={<Wrench color="#f59e0b" size={26} />}
        />

        <div
          className="dashboard-card"
          style={{
            ...cardStyle,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                color: 'var(--text-muted)',
                fontSize: '14px',
                margin: 0,
              }}
            >
              Total Abastecimentos
            </p>
            <h3
              style={{
                fontSize: '24px',
                margin: '6px 0 4px 0',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {kpis.totalAbastecimentos}
            </h3>
            <span
              style={{
                fontSize: '13px',
                color: '#22c55e',
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatarMoeda(kpis.valorTotalAbastecimentos)}
            </span>
          </div>
          <Fuel color="#eab308" size={26} style={{ flexShrink: 0 }} />
        </div>

        <Card
          title="Gasto Total (Mês)"
          value={formatarMoeda(kpis.totalGastoMes)}
          subtitle="Abastecimentos + Manutenções"
          icon={<DollarSign color="#a855f7" size={26} />}
        />
      </div>

      {/* SEÇÃO DE GRÁFICOS */}
      <div className="dashboard-charts-grid">
        {/* GRÁFICO 1: TOP 5 GASTOS */}
        <div className="dashboard-card" style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: '8px',
              marginBottom: '16px',
              flexWrap: 'wrap',
            }}
          >
            <h3
              style={{
                fontSize: '16px',
                margin: 0,
                color: 'var(--text-main, #fff)',
              }}
            >
              Top 5 Veículos - Maior Gasto (R$)
            </h3>
            {dadosGastosPorVeiculo.length > 0 &&
              dadosGastosPorVeiculo.length < 5 && (
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {dadosGastosPorVeiculo.length} de 5 com registo
                </span>
              )}
          </div>

          <div className="dashboard-chart-box" style={{ height: 280 }}>
            {dadosGastosPorVeiculo.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dadosGastosPorVeiculo}
                  margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.08)"
                  />
                  <XAxis
                    dataKey="placa"
                    stroke="#94a3b8"
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) =>
                      `R$ ${Number(val || 0).toLocaleString('pt-BR', {
                        maximumFractionDigits: 0,
                      })}`
                    }
                    width={68}
                  />
                  <Tooltip
                    formatter={(val) => [formatarMoeda(val), 'Gasto Total']}
                    labelFormatter={(label, payload) => {
                      const item = payload?.[0]?.payload;
                      return item?.modelo ? `${label} (${item.modelo})` : label;
                    }}
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderColor: '#334155',
                      color: '#fff',
                      borderRadius: '8px',
                      maxWidth: '240px',
                    }}
                  />
                  <Bar
                    dataKey="total"
                    fill="#3b82f6"
                    maxBarSize={56}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div
                style={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted)',
                }}
              >
                Nenhum dado de abastecimento.
              </div>
            )}
          </div>
        </div>

        {/* GRÁFICO 2: POR COMBUSTÍVEL */}
        <div className="dashboard-card" style={cardStyle}>
          <h3
            style={{
              fontSize: '16px',
              marginTop: 0,
              marginBottom: '12px',
              color: 'var(--text-main, #fff)',
            }}
          >
            Gastos por Tipo de Combustível
          </h3>

          {dadosCombustivel.length > 0 ? (
            <>
              <div className="dashboard-chart-box" style={{ height: 215 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dadosCombustivel}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={72}
                      labelLine={false}
                      label={({ percentual }) =>
                        percentual >= 8 ? `${percentual.toFixed(0)}%` : ''
                      }
                    >
                      {dadosCombustivel.map((entry, index) => (
                        <Cell
                          key={`cell-${entry.name}-${index}`}
                          fill={CORES_PIE[index % CORES_PIE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, _name, item) => {
                        const pct = item?.payload?.percentual;
                        const sufixo =
                          typeof pct === 'number'
                            ? ` (${pct.toFixed(1)}%)`
                            : '';
                        return [`${formatarMoeda(val)}${sufixo}`, 'Gasto'];
                      }}
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        borderColor: '#334155',
                        color: '#fff',
                        borderRadius: '8px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: '10px 16px',
                  marginTop: '6px',
                }}
              >
                {dadosCombustivel.map((item, index) => (
                  <div
                    key={item.name}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12px',
                      color: '#e2e8f0',
                    }}
                  >
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: CORES_PIE[index % CORES_PIE.length],
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontWeight: 600 }}>{item.name}</span>
                    <span
                      style={{
                        color: '#94a3b8',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {formatarMoeda(item.value)} ({item.percentual.toFixed(0)}
                      %)
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              style={{
                height: 280,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
              }}
            >
              Nenhum dado de abastecimento.
            </div>
          )}
        </div>
      </div>

      {/* ALERTAS DE DOCUMENTOS PRÓXIMOS DO VENCIMENTO (ATÉ 45 DIAS) E VENCIDOS */}
      <div className="dashboard-card" style={{ ...cardStyle, marginBottom: '24px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '16px',
            flexWrap: 'wrap',
          }}
        >
          <h3
            style={{
              fontSize: '16px',
              margin: 0,
              color: 'var(--text-main, #fff)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <FileWarning size={18} color="#facc15" />
            Alertas de Documentos (Próximos do Vencimento — até 45 dias)
          </h3>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              {alertasDocumentos.length}{' '}
              {alertasDocumentos.length === 1
                ? 'alerta ativo'
                : 'alertas ativos'}
            </span>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigate('/documentos')}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              Ver Documentos
            </button>
          </div>
        </div>

        <div className="table-container" style={{ margin: 0 }}>
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ ...thStyle, textAlign: 'left' }}>Veículo</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>Documento</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>Vencimento</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>Prazo</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>Situação</th>
              </tr>
            </thead>
            <tbody>
              {alertasDocumentos.length > 0 ? (
                alertasDocumentos.map((doc) => {
                  const vencido = doc.severidade === 'VENCIDO';
                  const badgeBg = vencido
                    ? 'rgba(239, 68, 68, 0.16)'
                    : 'rgba(234, 179, 8, 0.16)';
                  const badgeColor = vencido ? '#f87171' : '#facc15';

                  return (
                    <tr key={doc.id}>
                      <td
                        data-label="Veículo"
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: '#60a5fa',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {doc.placa}{' '}
                        {doc.modelo && (
                          <span
                            style={{
                              fontSize: '0.8rem',
                              color: '#94a3b8',
                              fontWeight: 400,
                            }}
                          >
                            ({doc.modelo})
                          </span>
                        )}
                      </td>
                      <td data-label="Documento" style={tdStyle}>
                        <span style={{ fontWeight: 600 }}>
                          {doc.tipoDocumento}
                        </span>
                        {doc.numeroDocumento && (
                          <span
                            style={{
                              color: '#94a3b8',
                              fontSize: '0.82rem',
                              marginLeft: '6px',
                            }}
                          >
                            • {doc.numeroDocumento}
                          </span>
                        )}
                      </td>
                      <td
                        data-label="Vencimento"
                        style={{
                          ...tdStyle,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatarDataCurta(doc.dataVencimento)}
                      </td>
                      <td
                        data-label="Prazo"
                        style={{
                          ...tdStyle,
                          color: badgeColor,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <CalendarClock size={14} />
                          {doc.descricaoPrazo}
                        </span>
                      </td>
                      <td
                        data-label="Situação"
                        style={{
                          ...tdStyle,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: badgeBg,
                            color: badgeColor,
                          }}
                        >
                          {doc.rotuloStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan="5"
                    style={{
                      ...tdStyle,
                      textAlign: 'center',
                      padding: '20px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Nenhum documento vencido ou próximo do vencimento (até 45
                    dias) no momento.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ALERTAS DE MANUTENÇÃO PREVENTIVA (SOMENTE NO DASHBOARD: KM OU DATA) */}
      <div className="dashboard-card" style={{ ...cardStyle, marginBottom: '24px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '16px',
            flexWrap: 'wrap',
          }}
        >
          <h3
            style={{
              fontSize: '16px',
              margin: 0,
              color: 'var(--text-main, #fff)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertTriangle size={18} color="#f59e0b" />
            Alertas de Manutenção Preventiva (Óleo e Componentes)
          </h3>
          <span style={{ fontSize: '12px', color: '#94a3b8' }}>
            {alertasPreventivos.length}{' '}
            {alertasPreventivos.length === 1
              ? 'alerta ativo'
              : 'alertas ativos'}
          </span>
        </div>

        <div className="table-container" style={{ margin: 0 }}>
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ ...thStyle, textAlign: 'left' }}>Veículo</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>
                  Componente / Serviço
                </th>
                <th style={{ ...thStyle, textAlign: 'right' }}>
                  Última Execução (KM)
                </th>
                <th style={{ ...thStyle, textAlign: 'right' }}>KM Atual</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>
                  Alerta (KM / Data)
                </th>
                <th style={{ ...thStyle, textAlign: 'center' }}>Situação</th>
              </tr>
            </thead>
            <tbody>
              {alertasPreventivos.length > 0 ? (
                alertasPreventivos.map((alerta) => {
                  const vencida = alerta.severidade === 'VENCIDA';
                  return (
                    <tr key={alerta.id}>
                      <td
                        data-label="Veículo"
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: '#60a5fa',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {alerta.placa || '-'}{' '}
                        {alerta.modelo && (
                          <span
                            style={{
                              fontSize: '0.8rem',
                              color: '#94a3b8',
                              fontWeight: 400,
                            }}
                          >
                            ({alerta.modelo})
                          </span>
                        )}
                      </td>
                      <td
                        data-label="Componente / Serviço"
                        style={{ ...tdStyle, fontWeight: 600 }}
                      >
                        {alerta.componente}
                      </td>
                      <td
                        data-label="Última Execução (KM)"
                        style={{
                          ...tdStyle,
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {alerta.kmUltimaTroca
                          ? `${Number(alerta.kmUltimaTroca).toLocaleString('pt-BR')} km`
                          : '-'}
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
                        {alerta.kmAtual
                          ? `${Number(alerta.kmAtual).toLocaleString('pt-BR')} km`
                          : '-'}
                      </td>
                      <td
                        data-label="Alerta (KM / Data)"
                        style={{ ...tdStyle }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '3px',
                            fontSize: '0.85rem',
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              color: vencida ? '#f87171' : '#fbbf24',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Gauge size={14} />
                            {alerta.motivoResumo}
                          </span>
                          <span
                            style={{
                              fontSize: '0.78rem',
                              color: '#94a3b8',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Clock size={13} />
                            Próx. KM:{' '}
                            {alerta.proximaKm
                              ? `${Number(alerta.proximaKm).toLocaleString('pt-BR')} km`
                              : '-'}{' '}
                            • Próx. Data:{' '}
                            {formatarDataCurta(alerta.proximaData)}
                          </span>
                        </div>
                      </td>
                      <td
                        data-label="Situação"
                        style={{
                          ...tdStyle,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: vencida
                              ? 'rgba(239, 68, 68, 0.16)'
                              : 'rgba(234, 179, 8, 0.16)',
                            color: vencida ? '#f87171' : '#eab308',
                          }}
                        >
                          {vencida ? 'VENCIDA' : 'PRÓXIMA'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan="6"
                    style={{
                      ...tdStyle,
                      textAlign: 'center',
                      padding: '20px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Nenhuma troca de óleo ou revisão preventiva próxima ou
                    vencida no momento.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Alertas de Limite de KM dos Pneus Vinculados */}
      <div
        className="card dashboard-card"
        style={{
          backgroundColor: '#1e293b',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '24px',
          boxSizing: 'border-box',
          minWidth: 0,
          maxWidth: '100%',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} color="#f59e0b" />
            <h3
              style={{
                margin: 0,
                fontSize: '1rem',
                fontWeight: 700,
                color: '#f8fafc',
              }}
            >
              Alertas de Vida Útil de Pneus
            </h3>
          </div>
          <span style={{ fontSize: '12px', color: '#94a3b8' }}>
            {alertasPneus.length}{' '}
            {alertasPneus.length === 1 ? 'alerta ativo' : 'alertas ativos'}
          </span>
        </div>

        {alertasPneus.length === 0 ? (
          <div
            style={{ color: '#94a3b8', fontSize: '0.88rem', padding: '6px 0' }}
          >
            Nenhum pneu vinculado próximo ou no limite de KM rodados no momento.
          </div>
        ) : (
          <div className="table-container" style={{ margin: 0 }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'left' }}>
                    Identificador
                  </th>
                  <th style={{ ...thStyle, textAlign: 'left' }}>Veículo</th>
                  <th style={{ ...thStyle, textAlign: 'left' }}>
                    Pneu / Estado
                  </th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>KM Inst.</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>
                    Rodado / Limite
                  </th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Situação</th>
                </tr>
              </thead>
              <tbody>
                {alertasPneus.map((alerta) => {
                  const vencido = alerta.nivelAlerta === 'VENCIDO';
                  const badgeBg = vencido
                    ? 'rgba(239, 68, 68, 0.16)'
                    : 'rgba(234, 179, 8, 0.16)';
                  const badgeColor = vencido ? '#f87171' : '#eab308';
                  const restanteTexto =
                    alerta.kmRestantes <= 0
                      ? `Excedido em ${Math.abs(alerta.kmRestantes).toLocaleString('pt-BR')} km`
                      : `Faltam ${alerta.kmRestantes.toLocaleString('pt-BR')} km`;

                  return (
                    <tr key={alerta.id}>
                      <td
                        data-label="Identificador"
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: '#38bdf8',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {alerta.identificador}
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
                        {alerta.veiculoLabel}
                      </td>
                      <td data-label="Pneu / Estado" style={tdStyle}>
                        <span style={{ fontWeight: 600 }}>
                          {alerta.marca} ({alerta.medida})
                        </span>{' '}
                        <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>
                          • {alerta.estadoGeral}
                        </span>
                      </td>
                      <td
                        data-label="KM Inst."
                        style={{
                          ...tdStyle,
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {alerta.kmInstalacao.toLocaleString('pt-BR')} km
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
                        <div style={{ color: badgeColor, fontWeight: 700 }}>
                          {alerta.kmRodados.toLocaleString('pt-BR')} /{' '}
                          {alerta.limiteKm.toLocaleString('pt-BR')} km
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          {restanteTexto}
                        </div>
                      </td>
                      <td
                        data-label="Situação"
                        style={{
                          ...tdStyle,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: badgeBg,
                            color: badgeColor,
                          }}
                        >
                          {alerta.rotuloStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* TABELA DE PRÓXIMAS MANUTENÇÕES / ALERTAS */}
      <div className="dashboard-card" style={cardStyle}>
        <h3
          style={{
            fontSize: '16px',
            marginTop: 0,
            marginBottom: '16px',
            color: 'var(--text-main, #fff)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertTriangle size={18} color="#f59e0b" />
          Próximas Manutenções Programadas
        </h3>

        <div className="table-container" style={{ margin: 0 }}>
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ ...thStyle, textAlign: 'left' }}>Veículo</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>Tipo</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>Status</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>Próxima Data</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Próxima KM</th>
              </tr>
            </thead>
            <tbody>
              {kpis.proximasRevisoes.length > 0 ? (
                kpis.proximasRevisoes.map((item) => (
                  <tr key={item.id}>
                    <td
                      data-label="Veículo"
                      style={{
                        ...tdStyle,
                        fontWeight: 700,
                        color: '#60a5fa',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {String(item.veiculo_placa || '').toUpperCase()}{' '}
                      {item.veiculo_modelo && (
                        <span
                          style={{
                            fontSize: '0.8rem',
                            color: '#94a3b8',
                            fontWeight: 400,
                          }}
                        >
                          ({item.veiculo_modelo})
                        </span>
                      )}
                    </td>
                    <td
                      data-label="Tipo"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {item.tipo_manutencao || item.tipo || '-'}
                    </td>
                    <td
                      data-label="Status"
                      style={{
                        ...tdStyle,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {(() => {
                        const statusNorm = String(item.status || '')
                          .toUpperCase()
                          .trim()
                          .replace(/_/g, ' ');
                        const isAgendada = statusNorm === 'AGENDADA';
                        const isEmAndamento = statusNorm === 'EM ANDAMENTO';

                        const labelStatus = statusNorm || '-';
                        const bgColor = isAgendada
                          ? 'rgba(59, 130, 246, 0.18)'
                          : isEmAndamento
                            ? 'rgba(234, 179, 8, 0.18)'
                            : 'rgba(148, 163, 184, 0.16)';
                        const textColor = isAgendada
                          ? '#60a5fa'
                          : isEmAndamento
                            ? '#eab308'
                            : '#cbd5e1';

                        return (
                          <span
                            className="status-badge"
                            style={{
                              backgroundColor: bgColor,
                              color: textColor,
                            }}
                          >
                            {labelStatus}
                          </span>
                        );
                      })()}
                    </td>
                    <td
                      data-label="Próxima Data"
                      style={{ ...tdStyle, whiteSpace: 'nowrap' }}
                    >
                      {formatarDataCurta(item.proxima_data)}
                    </td>
                    <td
                      data-label="Próxima KM"
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {item.proxima_km
                        ? `${Number(item.proxima_km).toLocaleString('pt-BR')} km`
                        : '-'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="5"
                    style={{
                      ...tdStyle,
                      textAlign: 'center',
                      padding: '20px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Nenhuma manutenção agendada para os próximos dias.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

const Card = ({ title, value, subtitle, icon }) => (
  <div
    className="dashboard-card"
    style={{
      ...cardStyle,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
    }}
  >
    <div style={{ minWidth: 0 }}>
      <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
        {title}
      </p>
      <h3
        style={{
          fontSize: '24px',
          margin: '6px 0 4px 0',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </h3>
      {subtitle && (
        <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>{subtitle}</span>
      )}
    </div>
    <div style={{ flexShrink: 0 }}>{icon}</div>
  </div>
);
