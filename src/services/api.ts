import {
  CategoryItem,
  CompanyProfile,
  DashboardData,
  LowStockItem,
  MovementType,
  Product,
  ProductUnit,
  ReplenishmentStatus,
  ReportPayload,
  ReportType,
  StockMovement,
  Supplier,
  UserProfile,
} from '../types/inventory';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'StockFlow');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let message = 'Erro ao processar a solicitação.';
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) message = payload.error;
    } catch {
      // Fallback generic message
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export async function downloadAuthenticatedFile(path: string, fallbackFilename: string): Promise<void> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'StockFlow');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    throw new ApiError(response.status, 'Não foi possível exportar o arquivo.');
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? fallbackFilename;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  auth: {
    me: () => request<{ user: UserProfile; company: CompanyProfile }>('/api/auth/me'),
    login: (payload: { email: string; password: string }) =>
      request<{ token: string; user: UserProfile; company: CompanyProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    register: (payload: {
      companyName: string;
      cnpj?: string;
      segment?: string;
      phone?: string;
      userName: string;
      email: string;
      password: string;
      seedSampleData?: boolean;
    }) =>
      request<{ token: string; user: UserProfile; company: CompanyProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
    forgotPassword: (email: string) =>
      request<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
      request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    changePassword: (payload: { currentPassword: string; newPassword: string }) =>
      request<{ ok: boolean; message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  dashboard: {
    get: () => request<DashboardData>('/api/dashboard'),
  },

  products: {
    list: (params: {
      search?: string;
      category?: string;
      supplierId?: string;
      status?: string;
      sort?: string;
      page?: number;
      pageSize?: number;
    }) => {
      const qs = new URLSearchParams();
      if (params.search) qs.set('search', params.search);
      if (params.category && params.category !== 'all') qs.set('category', params.category);
      if (params.supplierId && params.supplierId !== 'all') qs.set('supplierId', params.supplierId);
      if (params.status && params.status !== 'all') qs.set('status', params.status);
      if (params.sort) qs.set('sort', params.sort);
      if (params.page) qs.set('page', String(params.page));
      if (params.pageSize) qs.set('pageSize', String(params.pageSize));
      return request<{
        items: Product[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
      }>(`/api/products?${qs.toString()}`);
    },
    get: (id: string) =>
      request<{ product: Product; movements: StockMovement[] }>(`/api/products/${encodeURIComponent(id)}`),
    create: (payload: {
      name: string;
      sku: string;
      barcode?: string;
      category: string;
      description?: string;
      unit: ProductUnit;
      quantity: number;
      minStock: number;
      costPrice: number;
      salePrice: number;
      supplierId: string | null;
    }) =>
      request<{ product: Product }>('/api/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (
      id: string,
      payload: {
        name: string;
        sku: string;
        barcode?: string;
        category: string;
        description?: string;
        unit: ProductUnit;
        quantity: number;
        minStock: number;
        costPrice: number;
        salePrice: number;
        supplierId: string | null;
      }
    ) =>
      request<{ product: Product }>(`/api/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  movements: {
    list: (params: {
      search?: string;
      type?: string;
      startDate?: string;
      endDate?: string;
      productId?: string;
      page?: number;
      pageSize?: number;
    }) => {
      const qs = new URLSearchParams();
      if (params.search) qs.set('search', params.search);
      if (params.type && params.type !== 'all') qs.set('type', params.type);
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      if (params.productId) qs.set('productId', params.productId);
      if (params.page) qs.set('page', String(params.page));
      if (params.pageSize) qs.set('pageSize', String(params.pageSize));
      return request<{
        items: StockMovement[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
        summary: {
          entriesUnits: number;
          exitsUnits: number;
          adjustmentsCount: number;
        };
      }>(`/api/movements?${qs.toString()}`);
    },
    create: (payload: {
      productId: string;
      type: MovementType;
      quantity?: number;
      newQuantity?: number;
      occurredAt: string;
      reason: string;
    }) =>
      request<{ movement: StockMovement; newQuantity: number }>('/api/movements', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  lowStock: {
    list: (params: { filter?: string; search?: string }) => {
      const qs = new URLSearchParams();
      if (params.filter) qs.set('filter', params.filter);
      if (params.search) qs.set('search', params.search);
      return request<{
        items: LowStockItem[];
        summary: {
          outOfStock: number;
          belowMin: number;
          nearMin: number;
          requestedCount: number;
          totalEstimatedCost: number;
        };
        nearPercent: number;
      }>(`/api/low-stock?${qs.toString()}`);
    },
    updateStatus: (
      productId: string,
      payload: { status: ReplenishmentStatus; receivedQuantity?: number }
    ) =>
      request<{ ok: boolean }>(`/api/low-stock/${encodeURIComponent(productId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    exportUrl: (format: 'csv' | 'xlsx', filter: string, search: string) => {
      const qs = new URLSearchParams({ format, filter, search });
      return `/api/low-stock/export?${qs.toString()}`;
    },
  },

  suppliers: {
    list: (search?: string) => {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      return request<{ items: Supplier[] }>(`/api/suppliers?${qs.toString()}`);
    },
    get: (id: string) =>
      request<{
        supplier: Supplier;
        products: {
          id: string;
          name: string;
          sku: string;
          category: string;
          unit: string;
          quantity: number;
          minStock: number;
          costPrice: number;
          salePrice: number;
        }[];
      }>(`/api/suppliers/${encodeURIComponent(id)}`),
    create: (payload: {
      companyName: string;
      contactName: string;
      phone: string;
      whatsapp: string;
      email: string;
      notes: string;
    }) =>
      request<{ supplier: Supplier }>('/api/suppliers', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (
      id: string,
      payload: {
        companyName: string;
        contactName: string;
        phone: string;
        whatsapp: string;
        email: string;
        notes: string;
      }
    ) =>
      request<{ supplier: Supplier }>(`/api/suppliers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/suppliers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  reports: {
    get: (type: ReportType, params?: { startDate?: string; endDate?: string }) => {
      const qs = new URLSearchParams();
      if (params?.startDate) qs.set('startDate', params.startDate);
      if (params?.endDate) qs.set('endDate', params.endDate);
      return request<ReportPayload>(`/api/reports/${type}?${qs.toString()}`);
    },
    exportUrl: (
      type: ReportType,
      format: 'csv' | 'xlsx',
      params?: { startDate?: string; endDate?: string }
    ) => {
      const qs = new URLSearchParams({ format });
      if (params?.startDate) qs.set('startDate', params.startDate);
      if (params?.endDate) qs.set('endDate', params.endDate);
      return `/api/reports/${type}/export?${qs.toString()}`;
    },
  },

  company: {
    categories: () => request<{ items: CategoryItem[] }>('/api/company/categories'),
    createCategory: (name: string) =>
      request<{ category: CategoryItem }>('/api/company/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    deleteCategory: (id: string) =>
      request<{ ok: boolean }>(`/api/company/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    updateSettings: (payload: {
      name: string;
      cnpj: string;
      segment: string;
      phone: string;
      nearMinPercent: number;
    }) =>
      request<{ company: CompanyProfile }>('/api/company/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },
};
