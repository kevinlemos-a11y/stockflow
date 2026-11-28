import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { StockStatusLabel } from '../components/StatusLabel';
import { api } from '../services/api';
import { MovementPrefill, Product, Supplier } from '../types/inventory';
import { formatCurrency, formatNumber, getStockStatus } from '../utils/formatters';

interface ProductsPageProps {
  refreshKey: number;
  nearMinPercent: number;
  categories: string[];
  suppliers: Supplier[];
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onViewProduct: (productId: string) => void;
  onDeleteProduct: (product: Product) => void;
  onQuickMovement: (prefill: MovementPrefill) => void;
}

export function ProductsPage({
  refreshKey,
  nearMinPercent,
  categories,
  suppliers,
  onCreateProduct,
  onEditProduct,
  onViewProduct,
  onDeleteProduct,
  onQuickMovement,
}: ProductsPageProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [supplierId, setSupplierId] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('name_asc');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.products.list({
        search: debouncedSearch,
        category,
        supplierId,
        status,
        sort,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      if (res.page !== page) setPage(res.page);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar produtos.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, supplierId, status, sort, page]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts, refreshKey]);

  const hasFilters =
    search.trim() !== '' || category !== 'all' || supplierId !== 'all' || status !== 'all';

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('all');
    setSupplierId('all');
    setStatus('all');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Gestão de Produtos
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Catálogo com SKU único, código de barras, unidade de medida, fornecedor e paginação.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateProduct}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          Cadastrar Produto
        </button>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar nome, SKU, código de barras..."
              aria-label="Pesquisar produtos"
              className="w-full pl-10 pr-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar por categoria"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Todas categorias</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={supplierId}
            onChange={(e) => {
              setSupplierId(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar por fornecedor"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Todos fornecedores</option>
            {suppliers.map((sup) => (
              <option key={sup.id} value={sup.id}>
                {sup.companyName}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Ordenar produtos"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="name_asc">Nome (A–Z)</option>
            <option value="name_desc">Nome (Z–A)</option>
            <option value="qty_asc">Menor estoque</option>
            <option value="qty_desc">Maior estoque</option>
            <option value="price_desc">Maior preço venda</option>
            <option value="newest">Mais recentes</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'low', label: 'Abaixo do mínimo' },
                { id: 'out', label: 'Sem estoque' },
                { id: 'near', label: 'Próximo do mínimo' },
                { id: 'normal', label: 'Normais' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatus(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  status === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {total} {total === 1 ? 'produto encontrado' : 'produtos encontrados'}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          {[1, 2, 3, 4, 5].map((r) => (
            <div key={r} className="h-10 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            {hasFilters ? 'Nenhum produto encontrado com esses filtros' : 'Nenhum produto cadastrado'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {hasFilters
              ? 'Tente outro termo de pesquisa ou limpe os filtros.'
              : 'Cadastre o primeiro produto da empresa para controlar estoque, custos e reposição.'}
          </p>
          <div className="mt-5">
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Limpar filtros
              </button>
            ) : (
              <button
                type="button"
                onClick={onCreateProduct}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                Cadastrar Primeiro Produto
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3.5 px-5">Produto</th>
                    <th className="py-3.5 px-4">SKU</th>
                    <th className="py-3.5 px-4 hidden xl:table-cell">Fornecedor</th>
                    <th className="py-3.5 px-4 text-right">Qtd.</th>
                    <th className="py-3.5 px-4 text-right">Mín.</th>
                    <th className="py-3.5 px-4 text-right">Custo</th>
                    <th className="py-3.5 px-4 text-right">Venda</th>
                    <th className="py-3.5 px-4">Situação</th>
                    <th className="py-3.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((product) => {
                    const st = getStockStatus(product.quantity, product.minStock, nearMinPercent);
                    return (
                      <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <button
                            type="button"
                            onClick={() => onViewProduct(product.id)}
                            className="font-medium text-slate-900 hover:text-blue-700 text-left"
                          >
                            {product.name}
                          </button>
                          <div className="text-xs text-slate-500 mt-0.5">{product.category}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {product.sku}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 hidden xl:table-cell max-w-[160px] truncate">
                          {product.supplierName ?? '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatNumber(product.quantity)} {product.unit}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatNumber(product.minStock)} {product.unit}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatCurrency(product.costPrice)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatCurrency(product.salePrice)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StockStatusLabel status={st} />
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onViewProduct(product.id)}
                              title="Detalhes do produto"
                              aria-label={`Ver detalhes de ${product.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onQuickMovement({
                                  productId: product.id,
                                  type: product.quantity < product.minStock ? 'entrada' : 'saida',
                                })
                              }
                              title="Movimentar estoque"
                              aria-label={`Movimentar ${product.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50"
                            >
                              <ArrowLeftRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              title="Editar produto"
                              aria-label={`Editar ${product.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(product)}
                              title="Excluir produto"
                              aria-label={`Excluir ${product.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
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

          {/* Mobile list */}
          <div className="md:hidden space-y-3">
            {items.map((product) => {
              const st = getStockStatus(product.quantity, product.minStock, nearMinPercent);
              return (
                <div
                  key={product.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onViewProduct(product.id)}
                        className="text-sm font-semibold text-slate-900 text-left"
                      >
                        {product.name}
                      </button>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span className="font-mono">{product.sku}</span> · {product.category}
                      </p>
                    </div>
                    <StockStatusLabel status={st} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Saldo</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatNumber(product.quantity)} {product.unit}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Custo</span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {formatCurrency(product.costPrice)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Venda</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(product.salePrice)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProduct(product.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                    >
                      Detalhes
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickMovement({
                          productId: product.id,
                          type: product.quantity < product.minStock ? 'entrada' : 'saida',
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg"
                    >
                      Movimentar
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditProduct(product)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(product)}
                      className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-lg"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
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
