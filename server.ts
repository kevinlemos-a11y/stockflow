import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { authRouter, ensureDemoAccount } from './server/routes/auth.ts';
import { companyRouter, dashboardRouter } from './server/routes/dashboardAndCompany.ts';
import { lowStockRouter } from './server/routes/lowStock.ts';
import { movementsRouter } from './server/routes/movements.ts';
import { productsRouter } from './server/routes/products.ts';
import { reportsRouter } from './server/routes/reports.ts';
import { suppliersRouter } from './server/routes/suppliers.ts';

dotenv.config();

async function startServer() {
  ensureDemoAccount();
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'stockflow-api' });
  });

  // API Routes
  app.use('/api/auth', authRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/company', companyRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/movements', movementsRouter);
  app.use('/api/low-stock', lowStockRouter);
  app.use('/api/suppliers', suppliersRouter);
  app.use('/api/reports', reportsRouter);

  // Unknown API route guard
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint não encontrado.' });
  });

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[StockFlow API Error]', err);
    res.status(500).json({ error: 'Erro interno no servidor. Tente novamente.' });
  });

  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StockFlow SaaS rodando na porta ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar o servidor StockFlow:', err);
  process.exit(1);
});
