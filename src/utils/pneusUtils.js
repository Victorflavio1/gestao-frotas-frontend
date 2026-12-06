// Utilitário de vida útil, quilometragem e alertas preventivos de pneus

export const LIMITE_KM_POR_ESTADO = {
  NOVO: 60000,
  'MEIA-VIDA': 30000,
  'MEIA VIDA': 30000,
  RECAPADO: 35000,
  DESGASTADO: 10000,
};

export const MARGEM_ALERTA_KM_PNEU = 3000;

export function obterLimiteKmPneu(pneu = {}) {
  if (pneu.limite_km != null && Number(pneu.limite_km) > 0) {
    return Number(pneu.limite_km);
  }
  const estadoNorm = String(pneu.estado_geral || pneu.tipo_vida || '')
    .toUpperCase()
    .trim();
  return LIMITE_KM_POR_ESTADO[estadoNorm] || 50000;
}

export function encontrarVeiculoDoPneu(pneu = {}, veiculos = []) {
  const veiculoId = pneu.veiculo_id ?? pneu.veiculo?.id;
  const placaDireta = String(
    pneu.veiculo_placa || pneu.placa || pneu.veiculo?.placa || '',
  )
    .trim()
    .toUpperCase();

  return (
    veiculos.find(
      (v) =>
        (veiculoId != null && String(v.id) === String(veiculoId)) ||
        (placaDireta &&
          String(v.placa || '')
            .trim()
            .toUpperCase() === placaDireta),
    ) || null
  );
}

export function calcularMetricasPneu(pneu = {}, veiculos = []) {
  const veiculo = encontrarVeiculoDoPneu(pneu, veiculos);
  const kmInstalacao = Number(pneu.km_instalacao || 0);
  const kmVeiculoAtual = Number(veiculo?.km_atual ?? veiculo?.km ?? 0);
  const statusNorm = String(pneu.status || '')
    .toLowerCase()
    .trim();
  const estaEmUso = statusNorm.includes('uso') && Boolean(veiculo);

  const kmRodados =
    estaEmUso && kmVeiculoAtual > kmInstalacao
      ? kmVeiculoAtual - kmInstalacao
      : 0;

  const limiteKm = obterLimiteKmPneu(pneu);
  const kmRestantes = limiteKm - kmRodados;
  const percentualUso =
    limiteKm > 0 ? Math.min(999, Math.max(0, (kmRodados / limiteKm) * 100)) : 0;

  let nivelAlerta = null; // 'VENCIDO' | 'PROXIMA' | null
  let rotuloStatus = null;

  if (estaEmUso && kmVeiculoAtual > 0) {
    if (kmRestantes <= 0) {
      nivelAlerta = 'VENCIDO';
      rotuloStatus = 'LIMITE ATINGIDO';
    } else if (kmRestantes <= MARGEM_ALERTA_KM_PNEU) {
      nivelAlerta = 'PROXIMA';
      rotuloStatus = 'PRÓXIMO DO LIMITE';
    }
  }

  const valorAquisicao = Number(pneu.valor_aquisicao || 0);
  const custoPorKm = kmRodados > 0 ? valorAquisicao / kmRodados : 0;

  return {
    veiculo,
    kmInstalacao,
    kmVeiculoAtual,
    estaEmUso,
    kmRodados,
    limiteKm,
    kmRestantes,
    percentualUso,
    nivelAlerta,
    rotuloStatus,
    valorAquisicao,
    custoPorKm,
  };
}

export function gerarAlertasPneus(pneus = [], veiculos = []) {
  const alertas = [];

  (pneus || []).forEach((pneu) => {
    const metricas = calcularMetricasPneu(pneu, veiculos);
    if (!metricas.nivelAlerta) return;

    const placa = metricas.veiculo?.placa
      ? String(metricas.veiculo.placa).trim().toUpperCase()
      : 'SEM PLACA';
    const modelo = metricas.veiculo?.modelo
      ? String(metricas.veiculo.modelo).trim()
      : '';

    alertas.push({
      id: `pneu-${pneu.id ?? pneu.identificador}`,
      pneuId: pneu.id,
      identificador: pneu.identificador || `PNEU-${pneu.id}`,
      marca: pneu.marca || '-',
      medida: pneu.medida || '-',
      estadoGeral: pneu.estado_geral || pneu.tipo_vida || '-',
      veiculoId: metricas.veiculo?.id ?? pneu.veiculo_id,
      placa,
      modelo,
      veiculoLabel: modelo ? `${placa} (${modelo})` : placa,
      kmInstalacao: metricas.kmInstalacao,
      kmVeiculoAtual: metricas.kmVeiculoAtual,
      kmRodados: metricas.kmRodados,
      limiteKm: metricas.limiteKm,
      kmRestantes: metricas.kmRestantes,
      percentualUso: metricas.percentualUso,
      nivelAlerta: metricas.nivelAlerta,
      rotuloStatus: metricas.rotuloStatus,
      valorAquisicao: metricas.valorAquisicao,
    });
  });

  return alertas.sort((a, b) => {
    if (a.nivelAlerta === 'VENCIDO' && b.nivelAlerta !== 'VENCIDO') return -1;
    if (a.nivelAlerta !== 'VENCIDO' && b.nivelAlerta === 'VENCIDO') return 1;
    return a.kmRestantes - b.kmRestantes;
  });
}
