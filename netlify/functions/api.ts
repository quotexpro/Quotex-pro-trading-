import express from 'express';
import serverless from 'serverless-http';
import { connectLambda, getStore } from '@netlify/blobs';
import fs from 'fs';
import path from 'path';
import {
  ADMIN_EMAIL,
  type DbStorageAdapter,
  type QuotexDatabase,
  hashPasswordScrypt,
  normalizeQuotexDatabase,
  registerQuotexApiRoutes,
  stripWrappingQuotes,
} from '../../server/quotexApp.ts';

const BLOBS_STORE_NAME = 'quotex-pro-db';
const BLOBS_DB_KEY = 'quotex_db';
const TMP_DB_PATH = path.join('/tmp', 'quotex_db.json');
const REPO_SEED_DB_PATH = path.resolve(process.cwd(), 'data', 'quotex_db.json');

function prepareInitialDb(parsed: Partial<QuotexDatabase>): {
  db: QuotexDatabase;
  mutated: boolean;
} {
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

  return { db, mutated };
}

function readTmpFallbackDb(): Partial<QuotexDatabase> | null {
  try {
    if (fs.existsSync(TMP_DB_PATH)) {
      return JSON.parse(fs.readFileSync(TMP_DB_PATH, 'utf8')) as Partial<QuotexDatabase>;
    }
  } catch {
    // ignore corrupt temp cache
  }
  return null;
}

function readRepoSeedDb(): Partial<QuotexDatabase> {
  try {
    if (fs.existsSync(REPO_SEED_DB_PATH)) {
      return JSON.parse(fs.readFileSync(REPO_SEED_DB_PATH, 'utf8')) as Partial<QuotexDatabase>;
    }
  } catch {
    // ignore missing or unreadable seed file
  }
  return {};
}

function writeTmpFallbackDb(db: QuotexDatabase) {
  try {
    fs.writeFileSync(TMP_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // ignore read-only /tmp errors
  }
}

const netlifyStorageAdapter: DbStorageAdapter = {
  dbLabel: 'netlify-blobs',
  async readDb(): Promise<QuotexDatabase> {
    let parsed: Partial<QuotexDatabase> | null = null;
    let usingBlobs = false;
    let seededFromRepo = false;

    try {
      const store = getStore({ name: BLOBS_STORE_NAME, consistency: 'strong' });
      const blobData = await store.get(BLOBS_DB_KEY, { type: 'json' });
      usingBlobs = true;
      if (blobData && typeof blobData === 'object') {
        parsed = blobData as Partial<QuotexDatabase>;
      } else {
        parsed = readTmpFallbackDb();
        if (!parsed) {
          parsed = readRepoSeedDb();
          seededFromRepo = true;
        }
      }
    } catch {
      parsed = readTmpFallbackDb();
      if (!parsed) {
        parsed = readRepoSeedDb();
        seededFromRepo = true;
      }
    }

    const { db, mutated } = prepareInitialDb(parsed || {});
    if (mutated || (usingBlobs && seededFromRepo)) {
      await this.writeDb(db);
    } else if (!usingBlobs && !fs.existsSync(TMP_DB_PATH)) {
      writeTmpFallbackDb(db);
    }
    return db;
  },

  async writeDb(db: QuotexDatabase): Promise<void> {
    writeTmpFallbackDb(db);
    try {
      const store = getStore({ name: BLOBS_STORE_NAME, consistency: 'strong' });
      await store.setJSON(BLOBS_DB_KEY, db);
    } catch {
      // Fallback to /tmp already completed if Blobs context is unavailable locally
    }
  },
};

const app = express();
registerQuotexApiRoutes(app, netlifyStorageAdapter);
const serverlessHandler = serverless(app);

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  rawUrl?: string;
  rawQuery?: string;
  queryStringParameters?: Record<string, string | undefined> | null;
  headers?: Record<string, string | undefined>;
  multiValueHeaders?: Record<string, string[] | undefined>;
  body?: string | null;
  isBase64Encoded?: boolean;
  blobs?: string;
}

function normalizeApiPath(rawPath: string): string {
  let normalized = rawPath || '/';
  if (normalized.startsWith('/.netlify/functions/api')) {
    normalized = '/api' + normalized.slice('/.netlify/functions/api'.length);
  } else if (!normalized.startsWith('/api')) {
    normalized = normalized.startsWith('/') ? `/api${normalized}` : `/api/${normalized}`;
  }
  if (normalized === '/api' || normalized === '/api/') {
    normalized = '/api/health';
  }
  return normalized;
}

async function proxyToExternalBackend(
  backendBaseUrl: string,
  event: NetlifyEvent,
  normalizedPath: string
) {
  let query = '';
  if (event.rawQuery) {
    query = `?${event.rawQuery}`;
  } else if (event.queryStringParameters) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(event.queryStringParameters)) {
      if (typeof v === 'string') qs.append(k, v);
    }
    const str = qs.toString();
    if (str) query = `?${str}`;
  }

  const baseUrl = new URL(backendBaseUrl);
  const target = new URL(`${normalizedPath}${query}`, baseUrl.origin);
  if (target.origin !== baseUrl.origin || !target.pathname.startsWith('/api')) {
    throw new Error('Invalid backend proxy target.');
  }
  const targetUrl = target.toString();
  const outgoingHeaders: Record<string, string> = {};
  for (const [key, val] of Object.entries(event.headers || {})) {
    const lower = key.toLowerCase();
    if (
      typeof val === 'string' &&
      lower !== 'host' &&
      lower !== 'content-length' &&
      lower !== 'connection'
    ) {
      outgoingHeaders[key] = val;
    }
  }

  const method = (event.httpMethod || 'GET').toUpperCase();
  const bodyBuffer =
    method === 'GET' || method === 'HEAD' || !event.body
      ? undefined
      : event.isBase64Encoded
      ? Buffer.from(event.body, 'base64')
      : event.body;

  const upstreamRes = await fetch(targetUrl, {
    method,
    headers: outgoingHeaders,
    body: bodyBuffer,
  });

  const text = await upstreamRes.text();
  return {
    statusCode: upstreamRes.status,
    headers: {
      'Content-Type': upstreamRes.headers.get('content-type') || 'application/json',
    },
    body: text,
  };
}

export async function handler(event: NetlifyEvent, context: Record<string, unknown>) {
  const normalizedPath = normalizeApiPath(event.path);

  const backendUrl = stripWrappingQuotes(
    process.env.API_BACKEND_URL || process.env.QUOTEX_BACKEND_URL || ''
  );
  if (backendUrl && /^https?:\/\//i.test(backendUrl)) {
    try {
      return await proxyToExternalBackend(backendUrl, event, normalizedPath);
    } catch (err: any) {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          success: false,
          error: err?.message || 'Unable to reach configured API backend.',
        }),
      };
    }
  }

  try {
    if (event.blobs && event.headers) {
      connectLambda(event as any);
    }
  } catch {
    // Fallback to /tmp storage when invoked outside Netlify Blobs runtime
  }

  const normalizedEvent: NetlifyEvent = {
    ...event,
    path: normalizedPath,
  };

  return serverlessHandler(normalizedEvent as any, context as any);
}
