import api from './api';

export const getRelatorio = async (tipo, filtros = {}) => {
  const params = {};
  Object.entries(filtros).forEach(([chave, valor]) => {
    if (
      valor !== '' &&
      valor !== null &&
      valor !== undefined &&
      valor !== 'TODOS' &&
      valor !== 'TODAS'
    ) {
      params[chave] = valor;
    }
  });

  const rotas = {
    consolidado: '/api/relatorios/consolidado-veiculos',
    abastecimentos: '/api/relatorios/abastecimentos',
    manutencoes: '/api/relatorios/manutencoes',
    avarias: '/api/relatorios/avarias',
  };

  const url = rotas[tipo] || rotas.consolidado;
  const res = await api.get(url, { params });
  return Array.isArray(res.data) ? res.data : res.data?.dados || [];
};
