import { useCallback, useEffect, useState } from 'react';
import {
  Mail,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { SupplierModal } from '../components/SupplierModal';
import { api } from '../services/api';
import { Supplier } from '../types/inventory';
import { formatCurrency, formatNumber } from '../utils/formatters';

interface SuppliersPageProps {
  refreshKey: number;
  onSuppliersChanged: (message: string) => void;
}

export function SuppliersPage({ refreshKey, onSuppliersChanged }: SuppliersPageProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierToDelete, setSupplierToDelete] = useState<Supplier | null>(null);

  const [detailSupplier, setDetailSupplier] = useState<Supplier | null>(null);
  const [linkedProducts, setLinkedProducts] = useState<
    {
      id: string;
      name: string;
      sku: string;
      category: string;
      unit: string;
      quantity: number;
      minStock: number;
      costPrice: number;
      salePrice: number;
    }[]
  >([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 220);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.suppliers.list(debouncedSearch);
      setSuppliers(res.items);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers, refreshKey]);

  const handleSave = async (data: {
    companyName: string;
    contactName: string;
    phone: string;
    whatsapp: string;
    email: string;
    notes: string;
  }) => {
    if (editingSupplier) {
      await api.suppliers.update(editingSupplier.id, data);
      setModalOpen(false);
      setEditingSupplier(null);
      onSuppliersChanged(`Fornecedor "${data.companyName}" atualizado.`);
    } else {
      await api.suppliers.create(data);
      setModalOpen(false);
      onSuppliersChanged(`Fornecedor "${data.companyName}" cadastrado.`);
    }
  };

  const handleDelete = async () => {
    if (!supplierToDelete) return;
    const target = supplierToDelete;
    await api.suppliers.delete(target.id);
    setSupplierToDelete(null);
    if (detailSupplier?.id === target.id) {
      setDetailSupplier(null);
    }
    onSuppliersChanged(`Fornecedor "${target.companyName}" excluído.`);
  };

  const openLinkedProducts = async (supplier: Supplier) => {
    setDetailSupplier(supplier);
    setLoadingDetail(true);
    try {
      const res = await api.suppliers.get(supplier.id);
      setLinkedProducts(res.products);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Fornecedores
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Gerencie parceiros comerciais, contatos de compra e consulte produtos vinculados.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingSupplier(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          Novo Fornecedor
        </button>
      </div>

      {/* Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar empresa, contato ou e-mail..."
            className="w-full pl-10 pr-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
          {suppliers.length} {suppliers.length === 1 ? 'fornecedor' : 'fornecedores'}
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : suppliers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            {search.trim() ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor cadastrado'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {search.trim()
              ? 'Tente outro termo de pesquisa.'
              : 'Cadastre seus fornecedores para vincular aos produtos e agilizar reposições.'}
          </p>
          {!search.trim() && (
            <button
              type="button"
              onClick={() => {
                setEditingSupplier(null);
                setModalOpen(true);
              }}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Cadastrar Primeiro Fornecedor
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {suppliers.map((sup) => (
            <article
              key={sup.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {sup.companyName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {sup.contactName ? `Contato: ${sup.contactName}` : 'Sem contato principal'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSupplier(sup);
                        setModalOpen(true);
                      }}
                      title="Editar fornecedor"
                      aria-label={`Editar ${sup.companyName}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSupplierToDelete(sup)}
                      title="Excluir fornecedor"
                      aria-label={`Excluir ${sup.companyName}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600">
                  {sup.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="font-mono">{sup.phone}</span>
                    </div>
                  )}
                  {sup.whatsapp && (
                    <div className="flex items-center gap-2">
                      <MessageCircle
                        className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-mono">{sup.whatsapp}</span>
                    </div>
                  )}
                  {sup.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{sup.email}</span>
                    </div>
                  )}
                </div>

                {sup.notes && (
                  <p className="text-xs text-slate-500 line-clamp-2 pt-1 border-t border-slate-100">
                    {sup.notes}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-mono tabular-nums">
                  <Package className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  {sup.productCount} {sup.productCount === 1 ? 'produto' : 'produtos'}
                </span>
                <button
                  type="button"
                  onClick={() => void openLinkedProducts(sup)}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  Consultar produtos
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Linked products modal */}
      {detailSupplier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setDetailSupplier(null)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl z-10 max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Produtos vinculados — {detailSupplier.companyName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Itens do catálogo associados a este fornecedor
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailSupplier(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {loadingDetail ? (
                <div className="h-32 bg-slate-100 rounded animate-pulse" />
              ) : linkedProducts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Nenhum produto vinculado a este fornecedor ainda. Associe-o no cadastro ou edição
                  do produto.
                </p>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-3">SKU</th>
                      <th className="py-2.5 px-3">Produto</th>
                      <th className="py-2.5 px-3 text-right">Saldo</th>
                      <th className="py-2.5 pl-3 text-right">Custo unit.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {linkedProducts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono text-slate-500">{p.sku}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{p.name}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {formatNumber(p.quantity)} {p.unit}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-900">
                          {formatCurrency(p.costPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <SupplierModal
        open={modalOpen}
        editingSupplier={editingSupplier}
        onSave={handleSave}
        onClose={() => {
          setModalOpen(false);
          setEditingSupplier(null);
        }}
      />

      <ConfirmModal
        open={supplierToDelete !== null}
        title="Excluir fornecedor"
        description={
          supplierToDelete
            ? `Tem certeza que deseja excluir "${supplierToDelete.companyName}"? Os produtos vinculados continuarão cadastrados sem fornecedor.`
            : ''
        }
        confirmLabel="Excluir Fornecedor"
        tone="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setSupplierToDelete(null)}
      />
    </div>
  );
}
