import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  DollarSign,
  Package,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { MovementTypeLabel } from '../components/StatusLabel';
import { api } from '../services/api';
import { DashboardData, MovementPrefill, PageId } from '../types/inventory';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

interface DashboardPageProps {
  refreshKey: number;
  onNavigate: (page: PageId) => void;
  onStartRestock: (prefill: MovementPrefill) => void;
}

export function DashboardPage({
  refreshKey,
  onNavigate,
  onStartRestock,
}: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.dashboard.get();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar o painel.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [refreshKey]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-slate-200 rounded w-64 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-sm font-medium text-red-600">{error ?? 'Falha ao carregar dados.'}</p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Tentar novamente
        </button>
      </div>
    );
  }

  const { metrics, movementSeries, categoryBreakdown, lowStockPreview, recentMovements, recentEntries, recentExits } =
    data;
  const maxSeriesVal = Math.max(
    ...movementSeries.flatMap((d) => [d.entries, d.exits]),
    1
  );
  const maxCategoryVal = Math.max(
    ...categoryBreakdown.map((c) => (c.costValue > 0 ? c.costValue : c.saleValue)),
    1
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Painel Executivo de Estoque
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Indicadores calculados em tempo real a partir do banco de dados da empresa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Atualizar
        </button>
      </div>

      {/* Primary KPIs */}
      <section aria-label="Indicadores principais" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Produtos Cadastrados"
          value={formatNumber(metrics.totalProducts)}
          subtitle={`${formatNumber(metrics.totalUnits)} unidades totais em estoque`}
          icon={Package}
          tone="default"
          onClick={() => onNavigate('products')}
        />
        <StatCard
          title="Valor Total do Estoque"
          value={
            metrics.productsWithCost > 0
              ? formatCurrency(metrics.totalCostValue)
              : 'Sem custo'
          }
          subtitle={
            metrics.productsWithCost > 0
              ? `Venda potencial: ${formatCurrency(metrics.totalSaleValue)}`
              : 'Cadastre o custo unitário nos produtos'
          }
          icon={DollarSign}
          tone="accent"
        />
        <StatCard
          title="Produtos com Estoque Baixo"
          value={formatNumber(metrics.lowStockCount)}
          subtitle={`${formatNumber(metrics.nearMinCount)} próximos do limite mínimo`}
          icon={AlertTriangle}
          tone={metrics.lowStockCount > 0 ? 'warning' : 'default'}
          onClick={() => onNavigate('low-stock')}
        />
        <StatCard
          title="Produtos Sem Estoque"
          value={formatNumber(metrics.outOfStockCount)}
          subtitle={
            metrics.outOfStockCount > 0
              ? 'Itens zerados aguardando reposição'
              : 'Nenhum item zerado no momento'
          }
          icon={XCircle}
          tone={metrics.outOfStockCount > 0 ? 'danger' : 'default'}
          onClick={() => onNavigate('low-stock')}
        />
      </section>

      {/* Performance Indicators Strip */}
      <section
        aria-label="Indicadores de desempenho"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Saúde do estoque</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {metrics.stockHealthPercent}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Itens acima do estoque mínimo</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Margem média estimada</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-blue-700">
            {metrics.potentialMarginPercent.toFixed(1).replace('.', ',')}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Sobre o valor de venda em estoque</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Entradas (últimos 30 dias)</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-emerald-700">
            +{formatNumber(metrics.entriesUnits30d)} un.
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {formatNumber(metrics.movements30d)} movimentações no período
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Saídas (últimos 30 dias)</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-blue-700">
            -{formatNumber(metrics.exitsUnits30d)} un.
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Receita estimada: {formatCurrency(metrics.exitsRevenue30d)}
          </p>
        </div>
      </section>

      {/* Chart + Low Stock / Category */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Movement Chart (14 days) */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Gráfico de Movimentações (14 dias)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Volume diário de unidades movimentadas entre entradas e saídas
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                Saídas
              </span>
            </div>
          </div>

          <div className="h-56 flex items-end gap-1.5 sm:gap-2 pt-6 pb-2 border-b border-slate-200">
            {movementSeries.map((day) => {
              const entryPct = Math.round((day.entries / maxSeriesVal) * 100);
              const exitPct = Math.round((day.exits / maxSeriesVal) * 100);
              const isHovered = hoveredDay === day.date;

              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredDay(day.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 bg-[#0B1E3B] text-white text-[11px] font-mono tabular-nums px-2 py-1 rounded shadow-md whitespace-nowrap pointer-events-none">
                      {day.label}: +{formatNumber(day.entries)} / -{formatNumber(day.exits)}
                    </div>
                  )}

                  <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-full">
                    <div
                      className="w-2 sm:w-3 bg-emerald-600 rounded-t-xs transition-all duration-200"
                      style={{ height: `${day.entries > 0 ? Math.max(entryPct, 4) : 0}%` }}
                      title={`${day.label} Entradas: ${formatNumber(day.entries)}`}
                    />
                    <div
                      className="w-2 sm:w-3 bg-blue-600 rounded-t-xs transition-all duration-200"
                      style={{ height: `${day.exits > 0 ? Math.max(exitPct, 4) : 0}%` }}
                      title={`${day.label} Saídas: ${formatNumber(day.exits)}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-400">
            {movementSeries.map((day, idx) => (
              <span
                key={day.date}
                className={idx % 2 === 0 || idx === movementSeries.length - 1 ? '' : 'hidden sm:inline'}
              >
                {day.label}
              </span>
            ))}
          </div>
        </section>

        {/* Low stock preview + Category distribution */}
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Reposição Prioritária</h3>
                <p className="text-xs text-slate-500 mt-0.5">Itens abaixo do mínimo</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('low-stock')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Gerenciar
              </button>
            </div>

            {lowStockPreview.length === 0 ? (
              <div className="p-5 text-sm text-slate-500">
                Todos os produtos estão acima do mínimo.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockPreview.map((item) => (
                  <li
                    key={item.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {item.sku} · {formatNumber(item.quantity)}/{formatNumber(item.minStock)}{' '}
                        {item.unit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onStartRestock({
                          productId: item.id,
                          type: 'entrada',
                          quantity: Math.max(item.minStock - item.quantity, 1),
                          reason: 'Reposição de estoque mínimo',
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0"
                    >
                      Repor
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-base font-semibold text-slate-900">Estoque por Categoria</h3>
            <p className="text-xs text-slate-500 mt-0.5">Custo alocado por segmento</p>

            {categoryBreakdown.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Nenhum produto cadastrado ainda.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {categoryBreakdown.slice(0, 5).map((cat) => {
                  const val = cat.costValue > 0 ? cat.costValue : cat.saleValue;
                  const width = Math.max(Math.round((val / maxCategoryVal) * 100), 4);
                  return (
                    <div key={cat.name}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-700 truncate">{cat.name}</span>
                        <span className="font-mono tabular-nums text-slate-900 font-medium shrink-0">
                          {formatCurrency(val)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${width}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Recent Entries + Recent Exits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ArrowUpRight className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Entradas Recentes</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('movements')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Nova entrada
            </button>
          </div>
          {recentEntries.length === 0 ? (
            <p className="p-5 text-xs text-slate-500">Nenhuma entrada registrada ainda.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentEntries.map((entry) => (
                <li key={entry.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">{entry.productName}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {entry.reason} · {entry.userName} · {formatDateTime(entry.occurredAt)}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                    +{formatNumber(entry.quantity)} {entry.productUnit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ArrowDownRight className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Saídas Recentes</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('movements')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Nova saída
            </button>
          </div>
          {recentExits.length === 0 ? (
            <p className="p-5 text-xs text-slate-500">Nenhuma saída registrada ainda.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentExits.map((exit) => (
                <li key={exit.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">{exit.productName}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {exit.reason} · {exit.userName} · {formatDateTime(exit.occurredAt)}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap shrink-0">
                    -{formatNumber(exit.quantity)} {exit.productUnit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* All Recent Movements Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Movimentações Recentes</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Entradas, saídas e ajustes de inventário com usuário responsável
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('movements')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              Movimentar
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              Histórico completo
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {recentMovements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhuma movimentação registrada ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Produto</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4 text-right">Qtd.</th>
                  <th className="py-3 px-4 text-right hidden md:table-cell">Saldo</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Responsável</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Motivo</th>
                  <th className="py-3 px-5 text-right">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentMovements.map((mov) => (
                  <tr key={mov.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900 line-clamp-1">{mov.productName}</div>
                      <div className="text-xs font-mono text-slate-500">{mov.productSku}</div>
                    </td>
                    <td className="py-3 px-4">
                      <MovementTypeLabel type={mov.type} />
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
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
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 hidden md:table-cell whitespace-nowrap">
                      {formatNumber(mov.previousQuantity)} →{' '}
                      <strong className="text-slate-900">{formatNumber(mov.newQuantity)}</strong>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 hidden sm:table-cell">
                      {mov.userName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 hidden lg:table-cell max-w-[200px] truncate">
                      {mov.reason}
                    </td>
                    <td className="py-3 px-5 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatDateTime(mov.occurredAt)}
                    </td>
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
