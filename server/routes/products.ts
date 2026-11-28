import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { db, newId, withTransaction } from '../db.ts';

export const productsRouter = Router();
productsRouter.use(requireAuth);

const ALLOWED_UNITS = new Set(['un', 'kg', 'g', 'L', 'ml', 'cx', 'pct', 'm', 'par']);

function parseNonNegNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  return null;
}

interface ProductRow {
  id: string;
  company_id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  description: string;
  unit: string;
  quantity: number;
  min_stock: number;
  cost_price: number;
  sale_price: number;
  supplier_id: string | null;
  supplier_name: string | null;
  replenishment_status: 'pendente' | 'solicitado' | 'recebido';
  replenishment_updated_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapProduct(row: ProductRow) {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    barcode: row.barcode,
    category: row.category,
    description: row.description,
    unit: row.unit,
    quantity: row.quantity,
    minStock: row.min_stock,
    costPrice: row.cost_price,
    salePrice: row.sale_price,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    replenishmentStatus: row.replenishment_status,
    replenishmentUpdatedAt: row.replenishment_updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

productsRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const supplierId = typeof req.query.supplierId === 'string' ? req.query.supplierId.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
  const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'name_asc';
  const page = Math.max(parseInt(String(req.query.page ?? '1'), 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(String(req.query.pageSize ?? '15'), 10) || 15, 1), 100);

  const company = db
    .prepare(`SELECT near_min_percent FROM companies WHERE id = ?`)
    .get(auth.companyId) as { near_min_percent: number } | undefined;
  const nearFactor = 1 + (company?.near_min_percent ?? 25) / 100;

  const whereClauses: string[] = ['p.company_id = ?'];
  const params: (string | number)[] = [auth.companyId];

  if (search) {
    whereClauses.push(
      `(LOWER(p.name) LIKE ? OR LOWER(p.sku) LIKE ? OR LOWER(p.barcode) LIKE ? OR LOWER(p.description) LIKE ?)`
    );
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  if (category && category !== 'all') {
    whereClauses.push('p.category = ?');
    params.push(category);
  }

  if (supplierId && supplierId !== 'all') {
    whereClauses.push('p.supplier_id = ?');
    params.push(supplierId);
  }

  if (status === 'out') {
    whereClauses.push('p.quantity <= 0');
  } else if (status === 'low') {
    whereClauses.push('p.quantity < p.min_stock');
  } else if (status === 'near') {
    whereClauses.push('p.quantity >= p.min_stock AND p.min_stock > 0 AND p.quantity <= p.min_stock * ?');
    params.push(nearFactor);
  } else if (status === 'normal') {
    whereClauses.push('p.quantity >= p.min_stock');
  }

  const orderMap: Record<string, string> = {
    name_asc: 'p.name COLLATE NOCASE ASC',
    name_desc: 'p.name COLLATE NOCASE DESC',
    qty_asc: 'p.quantity ASC, p.name COLLATE NOCASE ASC',
    qty_desc: 'p.quantity DESC, p.name COLLATE NOCASE ASC',
    price_desc: 'p.sale_price DESC, p.name COLLATE NOCASE ASC',
    newest: 'p.created_at DESC',
  };
  const orderBy = orderMap[sort] ?? orderMap.name_asc;

  const whereSql = whereClauses.join(' AND ');

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`)
    .get(...params) as { total: number };
  const total = countRow.total;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const rows = db
    .prepare(
      `SELECT p.*, s.company_name AS supplier_name
       FROM products p
       LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.company_id = p.company_id
       WHERE ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset) as unknown as ProductRow[];

  res.json({
    items: rows.map(mapProduct),
    total,
    page: safePage,
    pageSize,
    totalPages,
  });
});

productsRouter.get('/:id', (req, res) => {
  const auth = req.auth!;
  const row = db
    .prepare(
      `SELECT p.*, s.company_name AS supplier_name
       FROM products p
       LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.company_id = p.company_id
       WHERE p.id = ? AND p.company_id = ?`
    )
    .get(req.params.id, auth.companyId) as ProductRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }

  const recentMovements = db
    .prepare(
      `SELECT id, product_id, product_name, product_sku, product_unit, type,
              quantity, previous_quantity, new_quantity, unit_cost, unit_price,
              user_id, user_name, reason, occurred_at, created_at
       FROM movements
       WHERE company_id = ? AND product_id = ?
       ORDER BY occurred_at DESC
       LIMIT 20`
    )
    .all(auth.companyId, row.id) as unknown as Array<{
    id: string;
    product_id: string;
    product_name: string;
    product_sku: string;
    product_unit: string;
    type: string;
    quantity: number;
    previous_quantity: number;
    new_quantity: number;
    unit_cost: number;
    unit_price: number;
    user_id: string | null;
    user_name: string;
    reason: string;
    occurred_at: string;
    created_at: string;
  }>;

  res.json({
    product: mapProduct(row),
    movements: recentMovements.map((m) => ({
      id: m.id,
      productId: m.product_id,
      productName: m.product_name,
      productSku: m.product_sku,
      productUnit: m.product_unit,
      type: m.type,
      quantity: m.quantity,
      previousQuantity: m.previous_quantity,
      newQuantity: m.new_quantity,
      unitCost: m.unit_cost,
      unitPrice: m.unit_price,
      userId: m.user_id,
      userName: m.user_name,
      reason: m.reason,
      occurredAt: m.occurred_at,
      createdAt: m.created_at,
    })),
  });
});

productsRouter.post('/', (req, res) => {
  const auth = req.auth!;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const sku = typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : '';
  const barcode = typeof body.barcode === 'string' ? body.barcode.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '';
  const unit = typeof body.unit === 'string' && ALLOWED_UNITS.has(body.unit.trim()) ? body.unit.trim() : 'un';
  const supplierId =
    typeof body.supplierId === 'string' && body.supplierId.trim() ? body.supplierId.trim() : null;

  const quantity = parseNonNegNumber(body.quantity);
  const minStock = parseNonNegNumber(body.minStock);
  const costPrice = parseNonNegNumber(body.costPrice ?? 0);
  const salePrice = parseNonNegNumber(body.salePrice ?? 0);

  if (!name || name.length < 2 || name.length > 160) {
    res.status(400).json({ error: 'Informe o nome do produto (entre 2 e 160 caracteres).' });
    return;
  }
  if (!sku || sku.length > 48) {
    res.status(400).json({ error: 'Informe um código SKU válido (até 48 caracteres).' });
    return;
  }
  if (!category || category.length > 80) {
    res.status(400).json({ error: 'Selecione ou informe uma categoria.' });
    return;
  }
  if (quantity === null || minStock === null || costPrice === null || salePrice === null) {
    res.status(400).json({
      error: 'Quantidade, estoque mínimo, custo unitário e preço de venda devem ser valores numéricos não negativos.',
    });
    return;
  }

  const duplicateSku = db
    .prepare(`SELECT id FROM products WHERE company_id = ? AND UPPER(sku) = ?`)
    .get(auth.companyId, sku);
  if (duplicateSku) {
    res.status(409).json({ error: `Já existe um produto com o SKU "${sku}" nesta empresa.` });
    return;
  }

  if (barcode) {
    const duplicateBarcode = db
      .prepare(`SELECT id FROM products WHERE company_id = ? AND barcode = ?`)
      .get(auth.companyId, barcode);
    if (duplicateBarcode) {
      res.status(409).json({ error: `O código de barras "${barcode}" já está cadastrado em outro produto.` });
      return;
    }
  }

  if (supplierId) {
    const sup = db
      .prepare(`SELECT id FROM suppliers WHERE id = ? AND company_id = ?`)
      .get(supplierId, auth.companyId);
    if (!sup) {
      res.status(400).json({ error: 'Fornecedor selecionado não pertence a esta empresa.' });
      return;
    }
  }

  const now = new Date().toISOString();
  const productId = newId('prod');
  const qtyRounded = Number(quantity.toFixed(3));
  const minRounded = Number(minStock.toFixed(3));
  const costRounded = Number(costPrice.toFixed(2));
  const saleRounded = Number(salePrice.toFixed(2));

  withTransaction(() => {
    db.prepare(
      `INSERT OR IGNORE INTO categories (id, company_id, name, created_at) VALUES (?, ?, ?, ?)`
    ).run(newId('cat'), auth.companyId, category, now);

    db.prepare(
      `INSERT INTO products (
        id, company_id, name, sku, barcode, category, description, unit,
        quantity, min_stock, cost_price, sale_price, supplier_id,
        replenishment_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', ?, ?)`
    ).run(
      productId,
      auth.companyId,
      name,
      sku,
      barcode,
      category,
      description,
      unit,
      qtyRounded,
      minRounded,
      costRounded,
      saleRounded,
      supplierId,
      now,
      now
    );

    if (qtyRounded > 0) {
      db.prepare(
        `INSERT INTO movements (
          id, company_id, product_id, product_name, product_sku, product_unit,
          type, quantity, previous_quantity, new_quantity, unit_cost, unit_price,
          user_id, user_name, reason, occurred_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'entrada', ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newId('mov'),
        auth.companyId,
        productId,
        name,
        sku,
        unit,
        qtyRounded,
        qtyRounded,
        costRounded,
        saleRounded,
        auth.userId,
        auth.userName,
        'Estoque inicial no cadastro do produto',
        now,
        now
      );
    }
  });

  const created = db
    .prepare(
      `SELECT p.*, s.company_name AS supplier_name
       FROM products p
       LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.company_id = p.company_id
       WHERE p.id = ? AND p.company_id = ?`
    )
    .get(productId, auth.companyId) as unknown as ProductRow;

  res.status(201).json({ product: mapProduct(created) });
});

productsRouter.put('/:id', (req, res) => {
  const auth = req.auth!;
  const productId = req.params.id;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const existing = db
    .prepare(`SELECT * FROM products WHERE id = ? AND company_id = ?`)
    .get(productId, auth.companyId) as ProductRow | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const sku = typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : '';
  const barcode = typeof body.barcode === 'string' ? body.barcode.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '';
  const unit = typeof body.unit === 'string' && ALLOWED_UNITS.has(body.unit.trim()) ? body.unit.trim() : 'un';
  const supplierId =
    typeof body.supplierId === 'string' && body.supplierId.trim() ? body.supplierId.trim() : null;

  const quantity = parseNonNegNumber(body.quantity);
  const minStock = parseNonNegNumber(body.minStock);
  const costPrice = parseNonNegNumber(body.costPrice ?? 0);
  const salePrice = parseNonNegNumber(body.salePrice ?? 0);

  if (!name || name.length < 2 || name.length > 160) {
    res.status(400).json({ error: 'Informe o nome do produto (entre 2 e 160 caracteres).' });
    return;
  }
  if (!sku || sku.length > 48) {
    res.status(400).json({ error: 'Informe um código SKU válido.' });
    return;
  }
  if (!category || category.length > 80) {
    res.status(400).json({ error: 'Selecione ou informe uma categoria.' });
    return;
  }
  if (quantity === null || minStock === null || costPrice === null || salePrice === null) {
    res.status(400).json({
      error: 'Quantidade, estoque mínimo, custo unitário e preço de venda devem ser valores válidos.',
    });
    return;
  }

  const duplicateSku = db
    .prepare(`SELECT id FROM products WHERE company_id = ? AND UPPER(sku) = ? AND id != ?`)
    .get(auth.companyId, sku, productId);
  if (duplicateSku) {
    res.status(409).json({ error: `Já existe outro produto cadastrado com o SKU "${sku}".` });
    return;
  }

  if (barcode) {
    const duplicateBarcode = db
      .prepare(`SELECT id FROM products WHERE company_id = ? AND barcode = ? AND id != ?`)
      .get(auth.companyId, barcode, productId);
    if (duplicateBarcode) {
      res.status(409).json({ error: `O código de barras "${barcode}" já pertence a outro produto.` });
      return;
    }
  }

  if (supplierId) {
    const sup = db
      .prepare(`SELECT id FROM suppliers WHERE id = ? AND company_id = ?`)
      .get(supplierId, auth.companyId);
    if (!sup) {
      res.status(400).json({ error: 'Fornecedor selecionado não pertence a esta empresa.' });
      return;
    }
  }

  const now = new Date().toISOString();
  const qtyRounded = Number(quantity.toFixed(3));
  const minRounded = Number(minStock.toFixed(3));
  const costRounded = Number(costPrice.toFixed(2));
  const saleRounded = Number(salePrice.toFixed(2));

  withTransaction(() => {
    db.prepare(
      `INSERT OR IGNORE INTO categories (id, company_id, name, created_at) VALUES (?, ?, ?, ?)`
    ).run(newId('cat'), auth.companyId, category, now);

    db.prepare(
      `UPDATE products
       SET name = ?, sku = ?, barcode = ?, category = ?, description = ?, unit = ?,
           quantity = ?, min_stock = ?, cost_price = ?, sale_price = ?, supplier_id = ?,
           updated_at = ?
       WHERE id = ? AND company_id = ?`
    ).run(
      name,
      sku,
      barcode,
      category,
      description,
      unit,
      qtyRounded,
      minRounded,
      costRounded,
      saleRounded,
      supplierId,
      now,
      productId,
      auth.companyId
    );

    if (qtyRounded !== existing.quantity) {
      const diff = Number(Math.abs(qtyRounded - existing.quantity).toFixed(3));
      db.prepare(
        `INSERT INTO movements (
          id, company_id, product_id, product_name, product_sku, product_unit,
          type, quantity, previous_quantity, new_quantity, unit_cost, unit_price,
          user_id, user_name, reason, occurred_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'ajuste', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newId('mov'),
        auth.companyId,
        productId,
        name,
        sku,
        unit,
        diff,
        existing.quantity,
        qtyRounded,
        costRounded,
        saleRounded,
        auth.userId,
        auth.userName,
        'Ajuste direto na edição do produto',
        now,
        now
      );
    }
  });

  const updated = db
    .prepare(
      `SELECT p.*, s.company_name AS supplier_name
       FROM products p
       LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.company_id = p.company_id
       WHERE p.id = ? AND p.company_id = ?`
    )
    .get(productId, auth.companyId) as unknown as ProductRow;

  res.json({ product: mapProduct(updated) });
});

productsRouter.delete('/:id', (req, res) => {
  const auth = req.auth!;
  const productId = req.params.id;

  const result = withTransaction(() => {
    return db
      .prepare(`DELETE FROM products WHERE id = ? AND company_id = ?`)
      .run(productId, auth.companyId);
  });

  if (result.changes === 0) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }

  res.json({ ok: true });
});
