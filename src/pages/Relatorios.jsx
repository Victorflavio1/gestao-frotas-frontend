import React, { useState, useEffect, useMemo } from 'react';
import { getRelatorio } from '../services/relatorioService';
import { getVeiculos } from '../services/veiculoService';
import api from '../services/api';
import {
  FileBarChart2,
  Search,
  FileSpreadsheet,
  FileText,
  RotateCcw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const TIPOS_RELATORIO = [
  { value: 'consolidado', label: 'Consolidado por Veículo' },
  { value: 'abastecimentos', label: 'Abastecimentos e Custos' },
  { value: 'manutencoes', label: 'Manutenções e Custos' },
  { value: 'avarias', label: 'Avarias e Ocorrências' },
];

const formatarMoeda = (valor) =>
  Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const formatarNumero = (valor, decimais = 2) =>
  Number(valor || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimais,
  });

const formatarData = (valor) => {
  if (!valor) return '-';
  const texto = String(valor);
  const dataObj =
    texto.length === 10 ? new Date(`${texto}T00:00:00`) : new Date(texto);
  return Number.isNaN(dataObj.getTime())
    ? texto
    : dataObj.toLocaleDateString('pt-BR');
};

export default function Relatorios() {
  const [tipo, setTipo] = useState('consolidado');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [veiculoId, setVeiculoId] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('TODOS');
  const [severidadeFiltro, setSeveridadeFiltro] = useState('TODAS');

  const [veiculos, setVeiculos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [dados, setDados] = useState([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    Promise.all([
      getVeiculos().catch(() => []),
      api.get('/api/usuarios').catch(() => ({ data: [] })),
    ]).then(([listaVeic, resUsu]) => {
      setVeiculos(listaVeic || []);
      const listaUsu = Array.isArray(resUsu.data)
        ? resUsu.data
        : resUsu.data?.usuarios || [];
      setUsuarios(listaUsu);
    });
  }, []);

  const buscarRelatorio = async (tipoAtual = tipo) => {
    setCarregando(true);
    try {
      const rows = await getRelatorio(tipoAtual, {
        data_inicio: dataInicio,
        data_fim: dataFim,
        veiculo_id: veiculoId,
        usuario_id: usuarioId,
        status: statusFiltro,
        severidade: severidadeFiltro,
      });
      setDados(rows);
    } catch (err) {
      console.error('Erro ao carregar relatório:', err);
      alert(err.response?.data?.erro || 'Erro ao carregar relatório.');
      setDados([]);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    buscarRelatorio(tipo);
  }, [tipo]);

  const limparFiltros = () => {
    setDataInicio('');
    setDataFim('');
    setVeiculoId('');
    setUsuarioId('');
    setStatusFiltro('TODOS');
    setSeveridadeFiltro('TODAS');
  };

  // tipoSoma: 'moeda' | 'litros' | 'inteiro'
  const colunas = useMemo(() => {
    if (tipo === 'consolidado') {
      return [
        { header: 'Placa', accessor: (r) => r.placa || '-' },
        { header: 'Veículo', accessor: (r) => r.modelo || '-' },
        {
          header: 'KM Atual',
          accessor: (r) => `${formatarNumero(r.km_atual, 0)} km`,
        },
        {
          header: 'Litros',
          tipoSoma: 'litros',
          rawValue: (r) => Number(r.litros || 0),
          accessor: (r) => `${formatarNumero(r.litros, 2)} L`,
        },
        {
          header: 'Abastec.',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_abastecimento || 0),
          accessor: (r) => formatarMoeda(r.custo_abastecimento),
        },
        {
          header: 'Manutenções',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_manutencao || 0),
          accessor: (r) => formatarMoeda(r.custo_manutencao),
        },
        {
          header: 'Multas',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_multas || 0),
          accessor: (r) => formatarMoeda(r.custo_multas),
        },
        {
          header: 'Avarias Abertas',
          tipoSoma: 'inteiro',
          rawValue: (r) => Number(r.avarias_abertas ?? 0),
          accessor: (r) => String(r.avarias_abertas ?? 0),
        },
        {
          header: 'Custo Total',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.custo_total || 0),
          accessor: (r) => formatarMoeda(r.custo_total),
        },
      ];
    }

    if (tipo === 'abastecimentos') {
      return [
        { header: 'Data', accessor: (r) => formatarData(r.data) },
        {
          header: 'Veículo',
          accessor: (r) =>
            `${r.veiculo_placa || '-'} ${r.veiculo_modelo ? `(${r.veiculo_modelo})` : ''}`,
        },
        { header: 'Responsável', accessor: (r) => r.usuario_nome || '-' },
        {
          header: 'KM',
          accessor: (r) =>
            r.km_atual != null ? `${formatarNumero(r.km_atual, 0)} km` : '-',
        },
        {
          header: 'Litros',
          tipoSoma: 'litros',
          rawValue: (r) => Number(r.litros || 0),
          accessor: (r) =>
            r.litros != null ? `${formatarNumero(r.litros, 2)} L` : '-',
        },
        {
          header: 'Valor',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.valor_total || 0),
          accessor: (r) => formatarMoeda(r.valor_total),
        },
      ];
    }

    if (tipo === 'manutencoes') {
      return [
        { header: 'Data', accessor: (r) => formatarData(r.data) },
        {
          header: 'Veículo',
          accessor: (r) =>
            `${r.veiculo_placa || '-'} ${r.veiculo_modelo ? `(${r.veiculo_modelo})` : ''}`,
        },
        { header: 'Tipo', accessor: (r) => r.tipo || '-' },
        { header: 'Status', accessor: (r) => r.status || '-' },
        {
          header: 'KM',
          accessor: (r) =>
            r.km_atual != null ? `${formatarNumero(r.km_atual, 0)} km` : '-',
        },
        {
          header: 'Valor',
          tipoSoma: 'moeda',
          rawValue: (r) => Number(r.valor || 0),
          accessor: (r) => formatarMoeda(r.valor),
        },
        { header: 'Descrição', accessor: (r) => r.descricao || '-' },
      ];
    }

    return [
      { header: 'Data', accessor: (r) => formatarData(r.data) },
      {
        header: 'Veículo',
        accessor: (r) =>
          `${r.veiculo_placa || '-'} ${r.veiculo_modelo ? `(${r.veiculo_modelo})` : ''}`,
      },
      { header: 'Responsável', accessor: (r) => r.usuario_nome || '-' },
      {
        header: 'KM',
        accessor: (r) =>
          r.km_atual != null ? `${formatarNumero(r.km_atual, 0)} km` : '-',
      },
      { header: 'Severidade', accessor: (r) => r.severidade || '-' },
      { header: 'Status', accessor: (r) => r.status || '-' },
      { header: 'Descrição', accessor: (r) => r.descricao || '-' },
    ];
  }, [tipo]);

  const totaisPorColuna = useMemo(() => {
    const totais = {};
    colunas.forEach((col) => {
      if (col.tipoSoma && col.rawValue) {
        totais[col.header] = dados.reduce(
          (acc, row) => acc + (Number(col.rawValue(row)) || 0),
          0,
        );
      }
    });
    return totais;
  }, [colunas, dados]);

  const temAlgumaSoma = useMemo(
    () => colunas.some((col) => Boolean(col.tipoSoma)),
    [colunas],
  );

  const formatarCelulaTotal = (col) => {
    const soma = totaisPorColuna[col.header] ?? 0;
    if (col.tipoSoma === 'moeda') return formatarMoeda(soma);
    if (col.tipoSoma === 'litros') return `${formatarNumero(soma, 2)} L`;
    if (col.tipoSoma === 'inteiro') return String(formatarNumero(soma, 0));
    return '';
  };

  const resumo = useMemo(() => {
    const totalRegistros = dados.length;
    let totalFinanceiro = 0;

    if (tipo === 'consolidado') {
      totalFinanceiro = dados.reduce(
        (acc, r) => acc + Number(r.custo_total || 0),
        0,
      );
    } else if (tipo === 'abastecimentos') {
      totalFinanceiro = dados.reduce(
        (acc, r) => acc + Number(r.valor_total || 0),
        0,
      );
    } else if (tipo === 'manutencoes') {
      totalFinanceiro = dados.reduce((acc, r) => acc + Number(r.valor || 0), 0);
    }

    return { totalRegistros, totalFinanceiro };
  }, [dados, tipo]);

  const tituloRelatorio =
    TIPOS_RELATORIO.find((item) => item.value === tipo)?.label || 'Relatório';

  const montarSubtituloFiltros = () => {
    const partes = [`Emitido em: ${new Date().toLocaleString('pt-BR')}`];
    if (dataInicio || dataFim) {
      partes.push(
        `Período: ${dataInicio ? formatarData(dataInicio) : 'Início'} até ${
          dataFim ? formatarData(dataFim) : 'Atual'
        }`,
      );
    }
    if (veiculoId) {
      const v = veiculos.find((item) => String(item.id) === String(veiculoId));
      partes.push(`Veículo: ${v ? `${v.placa} - ${v.modelo}` : veiculoId}`);
    }
    if (usuarioId && (tipo === 'abastecimentos' || tipo === 'avarias')) {
      const u = usuarios.find((item) => String(item.id) === String(usuarioId));
      partes.push(`Responsável: ${u ? u.nome : usuarioId}`);
    }
    if (
      statusFiltro !== 'TODOS' &&
      (tipo === 'manutencoes' || tipo === 'avarias')
    ) {
      partes.push(`Status: ${statusFiltro}`);
    }
    if (severidadeFiltro !== 'TODAS' && tipo === 'avarias') {
      partes.push(`Severidade: ${severidadeFiltro}`);
    }
    partes.push(`Registros: ${dados.length}`);
    return partes.join(' | ');
  };

  const exportarExcel = () => {
    if (!dados.length) return;

    const tituloCompleto = `Relatório: ${tituloRelatorio}`;
    const subtitulo = montarSubtituloFiltros();
    const headers = colunas.map((c) => c.header);

    const linhasDados = dados.map((row) =>
      colunas.map((col) => {
        if (
          col.tipoSoma === 'moeda' ||
          col.tipoSoma === 'litros' ||
          col.tipoSoma === 'inteiro'
        ) {
          return Number(col.rawValue(row) || 0);
        }
        return col.accessor(row);
      }),
    );

    const matriz = [[tituloCompleto], [subtitulo], [], headers, ...linhasDados];

    if (temAlgumaSoma) {
      const linhaTotal = colunas.map((col, idx) => {
        if (idx === 0) return 'TOTAL';
        if (col.tipoSoma) {
          return Number(totaisPorColuna[col.header] || 0);
        }
        return '';
      });
      matriz.push(linhaTotal);
    }

    const ws = XLSX.utils.aoa_to_sheet(matriz);

    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 0) } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(headers.length - 1, 0) } },
    ];

    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 6, 16) }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Relatorio');
    XLSX.writeFile(wb, `relatorio_${tipo}.xlsx`);
  };

  const exportarPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFontSize(15);
      doc.text(`Relatório: ${tituloRelatorio}`, 14, 18);
      doc.setFontSize(9);
      doc.text(montarSubtituloFiltros(), 14, 24);

      const body = dados.map((row) => colunas.map((c) => c.accessor(row)));

      if (temAlgumaSoma) {
        body.push(
          colunas.map((col, idx) =>
            idx === 0 ? 'TOTAL' : col.tipoSoma ? formatarCelulaTotal(col) : '',
          ),
        );
      }

      autoTable(doc, {
        head: [colunas.map((c) => c.header)],
        body,
        startY: 29,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [37, 99, 235] },
        didParseCell: (data) => {
          if (temAlgumaSoma && data.row.index === body.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [226, 232, 240];
          }
        },
      });

      doc.save(`relatorio_${tipo}.pdf`);
    } catch (err) {
      console.error('Erro ao exportar PDF:', err);
      alert('Erro ao gerar o PDF.');
    }
  };

  return (
    <>
      <div className="page-header">
        <h1
          className="page-title"
          style={{
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <FileBarChart2 size={24} /> Relatórios Gerenciais
        </h1>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary btn-export-excel"
            onClick={exportarExcel}
            disabled={dados.length === 0}
          >
            <FileSpreadsheet size={18} /> Excel
          </button>
          <button
            type="button"
            className="btn-secondary btn-export-pdf"
            onClick={exportarPDF}
            disabled={dados.length === 0}
          >
            <FileText size={18} /> PDF
          </button>
        </div>
      </div>

      {/* FILTROS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <select
          className="input-control"
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
        >
          {TIPOS_RELATORIO.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <input
          type="date"
          className="input-control"
          value={dataInicio}
          onChange={(e) => setDataInicio(e.target.value)}
          title="Data inicial"
        />

        <input
          type="date"
          className="input-control"
          value={dataFim}
          onChange={(e) => setDataFim(e.target.value)}
          title="Data final"
        />

        <select
          className="input-control"
          value={veiculoId}
          onChange={(e) => setVeiculoId(e.target.value)}
        >
          <option value="">Todos os Veículos</option>
          {veiculos.map((v) => (
            <option key={v.id} value={v.id}>
              {v.placa} - {v.modelo}
            </option>
          ))}
        </select>

        {(tipo === 'abastecimentos' || tipo === 'avarias') && (
          <select
            className="input-control"
            value={usuarioId}
            onChange={(e) => setUsuarioId(e.target.value)}
          >
            <option value="">Todos os Responsáveis</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
        )}

        {(tipo === 'manutencoes' || tipo === 'avarias') && (
          <select
            className="input-control"
            value={statusFiltro}
            onChange={(e) => setStatusFiltro(e.target.value)}
          >
            <option value="TODOS">Todos os Status</option>
            {tipo === 'avarias' ? (
              <>
                <option value="ABERTA">Aberta</option>
                <option value="EM_REPARO">Em Reparo</option>
                <option value="RESOLVIDA">Resolvida</option>
              </>
            ) : (
              <>
                <option value="PENDENTE">Pendente</option>
                <option value="EM_ANDAMENTO">Em Andamento</option>
                <option value="CONCLUIDA">Concluída</option>
              </>
            )}
          </select>
        )}

        {tipo === 'avarias' && (
          <select
            className="input-control"
            value={severidadeFiltro}
            onChange={(e) => setSeveridadeFiltro(e.target.value)}
          >
            <option value="TODAS">Todas Severidades</option>
            <option value="BAIXA">Baixa</option>
            <option value="MEDIA">Média</option>
            <option value="ALTA">Alta</option>
            <option value="CRITICA">Crítica</option>
          </select>
        )}
      </div>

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
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <span className="status-badge" style={{ backgroundColor: '#1e293b' }}>
            Registros: <strong>{resumo.totalRegistros}</strong>
          </span>
          {tipo !== 'avarias' && (
            <span
              className="status-badge"
              style={{ backgroundColor: '#1e293b' }}
            >
              Total Acumulado:{' '}
              <strong>{formatarMoeda(resumo.totalFinanceiro)}</strong>
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={limparFiltros}
          >
            <RotateCcw size={16} /> Limpar
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => buscarRelatorio(tipo)}
            disabled={carregando}
          >
            <Search size={16} /> {carregando ? 'Gerando...' : 'Gerar Relatório'}
          </button>
        </div>
      </div>

      {/* TABELA */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              {colunas.map((col) => (
                <th key={col.header}>{col.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dados.length > 0 ? (
              dados.map((row, idx) => (
                <tr key={row.id ?? idx}>
                  {colunas.map((col) => (
                    <td key={col.header} data-label={col.header}>
                      {col.accessor(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={colunas.length}
                  style={{ textAlign: 'center', padding: '24px' }}
                >
                  {carregando
                    ? 'Carregando dados do relatório...'
                    : 'Nenhum registro encontrado para os filtros selecionados.'}
                </td>
              </tr>
            )}
          </tbody>
          {dados.length > 0 && temAlgumaSoma && (
            <tfoot>
              <tr style={{ fontWeight: 'bold', backgroundColor: '#1e293b' }}>
                {colunas.map((col, idx) => (
                  <td key={col.header} data-label={col.header}>
                    {idx === 0
                      ? 'TOTAL'
                      : col.tipoSoma
                        ? formatarCelulaTotal(col)
                        : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
