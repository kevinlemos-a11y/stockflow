import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { db, newId, withTransaction } from '../db.ts';

export const suppliersRouter = Router();
suppliersRouter.use(requireAuth);

interface SupplierRow {
  id: string;
  company_id: string;
  company_name: string;
  contact_name: string;
  phone: string;
  whatsapp: string;
  email: string;
  notes: string;
  created_at: string;
  updated_at: string;
  product_count?: number;
}

function mapSupplier(s: SupplierRow) {
  return {
    id: s.id,
    companyName: s.company_name,
    contactName: s.contact_name,
    phone: s.phone,
    whatsapp: s.whatsapp,
    email: s.email,
    notes: s.notes,
    productCount: s.product_count ?? 0,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  };
}

suppliersRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const where = search
    ? `s.company_id = ? AND (LOWER(s.company_name) LIKE ? OR LOWER(s.contact_name) LIKE ? OR LOWER(s.email) LIKE ?)`
    : `s.company_id = ?`;
  const like = `%${search}%`;
  const params = search ? [auth.companyId, like, like, like] : [auth.companyId];

  const rows = db
    .prepare(
      `SELECT s.*, COUNT(p.id) AS product_count
       FROM suppliers s
       LEFT JOIN products p ON p.supplier_id = s.id AND p.company_id = s.company_id
       WHERE ${where}
       GROUP BY s.id
       ORDER BY s.company_name COLLATE NOCASE ASC`
    )
    .all(...params) as unknown as SupplierRow[];

  res.json({ items: rows.map(mapSupplier) });
});

suppliersRouter.get('/:id', (req, res) => {
  const auth = req.auth!;
  const row = db
    .prepare(
      `SELECT s.*, COUNT(p.id) AS product_count
       FROM suppliers s
       LEFT JOIN products p ON p.supplier_id = s.id AND p.company_id = s.company_id
       WHERE s.id = ? AND s.company_id = ?
       GROUP BY s.id`
    )
    .get(req.params.id, auth.companyId) as SupplierRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Fornecedor não encontrado.' });
    return;
  }

  const linkedProducts = db
    .prepare(
      `SELECT id, name, sku, category, unit, quantity, min_stock, cost_price, sale_price
       FROM products
       WHERE company_id = ? AND supplier_id = ?
       ORDER BY name COLLATE NOCASE ASC`
    )
    .all(auth.companyId, row.id) as unknown as Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    quantity: number;
    min_stock: number;
    cost_price: number;
    sale_price: number;
  }>;

  res.json({
    supplier: mapSupplier(row),
    products: linkedProducts.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      unit: p.unit,
      quantity: p.quantity,
      minStock: p.min_stock,
      costPrice: p.cost_price,
      salePrice: p.sale_price,
    })),
  });
});

suppliersRouter.post('/', (req, res) => {
  const auth = req.auth!;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 120) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 32) : '';
  const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 32) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

  if (!companyName || companyName.length < 2 || companyName.length > 140) {
    res.status(400).json({ error: 'Informe o nome da empresa fornecedora (entre 2 e 140 caracteres).' });
    return;
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'E-mail do fornecedor inválido.' });
    return;
  }

  const duplicate = db
    .prepare(`SELECT id FROM suppliers WHERE company_id = ? AND LOWER(company_name) = ?`)
    .get(auth.companyId, companyName.toLowerCase());
  if (duplicate) {
    res.status(409).json({ error: 'Já existe um fornecedor cadastrado com este nome.' });
    return;
  }

  const now = new Date().toISOString();
  const id = newId('sup');

  db.prepare(
    `INSERT INTO suppliers (
      id, company_id, company_name, contact_name, phone, whatsapp, email, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, auth.companyId, companyName, contactName, phone, whatsapp, email, notes, now, now);

  const created = db.prepare(`SELECT * FROM suppliers WHERE id = ?`).get(id) as unknown as SupplierRow;
  res.status(201).json({ supplier: mapSupplier({ ...created, product_count: 0 }) });
});

suppliersRouter.put('/:id', (req, res) => {
  const auth = req.auth!;
  const id = req.params.id;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const existing = db
    .prepare(`SELECT * FROM suppliers WHERE id = ? AND company_id = ?`)
    .get(id, auth.companyId) as SupplierRow | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Fornecedor não encontrado.' });
    return;
  }

  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 120) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 32) : '';
  const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 32) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

  if (!companyName || companyName.length < 2 || companyName.length > 140) {
    res.status(400).json({ error: 'Informe o nome da empresa fornecedora.' });
    return;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'E-mail do fornecedor inválido.' });
    return;
  }

  const duplicate = db
    .prepare(`SELECT id FROM suppliers WHERE company_id = ? AND LOWER(company_name) = ? AND id != ?`)
    .get(auth.companyId, companyName.toLowerCase(), id);
  if (duplicate) {
    res.status(409).json({ error: 'Já existe outro fornecedor cadastrado com este nome.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE suppliers
     SET company_name = ?, contact_name = ?, phone = ?, whatsapp = ?, email = ?, notes = ?, updated_at = ?
     WHERE id = ? AND company_id = ?`
  ).run(companyName, contactName, phone, whatsapp, email, notes, now, id, auth.companyId);

  const updated = db
    .prepare(
      `SELECT s.*, COUNT(p.id) AS product_count
       FROM suppliers s
       LEFT JOIN products p ON p.supplier_id = s.id AND p.company_id = s.company_id
       WHERE s.id = ?
       GROUP BY s.id`
    )
    .get(id) as unknown as SupplierRow;

  res.json({ supplier: mapSupplier(updated) });
});

suppliersRouter.delete('/:id', (req, res) => {
  const auth = req.auth!;
  const id = req.params.id;

  const result = withTransaction(() => {
    db.prepare(`UPDATE products SET supplier_id = NULL WHERE supplier_id = ? AND company_id = ?`).run(
      id,
      auth.companyId
    );
    return db.prepare(`DELETE FROM suppliers WHERE id = ? AND company_id = ?`).run(id, auth.companyId);
  });

  if (result.changes === 0) {
    res.status(404).json({ error: 'Fornecedor não encontrado.' });
    return;
  }

  res.json({ ok: true });
});
