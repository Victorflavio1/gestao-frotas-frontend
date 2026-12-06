export const OPCOES_PREVENTIVA = [
  {
    value: 'TROCA_DE_OLEO',
    label: 'Troca de Óleo do Motor',
    grupo: 'Óleo e Filtros',
    intervaloKm: {
      MOTO: 5000,
      MOTOCICLETA: 5000,
      CARRO: 10000,
      PASSEIO: 10000,
      CAMINHONETE: 10000,
      PICKUP: 10000,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 20000,
      CAMINHAO: 30000,
    },
    mesesPadrao: 6,
  },
  {
    value: 'FILTRO_DE_OLEO',
    label: 'Filtro de Óleo',
    grupo: 'Óleo e Filtros',
    intervaloKm: {
      MOTO: 5000,
      MOTOCICLETA: 5000,
      CARRO: 10000,
      PASSEIO: 10000,
      CAMINHONETE: 10000,
      PICKUP: 10000,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 20000,
      CAMINHAO: 30000,
    },
    mesesPadrao: 6,
  },
  {
    value: 'FILTRO_DE_COMBUSTIVEL',
    label: 'Filtro de Combustível / Separador de Água',
    grupo: 'Óleo e Filtros',
    intervaloKm: {
      MOTO: 8000,
      MOTOCICLETA: 8000,
      CARRO: 12500,
      PASSEIO: 12500,
      CAMINHONETE: 12500,
      PICKUP: 12500,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 20000,
      CAMINHAO: 25000,
    },
    mesesPadrao: 12,
  },
  {
    value: 'FILTRO_DE_AR_MOTOR',
    label: 'Filtro de Ar do Motor',
    grupo: 'Óleo e Filtros',
    intervaloKm: {
      MOTO: 8000,
      MOTOCICLETA: 8000,
      CARRO: 15000,
      PASSEIO: 15000,
      CAMINHONETE: 15000,
      PICKUP: 15000,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 20000,
      CAMINHAO: 25000,
    },
    mesesPadrao: 12,
  },
  {
    value: 'FILTRO_DE_CABINE',
    label: 'Filtro de Cabine (Ar-Condicionado)',
    grupo: 'Óleo e Filtros',
    intervaloKm: {
      CARRO: 12500,
      PASSEIO: 12500,
      CAMINHONETE: 12500,
      PICKUP: 12500,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 15000,
      CAMINHAO: 15000,
    },
    mesesPadrao: 12,
  },
  {
    value: 'ALINHAMENTO_BALANCEAMENTO',
    label: 'Alinhamento, Balanceamento e Rodízio',
    grupo: 'Rodagem, Chassi e Freios',
    intervaloKm: {
      MOTO: 6000,
      MOTOCICLETA: 6000,
      CARRO: 7500,
      PASSEIO: 7500,
      CAMINHONETE: 7500,
      PICKUP: 7500,
      VAN: 10000,
      UTILITARIO: 10000,
      ONIBUS: 10000,
      CAMINHAO: 10000,
    },
    mesesPadrao: 6,
  },
  {
    value: 'LUBRIFICACAO_CHASSI',
    label: 'Lubrificação de Chassi',
    grupo: 'Rodagem, Chassi e Freios',
    intervaloKm: {
      CAMINHONETE: 8000,
      PICKUP: 8000,
      VAN: 10000,
      UTILITARIO: 10000,
      ONIBUS: 10000,
      CAMINHAO: 10000,
    },
    mesesPadrao: 2,
  },
  {
    value: 'FILTRO_SECADOR_AR',
    label: 'Filtro Secador de Ar (Freios)',
    grupo: 'Rodagem, Chassi e Freios',
    intervaloKm: {
      ONIBUS: 40000,
      CAMINHAO: 40000,
    },
    mesesPadrao: 12,
  },
  {
    value: 'FREIOS_PREVENTIVA',
    label: 'Freios (Inspeção / Lonas / Pastilhas)',
    grupo: 'Rodagem, Chassi e Freios',
    intervaloKm: {
      MOTO: 8000,
      MOTOCICLETA: 8000,
      CARRO: 12500,
      PASSEIO: 12500,
      CAMINHONETE: 12500,
      PICKUP: 12500,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 15000,
      CAMINHAO: 15000,
    },
    mesesPadrao: 6,
  },
  {
    value: 'OUTRA_PREVENTIVA',
    label: 'Outra Manutenção Preventiva',
    grupo: 'Geral',
    intervaloKm: {
      MOTO: 5000,
      MOTOCICLETA: 5000,
      CARRO: 10000,
      PASSEIO: 10000,
      CAMINHONETE: 10000,
      PICKUP: 10000,
      VAN: 15000,
      UTILITARIO: 15000,
      ONIBUS: 20000,
      CAMINHAO: 25000,
    },
    mesesPadrao: 6,
  },
];

export function normalizarTexto(txt) {
  return String(txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function obterOpcaoPreventiva(valor) {
  const norm = normalizarTexto(valor);
  return (
    OPCOES_PREVENTIVA.find(
      (op) =>
        normalizarTexto(op.value) === norm ||
        normalizarTexto(op.label) === norm,
    ) || OPCOES_PREVENTIVA.find((op) => op.value === 'OUTRA_PREVENTIVA')
  );
}

export function identificarComponenteManutencao(manutencao) {
  const desc = String(
    manutencao?.descricao_servico || manutencao?.descricao || '',
  );
  const matchTag = desc.match(/^\[([^\]]+)\]/);
  if (matchTag && matchTag[1]) {
    const opPorTag = OPCOES_PREVENTIVA.find(
      (op) =>
        normalizarTexto(op.label) === normalizarTexto(matchTag[1]) ||
        normalizarTexto(op.value) === normalizarTexto(matchTag[1]),
    );
    if (opPorTag) return opPorTag;
  }

  const combinado = normalizarTexto(
    `${matchTag ? matchTag[1] : ''} ${desc} ${manutencao?.tipo_manutencao || ''}`,
  );

  if (combinado.includes('FILTRO DE OLEO'))
    return obterOpcaoPreventiva('FILTRO_DE_OLEO');
  if (
    combinado.includes('TROCA DE OLEO') ||
    combinado.includes('OLEO DO MOTOR') ||
    /\bOLEO\b/.test(combinado)
  ) {
    return obterOpcaoPreventiva('TROCA_DE_OLEO');
  }
  if (
    combinado.includes('COMBUSTIVEL') ||
    combinado.includes('SEPARADOR DE AGUA')
  ) {
    return obterOpcaoPreventiva('FILTRO_DE_COMBUSTIVEL');
  }
  if (
    combinado.includes('CABINE') ||
    combinado.includes('AR-CONDICIONADO') ||
    combinado.includes('AR CONDICIONADO')
  ) {
    return obterOpcaoPreventiva('FILTRO_DE_CABINE');
  }
  if (combinado.includes('SECADOR')) {
    return obterOpcaoPreventiva('FILTRO_SECADOR_AR');
  }
  if (combinado.includes('FILTRO DE AR') || combinado.includes('AR DO MOTOR')) {
    return obterOpcaoPreventiva('FILTRO_DE_AR_MOTOR');
  }
  if (
    combinado.includes('ALINHAMENTO') ||
    combinado.includes('BALANCEAMENTO') ||
    combinado.includes('RODIZIO')
  ) {
    return obterOpcaoPreventiva('ALINHAMENTO_BALANCEAMENTO');
  }
  if (
    combinado.includes('LUBRIFICACAO') ||
    combinado.includes('CHASSI') ||
    combinado.includes('CARDAN') ||
    combinado.includes('CRUZETA')
  ) {
    return obterOpcaoPreventiva('LUBRIFICACAO_CHASSI');
  }
  if (
    combinado.includes('FREIO') ||
    combinado.includes('LONA') ||
    combinado.includes('PASTILHA') ||
    combinado.includes('TAMBOR')
  ) {
    return obterOpcaoPreventiva('FREIOS_PREVENTIVA');
  }

  return obterOpcaoPreventiva('OUTRA_PREVENTIVA');
}

export function sugerirProximaRevisao({
  veiculo,
  componenteValue,
  regimeUso = 'NORMAL',
  kmBase,
  dataBaseIso,
}) {
  const opcao = obterOpcaoPreventiva(componenteValue);
  const tipoVeiculo = normalizarTexto(
    veiculo?.tipo || veiculo?.categoria || veiculo?.modelo,
  );

  let intervaloKm = 10000;
  for (const [chave, km] of Object.entries(opcao.intervaloKm || {})) {
    if (tipoVeiculo.includes(chave)) {
      intervaloKm = km;
      break;
    }
  }

  const severo =
    normalizarTexto(regimeUso).includes('SEVER') ||
    normalizarTexto(regimeUso).includes('TERRA');
  if (severo) {
    intervaloKm = Math.max(1500, Math.round(intervaloKm * 0.65));
  }

  const kmNum = Number(kmBase);
  const proximaKmSugerido =
    !Number.isNaN(kmNum) && kmNum > 0 ? Math.round(kmNum + intervaloKm) : '';

  let proximaDataSugerida = '';
  const textoData = String(dataBaseIso || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(textoData)) {
    const [ano, mes, dia] = textoData.split('-').map(Number);
    const meses = severo
      ? Math.max(1, Math.round(opcao.mesesPadrao * 0.65))
      : opcao.mesesPadrao;
    const dt = new Date(Date.UTC(ano, mes - 1 + meses, dia));
    proximaDataSugerida = dt.toISOString().slice(0, 10);
  }

  return {
    proximaKm: proximaKmSugerido,
    proximaData: proximaDataSugerida,
    intervaloKm,
    mesesPadrao: severo
      ? Math.max(1, Math.round(opcao.mesesPadrao * 0.65))
      : opcao.mesesPadrao,
  };
}

export function formatarDescricaoComComponente(
  componenteValue,
  descricaoLivre,
) {
  const limpo = String(descricaoLivre || '').trim();
  const semTagAntiga = limpo.replace(/^\[[^\]]+\]\s*/, '').trim();
  if (!componenteValue || componenteValue === 'OUTRA_PREVENTIVA') {
    return semTagAntiga;
  }
  const opcao = obterOpcaoPreventiva(componenteValue);
  const prefixo = `[${opcao.label}]`;
  if (!semTagAntiga) return prefixo;
  return `${prefixo} ${semTagAntiga}`;
}

function parseDataLocal(valor) {
  if (!valor) return null;
  const texto = String(valor).trim();
  const iso = texto.length >= 10 ? texto.slice(0, 10) : texto;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d, 12, 0, 0);
  }
  const dt = new Date(texto);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function gerarAlertasPreventivosDashboard({
  veiculos = [],
  manutencoes = [],
}) {
  const hoje = new Date();
  const inicioHoje = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    hoje.getDate(),
    0,
    0,
    0,
  );
  const msPorDia = 1000 * 60 * 60 * 24;

  const alertas = [];

  veiculos.forEach((veiculo) => {
    const kmAtualVeiculo = Number(veiculo?.km_atual ?? veiculo?.km ?? 0);

    const manutsVeiculo = manutencoes.filter((m) => {
      if (
        veiculo?.id != null &&
        m?.veiculo_id != null &&
        String(m.veiculo_id) === String(veiculo.id)
      ) {
        return true;
      }
      const placaV = normalizarTexto(veiculo?.placa);
      const placaM = normalizarTexto(m?.veiculo_placa || m?.placa);
      return Boolean(placaV && placaM && placaV === placaM);
    });

    // Agrupa por componente a partir das manutenções concluídas do veículo
    const concluidas = manutsVeiculo.filter((m) => {
      const st = normalizarTexto(m?.status);
      return (
        st.includes('CONCLUID') ||
        st.includes('FINALIZ') ||
        st.includes('EXECUTAD')
      );
    });

    const ultimoPorComponente = new Map();

    concluidas.forEach((m) => {
      const op = identificarComponenteManutencao(m);
      const kmExec = Number(m?.km_atual ?? m?.km ?? 0);
      const dtExec = parseDataLocal(m?.data_manutencao || m?.data);
      const tsExec = dtExec ? dtExec.getTime() : 0;

      const existente = ultimoPorComponente.get(op.value);
      if (!existente) {
        ultimoPorComponente.set(op.value, {
          manutencao: m,
          op,
          kmExec,
          tsExec,
        });
        return;
      }

      if (
        kmExec > existente.kmExec ||
        (kmExec === existente.kmExec && tsExec > existente.tsExec)
      ) {
        ultimoPorComponente.set(op.value, {
          manutencao: m,
          op,
          kmExec,
          tsExec,
        });
      }
    });

    ultimoPorComponente.forEach(({ manutencao, op, kmExec }) => {
      const sugestao = sugerirProximaRevisao({
        veiculo,
        componenteValue: op.value,
        kmBase: kmExec,
        dataBaseIso: manutencao?.data_manutencao,
      });

      const proxKmRaw = Number(manutencao?.proxima_km);
      const proxKm =
        !Number.isNaN(proxKmRaw) && proxKmRaw > 0
          ? proxKmRaw
          : Number(sugestao.proximaKm) || null;

      const dtProx = parseDataLocal(
        manutencao?.proxima_data || sugestao.proximaData,
      );
      const diasRestantes = dtProx
        ? Math.ceil(
            (new Date(
              dtProx.getFullYear(),
              dtProx.getMonth(),
              dtProx.getDate(),
            ) -
              inicioHoje) /
              msPorDia,
          )
        : null;

      const kmRestantes =
        proxKm != null && kmAtualVeiculo > 0 ? proxKm - kmAtualVeiculo : null;

      const margemKmAlerta = Math.max(
        500,
        Math.min(1200, Math.round((sugestao.intervaloKm || 10000) * 0.1)),
      );
      const margemDiasAlerta = 25;

      const kmVencido = kmRestantes != null && kmRestantes <= 0;
      const kmProximo =
        kmRestantes != null && kmRestantes > 0 && kmRestantes <= margemKmAlerta;

      const dataVencida = diasRestantes != null && diasRestantes < 0;
      const dataProxima =
        diasRestantes != null &&
        diasRestantes >= 0 &&
        diasRestantes <= margemDiasAlerta;

      if (kmVencido || kmProximo || dataVencida || dataProxima) {
        const severidade = kmVencido || dataVencida ? 'VENCIDA' : 'PROXIMA';

        const motivos = [];
        if (kmVencido) {
          motivos.push(
            `KM excedido em ${Math.abs(kmRestantes).toLocaleString('pt-BR')} km`,
          );
        } else if (kmProximo) {
          motivos.push(`Faltam ${kmRestantes.toLocaleString('pt-BR')} km`);
        }

        if (dataVencida) {
          motivos.push(`Data vencida há ${Math.abs(diasRestantes)} dia(s)`);
        } else if (dataProxima) {
          motivos.push(
            diasRestantes === 0
              ? 'Vence hoje'
              : `Vence em ${diasRestantes} dia(s)`,
          );
        }

        alertas.push({
          id: `${veiculo.id || veiculo.placa}-${op.value}`,
          placa: String(
            veiculo.placa || manutencao?.veiculo_placa || '',
          ).toUpperCase(),
          modelo: veiculo.modelo || manutencao?.veiculo_modelo || '',
          componente: op.label,
          isOleo: op.value === 'TROCA_DE_OLEO',
          kmUltimaTroca: kmExec > 0 ? kmExec : null,
          kmAtual: kmAtualVeiculo > 0 ? kmAtualVeiculo : null,
          proximaKm: proxKm,
          proximaData: manutencao?.proxima_data || sugestao.proximaData || null,
          kmRestantes,
          diasRestantes,
          severidade,
          motivoResumo: motivos.join(' • '),
          prioridadeScore:
            (severidade === 'VENCIDA' ? -100000 : 0) +
            (kmRestantes != null ? kmRestantes : 99999) +
            (diasRestantes != null ? diasRestantes * 40 : 99999),
        });
      }
    });
  });

  return alertas.sort((a, b) => a.prioridadeScore - b.prioridadeScore);
}
