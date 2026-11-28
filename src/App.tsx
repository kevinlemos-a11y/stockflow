import { useCallback, useEffect, useState } from 'react';
import { ConfirmModal } from './components/ConfirmModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductModal } from './components/ProductModal';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { LowStockPage } from './pages/LowStockPage';
import { MovementsPage } from './pages/MovementsPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { api } from './services/api';
import {
  CategoryItem,
  MovementPrefill,
  PageId,
  Product,
  ProductUnit,
  Supplier,
} from './types/inventory';

function StockFlowWorkspace() {
  const { loading: authLoading, user, company, logout } = useAuth();

  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const [movementPrefill, setMovementPrefill] = useState<MovementPrefill | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerRefresh = useCallback((message?: string) => {
    setRefreshKey((k) => k + 1);
    if (message) setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!user || !company) return;
    let cancelled = false;

    Promise.all([
      api.company.categories(),
      api.suppliers.list(),
      api.dashboard.get(),
    ])
      .then(([catRes, supRes, dashRes]) => {
        if (cancelled) return;
        setCategories(catRes.items);
        setSuppliers(supRes.items);
        setLowStockCount(dashRes.metrics.lowStockCount + dashRes.metrics.outOfStockCount);
      })
      .catch(() => {
        // Individual page error states handle transient failures
      });

    return () => {
      cancelled = true;
    };
  }, [user, company, refreshKey]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleOpenCreateProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (data: {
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
  }) => {
    if (editingProduct) {
      await api.products.update(editingProduct.id, data);
      setProductModalOpen(false);
      setEditingProduct(null);
      triggerRefresh(`Produto "${data.name}" atualizado.`);
    } else {
      await api.products.create(data);
      setProductModalOpen(false);
      triggerRefresh(`Produto "${data.name}" cadastrado com sucesso.`);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete) return;
    const target = productToDelete;
    await api.products.delete(target.id);
    setProductToDelete(null);
    triggerRefresh(`Produto "${target.name}" excluído.`);
  };

  const handleStartMovementWithPrefill = useCallback((prefill: MovementPrefill) => {
    setMovementPrefill(prefill);
    setCurrentPage('movements');
  }, []);

  const handleClearPrefill = useCallback(() => {
    setMovementPrefill(null);
  }, []);

  const handleConfirmLogout = async () => {
    setLogoutConfirmOpen(false);
    await logout();
    setCurrentPage('dashboard');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Carregando sessão segura...</p>
        </div>
      </div>
    );
  }

  if (!user || !company) {
    return <AuthPage />;
  }

  const categoryNames = categories.map((c) => c.name);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        lowStockCount={lowStockCount}
        companyName={company.name}
        userName={user.name}
        userEmail={user.email}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={() => setLogoutConfirmOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          currentPage={currentPage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNewProduct={handleOpenCreateProduct}
          onNewMovement={() => setCurrentPage('movements')}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {currentPage === 'dashboard' && (
            <DashboardPage
              refreshKey={refreshKey}
              onNavigate={setCurrentPage}
              onStartRestock={handleStartMovementWithPrefill}
            />
          )}

          {currentPage === 'products' && (
            <ProductsPage
              refreshKey={refreshKey}
              nearMinPercent={company.nearMinPercent}
              categories={categoryNames}
              suppliers={suppliers}
              onCreateProduct={handleOpenCreateProduct}
              onEditProduct={handleOpenEditProduct}
              onViewProduct={setDetailProductId}
              onDeleteProduct={setProductToDelete}
              onQuickMovement={handleStartMovementWithPrefill}
            />
          )}

          {currentPage === 'movements' && (
            <MovementsPage
              refreshKey={refreshKey}
              nearMinPercent={company.nearMinPercent}
              prefill={movementPrefill}
              onClearPrefill={handleClearPrefill}
              onMovementCreated={(msg) => triggerRefresh(msg)}
            />
          )}

          {currentPage === 'low-stock' && (
            <LowStockPage
              refreshKey={refreshKey}
              onReplenishmentUpdated={(msg) => triggerRefresh(msg)}
            />
          )}

          {currentPage === 'suppliers' && (
            <SuppliersPage
              refreshKey={refreshKey}
              onSuppliersChanged={(msg) => triggerRefresh(msg)}
            />
          )}

          {currentPage === 'reports' && (
            <ReportsPage
              refreshKey={refreshKey}
              onExported={(msg) => setToastMessage(msg)}
            />
          )}

          {currentPage === 'history' && (
            <HistoryPage refreshKey={refreshKey} onNavigate={setCurrentPage} />
          )}

          {currentPage === 'settings' && (
            <SettingsPage
              categories={categories}
              onDataUpdated={(msg) => triggerRefresh(msg)}
            />
          )}
        </main>
      </div>

      <ProductModal
        open={productModalOpen}
        editingProduct={editingProduct}
        categories={categoryNames}
        suppliers={suppliers}
        onSave={handleSaveProduct}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
      />

      <ProductDetailModal
        productId={detailProductId}
        nearMinPercent={company.nearMinPercent}
        onClose={() => setDetailProductId(null)}
        onEdit={handleOpenEditProduct}
        onMove={handleStartMovementWithPrefill}
      />

      <ConfirmModal
        open={productToDelete !== null}
        title="Excluir produto"
        description={
          productToDelete
            ? `Tem certeza que deseja excluir "${productToDelete.name}" (SKU ${productToDelete.sku})? O histórico de movimentações anteriores será preservado para auditoria.`
            : ''
        }
        confirmLabel="Excluir Produto"
        tone="danger"
        onConfirm={() => void handleConfirmDeleteProduct()}
        onCancel={() => setProductToDelete(null)}
      />

      <ConfirmModal
        open={logoutConfirmOpen}
        title="Encerrar sessão"
        description="Deseja sair da conta atual? Sua sessão será revogada com segurança no servidor."
        confirmLabel="Sair da Conta"
        tone="primary"
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setLogoutConfirmOpen(false)}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StockFlowWorkspace />
    </AuthProvider>
  );
}
