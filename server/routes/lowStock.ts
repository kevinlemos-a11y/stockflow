import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { db, newId, withTransaction } from '../db.ts';
import { buildCsvBuffer, buildXlsxBuffer } from '../xlsx.ts';

export const lowStockRouter = Router();
lowStockRouter.use(requireAuth);

interface LowStockRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  quantity: number;
  min_stock: number;
  cost_price: number;
  sale_price: number;
  supplier_id: string | null;
  supplier_name: string | null;
  replenishment_status: 'pendente' | 'solicitado' | 'recebido';
  replenishment_updated_at: string | null;
}

function queryLowStockItems(companyId: string, nearPercent: number, filter: string, search: string) {
  const nearFactor = 1 + nearPercent / 100;
  const rows = db
    .prepare(
      `SELECT p.id, p.name, p.sku, p.category, p.unit, p.quantity, p.min_stock,
              p.cost_price, p.sale_price, p.supplier_id, s.company_name AS supplier_name,
              p.replenishment_status, p.replenishment_updated_at
       FROM products p
       LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.company_id = p.company_id
       WHERE p.company_id = ?
         AND (
           p.quantity <= 0
           OR p.quantity < p.min_stock
           OR (p.min_stock > 0 AND p.quantity <= p.min_stock * ?)
         )
       ORDER BY p.quantity ASC, (p.min_stock - p.quantity) DESC, p.name COLLATE NOCASE ASC`
    )
    .all(companyId, nearFactor) as unknown as LowStockRow[];

  const mapped = rows.map((r) => {
    const level: 'out' | 'low' | 'near' =
      r.quantity <= 0 ? 'out' : r.quantity < r.min_stock ? 'low' : 'near';
    // Suggest restoring up to 1.5x min_stock (minimum deficit or 1 unit)
    const targetStock = Math.max(Math.ceil(r.min_stock * 1.5), r.min_stock);
    const suggestedQty = Math.max(Number((targetStock - r.quantity).toFixed(3)), 1);
    const deficit = Math.max(Number((r.min_stock - r.quantity).toFixed(3)), 0);

    return {
      id: r.id,
      name: r.name,
      sku: r.sku,
      category: r.category,
      unit: r.unit,
      quantity: r.quantity,
      minStock: r.min_stock,
      costPrice: r.cost_price,
      salePrice: r.sale_price,
      supplierId: r.supplier_id,
      supplierName: r.supplier_name,
      replenishmentStatus: r.replenishment_status,
      replenishmentUpdatedAt: r.replenishment_updated_at,
      level,
      deficit,
      suggestedQty,
      estimatedCost: Number((suggestedQty * r.cost_price).toFixed(2)),
    };
  });

  const q = search.trim().toLowerCase();
  return mapped.filter((item) => {
    if (filter === 'out' && item.level !== 'out') return false;
    if (filter === 'low' && item.level !== 'low') return false;
    if (filter === 'near' && item.level !== 'near') return false;
    if (filter === 'solicitado' && item.replenishmentStatus !== 'solicitado') return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.supplierName ?? '').toLowerCase().includes(q)
    );
  });
}

lowStockRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search : '';

  const company = db
    .prepare(`SELECT near_min_percent FROM companies WHERE id = ?`)
    .get(auth.companyId) as { near_min_percent: number } | undefined;
  const nearPercent = company?.near_min_percent ?? 25;

  const allItems = queryLowStockItems(auth.companyId, nearPercent, 'all', '');
  const filteredItems = queryLowStockItems(auth.companyId, nearPercent, filter, search);

  const summary = {
    outOfStock: allItems.filter((i) => i.level === 'out').length,
    belowMin: allItems.filter((i) => i.level === 'low').length,
    nearMin: allItems.filter((i) => i.level === 'near').length,
    requestedCount: allItems.filter((i) => i.replenishmentStatus === 'solicitado').length,
    totalEstimatedCost: Number(
      allItems.reduce((sum, i) => sum + i.estimatedCost, 0).toFixed(2)
    ),
  };

  res.json({ items: filteredItems, summary, nearPercent });
});

lowStockRouter.patch('/:productId/status', (req, res) => {
  const auth = req.auth!;
  const productId = req.params.productId;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const status = body.status;

  if (status !== 'pendente' && status !== 'solicitado' && status !== 'recebido') {
    res.status(400).json({ error: 'Status de reposição inválido.' });
    return;
  }

  const receivedQuantityRaw = body.receivedQuantity;
  const receivedQuantity =
    receivedQuantityRaw !== undefined && receivedQuantityRaw !== null && receivedQuantityRaw !== ''
      ? Number(String(receivedQuantityRaw).replace(',', '.'))
      : null;

  if (status === 'recebido' && receivedQuantity !== null && (!Number.isFinite(receivedQuantity) || receivedQuantity <= 0)) {
    res.status(400).json({ error: 'Informe uma quantidade recebida válida maior que zero.' });
    return;
  }

  const now = new Date().toISOString();

  const updated = withTransaction(() => {
    const product = db
      .prepare(
        `SELECT id, name, sku, unit, quantity, cost_price, sale_price
         FROM products WHERE id = ? AND company_id = ?`
      )
      .get(productId, auth.companyId) as
      | {
          id: string;
          name: string;
          sku: string;
          unit: string;
          quantity: number;
          cost_price: number;
          sale_price: number;
        }
      | undefined;

    if (!product) return null;

    if (status === 'recebido' && receivedQuantity && receivedQuantity > 0) {
      const qtyAdded = Number(receivedQuantity.toFixed(3));
      const newQty = Number((product.quantity + qtyAdded).toFixed(3));

      db.prepare(
        `UPDATE products
         SET quantity = ?, replenishment_status = 'recebido', replenishment_updated_at = ?, updated_at = ?
         WHERE id = ? AND company_id = ?`
      ).run(newQty, now, now, product.id, auth.companyId);

      db.prepare(
        `INSERT INTO movements (
          id, company_id, product_id, product_name, product_sku, product_unit,
          type, quantity, previous_quantity, new_quantity, unit_cost, unit_price,
          user_id, user_name, reason, occurred_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'entrada', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newId('mov'),
        auth.companyId,
        product.id,
        product.name,
        product.sku,
        product.unit,
        qtyAdded,
        product.quantity,
        newQty,
        product.cost_price,
        product.sale_price,
        auth.userId,
        auth.userName,
        'Recebimento de reposição de estoque',
        now,
        now
      );
    } else {
      db.prepare(
        `UPDATE products
         SET replenishment_status = ?, replenishment_updated_at = ?, updated_at = ?
         WHERE id = ? AND company_id = ?`
      ).run(status, now, now, product.id, auth.companyId);
    }

    return true;
  });

  if (!updated) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }

  res.json({ ok: true });
});

lowStockRouter.get('/export', (req, res) => {
  const auth = req.auth!;
  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search : '';

  const company = db
    .prepare(`SELECT near_min_percent FROM companies WHERE id = ?`)
    .get(auth.companyId) as { near_min_percent: number } | undefined;
  const items = queryLowStockItems(auth.companyId, company?.near_min_percent ?? 25, filter, search);

  const headers = [
    'SKU',
    'Produto',
    'Categoria',
    'Fornecedor',
    'Qtd Atual',
    'Estoque Minimo',
    'Unidade',
    'Qtd Sugerida Reposicao',
    'Custo Unitario (R$)',
    'Custo Estimado (R$)',
    'Nivel',
    'Status Reposicao',
  ];

  const levelLabel: Record<'out' | 'low' | 'near', string> = {
    out: 'Sem estoque',
    low: 'Abaixo do mínimo',
    near: 'Próximo do mínimo',
  };

  const rows = items.map((i) => [
    i.sku,
    i.name,
    i.category,
    i.supplierName ?? 'Não vinculado',
    i.quantity,
    i.minStock,
    i.unit,
    i.suggestedQty,
    i.costPrice,
    i.estimatedCost,
    levelLabel[i.level],
    i.replenishmentStatus,
  ]);

  const dateTag = new Date().toISOString().slice(0, 10);
  if (format === 'xlsx') {
    const buffer = buildXlsxBuffer('Lista de Reposicao', headers, rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="stockflow-reposicao-${dateTag}.xlsx"`
    );
    res.send(buffer);
    return;
  }

  const csvBuffer = buildCsvBuffer(headers, rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="stockflow-reposicao-${dateTag}.csv"`
  );
  res.send(csvBuffer);
});
