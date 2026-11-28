import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Truck,
  X,
} from 'lucide-react';
import { PageId } from '../types/inventory';

interface SidebarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  lowStockCount: number;
  companyName: string;
  userName: string;
  userEmail: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Produtos', icon: Package },
  { id: 'movements', label: 'Movimentações', icon: ArrowLeftRight },
  { id: 'low-stock', label: 'Estoque Baixo', icon: AlertTriangle },
  { id: 'suppliers', label: 'Fornecedores', icon: Truck },
  { id: 'reports', label: 'Relatórios', icon: FileSpreadsheet },
  { id: 'history', label: 'Histórico', icon: History },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function Sidebar({
  currentPage,
  onNavigate,
  lowStockCount,
  companyName,
  userName,
  userEmail,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const handleSelect = (page: PageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1E3B] text-slate-100 select-none">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Boxes className="w-4.5 h-4.5 text-white" aria-hidden="true" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            StockFlow
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Company Context */}
      <div className="px-4 py-3 border-b border-white/10">
        <p className="text-[11px] font-medium text-slate-400">Empresa ativa</p>
        <p className="text-sm font-semibold text-white truncate mt-0.5" title={companyName}>
          {companyName}
        </p>
      </div>

      {/* Navigation */}
      <nav aria-label="Navegação principal" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/8'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4.5 h-4.5 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>

              {item.id === 'low-stock' && lowStockCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                    isActive ? 'text-blue-100' : 'text-amber-300'
                  }`}
                >
                  {lowStockCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account footer & logout */}
      <div className="p-4 border-t border-white/10 shrink-0 space-y-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">{userName}</p>
          <p className="text-[11px] text-slate-400 truncate">{userEmail}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <LogOut className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="whitespace-nowrap">Encerrar sessão</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 min-h-screen sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
