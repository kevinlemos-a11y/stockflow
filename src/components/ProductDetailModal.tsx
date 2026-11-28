import { useEffect, useState } from 'react';
import { ArrowLeftRight, Pencil, X } from 'lucide-react';
import { api } from '../services/api';
import { MovementPrefill, Product, StockMovement } from '../types/inventory';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getStockStatus,
} from '../utils/formatters';
import { MovementTypeLabel, StockStatusLabel } from './StatusLabel';

interface ProductDetailModalProps {
  productId: string | null;
  nearMinPercent: number;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onMove: (prefill: MovementPrefill) => void;
}

export function ProductDetailModal({
  productId,
  nearMinPercent,
  onClose,
  onEdit,
  onMove,
}: ProductDetailModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  useEffect(() => {
    if (!productId) {
      setProduct(null);
      setMovements([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    api.products
      .get(productId)
      .then((res) => {
        if (cancelled) return;
        setProduct(res.product);
        setMovements(res.movements);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar detalhes.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (!productId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl z-10 max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="product-detail-title" className="text-lg font-semibold text-slate-900">
              Ficha do Produto
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Informações completas, fornecedor vinculado e histórico recente
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="space-y-3">
              <div className="h-6 bg-slate-100 rounded animate-pulse w-2/3" />
              <div className="h-24 bg-slate-100 rounded animate-pulse" />
              <div className="h-32 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : product ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700">{product.sku}</span>
                    {product.barcode && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">EAN: {product.barcode}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{product.category}</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{product.name}</h3>
                  {product.description && (
                    <p className="text-sm text-slate-600 mt-1.5">{product.description}</p>
                  )}
                </div>
                <StockStatusLabel
                  status={getStockStatus(product.quantity, product.minStock, nearMinPercent)}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-xs text-slate-500 block">Saldo atual</span>
                  <span className="mt-1 block text-lg font-semibold font-mono tabular-nums text-slate-900">
                    {formatNumber(product.quantity)} {product.unit}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-xs text-slate-500 block">Estoque mínimo</span>
                  <span className="mt-1 block text-lg font-semibold font-mono tabular-nums text-slate-900">
                    {formatNumber(product.minStock)} {product.unit}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-xs text-slate-500 block">Custo unitário</span>
                  <span className="mt-1 block text-lg font-semibold font-mono tabular-nums text-slate-900">
                    {formatCurrency(product.costPrice)}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-xs text-slate-500 block">Preço de venda</span>
                  <span className="mt-1 block text-lg font-semibold font-mono tabular-nums text-blue-700">
                    {formatCurrency(product.salePrice)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600 border-t border-b border-slate-200 py-4">
                <div>
                  <span className="text-slate-400 block">Fornecedor vinculado</span>
                  <span className="font-medium text-slate-900 mt-0.5 block">
                    {product.supplierName ?? 'Nenhum fornecedor vinculado'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Cadastrado em</span>
                  <span className="font-mono tabular-nums text-slate-900 mt-0.5 block">
                    {formatDateTime(product.createdAt)}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  Últimas movimentações deste item
                </h4>
                {movements.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhuma movimentação registrada.</p>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <th className="py-2.5 px-3">Data</th>
                          <th className="py-2.5 px-3">Tipo</th>
                          <th className="py-2.5 px-3 text-right">Saldo</th>
                          <th className="py-2.5 px-3">Motivo</th>
                          <th className="py-2.5 px-3">Responsável</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {movements.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                              {formatDateTime(m.occurredAt)}
                            </td>
                            <td className="py-2.5 px-3">
                              <MovementTypeLabel type={m.type} />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatNumber(m.previousQuantity)} →{' '}
                              <strong className="text-slate-900">
                                {formatNumber(m.newQuantity)}
                              </strong>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{m.reason}</td>
                            <td className="py-2.5 px-3 text-slate-500">{m.userName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {product && (
          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(product);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Editar Produto
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onMove({
                  productId: product.id,
                  type: product.quantity < product.minStock ? 'entrada' : 'saida',
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              Movimentar Estoque
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
