import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { MovementTypeLabel, StockStatusLabel } from '../components/StatusLabel';
import { api } from '../services/api';
import {
  MovementPrefill,
  MovementType,
  Product,
  StockMovement,
} from '../types/inventory';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getStockStatus,
  toLocalDateTimeInputValue,
} from '../utils/formatters';

interface MovementsPageProps {
  refreshKey: number;
  nearMinPercent: number;
  prefill: MovementPrefill | null;
  onClearPrefill: () => void;
  onMovementCreated: (message: string) => void;
}

const REASON_SUGGESTIONS: Record<MovementType, string[]> = {
  entrada: [
    'Compra de fornecedor',
    'Reposição de estoque mínimo',
    'Devolução de cliente',
    'Bonificação / Amostra',
  ],
  saida: [
    'Venda no balcão',
    'Pedido / Encomenda',
    'Perda ou avaria',
    'Uso interno',
  ],
  ajuste: [
    'Contagem física de inventário',
    'Correção de divergência',
    'Validade vencida / Baixa',
  ],
};

interface FormErrors {
  productId?: string;
  quantity?: string;
  date?: string;
  reason?: string;
}

export function MovementsPage({
  refreshKey,
  nearMinPercent,
  prefill,
  onClearPrefill,
  onMovementCreated,
}: MovementsPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [type, setType] = useState<MovementType>('entrada');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [date, setDate] = useState(() => toLocalDateTimeInputValue());
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [prodRes, movRes] = await Promise.all([
        api.products.list({ page: 1, pageSize: 100, sort: 'name_asc' }),
        api.movements.list({ page: 1, pageSize: 6 }),
      ]);
      setProducts(prodRes.items);
      setRecentMovements(movRes.items);
      setProductId((prev) => {
        if (prev && prodRes.items.some((p) => p.id === prev)) return prev;
        return prodRes.items[0]?.id ?? '';
      });
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  useEffect(() => {
    if (prefill) {
      setType(prefill.type);
      setProductId(prefill.productId);
      setQuantity(String(prefill.quantity ?? 1));
      setReason(prefill.reason ?? '');
      setDate(toLocalDateTimeInputValue());
      setErrors({});
      setSubmitError(null);
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId]
  );

  const parsedQty = Number(quantity.trim().replace(',', '.'));
  const isQtyValid =
    quantity.trim() !== '' &&
    Number.isFinite(parsedQty) &&
    (type === 'ajuste' ? parsedQty >= 0 : parsedQty > 0);

  const projectedStock = useMemo(() => {
    if (!selectedProduct || !isQtyValid) return null;
    if (type === 'entrada') return Number((selectedProduct.quantity + parsedQty).toFixed(3));
    if (type === 'saida') return Number((selectedProduct.quantity - parsedQty).toFixed(3));
    return Number(parsedQty.toFixed(3));
  }, [selectedProduct, isQtyValid, type, parsedQty]);

  const exceedsStock =
    type === 'saida' &&
    selectedProduct !== null &&
    isQtyValid &&
    parsedQty > selectedProduct.quantity;

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};
    if (!selectedProduct) {
      nextErrors.productId = 'Selecione um produto cadastrado.';
    }
    if (!isQtyValid) {
      nextErrors.quantity =
        type === 'ajuste'
          ? 'Informe a nova quantidade em estoque (0 ou maior).'
          : 'Informe uma quantidade válida maior que zero.';
    } else if (type === 'saida' && selectedProduct && parsedQty > selectedProduct.quantity) {
      nextErrors.quantity = `Saída não pode exceder o saldo disponível (${formatNumber(
        selectedProduct.quantity
      )} ${selectedProduct.unit}).`;
    }
    if (!date) {
      nextErrors.date = 'Informe a data e hora da movimentação.';
    }
    if (!reason.trim()) {
      nextErrors.reason = 'Informe o motivo da movimentação.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate() || !selectedProduct || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.movements.create({
        productId: selectedProduct.id,
        type,
        quantity: type === 'ajuste' ? undefined : parsedQty,
        newQuantity: type === 'ajuste' ? parsedQty : undefined,
        occurredAt: new Date(date).toISOString(),
        reason: reason.trim(),
      });

      const actionLabel =
        type === 'entrada' ? 'Entrada' : type === 'saida' ? 'Saída' : 'Ajuste';
      setQuantity(type === 'ajuste' ? String(parsedQty) : '1');
      setReason('');
      setDate(toLocalDateTimeInputValue());
      onMovementCreated(`${actionLabel} registrada em "${selectedProduct.name}".`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao registrar movimentação.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingData && products.length === 0) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-slate-200 rounded w-64 animate-pulse" />
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Movimentações de Estoque
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Registre entradas, saídas ou ajustes de inventário com transação atômica e auditoria.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-base font-semibold text-slate-900">Nenhum produto cadastrado</p>
          <p className="text-sm text-slate-500 mt-1">
            Cadastre ao menos um produto antes de registrar movimentações.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="xl:col-span-3 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            {submitError && (
              <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {submitError}
              </div>
            )}

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-2">
                Tipo de movimentação <span className="text-red-600">*</span>
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setType('entrada');
                    setErrors((p) => ({ ...p, quantity: undefined }));
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors ${
                    type === 'entrada'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Entrada
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType('saida');
                    setErrors((p) => ({ ...p, quantity: undefined }));
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors ${
                    type === 'saida'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Saída
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType('ajuste');
                    if (selectedProduct) {
                      setQuantity(String(selectedProduct.quantity).replace('.', ','));
                    }
                    setErrors((p) => ({ ...p, quantity: undefined }));
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors ${
                    type === 'ajuste'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Ajuste
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="mov-product" className="block text-sm font-medium text-slate-700 mb-1.5">
                Produto <span className="text-red-600">*</span>
              </label>
              <select
                id="mov-product"
                value={productId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setProductId(nextId);
                  if (type === 'ajuste') {
                    const p = products.find((item) => item.id === nextId);
                    if (p) setQuantity(String(p.quantity).replace('.', ','));
                  }
                  setErrors((prev) => ({ ...prev, productId: undefined, quantity: undefined }));
                }}
                className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.productId ? 'border-red-400' : 'border-slate-200'
                }`}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} ({formatNumber(p.quantity)} {p.unit})
                  </option>
                ))}
              </select>
              {errors.productId && <p className="mt-1 text-xs text-red-600">{errors.productId}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="mov-qty" className="block text-sm font-medium text-slate-700 mb-1.5">
                  {type === 'ajuste'
                    ? `Nova quantidade contada (${selectedProduct?.unit ?? 'un'})`
                    : `Quantidade (${selectedProduct?.unit ?? 'un'})`}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="mov-qty"
                  type="text"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setErrors((prev) => ({ ...prev, quantity: undefined }));
                  }}
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    errors.quantity || exceedsStock ? 'border-red-400' : 'border-slate-200'
                  }`}
                />
                {errors.quantity ? (
                  <p className="mt-1 text-xs text-red-600">{errors.quantity}</p>
                ) : exceedsStock && selectedProduct ? (
                  <p className="mt-1 text-xs text-red-600">
                    Saída excede o saldo disponível ({formatNumber(selectedProduct.quantity)}{' '}
                    {selectedProduct.unit}).
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="mov-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Data e hora <span className="text-red-600">*</span>
                </label>
                <input
                  id="mov-date"
                  type="datetime-local"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    errors.date ? 'border-red-400' : 'border-slate-200'
                  }`}
                />
                {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="mov-reason" className="block text-sm font-medium text-slate-700 mb-1.5">
                Motivo da movimentação <span className="text-red-600">*</span>
              </label>
              <input
                id="mov-reason"
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setErrors((prev) => ({ ...prev, reason: undefined }));
                }}
                placeholder="Descreva o motivo (ex.: Compra NF 1420, Venda no balcão, Inventário)"
                className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.reason ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {errors.reason && <p className="mt-1 text-xs text-red-600">{errors.reason}</p>}

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {REASON_SUGGESTIONS[type].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setReason(suggestion);
                      setErrors((prev) => ({ ...prev, reason: undefined }));
                    }}
                    className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                      reason === suggestion
                        ? 'bg-blue-50 border-blue-200 text-blue-700 font-medium'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
              <button
                type="submit"
                disabled={exceedsStock || submitting}
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white rounded-lg transition-colors ${
                  exceedsStock || submitting
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {submitting
                  ? 'Registrando...'
                  : type === 'entrada'
                  ? 'Confirmar Entrada'
                  : type === 'saida'
                  ? 'Confirmar Saída'
                  : 'Confirmar Ajuste'}
              </button>
            </div>
          </form>

          {/* Right column: Projection + Recent log */}
          <div className="xl:col-span-2 space-y-6">
            {selectedProduct && (
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-slate-500">{selectedProduct.sku}</p>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                      {selectedProduct.name}
                    </h3>
                  </div>
                  <StockStatusLabel
                    status={getStockStatus(
                      selectedProduct.quantity,
                      selectedProduct.minStock,
                      nearMinPercent
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div className="p-3 rounded-lg bg-slate-50">
                    <span className="text-xs text-slate-500 block">Saldo anterior</span>
                    <span className="mt-1 block text-lg font-semibold font-mono tabular-nums text-slate-900">
                      {formatNumber(selectedProduct.quantity)} {selectedProduct.unit}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50">
                    <span className="text-xs text-slate-500 block">Saldo posterior</span>
                    <span
                      className={`mt-1 block text-lg font-semibold font-mono tabular-nums ${
                        projectedStock === null
                          ? 'text-slate-400'
                          : projectedStock < 0
                          ? 'text-red-600'
                          : projectedStock < selectedProduct.minStock
                          ? 'text-amber-700'
                          : 'text-blue-700'
                      }`}
                    >
                      {projectedStock !== null
                        ? `${formatNumber(projectedStock)} ${selectedProduct.unit}`
                        : '—'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>
                    Estoque mínimo:{' '}
                    <strong className="font-mono tabular-nums text-slate-700">
                      {formatNumber(selectedProduct.minStock)} {selectedProduct.unit}
                    </strong>
                  </span>
                  <span>
                    Valor unitário:{' '}
                    <strong className="font-mono tabular-nums text-slate-700">
                      {formatCurrency(
                        type === 'saida'
                          ? selectedProduct.salePrice
                          : selectedProduct.costPrice
                      )}
                    </strong>
                  </span>
                </div>
              </section>
            )}

            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">Registros recentes</h3>
              </div>

              {recentMovements.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">Nenhuma movimentação registrada.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentMovements.map((mov) => (
                    <li key={mov.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {mov.productName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {mov.reason} · {mov.userName} · {formatDateTime(mov.occurredAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <MovementTypeLabel type={mov.type} />
                        <p
                          className={`text-xs font-mono tabular-nums font-semibold mt-0.5 ${
                            mov.type === 'entrada'
                              ? 'text-emerald-700'
                              : mov.type === 'saida'
                              ? 'text-blue-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatNumber(mov.previousQuantity)} → {formatNumber(mov.newQuantity)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
