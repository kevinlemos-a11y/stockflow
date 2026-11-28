import crypto from 'node:crypto';
import { Router } from 'express';
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  hashToken,
  requireAuth,
  revokeAllUserSessions,
  revokeSession,
  setSessionCookie,
  verifyPassword,
} from '../auth.ts';
import { db, newId, withTransaction } from '../db.ts';

export const authRouter = Router();

const DEFAULT_CATEGORIES = [
  'Mercearia',
  'Bebidas',
  'Higiene e Limpeza',
  'Papelaria',
  'Eletrônicos',
  'Utilidades',
];

const SAMPLE_PRODUCTS = [
  {
    name: 'Café Torrado e Moído Tradicional 500g',
    sku: 'MER-001',
    barcode: '7891000100101',
    category: 'Mercearia',
    description: 'Pacote almofada 500g torra média.',
    unit: 'un',
    quantity: 38,
    minStock: 15,
    costPrice: 13.5,
    salePrice: 19.9,
  },
  {
    name: 'Azeite de Oliva Extra Virgem 500ml',
    sku: 'MER-014',
    barcode: '7891000100149',
    category: 'Mercearia',
    description: 'Vidro escuro 500ml acidez máxima 0,5%.',
    unit: 'un',
    quantity: 6,
    minStock: 12,
    costPrice: 28.0,
    salePrice: 41.9,
  },
  {
    name: 'Água Mineral Sem Gás 500ml',
    sku: 'BEB-003',
    barcode: '7891000200038',
    category: 'Bebidas',
    description: 'Garrafa PET 500ml.',
    unit: 'un',
    quantity: 118,
    minStock: 48,
    costPrice: 1.15,
    salePrice: 3.0,
  },
  {
    name: 'Papel Sulfite A4 75g Pacote 500 Folhas',
    sku: 'PAP-002',
    barcode: '7891000300027',
    category: 'Papelaria',
    description: 'Resma branca formato A4 210x297mm.',
    unit: 'pct',
    quantity: 11,
    minStock: 10,
    costPrice: 21.4,
    salePrice: 32.5,
  },
  {
    name: 'Caderno Universitário 10 Matérias 200fls',
    sku: 'PAP-018',
    barcode: '7891000300188',
    category: 'Papelaria',
    description: 'Capa dura espiral 200 folhas pautadas.',
    unit: 'un',
    quantity: 0,
    minStock: 8,
    costPrice: 14.9,
    salePrice: 26.9,
  },
  {
    name: 'Detergente Líquido Neutro 500ml',
    sku: 'LIM-004',
    barcode: '7891000400048',
    category: 'Higiene e Limpeza',
    description: 'Frasco 500ml neutro biodegradável.',
    unit: 'un',
    quantity: 54,
    minStock: 20,
    costPrice: 1.85,
    salePrice: 3.49,
  },
];

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxAttempts = 12, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function ensureDemoAccount(): void {
  const demoEmail = 'demo@stockflow.com.br';
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(demoEmail);
  if (existing) return;

  const now = new Date().toISOString();
  const companyId = 'comp_demo_stockflow';
  const userId = 'usr_demo_stockflow';
  const supplierId = 'sup_demo_stockflow';
  const passwordHash = hashPassword('StockFlow@2026');

  withTransaction(() => {
    db.prepare(
      `INSERT OR IGNORE INTO companies (id, name, cnpj, segment, phone, near_min_percent, plan_tier, subscription_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 25, 'starter', 'active', ?, ?)`
    ).run(
      companyId,
      'Comércio Modelo StockFlow',
      '12.345.678/0001-90',
      'Comércio em Geral',
      '(11) 3000-1000',
      now,
      now
    );

    db.prepare(
      `INSERT OR IGNORE INTO users (id, company_id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'owner', ?, ?)`
    ).run(userId, companyId, 'Gestor Demonstração', demoEmail, passwordHash, now, now);

    const insertCat = db.prepare(
      `INSERT OR IGNORE INTO categories (id, company_id, name, created_at) VALUES (?, ?, ?, ?)`
    );
    for (const catName of DEFAULT_CATEGORIES) {
      insertCat.run(newId('cat'), companyId, catName, now);
    }

    db.prepare(
      `INSERT OR IGNORE INTO suppliers (id, company_id, company_name, contact_name, phone, whatsapp, email, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      supplierId,
      companyId,
      'Distribuidora Brasil Atacado',
      'Carlos Henrique',
      '(11) 3456-7890',
      '(11) 99876-5432',
      'vendas@brasilatacado.com.br',
      'Fornecedor modelo com entregas semanais.',
      now,
      now
    );

    const insertProd = db.prepare(
      `INSERT OR IGNORE INTO products (
        id, company_id, name, sku, barcode, category, description, unit,
        quantity, min_stock, cost_price, sale_price, supplier_id,
        replenishment_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', ?, ?)`
    );
    const insertMov = db.prepare(
      `INSERT INTO movements (
        id, company_id, product_id, product_name, product_sku, product_unit,
        type, quantity, previous_quantity, new_quantity, unit_cost, unit_price,
        user_id, user_name, reason, occurred_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'entrada', ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of SAMPLE_PRODUCTS) {
      const prodId = newId('prod');
      insertProd.run(
        prodId,
        companyId,
        item.name,
        item.sku,
        item.barcode,
        item.category,
        item.description,
        item.unit,
        item.quantity,
        item.minStock,
        item.costPrice,
        item.salePrice,
        supplierId,
        now,
        now
      );

      if (item.quantity > 0) {
        insertMov.run(
          newId('mov'),
          companyId,
          prodId,
          item.name,
          item.sku,
          item.unit,
          item.quantity,
          item.quantity,
          item.costPrice,
          item.salePrice,
          userId,
          'Gestor Demonstração',
          'Estoque inicial da conta de acesso rápido',
          now,
          now
        );
      }
    }
  });
}

authRouter.post('/register', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
  const cnpj = typeof body.cnpj === 'string' ? body.cnpj.trim().slice(0, 24) : '';
  const segment =
    typeof body.segment === 'string' && body.segment.trim()
      ? body.segment.trim().slice(0, 80)
      : 'Comércio em Geral';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const userName = typeof body.userName === 'string' ? body.userName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const seedSampleData = Boolean(body.seedSampleData);

  if (!companyName || companyName.length < 2 || companyName.length > 120) {
    res.status(400).json({ error: 'Informe o nome da empresa (entre 2 e 120 caracteres).' });
    return;
  }
  if (!userName || userName.length < 2 || userName.length > 100) {
    res.status(400).json({ error: 'Informe o nome do usuário responsável.' });
    return;
  }
  if (!isValidEmail(email) || email.length > 160) {
    res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'A senha deve ter no mínimo 8 caracteres.' });
    return;
  }

  const existingUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existingUser) {
    res.status(409).json({ error: 'Este e-mail já está vinculado a uma conta cadastrada.' });
    return;
  }

  const now = new Date().toISOString();
  const companyId = newId('comp');
  const userId = newId('usr');
  const passwordHash = hashPassword(password);

  withTransaction(() => {
    db.prepare(
      `INSERT INTO companies (id, name, cnpj, segment, phone, near_min_percent, plan_tier, subscription_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 25, 'starter', 'active', ?, ?)`
    ).run(companyId, companyName, cnpj, segment, phone, now, now);

    db.prepare(
      `INSERT INTO users (id, company_id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'owner', ?, ?)`
    ).run(userId, companyId, userName, email, passwordHash, now, now);

    const insertCat = db.prepare(
      `INSERT INTO categories (id, company_id, name, created_at) VALUES (?, ?, ?, ?)`
    );
    for (const catName of DEFAULT_CATEGORIES) {
      insertCat.run(newId('cat'), companyId, catName, now);
    }

    if (seedSampleData) {
      const supplierId = newId('sup');
      db.prepare(
        `INSERT INTO suppliers (id, company_id, company_name, contact_name, phone, whatsapp, email, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        supplierId,
        companyId,
        'Distribuidora Brasil Atacado',
        'Carlos Henrique',
        '(11) 3456-7890',
        '(11) 99876-5432',
        'vendas@brasilatacado.com.br',
        'Fornecedor de exemplo para avaliação do catálogo.',
        now,
        now
      );

      const insertProd = db.prepare(
        `INSERT INTO products (
          id, company_id, name, sku, barcode, category, description, unit,
          quantity, min_stock, cost_price, sale_price, supplier_id,
          replenishment_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', ?, ?)`
      );
      const insertMov = db.prepare(
        `INSERT INTO movements (
          id, company_id, product_id, product_name, product_sku, product_unit,
          type, quantity, previous_quantity, new_quantity, unit_cost, unit_price,
          user_id, user_name, reason, occurred_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'entrada', ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const item of SAMPLE_PRODUCTS) {
        const prodId = newId('prod');
        insertProd.run(
          prodId,
          companyId,
          item.name,
          item.sku,
          item.barcode,
          item.category,
          item.description,
          item.unit,
          item.quantity,
          item.minStock,
          item.costPrice,
          item.salePrice,
          supplierId,
          now,
          now
        );

        if (item.quantity > 0) {
          insertMov.run(
            newId('mov'),
            companyId,
            prodId,
            item.name,
            item.sku,
            item.unit,
            item.quantity,
            item.quantity,
            item.costPrice,
            item.salePrice,
            userId,
            userName,
            'Saldo inicial de avaliação',
            now,
            now
          );
        }
      }
    }
  });

  const session = createSession(userId, companyId);
  setSessionCookie(req, res, session.rawToken);

  res.status(201).json({
    token: session.rawToken,
    user: {
      id: userId,
      name: userName,
      email,
      role: 'owner',
    },
    company: {
      id: companyId,
      name: companyName,
      cnpj,
      segment,
      phone,
      nearMinPercent: 25,
      planTier: 'starter',
      subscriptionStatus: 'active',
    },
  });
});

authRouter.post('/login', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  const rateKey = `login:${req.ip}:${email}`;
  if (!checkRateLimit(rateKey, 12, 15 * 60 * 1000)) {
    res.status(429).json({
      error: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
    });
    return;
  }

  if (!email || !password) {
    res.status(400).json({ error: 'Informe e-mail e senha para entrar.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT
         u.id, u.company_id, u.name, u.email, u.password_hash, u.role,
         c.name AS company_name, c.cnpj, c.segment, c.phone, c.near_min_percent,
         c.plan_tier, c.subscription_status
       FROM users u
       JOIN companies c ON c.id = u.company_id
       WHERE u.email = ?`
    )
    .get(email) as
    | {
        id: string;
        company_id: string;
        name: string;
        email: string;
        password_hash: string;
        role: 'owner' | 'manager' | 'operator';
        company_name: string;
        cnpj: string;
        segment: string;
        phone: string;
        near_min_percent: number;
        plan_tier: string;
        subscription_status: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    return;
  }

  const session = createSession(row.id, row.company_id);
  setSessionCookie(req, res, session.rawToken);

  res.json({
    token: session.rawToken,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    },
    company: {
      id: row.company_id,
      name: row.company_name,
      cnpj: row.cnpj,
      segment: row.segment,
      phone: row.phone,
      nearMinPercent: row.near_min_percent,
      planTier: row.plan_tier,
      subscriptionStatus: row.subscription_status,
    },
  });
});

authRouter.post('/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      revokeSession(hashToken(token));
    }
  }
  const cookieHeader = req.headers.cookie ?? '';
  const match = cookieHeader.match(/(?:^|;\s*)sf_session=([^;]+)/);
  if (match && match[1]) {
    revokeSession(hashToken(decodeURIComponent(match[1])));
  }

  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  const auth = req.auth!;
  const company = db
    .prepare(
      `SELECT id, name, cnpj, segment, phone, near_min_percent, plan_tier, subscription_status
       FROM companies WHERE id = ?`
    )
    .get(auth.companyId) as
    | {
        id: string;
        name: string;
        cnpj: string;
        segment: string;
        phone: string;
        near_min_percent: number;
        plan_tier: string;
        subscription_status: string;
      }
    | undefined;

  if (!company) {
    res.status(404).json({ error: 'Empresa não encontrada.' });
    return;
  }

  res.json({
    user: {
      id: auth.userId,
      name: auth.userName,
      email: auth.userEmail,
      role: auth.role,
    },
    company: {
      id: company.id,
      name: company.name,
      cnpj: company.cnpj,
      segment: company.segment,
      phone: company.phone,
      nearMinPercent: company.near_min_percent,
      planTier: company.plan_tier,
      subscriptionStatus: company.subscription_status,
    },
  });
});

authRouter.post('/forgot-password', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }

  if (!checkRateLimit(`forgot:${req.ip}:${email}`, 5, 15 * 60 * 1000)) {
    res.status(429).json({
      error: 'Muitas solicitações de recuperação. Aguarde alguns minutos.',
    });
    return;
  }

  const user = db.prepare(`SELECT id, name, email FROM users WHERE email = ?`).get(email) as
    | { id: string; name: string; email: string }
    | undefined;

  if (user) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    const codeHash = hashToken(code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    withTransaction(() => {
      db.prepare(`DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL`).run(user.id);
      db.prepare(
        `INSERT INTO password_resets (id, user_id, code_hash, attempts, expires_at, created_at)
         VALUES (?, ?, ?, 0, ?, ?)`
      ).run(newId('rst'), user.id, codeHash, expiresAt, now.toISOString());
    });

    // In environments with SMTP configured, dispatch email here.
    // Log recovery code only to server stdout for administrator/preview verification.
    console.info(
      `[StockFlow Recuperação de Senha] Usuário: ${user.email} | Código válido por 15 min: ${code}`
    );
  }

  res.json({
    ok: true,
    message:
      'Se o e-mail estiver cadastrado, um código de recuperação válido por 15 minutos foi gerado.',
  });
});

authRouter.post('/reset-password', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!isValidEmail(email) || !code || newPassword.length < 8) {
    res.status(400).json({
      error: 'Informe e-mail válido, código de recuperação e nova senha (mínimo 8 caracteres).',
    });
    return;
  }

  const user = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as
    | { id: string }
    | undefined;

  if (!user) {
    res.status(400).json({ error: 'Código inválido ou expirado.' });
    return;
  }

  const resetRow = db
    .prepare(
      `SELECT id, code_hash, attempts, expires_at
       FROM password_resets
       WHERE user_id = ? AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(user.id) as
    | { id: string; code_hash: string; attempts: number; expires_at: string }
    | undefined;

  if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now() || resetRow.attempts >= 5) {
    res.status(400).json({ error: 'Código inválido ou expirado. Solicite um novo código.' });
    return;
  }

  const providedHash = Buffer.from(hashToken(code), 'hex');
  const storedHash = Buffer.from(resetRow.code_hash, 'hex');
  const matches =
    providedHash.length === storedHash.length && crypto.timingSafeEqual(providedHash, storedHash);

  if (!matches) {
    db.prepare(`UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?`).run(resetRow.id);
    res.status(400).json({ error: 'Código de recuperação incorreto.' });
    return;
  }

  const now = new Date().toISOString();
  const nextHash = hashPassword(newPassword);

  withTransaction(() => {
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
      nextHash,
      now,
      user.id
    );
    db.prepare(`UPDATE password_resets SET used_at = ? WHERE id = ?`).run(now, resetRow.id);
    revokeAllUserSessions(user.id);
  });

  res.json({ ok: true, message: 'Senha redefinida com sucesso. Faça login com sua nova senha.' });
});

authRouter.post('/change-password', requireAuth, (req, res) => {
  const auth = req.auth!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword || newPassword.length < 8) {
    res.status(400).json({
      error: 'Informe a senha atual e uma nova senha com no mínimo 8 caracteres.',
    });
    return;
  }

  const user = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(auth.userId) as
    | { password_hash: string }
    | undefined;

  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    res.status(401).json({ error: 'Senha atual incorreta.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
    hashPassword(newPassword),
    now,
    auth.userId
  );

  res.json({ ok: true, message: 'Senha alterada com sucesso.' });
});
