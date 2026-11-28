import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { MovementTypeLabel } from '../components/StatusLabel';
import { api } from '../services/api';
import { PageId, StockMovement } from '../types/inventory';
import { formatDateTime, formatNumber } from '../utils/formatters';

interface HistoryPageProps {
  refreshKey: number;
  onNavigate: (page: PageId) => void;
}

export function HistoryPage({ refreshKey, onNavigate }: HistoryPageProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'entrada' | 'saida' | 'ajuste'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [items, setItems] = useState<StockMovement[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    entriesUnits: 0,
    exitsUnits: 0,
    adjustmentsCount: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.movements.list({
        search: debouncedSearch,
        type: typeFilter,
        startDate,
        endDate,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setSummary(res.summary);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, startDate, endDate, page]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshKey]);

  const hasFilters =
    search.trim() !== '' || typeFilter !== 'all' || startDate !== '' || endDate !== '';

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Histórico de Movimentações
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Auditoria completa com data, responsável, motivo, saldo anterior e saldo posterior.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('movements')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          Nova Movimentação
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto, SKU, motivo ou responsável..."
              className="w-full pl-10 pr-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            aria-label="Data inicial"
            className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            aria-label="Data final"
            className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'entrada', label: 'Entradas' },
                { id: 'saida', label: 'Saídas' },
                { id: 'ajuste', label: 'Ajustes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTypeFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Summary bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span>
          Registros:{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatNumber(total)}
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span>
          Entradas:{' '}
          <strong className="font-mono tabular-nums text-emerald-700">
            +{formatNumber(summary.entriesUnits)} un.
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span>
          Saídas:{' '}
          <strong className="font-mono tabular-nums text-blue-700">
            -{formatNumber(summary.exitsUnits)} un.
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span>
          Ajustes:{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatNumber(summary.adjustmentsCount)}
          </strong>
        </span>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          {[1, 2, 3, 4].map((r) => (
            <div key={r} className="h-10 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">Nenhuma movimentação encontrada</p>
          <p className="mt-1 text-sm text-slate-500">
            Ajuste os filtros ou registre uma nova entrada/saída de estoque.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3.5 px-5">Data e Hora</th>
                    <th className="py-3.5 px-4">Produto</th>
                    <th className="py-3.5 px-4">Tipo</th>
                    <th className="py-3.5 px-4 text-right">Qtd.</th>
                    <th className="py-3.5 px-4 text-right hidden sm:table-cell">Saldo (Ant. → Novo)</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Responsável</th>
                    <th className="py-3.5 px-5">Motivo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTime(mov.occurredAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{mov.productName}</div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5">
                          {mov.productSku}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <MovementTypeLabel type={mov.type} />
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          mov.type === 'entrada'
                            ? 'text-emerald-700'
                            : mov.type === 'saida'
                            ? 'text-blue-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {mov.type === 'entrada' ? '+' : mov.type === 'saida' ? '-' : '±'}
                        {formatNumber(mov.quantity)} {mov.productUnit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap hidden sm:table-cell">
                        {formatNumber(mov.previousQuantity)} →{' '}
                        <strong className="text-slate-900">{formatNumber(mov.newQuantity)}</strong>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 hidden md:table-cell">
                        {mov.userName}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-700 max-w-xs">
                        {mov.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs">
              <span className="text-slate-500 font-mono tabular-nums">
                Página {page} de {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  Próxima
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
