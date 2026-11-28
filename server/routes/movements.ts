import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { db, newId, withTransaction } from '../db.ts';

export const movementsRouter = Router();
movementsRouter.use(requireAuth);

interface MovementRow {
  id: string;
  company_id: string;
  product_id: string | null;
  product_name: string;
  product_sku: string;
  product_unit: string;
  type: 'entrada' | 'saida' | 'ajuste';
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
}

function mapMovement(m: MovementRow) {
  return {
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
  };
}

movementsRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : 'all';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';
  const productId = typeof req.query.productId === 'string' ? req.query.productId.trim() : '';
  const page = Math.max(parseInt(String(req.query.page ?? '1'), 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(String(req.query.pageSize ?? '20'), 10) || 20, 1), 100);

  const whereClauses: string[] = ['company_id = ?'];
  const params: (string | number)[] = [auth.companyId];

  if (type === 'entrada' || type === 'saida' || type === 'ajuste') {
    whereClauses.push('type = ?');
    params.push(type);
  }

  if (productId) {
    whereClauses.push('product_id = ?');
    params.push(productId);
  }

  if (startDate) {
    whereClauses.push('occurred_at >= ?');
    params.push(startDate);
  }

  if (endDate) {
    const endBound = endDate.length === 10 ? `${endDate}T23:59:59.999Z` : endDate;
    whereClauses.push('occurred_at <= ?');
    params.push(endBound);
  }

  if (search) {
    whereClauses.push(
      `(LOWER(product_name) LIKE ? OR LOWER(product_sku) LIKE ? OR LOWER(reason) LIKE ? OR LOWER(user_name) LIKE ?)`
    );
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  const whereSql = whereClauses.join(' AND ');

  const summaryRow = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(CASE WHEN type = 'entrada' THEN quantity ELSE 0 END), 0) AS entries_units,
         COALESCE(SUM(CASE WHEN type = 'saida' THEN quantity ELSE 0 END), 0) AS exits_units,
         COALESCE(SUM(CASE WHEN type = 'ajuste' THEN 1 ELSE 0 END), 0) AS adjustments_count
       FROM movements
       WHERE ${whereSql}`
    )
    .get(...params) as {
    total: number;
    entries_units: number;
    exits_units: number;
    adjustments_count: number;
  };

  const total = summaryRow.total;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const rows = db
    .prepare(
      `SELECT * FROM movements
       WHERE ${whereSql}
       ORDER BY occurred_at DESC, created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset) as unknown as MovementRow[];

  res.json({
    items: rows.map(mapMovement),
    total,
    page: safePage,
    pageSize,
    totalPages,
    summary: {
      entriesUnits: summaryRow.entries_units,
      exitsUnits: summaryRow.exits_units,
      adjustmentsCount: summaryRow.adjustments_count,
    },
  });
});

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

movementsRouter.post('/', (req, res) => {
  const auth = req.auth!;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
  const type = body.type;
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 240) : '';
  const occurredAtRaw = typeof body.occurredAt === 'string' ? body.occurredAt.trim() : '';

  if (!productId) {
    res.status(400).json({ error: 'Selecione um produto.' });
    return;
  }
  if (type !== 'entrada' && type !== 'saida' && type !== 'ajuste') {
    res.status(400).json({ error: 'Tipo de movimentação inválido.' });
    return;
  }
  if (!reason) {
    res.status(400).json({ error: 'Informe o motivo da movimentação.' });
    return;
  }

  const parsedDate = occurredAtRaw ? new Date(occurredAtRaw) : new Date();
  if (Number.isNaN(parsedDate.getTime())) {
    res.status(400).json({ error: 'Data e hora da movimentação inválidas.' });
    return;
  }
  const occurredAt = parsedDate.toISOString();

  const rawQty =
    type === 'ajuste'
      ? Number(String(body.newQuantity ?? body.quantity ?? '').replace(',', '.'))
      : Number(String(body.quantity ?? '').replace(',', '.'));

  if (!Number.isFinite(rawQty) || (type === 'ajuste' ? rawQty < 0 : rawQty <= 0)) {
    res.status(400).json({
      error:
        type === 'ajuste'
          ? 'Informe uma nova quantidade válida (igual ou maior que zero).'
          : 'Informe uma quantidade válida maior que zero.',
    });
    return;
  }

  try {
    const result = withTransaction(() => {
      const product = db
        .prepare(
          `SELECT id, name, sku, unit, quantity, min_stock, cost_price, sale_price
           FROM products
           WHERE id = ? AND company_id = ?`
        )
        .get(productId, auth.companyId) as
        | {
            id: string;
            name: string;
            sku: string;
            unit: string;
            quantity: number;
            min_stock: number;
            cost_price: number;
            sale_price: number;
          }
        | undefined;

      if (!product) {
        throw new HttpError(404, 'Produto não encontrado nesta empresa.');
      }

      const previousQuantity = product.quantity;
      let newQuantity: number;
      let deltaQuantity: number;

      if (type === 'entrada') {
        deltaQuantity = Number(rawQty.toFixed(3));
        newQuantity = Number((previousQuantity + deltaQuantity).toFixed(3));
      } else if (type === 'saida') {
        deltaQuantity = Number(rawQty.toFixed(3));
        if (deltaQuantity > previousQuantity) {
          throw new HttpError(
            409,
            `Saldo insuficiente em estoque. Disponível: ${previousQuantity} ${product.unit}.`
          );
        }
        newQuantity = Number((previousQuantity - deltaQuantity).toFixed(3));
      } else {
        newQuantity = Number(rawQty.toFixed(3));
        deltaQuantity = Number(Math.abs(newQuantity - previousQuantity).toFixed(3));
      }

      const now = new Date().toISOString();
      const nextReplenishmentStatus =
        type === 'entrada' && newQuantity >= product.min_stock ? 'recebido' : undefined;

      if (nextReplenishmentStatus) {
        db.prepare(
          `UPDATE products
           SET quantity = ?, replenishment_status = ?, replenishment_updated_at = ?, updated_at = ?
           WHERE id = ? AND company_id = ?`
        ).run(newQuantity, nextReplenishmentStatus, now, now, product.id, auth.companyId);
      } else {
        db.prepare(
          `UPDATE products
           SET quantity = ?, updated_at = ?
           WHERE id = ? AND company_id = ?`
        ).run(newQuantity, now, product.id, auth.companyId);
      }

      const movId = newId('mov');
      db.prepare(
        `INSERT INTO movements (
          id, company_id, product_id, product_name, product_sku, product_unit,
          type, quantity, previous_quantity, new_quantity, unit_cost, unit_price,
          user_id, user_name, reason, occurred_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        movId,
        auth.companyId,
        product.id,
        product.name,
        product.sku,
        product.unit,
        type,
        deltaQuantity,
        previousQuantity,
        newQuantity,
        product.cost_price,
        product.sale_price,
        auth.userId,
        auth.userName,
        reason,
        occurredAt,
        now
      );

      const created = db.prepare(`SELECT * FROM movements WHERE id = ?`).get(movId) as unknown as MovementRow;
      return { movement: mapMovement(created), newQuantity };
    });

    res.status(201).json(result);
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});
