import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Product, ProductUnit, Supplier } from '../types/inventory';
import { formatCurrency } from '../utils/formatters';

interface ProductModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: string[];
  suppliers: Supplier[];
  onSave: (data: {
    name: string;
    sku: string;
    barcode: string;
    category: string;
    description: string;
    unit: ProductUnit;
    quantity: number;
    minStock: number;
    costPrice: number;
    salePrice: number;
    supplierId: string | null;
  }) => Promise<void>;
  onClose: () => void;
}

const UNITS: { value: ProductUnit; label: string }[] = [
  { value: 'un', label: 'Unidade (un)' },
  { value: 'pct', label: 'Pacote (pct)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'kg', label: 'Quilograma (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'L', label: 'Litro (L)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'm', label: 'Metro (m)' },
  { value: 'par', label: 'Par (par)' },
];

interface FormState {
  name: string;
  sku: string;
  barcode: string;
  category: string;
  description: string;
  unit: ProductUnit;
  quantity: string;
  minStock: string;
  costPrice: string;
  salePrice: string;
  supplierId: string;
}

type FieldErrors = Partial<Record<keyof FormState, string>>;

function parseNumberInput(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') return NaN;
  return Number(normalized);
}

export function ProductModal({
  open,
  editingProduct,
  categories,
  suppliers,
  onSave,
  onClose,
}: ProductModalProps) {
  const [values, setValues] = useState<FormState>({
    name: '',
    sku: '',
    barcode: '',
    category: '',
    description: '',
    unit: 'un',
    quantity: '0',
    minStock: '5',
    costPrice: '0,00',
    salePrice: '0,00',
    supplierId: '',
  });
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      const hasKnownCat = categories.includes(editingProduct.category);
      setValues({
        name: editingProduct.name,
        sku: editingProduct.sku,
        barcode: editingProduct.barcode,
        category: editingProduct.category,
        description: editingProduct.description,
        unit: editingProduct.unit,
        quantity: String(editingProduct.quantity).replace('.', ','),
        minStock: String(editingProduct.minStock).replace('.', ','),
        costPrice: editingProduct.costPrice.toFixed(2).replace('.', ','),
        salePrice: editingProduct.salePrice.toFixed(2).replace('.', ','),
        supplierId: editingProduct.supplierId ?? '',
      });
      setCustomCategoryMode(!hasKnownCat);
    } else {
      setValues({
        name: '',
        sku: '',
        barcode: '',
        category: categories[0] ?? 'Geral',
        description: '',
        unit: 'un',
        quantity: '0',
        minStock: '5',
        costPrice: '',
        salePrice: '',
        supplierId: '',
      });
      setCustomCategoryMode(categories.length === 0);
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(false);
  }, [open, editingProduct, categories]);

  const marginSummary = useMemo(() => {
    const cost = parseNumberInput(values.costPrice);
    const sale = parseNumberInput(values.salePrice);
    if (Number.isNaN(cost) || Number.isNaN(sale) || cost < 0 || sale < 0) {
      return null;
    }
    const profit = sale - cost;
    const marginPercent = sale > 0 ? (profit / sale) * 100 : 0;
    return { profit, marginPercent };
  }, [values.costPrice, values.salePrice]);

  if (!open) return null;

  const updateField = <K extends keyof FormState>(field: K, val: FormState[K]) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError(null);
  };

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};

    if (!values.name.trim() || values.name.trim().length < 2) {
      nextErrors.name = 'Informe o nome do produto (mínimo 2 caracteres).';
    }
    if (!values.sku.trim()) {
      nextErrors.sku = 'Informe o código SKU.';
    }
    if (!values.category.trim()) {
      nextErrors.category = 'Selecione ou informe uma categoria.';
    }

    const qty = parseNumberInput(values.quantity);
    if (values.quantity.trim() === '' || Number.isNaN(qty) || qty < 0) {
      nextErrors.quantity = 'Informe uma quantidade válida (0 ou maior).';
    }

    const min = parseNumberInput(values.minStock);
    if (values.minStock.trim() === '' || Number.isNaN(min) || min < 0) {
      nextErrors.minStock = 'Informe um estoque mínimo válido (0 ou maior).';
    }

    const cost = values.costPrice.trim() === '' ? 0 : parseNumberInput(values.costPrice);
    if (Number.isNaN(cost) || cost < 0) {
      nextErrors.costPrice = 'Informe um custo unitário válido.';
    }

    const sale = values.salePrice.trim() === '' ? 0 : parseNumberInput(values.salePrice);
    if (Number.isNaN(sale) || sale < 0) {
      nextErrors.salePrice = 'Informe um preço de venda válido.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    const cost = values.costPrice.trim() === '' ? 0 : parseNumberInput(values.costPrice);
    const sale = values.salePrice.trim() === '' ? 0 : parseNumberInput(values.salePrice);

    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSave({
        name: values.name.trim(),
        sku: values.sku.trim().toUpperCase(),
        barcode: values.barcode.trim(),
        category: values.category.trim(),
        description: values.description.trim(),
        unit: values.unit,
        quantity: Number(parseNumberInput(values.quantity).toFixed(3)),
        minStock: Number(parseNumberInput(values.minStock).toFixed(3)),
        costPrice: Number(cost.toFixed(2)),
        salePrice: Number(sale.toFixed(2)),
        supplierId: values.supplierId || null,
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={submitting ? undefined : onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl z-10 max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="product-modal-title" className="text-lg font-semibold text-slate-900">
              {editingProduct ? 'Editar Produto' : 'Cadastrar Novo Produto'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dados isolados por empresa. Códigos SKU e de barras não podem se repetir.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-4">
          {submitError && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {submitError}
            </div>
          )}

          {/* Name */}
          <div>
            <label htmlFor="prod-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nome do produto <span className="text-red-600">*</span>
            </label>
            <input
              id="prod-name"
              type="text"
              value={values.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Ex.: Café Torrado e Moído 500g"
              className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                errors.name ? 'border-red-400' : 'border-slate-200'
              }`}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          {/* SKU, Barcode, Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prod-sku" className="block text-sm font-medium text-slate-700 mb-1.5">
                Código SKU <span className="text-red-600">*</span>
              </label>
              <input
                id="prod-sku"
                type="text"
                value={values.sku}
                onChange={(e) => updateField('sku', e.target.value.toUpperCase())}
                placeholder="Ex.: MER-001"
                className={`w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.sku ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {errors.sku && <p className="mt-1 text-xs text-red-600">{errors.sku}</p>}
            </div>

            <div>
              <label htmlFor="prod-barcode" className="block text-sm font-medium text-slate-700 mb-1.5">
                Código de barras
              </label>
              <input
                id="prod-barcode"
                type="text"
                value={values.barcode}
                onChange={(e) => updateField('barcode', e.target.value)}
                placeholder="Opcional (EAN-13)"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="prod-unit" className="block text-sm font-medium text-slate-700 mb-1.5">
                Unidade de medida <span className="text-red-600">*</span>
              </label>
              <select
                id="prod-unit"
                value={values.unit}
                onChange={(e) => updateField('unit', e.target.value as ProductUnit)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category & Supplier */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="prod-category" className="block text-sm font-medium text-slate-700">
                  Categoria <span className="text-red-600">*</span>
                </label>
                {categories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextMode = !customCategoryMode;
                      setCustomCategoryMode(nextMode);
                      updateField('category', nextMode ? '' : categories[0] ?? '');
                    }}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    {customCategoryMode ? 'Usar lista' : 'Nova categoria'}
                  </button>
                )}
              </div>
              {customCategoryMode ? (
                <input
                  id="prod-category"
                  type="text"
                  value={values.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  placeholder="Digite o nome da categoria"
                  className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    errors.category ? 'border-red-400' : 'border-slate-200'
                  }`}
                />
              ) : (
                <select
                  id="prod-category"
                  value={values.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    errors.category ? 'border-red-400' : 'border-slate-200'
                  }`}
                >
                  <option value="">Selecione...</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
              {errors.category && <p className="mt-1 text-xs text-red-600">{errors.category}</p>}
            </div>

            <div>
              <label htmlFor="prod-supplier" className="block text-sm font-medium text-slate-700 mb-1.5">
                Fornecedor principal
              </label>
              <select
                id="prod-supplier"
                value={values.supplierId}
                onChange={(e) => updateField('supplierId', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Sem fornecedor vinculado</option>
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.companyName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quantity, Min Stock, Cost, Sale */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="prod-qty" className="block text-sm font-medium text-slate-700 mb-1.5">
                Qtd. atual <span className="text-red-600">*</span>
              </label>
              <input
                id="prod-qty"
                type="text"
                inputMode="decimal"
                value={values.quantity}
                onChange={(e) => updateField('quantity', e.target.value)}
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.quantity ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {errors.quantity && <p className="mt-1 text-xs text-red-600">{errors.quantity}</p>}
            </div>

            <div>
              <label htmlFor="prod-min" className="block text-sm font-medium text-slate-700 mb-1.5">
                Estoque mín. <span className="text-red-600">*</span>
              </label>
              <input
                id="prod-min"
                type="text"
                inputMode="decimal"
                value={values.minStock}
                onChange={(e) => updateField('minStock', e.target.value)}
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.minStock ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {errors.minStock && <p className="mt-1 text-xs text-red-600">{errors.minStock}</p>}
            </div>

            <div>
              <label htmlFor="prod-cost" className="block text-sm font-medium text-slate-700 mb-1.5">
                Custo unit. (R$)
              </label>
              <input
                id="prod-cost"
                type="text"
                inputMode="decimal"
                value={values.costPrice}
                onChange={(e) => updateField('costPrice', e.target.value)}
                placeholder="0,00"
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.costPrice ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {errors.costPrice && <p className="mt-1 text-xs text-red-600">{errors.costPrice}</p>}
            </div>

            <div>
              <label htmlFor="prod-sale" className="block text-sm font-medium text-slate-700 mb-1.5">
                Preço venda (R$)
              </label>
              <input
                id="prod-sale"
                type="text"
                inputMode="decimal"
                value={values.salePrice}
                onChange={(e) => updateField('salePrice', e.target.value)}
                placeholder="0,00"
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  errors.salePrice ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {errors.salePrice && <p className="mt-1 text-xs text-red-600">{errors.salePrice}</p>}
            </div>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="prod-desc" className="block text-sm font-medium text-slate-700 mb-1.5">
              Descrição / Especificações
            </label>
            <textarea
              id="prod-desc"
              rows={2}
              value={values.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Informações adicionais, marca, embalagem ou localização na prateleira..."
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {marginSummary && (
            <div className="px-4 py-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Lucro unitário estimado:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    marginSummary.profit < 0 ? 'text-red-600' : 'text-slate-900'
                  }`}
                >
                  {formatCurrency(marginSummary.profit)}
                </strong>
              </span>
              <span className="text-slate-600">
                Margem sobre venda:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    marginSummary.marginPercent < 0 ? 'text-red-600' : 'text-blue-700'
                  }`}
                >
                  {marginSummary.marginPercent.toFixed(1).replace('.', ',')}%
                </strong>
              </span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Salvando...'
                : editingProduct
                ? 'Salvar Alterações'
                : 'Cadastrar Produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
