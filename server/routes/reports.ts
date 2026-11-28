import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { db } from '../db.ts';
import { buildCsvBuffer, buildXlsxBuffer } from '../xlsx.ts';

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

export type ReportType =
  | 'current-stock'
  | 'low-stock'
  | 'out-of-stock'
  | 'movements-history'
  | 'movements-by-period'
  | 'products-by-category';

function formatPtBrDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function generateReportData(
  companyId: string,
  type: ReportType,
  startDate: string,
  endDate: string
): {
  title: string;
  headers: string[];
  rows: (string | number)[][];
} {
  if (type === 'current-stock' || type === 'low-stock' || type === 'out-of-stock') {
    let condition = 'p.company_id = ?';
    let title = 'Estoque Atual';
    if (type === 'low-stock') {
      condition += ' AND p.quantity < p.min_stock';
      title = 'Produtos Abaixo do Mínimo';
    } else if (type === 'out-of-stock') {
      condition += ' AND p.quantity <= 0';
      title = 'Produtos Sem Estoque';
    }

    const products = db
      .prepare(
        `SELECT p.sku, p.name, p.category, s.company_name AS supplier_name,
                p.quantity, p.min_stock, p.unit, p.cost_price, p.sale_price
         FROM products p
         LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.company_id = p.company_id
         WHERE ${condition}
         ORDER BY p.name COLLATE NOCASE ASC`
      )
      .all(companyId) as unknown as Array<{
      sku: string;
      name: string;
      category: string;
      supplier_name: string | null;
      quantity: number;
      min_stock: number;
      unit: string;
      cost_price: number;
      sale_price: number;
    }>;

    return {
      title,
      headers: [
        'SKU',
        'Produto',
        'Categoria',
        'Fornecedor',
        'Quantidade',
        'Mínimo',
        'Unidade',
        'Custo Unit. (R$)',
        'Preço Venda (R$)',
        'Valor Custo Total (R$)',
        'Valor Venda Total (R$)',
      ],
      rows: products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.supplier_name ?? '—',
        p.quantity,
        p.min_stock,
        p.unit,
        p.cost_price,
        p.sale_price,
        Number((p.quantity * p.cost_price).toFixed(2)),
        Number((p.quantity * p.sale_price).toFixed(2)),
      ]),
    };
  }

  if (type === 'movements-history' || type === 'movements-by-period') {
    const clauses = ['company_id = ?'];
    const params: (string | number)[] = [companyId];
    if (type === 'movements-by-period') {
      if (startDate) {
        clauses.push('occurred_at >= ?');
        params.push(startDate);
      }
      if (endDate) {
        const endBound = endDate.length === 10 ? `${endDate}T23:59:59.999Z` : endDate;
        clauses.push('occurred_at <= ?');
        params.push(endBound);
      }
    }

    const movements = db
      .prepare(
        `SELECT occurred_at, product_sku, product_name, type, quantity, product_unit,
                previous_quantity, new_quantity, user_name, reason
         FROM movements
         WHERE ${clauses.join(' AND ')}
         ORDER BY occurred_at DESC, created_at DESC`
      )
      .all(...params) as unknown as Array<{
      occurred_at: string;
      product_sku: string;
      product_name: string;
      type: string;
      quantity: number;
      product_unit: string;
      previous_quantity: number;
      new_quantity: number;
      user_name: string;
      reason: string;
    }>;

    const typeLabels: Record<string, string> = {
      entrada: 'Entrada',
      saida: 'Saída',
      ajuste: 'Ajuste',
    };

    return {
      title:
        type === 'movements-by-period'
          ? 'Movimentações por Período'
          : 'Histórico de Entradas e Saídas',
      headers: [
        'Data e Hora',
        'SKU',
        'Produto',
        'Tipo',
        'Quantidade',
        'Unidade',
        'Saldo Anterior',
        'Saldo Posterior',
        'Responsável',
        'Motivo',
      ],
      rows: movements.map((m) => [
        formatPtBrDate(m.occurred_at),
        m.product_sku,
        m.product_name,
        typeLabels[m.type] ?? m.type,
        m.quantity,
        m.product_unit,
        m.previous_quantity,
        m.new_quantity,
        m.user_name,
        m.reason,
      ]),
    };
  }

  // products-by-category
  const categories = db
    .prepare(
      `SELECT category,
              COUNT(*) AS sku_count,
              COALESCE(SUM(quantity), 0) AS total_units,
              COALESCE(SUM(quantity * cost_price), 0) AS total_cost,
              COALESCE(SUM(quantity * sale_price), 0) AS total_sale,
              SUM(CASE WHEN quantity < min_stock THEN 1 ELSE 0 END) AS low_count
       FROM products
       WHERE company_id = ?
       GROUP BY category
       ORDER BY total_sale DESC, category COLLATE NOCASE ASC`
    )
    .all(companyId) as unknown as Array<{
    category: string;
    sku_count: number;
    total_units: number;
    total_cost: number;
    total_sale: number;
    low_count: number;
  }>;

  return {
    title: 'Produtos por Categoria',
    headers: [
      'Categoria',
      'Qtd Produtos (SKUs)',
      'Unidades em Estoque',
      'Itens Abaixo do Mínimo',
      'Valor de Custo (R$)',
      'Valor de Venda (R$)',
    ],
    rows: categories.map((c) => [
      c.category,
      c.sku_count,
      Number(c.total_units.toFixed(3)),
      c.low_count,
      Number(c.total_cost.toFixed(2)),
      Number(c.total_sale.toFixed(2)),
    ]),
  };
}

const VALID_TYPES = new Set<ReportType>([
  'current-stock',
  'low-stock',
  'out-of-stock',
  'movements-history',
  'movements-by-period',
  'products-by-category',
]);

reportsRouter.get('/:type', (req, res) => {
  const auth = req.auth!;
  const type = req.params.type as ReportType;
  if (!VALID_TYPES.has(type)) {
    res.status(400).json({ error: 'Tipo de relatório inválido.' });
    return;
  }

  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

  const report = generateReportData(auth.companyId, type, startDate, endDate);
  res.json({
    type,
    title: report.title,
    headers: report.headers,
    rows: report.rows,
    totalRows: report.rows.length,
    generatedAt: new Date().toISOString(),
  });
});

reportsRouter.get('/:type/export', (req, res) => {
  const auth = req.auth!;
  const type = req.params.type as ReportType;
  if (!VALID_TYPES.has(type)) {
    res.status(400).json({ error: 'Tipo de relatório inválido.' });
    return;
  }

  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

  const report = generateReportData(auth.companyId, type, startDate, endDate);
  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === 'xlsx') {
    const buffer = buildXlsxBuffer(report.title, report.headers, report.rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="stockflow-${type}-${dateTag}.xlsx"`
    );
    res.send(buffer);
    return;
  }

  const csvBuffer = buildCsvBuffer(report.headers, report.rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="stockflow-${type}-${dateTag}.csv"`
  );
  res.send(csvBuffer);
});
