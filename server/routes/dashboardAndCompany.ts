import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { db, newId } from '../db.ts';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get('/', (req, res) => {
  const auth = req.auth!;

  const companyRow = db
    .prepare(`SELECT near_min_percent FROM companies WHERE id = ?`)
    .get(auth.companyId) as { near_min_percent: number } | undefined;
  const nearFactor = 1 + (companyRow?.near_min_percent ?? 25) / 100;

  const productMetrics = db
    .prepare(
      `SELECT
         COUNT(*) AS total_products,
         COALESCE(SUM(quantity), 0) AS total_units,
         COALESCE(SUM(quantity * cost_price), 0) AS total_cost_value,
         COALESCE(SUM(quantity * sale_price), 0) AS total_sale_value,
         SUM(CASE WHEN quantity <= 0 THEN 1 ELSE 0 END) AS out_of_stock_count,
         SUM(CASE WHEN quantity > 0 AND quantity < min_stock THEN 1 ELSE 0 END) AS low_stock_count,
         SUM(CASE WHEN quantity >= min_stock AND min_stock > 0 AND quantity <= min_stock * ? THEN 1 ELSE 0 END) AS near_min_count,
         SUM(CASE WHEN cost_price > 0 THEN 1 ELSE 0 END) AS products_with_cost
       FROM products
       WHERE company_id = ?`
    )
    .get(nearFactor, auth.companyId) as {
    total_products: number;
    total_units: number;
    total_cost_value: number;
    total_sale_value: number;
    out_of_stock_count: number;
    low_stock_count: number;
    near_min_count: number;
    products_with_cost: number;
  };

  const supplierCountRow = db
    .prepare(`SELECT COUNT(*) AS total FROM suppliers WHERE company_id = ?`)
    .get(auth.companyId) as { total: number };

  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const movementStats30d = db
    .prepare(
      `SELECT
         COUNT(*) AS movements_30d,
         COALESCE(SUM(CASE WHEN type = 'entrada' THEN quantity ELSE 0 END), 0) AS entries_units_30d,
         COALESCE(SUM(CASE WHEN type = 'saida' THEN quantity ELSE 0 END), 0) AS exits_units_30d,
         COALESCE(SUM(CASE WHEN type = 'saida' THEN quantity * unit_price ELSE 0 END), 0) AS exits_revenue_30d
       FROM movements
       WHERE company_id = ? AND occurred_at >= ?`
    )
    .get(auth.companyId, since30d) as {
    movements_30d: number;
    entries_units_30d: number;
    exits_units_30d: number;
    exits_revenue_30d: number;
  };

  const recentMovements = db
    .prepare(
      `SELECT id, product_id, product_name, product_sku, product_unit, type,
              quantity, previous_quantity, new_quantity, user_name, reason, occurred_at
       FROM movements
       WHERE company_id = ?
       ORDER BY occurred_at DESC, created_at DESC
       LIMIT 8`
    )
    .all(auth.companyId) as unknown as Array<{
    id: string;
    product_id: string | null;
    product_name: string;
    product_sku: string;
    product_unit: string;
    type: 'entrada' | 'saida' | 'ajuste';
    quantity: number;
    previous_quantity: number;
    new_quantity: number;
    user_name: string;
    reason: string;
    occurred_at: string;
  }>;

  const recentEntries = db
    .prepare(
      `SELECT id, product_name, product_sku, product_unit, quantity, user_name, reason, occurred_at
       FROM movements
       WHERE company_id = ? AND type = 'entrada'
       ORDER BY occurred_at DESC, created_at DESC
       LIMIT 5`
    )
    .all(auth.companyId) as unknown as Array<{
    id: string;
    product_name: string;
    product_sku: string;
    product_unit: string;
    quantity: number;
    user_name: string;
    reason: string;
    occurred_at: string;
  }>;

  const recentExits = db
    .prepare(
      `SELECT id, product_name, product_sku, product_unit, quantity, user_name, reason, occurred_at
       FROM movements
       WHERE company_id = ? AND type = 'saida'
       ORDER BY occurred_at DESC, created_at DESC
       LIMIT 5`
    )
    .all(auth.companyId) as unknown as Array<{
    id: string;
    product_name: string;
    product_sku: string;
    product_unit: string;
    quantity: number;
    user_name: string;
    reason: string;
    occurred_at: string;
  }>;

  // 14-day daily chart series
  const days = 14;
  const chartStart = new Date();
  chartStart.setHours(0, 0, 0, 0);
  chartStart.setDate(chartStart.getDate() - (days - 1));

  const dailyRows = db
    .prepare(
      `SELECT substr(occurred_at, 1, 10) AS day,
              COALESCE(SUM(CASE WHEN type = 'entrada' THEN quantity ELSE 0 END), 0) AS entries,
              COALESCE(SUM(CASE WHEN type = 'saida' THEN quantity ELSE 0 END), 0) AS exits
       FROM movements
       WHERE company_id = ? AND occurred_at >= ?
       GROUP BY substr(occurred_at, 1, 10)`
    )
    .all(auth.companyId, chartStart.toISOString()) as unknown as Array<{
    day: string;
    entries: number;
    exits: number;
  }>;

  const dailyMap = new Map<string, { entries: number; exits: number }>();
  for (const r of dailyRows) {
    dailyMap.set(r.day, { entries: r.entries, exits: r.exits });
  }

  const movementSeries: { date: string; label: string; entries: number; exits: number }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(chartStart);
    d.setDate(chartStart.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(d);
    const val = dailyMap.get(key) ?? { entries: 0, exits: 0 };
    movementSeries.push({
      date: key,
      label,
      entries: Number(val.entries.toFixed(2)),
      exits: Number(val.exits.toFixed(2)),
    });
  }

  const categoryBreakdown = db
    .prepare(
      `SELECT category AS name,
              COUNT(*) AS sku_count,
              COALESCE(SUM(quantity), 0) AS units,
              COALESCE(SUM(quantity * cost_price), 0) AS cost_value,
              COALESCE(SUM(quantity * sale_price), 0) AS sale_value
       FROM products
       WHERE company_id = ?
       GROUP BY category
       ORDER BY cost_value DESC, sale_value DESC`
    )
    .all(auth.companyId) as unknown as Array<{
    name: string;
    sku_count: number;
    units: number;
    cost_value: number;
    sale_value: number;
  }>;

  const lowStockPreview = db
    .prepare(
      `SELECT id, name, sku, unit, quantity, min_stock, replenishment_status
       FROM products
       WHERE company_id = ? AND quantity < min_stock
       ORDER BY quantity ASC, (min_stock - quantity) DESC
       LIMIT 5`
    )
    .all(auth.companyId) as unknown as Array<{
    id: string;
    name: string;
    sku: string;
    unit: string;
    quantity: number;
    min_stock: number;
    replenishment_status: string;
  }>;

  const totalProducts = productMetrics.total_products;
  const healthyCount = Math.max(
    totalProducts - productMetrics.out_of_stock_count - productMetrics.low_stock_count,
    0
  );
  const stockHealthPercent =
    totalProducts > 0 ? Math.round((healthyCount / totalProducts) * 100) : 100;

  const potentialMarginPercent =
    productMetrics.total_sale_value > 0
      ? Number(
          (
            ((productMetrics.total_sale_value - productMetrics.total_cost_value) /
              productMetrics.total_sale_value) *
            100
          ).toFixed(1)
        )
      : 0;

  res.json({
    metrics: {
      totalProducts,
      totalUnits: Number(productMetrics.total_units.toFixed(3)),
      totalCostValue: Number(productMetrics.total_cost_value.toFixed(2)),
      totalSaleValue: Number(productMetrics.total_sale_value.toFixed(2)),
      productsWithCost: productMetrics.products_with_cost,
      lowStockCount: productMetrics.low_stock_count,
      outOfStockCount: productMetrics.out_of_stock_count,
      nearMinCount: productMetrics.near_min_count,
      supplierCount: supplierCountRow.total,
      stockHealthPercent,
      potentialMarginPercent,
      movements30d: movementStats30d.movements_30d,
      entriesUnits30d: Number(movementStats30d.entries_units_30d.toFixed(3)),
      exitsUnits30d: Number(movementStats30d.exits_units_30d.toFixed(3)),
      exitsRevenue30d: Number(movementStats30d.exits_revenue_30d.toFixed(2)),
    },
    movementSeries,
    categoryBreakdown: categoryBreakdown.map((c) => ({
      name: c.name,
      skuCount: c.sku_count,
      units: Number(c.units.toFixed(3)),
      costValue: Number(c.cost_value.toFixed(2)),
      saleValue: Number(c.sale_value.toFixed(2)),
    })),
    lowStockPreview: lowStockPreview.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      unit: p.unit,
      quantity: p.quantity,
      minStock: p.min_stock,
      replenishmentStatus: p.replenishment_status,
    })),
    recentMovements: recentMovements.map((m) => ({
      id: m.id,
      productId: m.product_id,
      productName: m.product_name,
      productSku: m.product_sku,
      productUnit: m.product_unit,
      type: m.type,
      quantity: m.quantity,
      previousQuantity: m.previous_quantity,
      newQuantity: m.new_quantity,
      userName: m.user_name,
      reason: m.reason,
      occurredAt: m.occurred_at,
    })),
    recentEntries: recentEntries.map((m) => ({
      id: m.id,
      productName: m.product_name,
      productSku: m.product_sku,
      productUnit: m.product_unit,
      quantity: m.quantity,
      userName: m.user_name,
      reason: m.reason,
      occurredAt: m.occurred_at,
    })),
    recentExits: recentExits.map((m) => ({
      id: m.id,
      productName: m.product_name,
      productSku: m.product_sku,
      productUnit: m.product_unit,
      quantity: m.quantity,
      userName: m.user_name,
      reason: m.reason,
      occurredAt: m.occurred_at,
    })),
  });
});

export const companyRouter = Router();
companyRouter.use(requireAuth);

companyRouter.get('/categories', (req, res) => {
  const auth = req.auth!;
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.created_at, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.company_id = c.company_id AND p.category = c.name
       WHERE c.company_id = ?
       GROUP BY c.id
       ORDER BY c.name COLLATE NOCASE ASC`
    )
    .all(auth.companyId) as unknown as Array<{
    id: string;
    name: string;
    created_at: string;
    product_count: number;
  }>;

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      productCount: r.product_count,
      createdAt: r.created_at,
    })),
  });
});

companyRouter.post('/categories', (req, res) => {
  const auth = req.auth!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (!name || name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Informe o nome da categoria (entre 2 e 80 caracteres).' });
    return;
  }

  const existing = db
    .prepare(`SELECT id FROM categories WHERE company_id = ? AND LOWER(name) = ?`)
    .get(auth.companyId, name.toLowerCase());
  if (existing) {
    res.status(409).json({ error: 'Esta categoria já existe na empresa.' });
    return;
  }

  const id = newId('cat');
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO categories (id, company_id, name, created_at) VALUES (?, ?, ?, ?)`).run(
    id,
    auth.companyId,
    name,
    now
  );

  res.status(201).json({ category: { id, name, productCount: 0, createdAt: now } });
});

companyRouter.delete('/categories/:id', (req, res) => {
  const auth = req.auth!;
  const cat = db
    .prepare(`SELECT id, name FROM categories WHERE id = ? AND company_id = ?`)
    .get(req.params.id, auth.companyId) as { id: string; name: string } | undefined;

  if (!cat) {
    res.status(404).json({ error: 'Categoria não encontrada.' });
    return;
  }

  const used = db
    .prepare(`SELECT COUNT(*) AS count FROM products WHERE company_id = ? AND category = ?`)
    .get(auth.companyId, cat.name) as { count: number };

  if (used.count > 0) {
    res.status(409).json({
      error: `Existem ${used.count} produto(s) vinculados a esta categoria. Altere a categoria deles antes de excluir.`,
    });
    return;
  }

  db.prepare(`DELETE FROM categories WHERE id = ? AND company_id = ?`).run(cat.id, auth.companyId);
  res.json({ ok: true });
});

companyRouter.put('/settings', (req, res) => {
  const auth = req.auth!;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const cnpj = typeof body.cnpj === 'string' ? body.cnpj.trim().slice(0, 24) : '';
  const segment = typeof body.segment === 'string' ? body.segment.trim().slice(0, 80) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const nearMinPercent = Number(body.nearMinPercent ?? 25);

  if (!name || name.length < 2 || name.length > 120) {
    res.status(400).json({ error: 'Informe o nome da empresa.' });
    return;
  }
  if (!Number.isInteger(nearMinPercent) || nearMinPercent < 0 || nearMinPercent > 200) {
    res.status(400).json({ error: 'O percentual de alerta próximo ao mínimo deve estar entre 0% e 200%.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE companies
     SET name = ?, cnpj = ?, segment = ?, phone = ?, near_min_percent = ?, updated_at = ?
     WHERE id = ?`
  ).run(name, cnpj, segment || 'Comércio em Geral', phone, nearMinPercent, now, auth.companyId);

  res.json({
    company: {
      id: auth.companyId,
      name,
      cnpj,
      segment: segment || 'Comércio em Geral',
      phone,
      nearMinPercent,
      planTier: auth.planTier,
      subscriptionStatus: 'active',
    },
  });
});

companyRouter.get('/backup', (req, res) => {
  const auth = req.auth!;

  const company = db
    .prepare(
      `SELECT id, name, cnpj, segment, phone, near_min_percent, plan_tier, subscription_status, created_at
       FROM companies WHERE id = ?`
    )
    .get(auth.companyId);
  const categories = db
    .prepare(`SELECT id, name, created_at FROM categories WHERE company_id = ?`)
    .all(auth.companyId);
  const suppliers = db
    .prepare(
      `SELECT id, company_name, contact_name, phone, whatsapp, email, notes, created_at, updated_at
       FROM suppliers WHERE company_id = ?`
    )
    .all(auth.companyId);
  const products = db
    .prepare(
      `SELECT id, name, sku, barcode, category, description, unit, quantity, min_stock,
              cost_price, sale_price, supplier_id, replenishment_status, created_at, updated_at
       FROM products WHERE company_id = ?`
    )
    .all(auth.companyId);
  const movements = db
    .prepare(
      `SELECT id, product_id, product_name, product_sku, product_unit, type, quantity,
              previous_quantity, new_quantity, unit_cost, unit_price, user_name, reason, occurred_at, created_at
       FROM movements WHERE company_id = ? ORDER BY occurred_at DESC`
    )
    .all(auth.companyId);

  const payload = {
    exportedAt: new Date().toISOString(),
    system: 'StockFlow SaaS',
    company,
    categories,
    suppliers,
    products,
    movements,
  };

  const dateTag = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="stockflow-backup-${dateTag}.json"`
  );
  res.send(JSON.stringify(payload, null, 2));
});
