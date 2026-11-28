import { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { api, downloadAuthenticatedFile } from '../services/api';
import { ReportPayload, ReportType } from '../types/inventory';

interface ReportsPageProps {
  refreshKey: number;
  onExported: (message: string) => void;
}

const REPORT_OPTIONS: { id: ReportType; label: string; description: string }[] = [
  {
    id: 'current-stock',
    label: 'Estoque atual',
    description: 'Posição completa de todos os produtos, custos e valor de venda.',
  },
  {
    id: 'low-stock',
    label: 'Abaixo do mínimo',
    description: 'Itens com saldo inferior ao estoque mínimo configurado.',
  },
  {
    id: 'out-of-stock',
    label: 'Sem estoque',
    description: 'Produtos zerados que exigem compra urgente.',
  },
  {
    id: 'movements-history',
    label: 'Histórico de movimentações',
    description: 'Todas as entradas, saídas e ajustes com usuário responsável.',
  },
  {
    id: 'movements-by-period',
    label: 'Movimentações por período',
    description: 'Filtra entradas e saídas dentro de um intervalo de datas específico.',
  },
  {
    id: 'products-by-category',
    label: 'Produtos por categoria',
    description: 'Resumo consolidado de SKUs, unidades e valores por categoria.',
  },
];

export function ReportsPage({ refreshKey, onExported }: ReportsPageProps) {
  const [selectedType, setSelectedType] = useState<ReportType>('current-stock');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.reports.get(
        selectedType,
        selectedType === 'movements-by-period' ? { startDate, endDate } : undefined
      );
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [selectedType, startDate, endDate]);

  useEffect(() => {
    void loadReport();
  }, [loadReport, refreshKey]);

  const handleExport = async (format: 'csv' | 'xlsx') => {
    setExporting(format);
    try {
      const url = api.reports.exportUrl(
        selectedType,
        format,
        selectedType === 'movements-by-period' ? { startDate, endDate } : undefined
      );
      await downloadAuthenticatedFile(url, `stockflow-${selectedType}.${format}`);
      onExported(`Relatório "${report?.title ?? selectedType}" exportado em ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Relatórios Gerenciais
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Consulte dados consolidados do estoque e exporte planilhas em CSV ou Excel (.xlsx).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting !== null || loading}
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {exporting === 'csv' ? 'Gerando CSV...' : 'Exportar CSV'}
          </button>
          <button
            type="button"
            disabled={exporting !== null || loading}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            {exporting === 'xlsx' ? 'Gerando Excel...' : 'Exportar Excel (.xlsx)'}
          </button>
        </div>
      </div>

      {/* Report selector grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {REPORT_OPTIONS.map((opt) => {
          const active = selectedType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedType(opt.id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                active
                  ? 'bg-blue-50/70 border-blue-300 text-slate-900'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <p className={`text-sm font-semibold ${active ? 'text-blue-800' : 'text-slate-900'}`}>
                {opt.label}
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{opt.description}</p>
            </button>
          );
        })}
      </div>

      {/* Period controls for movements-by-period */}
      {selectedType === 'movements-by-period' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="rep-start" className="block text-xs font-medium text-slate-600 mb-1">
              Data inicial
            </label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label htmlFor="rep-end" className="block text-xs font-medium text-slate-600 mb-1">
              Data final
            </label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      )}

      {/* Report preview table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {report?.title ?? 'Carregando relatório...'}
            </h3>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              {report ? `${report.totalRows} registro(s)` : '—'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((r) => (
              <div key={r} className="h-9 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : !report || report.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum dado encontrado para este relatório.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  {report.headers.map((header) => (
                    <th key={header} className="py-3 px-4 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`py-3 px-4 whitespace-nowrap ${
                          typeof cell === 'number'
                            ? 'font-mono tabular-nums text-slate-900'
                            : 'text-slate-700'
                        }`}
                      >
                        {typeof cell === 'number'
                          ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(cell)
                          : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
