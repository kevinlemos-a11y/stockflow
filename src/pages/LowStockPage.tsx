import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  PackageCheck,
  Search,
  X,
} from 'lucide-react';
import {
  ReplenishmentStatusLabel,
  StockStatusLabel,
} from '../components/StatusLabel';
import { api, downloadAuthenticatedFile } from '../services/api';
import { LowStockItem } from '../types/inventory';
import { formatCurrency, formatNumber } from '../utils/formatters';

interface LowStockPageProps {
  refreshKey: number;
  onReplenishmentUpdated: (message: string) => void;
}

type LowFilter = 'all' | 'out' | 'low' | 'near' | 'solicitado';

export function LowStockPage({ refreshKey, onReplenishmentUpdated }: LowStockPageProps) {
  const [filter, setFilter] = useState<LowFilter>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [items, setItems] = useState<LowStockItem[]>([]);
  const [summary, setSummary] = useState({
    outOfStock: 0,
    belowMin: 0,
    nearMin: 0,
    requestedCount: 0,
    totalEstimatedCost: 0,
  });
  const [nearPercent, setNearPercent] = useState(25);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);

  // Receive modal state
  const [receiveTarget, setReceiveTarget] = useState<LowStockItem | null>(null);
  const [receivedQty, setReceivedQty] = useState('');
  const [receiveError, setReceiveError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 220);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.lowStock.list({ filter, search: debouncedSearch });
      setItems(res.items);
      setSummary(res.summary);
      setNearPercent(res.nearPercent);
    } finally {
      setLoading(false);
    }
  }, [filter, debouncedSearch]);

  useEffect(() => {
    void loadItems();
  }, [loadItems, refreshKey]);

  const handleMarkRequested = async (item: LowStockItem) => {
    setBusyId(item.id);
    try {
      await api.lowStock.updateStatus(item.id, { status: 'solicitado' });
      onReplenishmentUpdated(`Reposição de "${item.name}" marcada como solicitada.`);
    } finally {
      setBusyId(null);
    }
  };

  const openReceiveModal = (item: LowStockItem) => {
    setReceiveTarget(item);
    setReceivedQty(String(item.suggestedQty).replace('.', ','));
    setReceiveError(null);
  };

  const handleConfirmReceive = async (e: FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
    const qty = Number(receivedQty.trim().replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      setReceiveError('Informe uma quantidade recebida válida maior que zero.');
      return;
    }

    setBusyId(receiveTarget.id);
    setReceiveError(null);
    try {
      await api.lowStock.updateStatus(receiveTarget.id, {
        status: 'recebido',
        receivedQuantity: qty,
      });
      const name = receiveTarget.name;
      setReceiveTarget(null);
      onReplenishmentUpdated(`Recebimento de ${formatNumber(qty)} un. em "${name}" registrado.`);
    } catch (err) {
      setReceiveError(err instanceof Error ? err.message : 'Erro ao registrar recebimento.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async (format: 'csv' | 'xlsx') => {
    setExporting(format);
    try {
      const url = api.lowStock.exportUrl(format, filter, debouncedSearch);
      await downloadAuthenticatedFile(url, `stockflow-reposicao.${format}`);
      onReplenishmentUpdated(`Lista de reposição exportada em ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Controle de Estoque Baixo e Reposição
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Produtos zerados, abaixo do mínimo ou próximos do limite ({nearPercent}% de margem).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting !== null || items.length === 0}
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {exporting === 'csv' ? 'Exportando...' : 'Exportar CSV'}
          </button>
          <button
            type="button"
            disabled={exporting !== null || items.length === 0}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {exporting === 'xlsx' ? 'Exportando...' : 'Exportar Excel'}
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Sem estoque (zerados)</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-red-700">
            {formatNumber(summary.outOfStock)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Abaixo do mínimo</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {formatNumber(summary.belowMin)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Próximos do mínimo</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-blue-700">
            {formatNumber(summary.nearMin)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Pedidos solicitados</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.requestedCount)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Custo est. reposição</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatCurrency(summary.totalEstimatedCost)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por produto, SKU, categoria ou fornecedor..."
            className="w-full pl-10 pr-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: 'Todos alertas' },
              { id: 'out', label: 'Zerados' },
              { id: 'low', label: 'Abaixo do mínimo' },
              { id: 'near', label: 'Próximo do limite' },
              { id: 'solicitado', label: 'Solicitados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          {[1, 2, 3].map((r) => (
            <div key={r} className="h-12 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            Nenhum item nesta faixa de alerta
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Todos os produtos filtrados estão com saldo confortável no momento.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3.5 px-5">Produto</th>
                  <th className="py-3.5 px-4 hidden lg:table-cell">Fornecedor</th>
                  <th className="py-3.5 px-4 text-right">Atual</th>
                  <th className="py-3.5 px-4 text-right">Mínimo</th>
                  <th className="py-3.5 px-4 text-right">Sugerido</th>
                  <th className="py-3.5 px-4">Nível</th>
                  <th className="py-3.5 px-4">Reposição</th>
                  <th className="py-3.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item) => {
                  const statusLabel =
                    item.level === 'out'
                      ? 'esgotado'
                      : item.level === 'low'
                      ? 'baixo'
                      : 'proximo';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{item.sku}</span> · {item.category}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 hidden lg:table-cell">
                        {item.supplierName ?? 'Não vinculado'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatNumber(item.quantity)} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatNumber(item.minStock)} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-blue-700 whitespace-nowrap">
                        +{formatNumber(item.suggestedQty)} {item.unit}
                      </td>
                      <td className="py-3.5 px-4">
                        <StockStatusLabel status={statusLabel} />
                      </td>
                      <td className="py-3.5 px-4">
                        <ReplenishmentStatusLabel status={item.replenishmentStatus} />
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.replenishmentStatus !== 'solicitado' && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void handleMarkRequested(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Clock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                              Solicitado
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => openReceiveModal(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                          >
                            <PackageCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Recebido
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receive confirmation modal */}
      {receiveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setReceiveTarget(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleConfirmReceive}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 z-10 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Confirmar Recebimento de Reposição
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{receiveTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiveTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {receiveError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {receiveError}
              </p>
            )}

            <div>
              <label htmlFor="recv-qty" className="block text-sm font-medium text-slate-700 mb-1.5">
                Quantidade recebida ({receiveTarget.unit})
              </label>
              <input
                id="recv-qty"
                type="text"
                inputMode="decimal"
                value={receivedQty}
                onChange={(e) => setReceivedQty(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Ao confirmar, uma movimentação de entrada será registrada automaticamente no
                histórico.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReceiveTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyId === receiveTarget.id}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
              >
                Confirmar Entrada
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
