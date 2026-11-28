export type PageId =
  | 'dashboard'
  | 'products'
  | 'movements'
  | 'low-stock'
  | 'suppliers'
  | 'reports'
  | 'history'
  | 'settings';

export type MovementType = 'entrada' | 'saida' | 'ajuste';
export type ProductUnit = 'un' | 'kg' | 'g' | 'L' | 'ml' | 'cx' | 'pct' | 'm' | 'par';
export type ReplenishmentStatus = 'pendente' | 'solicitado' | 'recebido';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'manager' | 'operator';
}

export interface CompanyProfile {
  id: string;
  name: string;
  cnpj: string;
  segment: string;
  phone: string;
  nearMinPercent: number;
  planTier: string;
  subscriptionStatus: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  productCount: number;
  createdAt: string;
}

export interface Supplier {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  email: string;
  notes: string;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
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
  supplierName: string | null;
  replenishmentStatus: ReplenishmentStatus;
  replenishmentUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string | null;
  productName: string;
  productSku: string;
  productUnit: string;
  type: MovementType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  unitCost: number;
  unitPrice: number;
  userId: string | null;
  userName: string;
  reason: string;
  occurredAt: string;
  createdAt: string;
}

export interface LowStockItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  salePrice: number;
  supplierId: string | null;
  supplierName: string | null;
  replenishmentStatus: ReplenishmentStatus;
  replenishmentUpdatedAt: string | null;
  level: 'out' | 'low' | 'near';
  deficit: number;
  suggestedQty: number;
  estimatedCost: number;
}

export interface DashboardData {
  metrics: {
    totalProducts: number;
    totalUnits: number;
    totalCostValue: number;
    totalSaleValue: number;
    productsWithCost: number;
    lowStockCount: number;
    outOfStockCount: number;
    nearMinCount: number;
    supplierCount: number;
    stockHealthPercent: number;
    potentialMarginPercent: number;
    movements30d: number;
    entriesUnits30d: number;
    exitsUnits30d: number;
    exitsRevenue30d: number;
  };
  movementSeries: {
    date: string;
    label: string;
    entries: number;
    exits: number;
  }[];
  categoryBreakdown: {
    name: string;
    skuCount: number;
    units: number;
    costValue: number;
    saleValue: number;
  }[];
  lowStockPreview: {
    id: string;
    name: string;
    sku: string;
    unit: string;
    quantity: number;
    minStock: number;
    replenishmentStatus: string;
  }[];
  recentMovements: {
    id: string;
    productId: string | null;
    productName: string;
    productSku: string;
    productUnit: string;
    type: MovementType;
    quantity: number;
    previousQuantity: number;
    newQuantity: number;
    userName: string;
    reason: string;
    occurredAt: string;
  }[];
  recentEntries: {
    id: string;
    productName: string;
    productSku: string;
    productUnit: string;
    quantity: number;
    userName: string;
    reason: string;
    occurredAt: string;
  }[];
  recentExits: {
    id: string;
    productName: string;
    productSku: string;
    productUnit: string;
    quantity: number;
    userName: string;
    reason: string;
    occurredAt: string;
  }[];
}

export interface MovementPrefill {
  productId: string;
  type: MovementType;
  quantity?: number;
  reason?: string;
}

export type ReportType =
  | 'current-stock'
  | 'low-stock'
  | 'out-of-stock'
  | 'movements-history'
  | 'movements-by-period'
  | 'products-by-category';

export interface ReportPayload {
  type: ReportType;
  title: string;
  headers: string[];
  rows: (string | number)[][];
  totalRows: number;
  generatedAt: string;
}
