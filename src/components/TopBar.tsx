import { ArrowLeftRight, Menu, Plus } from 'lucide-react';
import { PageId } from '../types/inventory';

interface TopBarProps {
  currentPage: PageId;
  onOpenMobileMenu: () => void;
  onNewProduct: () => void;
  onNewMovement: () => void;
}

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  products: 'Produtos',
  movements: 'Movimentações',
  'low-stock': 'Estoque Baixo',
  suppliers: 'Fornecedores',
  reports: 'Relatórios',
  history: 'Histórico',
  settings: 'Configurações',
};

export function TopBar({
  currentPage,
  onOpenMobileMenu,
  onNewProduct,
  onNewMovement,
}: TopBarProps) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu de navegação"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-medium text-slate-400 whitespace-nowrap hidden sm:inline">
            StockFlow
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 truncate whitespace-nowrap text-base sm:text-sm">
            {PAGE_TITLES[currentPage]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {currentPage !== 'movements' && (
          <button
            type="button"
            onClick={onNewMovement}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <ArrowLeftRight className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Nova Movimentação</span>
            <span className="sm:hidden">Movimentar</span>
          </button>
        )}

        <button
          type="button"
          onClick={onNewProduct}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Novo Produto</span>
        </button>
      </div>
    </header>
  );
}
