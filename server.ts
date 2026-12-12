import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import {
  ADMIN_EMAIL,
  RESEND_FROM_EMAIL,
  type DbStorageAdapter,
  type QuotexDatabase,
  hashPasswordScrypt,
  normalizeQuotexDatabase,
  registerQuotexApiRoutes,
  stripWrappingQuotes,
} from './server/quotexApp.ts';

const PORT = Number(process.env.PORT) || 3000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const QUOTEX_DB_PATH = path.join(DATA_DIR, 'quotex_db.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const AUTO_BACKUP_DB_PATH = path.join(BACKUP_DIR, 'quotex_db_latest_autobackup.json');
const LEGACY_ORDERS_DB_PATH = path.join(DATA_DIR, 'orders-db.json');

let dbCache: QuotexDatabase | null = null;
let dbCacheMtimeMs = 0;

function writeQuotexDbSync(db: QuotexDatabase) {
  dbCache = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = JSON.stringify(db, null, 2);
    const tmpPath = `${QUOTEX_DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, QUOTEX_DB_PATH);
    dbCacheMtimeMs = fs.statSync(QUOTEX_DB_PATH).mtimeMs;

    // Mirror to automatic backup file so user registrations & password hashes are never lost on partial write
    try {
      if (!fs.existsSync(BACKUP_DIR)) {
        fs.mkdirSync(BACKUP_DIR, { recursive: true });
      }
      const backupTmp = `${AUTO_BACKUP_DB_PATH}.tmp`;
      fs.writeFileSync(backupTmp, serialized, 'utf8');
      fs.renameSync(backupTmp, AUTO_BACKUP_DB_PATH);
    } catch {
      // Non-fatal if backup mirror fails
    }
  } catch (err) {
    console.error('[Quotex DB Write Error]', err);
  }
}

function readQuotexDbSync(): QuotexDatabase {
  try {
    if (dbCache && fs.existsSync(QUOTEX_DB_PATH)) {
      const stat = fs.statSync(QUOTEX_DB_PATH);
      if (stat.mtimeMs === dbCacheMtimeMs) {
        return dbCache;
      }
    } else if (dbCache) {
      return dbCache;
    }
  } catch {
    if (dbCache) return dbCache;
  }

  let parsed: Partial<QuotexDatabase> = {};
  try {
    if (fs.existsSync(QUOTEX_DB_PATH)) {
      const raw = fs.readFileSync(QUOTEX_DB_PATH, 'utf8');
      parsed = JSON.parse(raw) as Partial<QuotexDatabase>;
      dbCacheMtimeMs = fs.statSync(QUOTEX_DB_PATH).mtimeMs;
    } else if (fs.existsSync(AUTO_BACKUP_DB_PATH)) {
      const rawBackup = fs.readFileSync(AUTO_BACKUP_DB_PATH, 'utf8');
      parsed = JSON.parse(rawBackup) as Partial<QuotexDatabase>;
    }
  } catch (err) {
    console.error('[Quotex DB Read Error]', err);
    try {
      if (fs.existsSync(AUTO_BACKUP_DB_PATH)) {
        const rawBackup = fs.readFileSync(AUTO_BACKUP_DB_PATH, 'utf8');
        parsed = JSON.parse(rawBackup) as Partial<QuotexDatabase>;
      } else {
        parsed = {};
      }
    } catch {
      parsed = {};
    }
  }

  const normalized = normalizeQuotexDatabase(parsed);
  const db = normalized.db;
  let mutated = normalized.mutated;

  for (const user of db.users) {
    if (!Array.isArray(user.activeTokens)) {
      user.activeTokens = user.token ? [user.token] : [];
      mutated = true;
    } else if (user.token && !user.activeTokens.includes(user.token)) {
      user.activeTokens.push(user.token);
      mutated = true;
    }
  }

  // Ensure primary Admin account exists in a brand-new DB ONLY when ADMIN_INITIAL_PASSWORD is configured in env
  const existingAdmin = db.users.find((u) => u.email.trim().toLowerCase() === ADMIN_EMAIL);
  const configuredInitialAdminPassword = stripWrappingQuotes(
    process.env.ADMIN_INITIAL_PASSWORD || ''
  );
  if (!existingAdmin && configuredInitialAdminPassword.length >= 6) {
    const adminId = 'ADMIN-2E959D';
    db.users.push({
      id: adminId,
      email: ADMIN_EMAIL,
      passwordHash: hashPasswordScrypt(configuredInitialAdminPassword),
      role: 'ADMIN',
      currency: 'USD',
      registeredAt: Date.now(),
      lastLoginAt: Date.now(),
      activeTokens: [],
    });
    if (!db.wallets[adminId]) {
      db.wallets[adminId] = {
        userId: adminId,
        liveBalance: 0,
        lockedBalance: 0,
        updatedAt: Date.now(),
      };
    }
    mutated = true;
  }

  // Non-destructively merge any deposits/withdrawals from legacy orders-db.json if present
  try {
    if (fs.existsSync(LEGACY_ORDERS_DB_PATH)) {
      const rawOrders = fs.readFileSync(LEGACY_ORDERS_DB_PATH, 'utf8');
      const orders = JSON.parse(rawOrders);
      if (Array.isArray(orders?.deposits)) {
        for (const dep of orders.deposits) {
          if (dep?.id && !db.deposits.some((d) => d.id === dep.id)) {
            db.deposits.unshift(dep);
            mutated = true;
          }
        }
      }
      if (Array.isArray(orders?.withdrawals)) {
        for (const w of orders.withdrawals) {
          if (w?.id && !db.withdrawals.some((x) => x.id === w.id)) {
            db.withdrawals.unshift(w);
            mutated = true;
          }
        }
      }
    }
  } catch {
    // ignore legacy file parse issues
  }

  dbCache = db;
  if (mutated) {
    writeQuotexDbSync(db);
  }
  return db;
}

const fileStorageAdapter: DbStorageAdapter = {
  dbLabel: QUOTEX_DB_PATH,
  readDb: async () => readQuotexDbSync(),
  writeDb: async (db: QuotexDatabase) => {
    writeQuotexDbSync(db);
  },
};

async function startServer() {
  // Load persistent DB on boot so existing users & balances are ready immediately
  const initialDb = readQuotexDbSync();
  console.log(
    `[Quotex DB] Loaded ${initialDb.users.length} users, ${initialDb.deposits.length} deposits, ${initialDb.trades.length} trades from ${QUOTEX_DB_PATH}`
  );

  const app = express();
  registerQuotexApiRoutes(app, fileStorageAdapter);

  // Mount Vite middleware in development, or serve built static files in production
  const isProd = process.env.NODE_ENV === 'production';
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
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server listening on http://0.0.0.0:${PORT} (DB: ${QUOTEX_DB_PATH}, Resend -> ${ADMIN_EMAIL}, From -> ${RESEND_FROM_EMAIL})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
