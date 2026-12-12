import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const DEFAULT_ADMIN_EMAIL = 'tardingquotex614@gmail.com';
export const DEFAULT_FROM_EMAIL = 'Quotex Pro <onboarding@resend.dev>';

export function stripWrappingQuotes(value: string): string {
  return value.trim().replace(/^["'`\[\s]+|["'`\]\s]+$/g, '').trim();
}

export function resolveAdminEmail(raw?: string): string {
  const cleaned = stripWrappingQuotes(raw || '');
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return cleaned;
  }
  return DEFAULT_ADMIN_EMAIL;
}

export function resolveFromEmail(raw?: string): string {
  const cleaned = stripWrappingQuotes(raw || '');
  if (!cleaned) return DEFAULT_FROM_EMAIL;
  if (/^[^<>]+<\s*[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+\s*>$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleaned)) {
    return `Quotex Pro <${cleaned}>`;
  }
  const safeDisplayName = cleaned.replace(/[<>"]/g, '').trim();
  if (safeDisplayName) {
    return `${safeDisplayName} <onboarding@resend.dev>`;
  }
  return DEFAULT_FROM_EMAIL;
}

export const ADMIN_EMAIL = resolveAdminEmail(process.env.ADMIN_EMAIL).toLowerCase();
export const RESEND_FROM_EMAIL = resolveFromEmail(process.env.RESEND_FROM_EMAIL);

function loadFirebaseProjectId(): string {
  const envProjectId = stripWrappingQuotes(process.env.FIREBASE_PROJECT_ID || '');
  if (envProjectId) return envProjectId;

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    typeof __dirname !== 'undefined'
      ? path.resolve(__dirname, '..', 'firebase-applet-config.json')
      : '',
  ].filter(Boolean);

  for (const candidate of candidatePaths) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as { projectId?: string };
        if (typeof parsed?.projectId === 'string' && parsed.projectId.trim()) {
          return parsed.projectId.trim();
        }
      }
    } catch {
      // continue to next candidate path
    }
  }
  return 'titanium-solstice-qlczw';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

function collectConfiguredAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const rawSources = [
    process.env.ALLOWED_ORIGINS,
    process.env.CORS_ORIGINS,
    process.env.CORS_ORIGIN,
    process.env.NETLIFY_URL,
    process.env.URL,
    process.env.DEPLOY_URL,
    process.env.DEPLOY_PRIME_URL,
    process.env.APP_URL,
  ];
  for (const raw of rawSources) {
    if (!raw || typeof raw !== 'string') continue;
    for (const part of raw.split(',')) {
      const cleaned = stripWrappingQuotes(part);
      if (!cleaned) continue;
      try {
        const parsed = new URL(cleaned);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          origins.add(parsed.origin.toLowerCase());
        }
      } catch {
        // ignore invalid origin string
      }
    }
  }
  return origins;
}

export function isAllowedCorsOrigin(origin?: string | null, requestHost?: string | null): boolean {
  if (!origin || typeof origin !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const normalizedOrigin = parsed.origin.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  // Always allow same-origin host
  if (requestHost && typeof requestHost === 'string') {
    const cleanHost = requestHost.trim().toLowerCase();
    if (cleanHost && parsed.host.toLowerCase() === cleanHost) {
      return true;
    }
  }

  // Allow explicitly configured env origins (ALLOWED_ORIGINS, URL, DEPLOY_URL, APP_URL, etc.)
  const configured = collectConfiguredAllowedOrigins();
  if (configured.has(normalizedOrigin)) {
    return true;
  }

  // Allow local development origins
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
    return true;
  }

  // Allow verified HTTPS deployment domains (Netlify, Cloud Run, Firebase Hosting)
  if (parsed.protocol === 'https:') {
    if (
      hostname.endsWith('.netlify.app') ||
      hostname.endsWith('.netlify.live') ||
      hostname.endsWith('.run.app') ||
      hostname.endsWith('.web.app') ||
      hostname.endsWith('.firebaseapp.com')
    ) {
      return true;
    }
  }

  return false;
}

export function buildValidatedCorsHeaders(
  origin?: string | null,
  requestHost?: string | null
): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && isAllowedCorsOrigin(origin, requestHost)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let firebaseCertsCache: Record<string, string> = {};
let firebaseCertsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < firebaseCertsExpiresAt && Object.keys(firebaseCertsCache).length > 0) {
    return firebaseCertsCache;
  }
  const response = await fetch(FIREBASE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public keys (HTTP ${response.status}).`);
  }
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  const certs = (await response.json()) as Record<string, string>;
  firebaseCertsCache = certs;
  firebaseCertsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

export interface VerifiedFirebaseTokenPayload {
  uid: string;
  email: string;
  emailVerified: boolean;
  provider: 'google' | 'password';
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseTokenPayload | null> {
  if (!FIREBASE_PROJECT_ID || !idToken || typeof idToken !== 'string') return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      firebase?: { sign_in_provider?: string };
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 60) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    let certs = await getFirebasePublicCerts();
    let certPem = certs[header.kid];
    if (!certPem) {
      firebaseCertsExpiresAt = 0;
      certs = await getFirebasePublicCerts();
      certPem = certs[header.kid];
    }
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signature = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(certPem, signature)) return null;

    const cleanEmail = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (!cleanEmail || !isValidEmail(cleanEmail)) return null;

    const signInProvider =
      payload.firebase?.sign_in_provider === 'google.com' ? 'google' : 'password';
    return {
      uid: payload.sub,
      email: cleanEmail,
      emailVerified: Boolean(payload.email_verified),
      provider: signInProvider,
    };
  } catch (err) {
    console.warn('[Firebase Token Verify Error]', err);
    return null;
  }
}

export interface DbUserProfile {
  nickname?: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  country?: string;
  address?: string;
  avatarDataUrl?: string;
  emailVerified?: boolean;
}

export interface DbUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: 'CUSTOMER' | 'ADMIN';
  currency: 'USD' | 'PKR' | 'EUR';
  registeredAt: number;
  lastLoginAt: number;
  token?: string;
  activeTokens?: string[];
  profile?: DbUserProfile;
}

export interface DbWalletRecord {
  userId?: string;
  liveBalance: number;
  lockedBalance: number;
  updatedAt: number;
}

export interface ResetCodeRecord {
  code: string;
  expiresAt: number;
}

export interface SupportTicketReply {
  id: string;
  sender: 'CUSTOMER' | 'SUPPORT';
  senderEmail: string;
  text: string;
  createdAt: number;
}

export interface SupportTicketRecord {
  id: string;
  userId: string;
  userEmail: string;
  category: string;
  subject: string;
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: number;
  updatedAt: number;
  replies: SupportTicketReply[];
}

export interface QuotexDatabase {
  users: DbUserRecord[];
  wallets: Record<string, DbWalletRecord>;
  deposits: Array<Record<string, any>>;
  withdrawals: Array<Record<string, any>>;
  adminLogs: Array<Record<string, any>>;
  resolvedTrades: Record<string, any>;
  trades: Array<Record<string, any>>;
  balanceLedger: Array<Record<string, any>>;
  resetCodes: Record<string, ResetCodeRecord>;
  supportTickets?: SupportTicketRecord[];
  settings?: {
    liveWinRate: number;
    updatedAt?: number;
    updatedBy?: string;
  };
}

export interface DbStorageAdapter {
  readDb: () => Promise<QuotexDatabase>;
  writeDb: (db: QuotexDatabase) => Promise<void>;
  dbLabel: string;
}

export function roundCents(val: number): number {
  return Math.round(val * 100) / 100;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;

  // Modern salted scrypt format: scrypt:<saltHex>:<keyHex>
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, keyHex] = parts;
    try {
      const derived = crypto.scryptSync(password, salt, 64);
      const expected = Buffer.from(keyHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  // Legacy 64-char SHA-256 hashes from existing quotex_db.json accounts
  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    const expectedBuf = Buffer.from(storedHash, 'hex');
    const legacyCandidates = [`${password}_quotex_salt_v1`, password];
    for (const candidate of legacyCandidates) {
      const digestBuf = crypto.createHash('sha256').update(candidate).digest();
      if (digestBuf.length === expectedBuf.length && crypto.timingSafeEqual(digestBuf, expectedBuf)) {
        return true;
      }
    }
  }

  return false;
}

export function generateSessionToken(userId: string): string {
  const ts = Date.now();
  const randA = crypto.randomBytes(16).toString('hex');
  const randB = crypto.randomBytes(24).toString('hex');
  return `qx_${userId}:${ts}:${randA}:${randB}`;
}

export function toPublicUser(u: DbUserRecord) {
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    currency: u.currency || 'USD',
    registeredAt: u.registeredAt,
    lastLoginAt: u.lastLoginAt,
    profile: u.profile || undefined,
  };
}

export function getBearerToken(req: Request): string | null {
  const authHeader = req.header('authorization') || req.header('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

export function normalizeQuotexDatabase(parsed: Partial<QuotexDatabase>): {
  db: QuotexDatabase;
  mutated: boolean;
} {
  const db: QuotexDatabase = {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    wallets: parsed.wallets && typeof parsed.wallets === 'object' ? parsed.wallets : {},
    deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
    withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
    adminLogs: Array.isArray(parsed.adminLogs) ? parsed.adminLogs : [],
    resolvedTrades:
      parsed.resolvedTrades && typeof parsed.resolvedTrades === 'object' ? parsed.resolvedTrades : {},
    trades: Array.isArray(parsed.trades) ? parsed.trades : [],
    balanceLedger: Array.isArray(parsed.balanceLedger) ? parsed.balanceLedger : [],
    resetCodes:
      parsed.resetCodes && typeof parsed.resetCodes === 'object' ? parsed.resetCodes : {},
    supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
    settings:
      parsed.settings &&
      typeof parsed.settings === 'object' &&
      Number.isFinite(Number(parsed.settings.liveWinRate))
        ? {
            liveWinRate: Math.min(100, Math.max(5, Math.round(Number(parsed.settings.liveWinRate)))),
            updatedAt:
              typeof parsed.settings.updatedAt === 'number' ? parsed.settings.updatedAt : undefined,
            updatedBy:
              typeof parsed.settings.updatedBy === 'string' ? parsed.settings.updatedBy : undefined,
          }
        : { liveWinRate: 55 },
  };

  let mutated = false;

  // Normalize user roles & ensure every existing user has a wallet entry WITHOUT overwriting existing balances
  for (const user of db.users) {
    const expectedRole: 'ADMIN' | 'CUSTOMER' =
      user.email.trim().toLowerCase() === ADMIN_EMAIL ? 'ADMIN' : 'CUSTOMER';
    if (user.role !== expectedRole) {
      user.role = expectedRole;
      mutated = true;
    }
    if (!db.wallets[user.id]) {
      db.wallets[user.id] = {
        userId: user.id,
        liveBalance: 0,
        lockedBalance: 0,
        updatedAt: Date.now(),
      };
      mutated = true;
    }
  }

  return { db, mutated };
}

export function ensureUserWallet(db: QuotexDatabase, userId: string): DbWalletRecord {
  if (!db.wallets[userId]) {
    db.wallets[userId] = {
      userId,
      liveBalance: 0,
      lockedBalance: 0,
      updatedAt: Date.now(),
    };
  }
  return db.wallets[userId];
}

function findUserByToken(db: QuotexDatabase, token: string | null): DbUserRecord | null {
  if (!token) return null;
  return (
    db.users.find(
      (u) =>
        (Array.isArray(u.activeTokens) && u.activeTokens.includes(token)) ||
        (typeof u.token === 'string' && u.token === token)
    ) || null
  );
}

function addUserSessionToken(user: DbUserRecord, token: string) {
  if (!Array.isArray(user.activeTokens)) {
    user.activeTokens = user.token ? [user.token] : [];
  }
  user.activeTokens.push(token);
  if (user.activeTokens.length > 40) {
    user.activeTokens = user.activeTokens.slice(-40);
  }
  user.token = token;
}

export function registerQuotexApiRoutes(app: Express, storage: DbStorageAdapter) {
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.header('origin');
    const requestHost = req.header('x-forwarded-host') || req.header('host');
    const corsHeaders = buildValidatedCorsHeaders(origin, requestHost);
    for (const [key, value] of Object.entries(corsHeaders)) {
      res.setHeader(key, value);
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '8mb' }));
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (Buffer.isBuffer(req.body)) {
      try {
        req.body = JSON.parse(req.body.toString('utf8'));
      } catch {
        // leave unparsed if non-JSON
      }
    }
    next();
  });

  async function requireAuth(
    req: Request,
    res: Response
  ): Promise<{ db: QuotexDatabase; user: DbUserRecord; token: string } | null> {
    const token = getBearerToken(req);
    if (!token) {
      res.status(401).json({ success: false, error: 'Authentication required. Please log in.' });
      return null;
    }
    const db = await storage.readDb();
    const user = findUserByToken(db, token);
    if (!user) {
      res.status(401).json({ success: false, error: 'Session expired. Please log in again.' });
      return null;
    }
    return { db, user, token };
  }

  async function requireAdminAuth(
    req: Request,
    res: Response
  ): Promise<{ db: QuotexDatabase; admin: DbUserRecord; token: string } | null> {
    const auth = await requireAuth(req, res);
    if (!auth) return null;
    if (auth.user.role !== 'ADMIN' || auth.user.email.trim().toLowerCase() !== ADMIN_EMAIL) {
      res.status(403).json({ success: false, error: 'Access denied: Admin privileges required.' });
      return null;
    }
    return { db: auth.db, admin: auth.user, token: auth.token };
  }

  app.get('/api/health', async (_req: Request, res: Response) => {
    const db = await storage.readDb();
    res.json({
      ok: true,
      dbUsers: db.users.length,
      storage: storage.dbLabel,
      emailProvider: 'resend',
      resendConfigured: Boolean(stripWrappingQuotes(process.env.RESEND_API_KEY || '')),
      adminEmail: ADMIN_EMAIL,
      fromEmail: RESEND_FROM_EMAIL,
    });
  });

  // =========================================================================
  // Persistent Authentication & Session API
  // =========================================================================

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const { email, password, currency } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password.trim() : '';
    const validCurrency: 'USD' | 'PKR' | 'EUR' =
      currency === 'PKR' || currency === 'EUR' ? currency : 'USD';

    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      res.status(400).json({ success: false, error: 'Please enter a valid Gmail / Email address.' });
      return;
    }
    if (!cleanPassword || cleanPassword.length < 6) {
      res.status(400).json({ success: false, error: 'Password must be at least 6 characters.' });
      return;
    }

    const db = await storage.readDb();

    // Strictly prevent duplicate accounts — NEVER overwrite or reset an existing account!
    const existing = db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (existing) {
      res.status(409).json({
        success: false,
        code: 'EMAIL_ALREADY_REGISTERED',
        error: 'An account with this email is already registered! Please log in instead.',
      });
      return;
    }

    const isAdmin = cleanEmail === ADMIN_EMAIL;
    let newUserId = isAdmin
      ? 'ADMIN-2E959D'
      : `QX-${Math.floor(100000 + Math.random() * 900000)}`;
    while (db.users.some((u) => u.id === newUserId)) {
      newUserId = `QX-${Math.floor(100000 + Math.random() * 900000)}`;
    }

    const now = Date.now();
    const token = generateSessionToken(newUserId);
    const newUser: DbUserRecord = {
      id: newUserId,
      email: cleanEmail,
      passwordHash: hashPasswordScrypt(cleanPassword),
      role: isAdmin ? 'ADMIN' : 'CUSTOMER',
      currency: validCurrency,
      registeredAt: now,
      lastLoginAt: now,
      token,
      activeTokens: [token],
    };

    db.users.push(newUser);
    const wallet: DbWalletRecord = {
      userId: newUserId,
      liveBalance: 0,
      lockedBalance: 0,
      updatedAt: now,
    };
    db.wallets[newUserId] = wallet;
    await storage.writeDb(db);

    res.status(201).json({
      success: true,
      user: toPublicUser(newUser),
      token,
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const cleanPassword = rawPassword.trim();

    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ success: false, error: 'Email and password are required.' });
      return;
    }

    const db = await storage.readDb();
    const user = db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (!user) {
      res.status(401).json({
        success: false,
        code: 'ACCOUNT_NOT_FOUND',
        error:
          'Account not found on this server. Please tap "Continue with Google" for permanent cloud login, or register your email.',
      });
      return;
    }

    if (user.passwordHash.startsWith('firebase:')) {
      res.status(401).json({
        success: false,
        code: 'GOOGLE_ACCOUNT_ONLY',
        error:
          'This Gmail is linked with Google Sign-In. Please tap "Continue with Google" above, or use "Forgot password?" to set a password.',
      });
      return;
    }

    const passwordMatches =
      verifyPasswordHash(rawPassword, user.passwordHash) ||
      (cleanPassword !== rawPassword && verifyPasswordHash(cleanPassword, user.passwordHash));

    if (!passwordMatches) {
      res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Incorrect email or password.',
      });
      return;
    }

    // Transparently upgrade legacy SHA-256 hashes to salted scrypt on verified login
    if (!user.passwordHash.startsWith('scrypt:')) {
      user.passwordHash = hashPasswordScrypt(cleanPassword);
    }

    const isDesignatedAdmin = cleanEmail === ADMIN_EMAIL;
    user.role = isDesignatedAdmin ? 'ADMIN' : 'CUSTOMER';
    user.lastLoginAt = Date.now();
    const token = generateSessionToken(user.id);
    addUserSessionToken(user, token);

    const wallet = ensureUserWallet(db, user.id);
    await storage.writeDb(db);

    res.json({
      success: true,
      user: toPublicUser(user),
      token,
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  // Cryptographically verified Firebase Auth session bridge
  app.post('/api/auth/firebase-session', async (req: Request, res: Response) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const requestedCurrency = req.body?.currency;
    const validCurrency: 'USD' | 'PKR' | 'EUR' =
      requestedCurrency === 'PKR' || requestedCurrency === 'EUR' ? requestedCurrency : 'USD';

    if (!idToken) {
      res.status(400).json({ success: false, error: 'Firebase ID token is required.' });
      return;
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      res.status(401).json({
        success: false,
        error: 'Invalid or expired Firebase authentication token. Please sign in again.',
      });
      return;
    }

    const db = await storage.readDb();
    let user = db.users.find((u) => u.email.trim().toLowerCase() === verified.email);
    const now = Date.now();
    const isDesignatedAdmin = verified.email === ADMIN_EMAIL;

    // Prevent unverified Firebase email accounts from claiming pre-existing local or admin accounts
    if (
      (isDesignatedAdmin || (user && !user.passwordHash.startsWith('firebase:'))) &&
      !verified.emailVerified
    ) {
      res.status(403).json({
        success: false,
        code: 'EMAIL_VERIFICATION_REQUIRED',
        error:
          'Please verify your email address via the link sent to your inbox, or continue with Google.',
      });
      return;
    }

    if (!user) {
      let newUserId = isDesignatedAdmin
        ? 'ADMIN-2E959D'
        : `QX-${Math.floor(100000 + Math.random() * 900000)}`;
      while (db.users.some((u) => u.id === newUserId)) {
        newUserId = `QX-${Math.floor(100000 + Math.random() * 900000)}`;
      }
      user = {
        id: newUserId,
        email: verified.email,
        passwordHash: `firebase:${verified.uid}`,
        role: isDesignatedAdmin ? 'ADMIN' : 'CUSTOMER',
        currency: validCurrency,
        registeredAt: now,
        lastLoginAt: now,
        activeTokens: [],
      };
      db.users.push(user);
    } else {
      user.role = isDesignatedAdmin ? 'ADMIN' : 'CUSTOMER';
      user.lastLoginAt = now;
    }

    const token = generateSessionToken(user.id);
    addUserSessionToken(user, token);

    const wallet = ensureUserWallet(db, user.id);
    await storage.writeDb(db);

    res.json({
      success: true,
      user: toPublicUser(user),
      token,
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const token = getBearerToken(req);
    if (token) {
      const db = await storage.readDb();
      const user = findUserByToken(db, token);
      if (user) {
        user.activeTokens = (user.activeTokens || []).filter((t) => t !== token);
        if (user.token === token) {
          user.token = user.activeTokens[user.activeTokens.length - 1] || undefined;
        }
        await storage.writeDb(db);
      }
    }
    res.json({ success: true, message: 'Logged out successfully.' });
  });

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    res.json({
      success: true,
      user: toPublicUser(auth.user),
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  app.post('/api/auth/currency', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { currency } = req.body || {};
    if (currency !== 'USD' && currency !== 'PKR' && currency !== 'EUR') {
      res.status(400).json({ success: false, error: 'Invalid currency.' });
      return;
    }
    auth.user.currency = currency;
    await storage.writeDb(auth.db);
    res.json({ success: true, user: toPublicUser(auth.user) });
  });

  app.post('/api/auth/profile', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const body = req.body || {};
    const sanitizeText = (val: unknown, maxLen: number): string | undefined => {
      if (typeof val !== 'string') return undefined;
      return val.trim().slice(0, maxLen);
    };

    const nextProfile: DbUserProfile = {
      ...(auth.user.profile || {}),
    };

    const nickname = sanitizeText(body.nickname, 40);
    const firstName = sanitizeText(body.firstName, 60);
    const lastName = sanitizeText(body.lastName, 60);
    const dateOfBirth = sanitizeText(body.dateOfBirth, 20);
    const country = sanitizeText(body.country, 60);
    const address = sanitizeText(body.address, 200);

    if (nickname !== undefined) nextProfile.nickname = nickname;
    if (firstName !== undefined) nextProfile.firstName = firstName;
    if (lastName !== undefined) nextProfile.lastName = lastName;
    if (dateOfBirth !== undefined) nextProfile.dateOfBirth = dateOfBirth;
    if (country !== undefined) nextProfile.country = country;
    if (address !== undefined) nextProfile.address = address;
    if (typeof body.emailVerified === 'boolean') {
      nextProfile.emailVerified = body.emailVerified;
    }
    if (typeof body.avatarDataUrl === 'string') {
      const trimmedAvatar = body.avatarDataUrl.trim();
      if (trimmedAvatar === '') {
        delete nextProfile.avatarDataUrl;
      } else if (
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmedAvatar) &&
        trimmedAvatar.length <= 350000
      ) {
        nextProfile.avatarDataUrl = trimmedAvatar;
      }
    }

    auth.user.profile = nextProfile;
    await storage.writeDb(auth.db);
    res.json({
      success: true,
      user: toPublicUser(auth.user),
      message: 'Personal data saved successfully!',
    });
  });

  app.post('/api/auth/send-reset-code', async (req: Request, res: Response) => {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const db = await storage.readDb();
    const user = db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'No Quotex account found with this email. Please check the email or register.',
      });
      return;
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    db.resetCodes[cleanEmail] = {
      code,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    await storage.writeDb(db);

    res.json({
      success: true,
      message: 'Verification code generated successfully.',
      code,
      email: cleanEmail,
    });
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const trimmedCode = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const cleanNewPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    const db = await storage.readDb();
    const user = db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (!user) {
      res.status(404).json({ success: false, error: 'Account not found with this email.' });
      return;
    }
    if (!cleanNewPassword || cleanNewPassword.length < 6) {
      res.status(400).json({ success: false, error: 'New password must be at least 6 characters.' });
      return;
    }

    const recorded = db.resetCodes[cleanEmail];
    const isValidStored =
      recorded && recorded.code === trimmedCode && Date.now() <= recorded.expiresAt;

    if (!isValidStored) {
      res.status(400).json({ success: false, error: 'Invalid or expired verification code.' });
      return;
    }

    user.passwordHash = hashPasswordScrypt(cleanNewPassword);
    delete db.resetCodes[cleanEmail];
    const token = generateSessionToken(user.id);
    user.activeTokens = [token];
    user.token = token;
    user.lastLoginAt = Date.now();

    const wallet = ensureUserWallet(db, user.id);
    await storage.writeDb(db);

    res.json({
      success: true,
      message: 'Password updated successfully! You are now logged in.',
      user: toPublicUser(user),
      token,
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  app.post('/api/auth/change-password', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({
        success: false,
        error: 'New password must be at least 6 characters.',
      });
      return;
    }

    const isGoogleOnlyAccount = auth.user.passwordHash.startsWith('firebase:');
    if (!isGoogleOnlyAccount) {
      if (!currentPassword) {
        res.status(400).json({
          success: false,
          error: 'Current password is required.',
        });
        return;
      }

      const matches =
        verifyPasswordHash(currentPassword, auth.user.passwordHash) ||
        verifyPasswordHash(currentPassword.trim(), auth.user.passwordHash);

      if (!matches) {
        res.status(400).json({ success: false, error: 'Current password is incorrect.' });
        return;
      }
    }

    auth.user.passwordHash = hashPasswordScrypt(newPassword);
    await storage.writeDb(auth.db);

    res.json({
      success: true,
      message: 'Password changed successfully!',
    });
  });

  // =========================================================================
  // Wallet & Trading API
  // =========================================================================

  app.get('/api/trading/settings', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const rate = auth.db.settings?.liveWinRate;
    const liveWinRate = Number.isFinite(Number(rate))
      ? Math.min(100, Math.max(5, Math.round(Number(rate))))
      : 55;
    res.json({ success: true, liveWinRate });
  });

  app.post('/api/admin/settings/live-win-rate', async (req: Request, res: Response) => {
    const adminAuth = await requireAdminAuth(req, res);
    if (!adminAuth) return;

    const rawRate = Number(req.body?.liveWinRate);
    if (!Number.isFinite(rawRate) || rawRate < 5 || rawRate > 100) {
      res.status(400).json({
        success: false,
        error: 'Live win rate must be a valid number between 5 and 100.',
      });
      return;
    }

    const clamped = Math.min(100, Math.max(5, Math.round(rawRate)));
    const now = Date.now();
    adminAuth.db.settings = {
      liveWinRate: clamped,
      updatedAt: now,
      updatedBy: adminAuth.admin.email,
    };

    adminAuth.db.adminLogs.unshift({
      id: `LOG-${now}-${Math.floor(Math.random() * 999)}`,
      action: 'UPDATE_LIVE_WIN_RATE',
      adminEmail: adminAuth.admin.email,
      details: `Live Account trade win rate set to ${clamped}%`,
      timestamp: now,
    });
    if (adminAuth.db.adminLogs.length > 200) {
      adminAuth.db.adminLogs = adminAuth.db.adminLogs.slice(0, 200);
    }

    await storage.writeDb(adminAuth.db);
    res.json({
      success: true,
      liveWinRate: clamped,
      message: `Live Account win rate updated to ${clamped}%.`,
    });
  });

  app.get('/api/wallet', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    res.json({
      success: true,
      user: {
        id: auth.user.id,
        email: auth.user.email,
        role: auth.user.role,
        currency: auth.user.currency,
      },
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
        updatedAt: wallet.updatedAt,
      },
    });
  });

  app.get('/api/trades', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const emailLower = auth.user.email.trim().toLowerCase();
    const trades = auth.db.trades.filter(
      (t) =>
        t.userId === auth.user.id ||
        (typeof t.userEmail === 'string' && t.userEmail.trim().toLowerCase() === emailLower)
    );
    res.json({ success: true, trades });
  });

  app.post('/api/trades', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const params = req.body || {};
    const wallet = ensureUserWallet(auth.db, auth.user.id);

    const existing = auth.db.trades.find((t) => t.id === params.id && t.userId === auth.user.id);
    if (existing) {
      res.json({ success: true, trade: existing, liveBalance: wallet.liveBalance });
      return;
    }

    const cleanAmount = roundCents(Number(params.amount));
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      res.status(400).json({ success: false, error: 'Invalid trade stake amount.' });
      return;
    }

    const accountType = params.accountType === 'demo' ? 'demo' : 'live';
    if (accountType === 'live') {
      if (wallet.liveBalance < cleanAmount) {
        res.status(400).json({
          success: false,
          error: `Insufficient Live balance ($${wallet.liveBalance.toFixed(2)}) for $${cleanAmount.toFixed(2)} trade.`,
        });
        return;
      }
      wallet.liveBalance = roundCents(wallet.liveBalance - cleanAmount);
      wallet.updatedAt = Date.now();
      auth.db.wallets[auth.user.id] = wallet;
    }

    const trade = {
      id: String(params.id || `trade-${Date.now()}`),
      userId: auth.user.id,
      userEmail: auth.user.email,
      accountType,
      assetId: String(params.assetId || 'OTC'),
      assetName: String(params.assetName || 'Asset'),
      direction: params.direction === 'DOWN' ? 'DOWN' : 'UP',
      amount: cleanAmount,
      openPrice: Number(params.openPrice) || 0,
      openTime: Number(params.openTime) || Date.now(),
      duration: Number(params.duration) || 5,
      payoutPercent: Number(params.payoutPercent) || 85,
      status: 'OPEN',
    };

    auth.db.trades.unshift(trade);
    await storage.writeDb(auth.db);

    res.json({ success: true, trade, liveBalance: wallet.liveBalance });
  });

  app.post('/api/trades/settle', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const params = req.body || {};
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    let trade = auth.db.trades.find((t) => t.id === params.tradeId && t.userId === auth.user.id);

    if (!trade && typeof params.amount === 'number' && params.accountType === 'live') {
      const cleanAmt = roundCents(params.amount);
      if (wallet.liveBalance >= cleanAmt) {
        wallet.liveBalance = roundCents(wallet.liveBalance - cleanAmt);
        trade = {
          id: String(params.tradeId),
          userId: auth.user.id,
          userEmail: auth.user.email,
          accountType: 'live',
          assetId: String(params.assetId || 'OTC'),
          assetName: String(params.assetName || 'Asset'),
          direction: params.direction === 'DOWN' ? 'DOWN' : 'UP',
          amount: cleanAmt,
          openPrice: Number(params.openPrice) || 0,
          openTime: Number(params.openTime) || Date.now(),
          duration: Number(params.duration) || 5,
          payoutPercent: Number(params.payoutPercent) || 85,
          status: 'OPEN',
        };
        auth.db.trades.unshift(trade);
      }
    }

    if (!trade) {
      res.status(400).json({ success: false, error: 'Trade record not found.' });
      return;
    }

    if (trade.status !== 'OPEN') {
      res.json({ success: true, trade, liveBalance: wallet.liveBalance });
      return;
    }

    const status = params.status === 'WON' ? 'WON' : 'LOST';
    trade.status = status;
    trade.closePrice = Number(params.closePrice) || trade.openPrice;
    trade.closeTime = Number(params.closeTime) || Date.now();
    trade.resolvedAt = Date.now();

    if (status === 'WON') {
      const profit = roundCents(trade.amount * (trade.payoutPercent / 100));
      trade.payoutAmount = profit;
      trade.netPnL = profit;
      if (trade.accountType === 'live') {
        wallet.liveBalance = roundCents(wallet.liveBalance + trade.amount + profit);
        wallet.updatedAt = Date.now();
        auth.db.wallets[auth.user.id] = wallet;
      }
    } else {
      trade.payoutAmount = 0;
      trade.netPnL = -trade.amount;
      if (trade.accountType === 'live') {
        wallet.updatedAt = Date.now();
        auth.db.wallets[auth.user.id] = wallet;
      }
    }

    await storage.writeDb(auth.db);
    res.json({ success: true, trade, liveBalance: wallet.liveBalance });
  });

  app.post('/api/trades/resolve', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const tradeId = String(req.body?.tradeId || '');
    const delta = Number(req.body?.delta || 0);
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    if (Number.isFinite(delta) && delta !== 0 && !auth.db.resolvedTrades[tradeId]) {
      wallet.liveBalance = Math.max(0, roundCents(wallet.liveBalance + delta));
      wallet.updatedAt = Date.now();
      auth.db.wallets[auth.user.id] = wallet;
      if (tradeId) auth.db.resolvedTrades[tradeId] = { delta, resolvedAt: Date.now() };
      await storage.writeDb(auth.db);
    }
    res.json({ success: true, tradeId, liveBalance: wallet.liveBalance });
  });

  // =========================================================================
  // Customer Deposits & Withdrawals API
  // =========================================================================

  app.get('/api/deposits/my', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    const emailLower = auth.user.email.trim().toLowerCase();
    const deposits =
      auth.user.role === 'ADMIN' && emailLower === ADMIN_EMAIL
        ? auth.db.deposits
        : auth.db.deposits.filter(
            (d) =>
              d.userId === auth.user.id ||
              (typeof d.userEmail === 'string' && d.userEmail.trim().toLowerCase() === emailLower)
          );
    res.json({
      success: true,
      deposits,
      liveBalance: wallet.liveBalance,
    });
  });

  app.post('/api/deposits', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const params = req.body || {};
    const parsedAmount = roundCents(Number(params.amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 10) {
      res.status(400).json({ success: false, error: 'Minimum deposit is $10.00' });
      return;
    }

    const cleanTxId = String(params.txId || '').trim().toUpperCase();
    if (!cleanTxId || cleanTxId === 'TID-FAILED') {
      res.status(400).json({ success: false, error: 'Valid Transaction ID (TID) is required.' });
      return;
    }

    const duplicate = auth.db.deposits.some(
      (d) =>
        typeof d.txId === 'string' &&
        d.txId.trim().toUpperCase() === cleanTxId &&
        (d.status === 'PENDING' || d.status === 'APPROVED')
    );
    if (duplicate) {
      res.status(400).json({
        success: false,
        error: `Duplicate deposit detected: Transaction ID "${cleanTxId}" has already been submitted or approved.`,
      });
      return;
    }

    let depositId = `DEP-${Math.floor(100000 + Math.random() * 900000)}`;
    while (auth.db.deposits.some((d) => d.id === depositId)) {
      depositId = `DEP-${Math.floor(100000 + Math.random() * 900000)}`;
    }

    const rawBonusPercent = params.bonusPercent === undefined ? 100 : Number(params.bonusPercent);
    const cleanBonusPercent = Number.isFinite(rawBonusPercent)
      ? Math.min(100, Math.max(0, Math.round(rawBonusPercent)))
      : 100;
    const bonusAmount = roundCents(parsedAmount * (cleanBonusPercent / 100));
    const totalCreditAmount = roundCents(parsedAmount + bonusAmount);

    const deposit = {
      id: depositId,
      userId: auth.user.id,
      userEmail: auth.user.email,
      amount: parsedAmount,
      bonusPercent: cleanBonusPercent,
      bonusAmount,
      totalCreditAmount,
      txId: cleanTxId,
      method: String(params.method || 'Payment Gateway'),
      methodId: String(params.methodId || 'binance'),
      time: Date.now(),
      status: 'PENDING',
      credited: false,
      screenshotData: typeof params.screenshotData === 'string' ? params.screenshotData : undefined,
      aiVerification: params.aiVerification,
    };

    auth.db.deposits.unshift(deposit);
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    await storage.writeDb(auth.db);

    res.status(201).json({
      success: true,
      deposit,
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
        updatedAt: wallet.updatedAt,
      },
      liveBalance: wallet.liveBalance,
      message:
        bonusAmount > 0
          ? `Deposit request submitted ($${parsedAmount.toFixed(2)} + $${bonusAmount.toFixed(2)} [${cleanBonusPercent}% Bonus] = $${totalCreditAmount.toFixed(2)})! Status: PENDING Admin Approval.`
          : 'Deposit request submitted! Status: PENDING Admin Approval.',
    });
  });

  app.get('/api/withdrawals/my', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const emailLower = auth.user.email.trim().toLowerCase();
    const withdrawals =
      auth.user.role === 'ADMIN' && emailLower === ADMIN_EMAIL
        ? auth.db.withdrawals
        : auth.db.withdrawals.filter(
            (w) =>
              w.userId === auth.user.id ||
              (typeof w.userEmail === 'string' && w.userEmail.trim().toLowerCase() === emailLower)
          );
    res.json({ success: true, withdrawals });
  });

  app.post('/api/withdrawals', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const params = req.body || {};
    const wallet = ensureUserWallet(auth.db, auth.user.id);
    const cleanAmount = roundCents(Number(params.amount));

    if (!Number.isFinite(cleanAmount) || cleanAmount < 50) {
      res.status(400).json({ success: false, error: 'Minimum withdrawal amount is $50.' });
      return;
    }
    if (wallet.liveBalance < cleanAmount) {
      res.status(400).json({ success: false, error: 'Insufficient Live balance for withdrawal.' });
      return;
    }
    const dest = String(params.destinationAccount || '').trim();
    if (!dest) {
      res.status(400).json({ success: false, error: 'Destination account is required.' });
      return;
    }

    wallet.liveBalance = roundCents(wallet.liveBalance - cleanAmount);
    wallet.lockedBalance = roundCents(wallet.lockedBalance + cleanAmount);
    wallet.updatedAt = Date.now();
    auth.db.wallets[auth.user.id] = wallet;

    const withdrawal = {
      id: `WTH-${Math.floor(100000 + Math.random() * 900000)}`,
      userId: auth.user.id,
      userEmail: auth.user.email,
      amount: cleanAmount,
      method: String(params.method || 'Bank / Gateway'),
      methodId: String(params.methodId || 'binance'),
      destinationAccount: dest,
      accountTitle: typeof params.accountTitle === 'string' ? params.accountTitle.trim() : undefined,
      time: Date.now(),
      status: 'PENDING',
    };

    auth.db.withdrawals.unshift(withdrawal);
    await storage.writeDb(auth.db);

    res.status(201).json({
      success: true,
      withdrawal,
      liveBalance: wallet.liveBalance,
      message: 'Withdrawal request registered as PENDING.',
    });
  });

  app.post('/api/withdrawals/:id/cancel', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const { id } = req.params;
    const emailLower = auth.user.email.trim().toLowerCase();
    const w = auth.db.withdrawals.find(
      (x) =>
        x.id === id &&
        (x.userId === auth.user.id ||
          (typeof x.userEmail === 'string' && x.userEmail.trim().toLowerCase() === emailLower))
    );

    if (!w) {
      res.status(404).json({ success: false, error: 'Withdrawal record not found.' });
      return;
    }
    if (w.status !== 'PENDING') {
      res.status(400).json({ success: false, error: 'Only PENDING withdrawals can be cancelled.' });
      return;
    }

    const wallet = ensureUserWallet(auth.db, auth.user.id);
    wallet.liveBalance = roundCents(wallet.liveBalance + Number(w.amount));
    wallet.lockedBalance = Math.max(0, roundCents(wallet.lockedBalance - Number(w.amount)));
    wallet.updatedAt = Date.now();
    auth.db.wallets[auth.user.id] = wallet;

    w.status = 'CANCELLED';
    w.cancelledAt = Date.now();
    await storage.writeDb(auth.db);

    res.json({
      success: true,
      withdrawal: w,
      liveBalance: wallet.liveBalance,
      message: `Withdrawal #${id} cancelled. $${Number(w.amount).toFixed(2)} returned to Live wallet.`,
    });
  });

  // =========================================================================
  // Customer Service / Support Ticket Endpoints
  // =========================================================================

  const ALLOWED_SUPPORT_CATEGORIES = new Set([
    'Deposit Issue',
    'Withdrawal / Payout',
    'Account & Verification',
    'Trading / Chart Issue',
    'Bonus & Promotions',
    'Other',
  ]);

  app.get('/api/support/tickets', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const allTickets = Array.isArray(auth.db.supportTickets) ? auth.db.supportTickets : [];
    const visibleTickets =
      auth.user.role === 'ADMIN'
        ? allTickets
        : allTickets.filter((t) => t.userId === auth.user.id);

    const sorted = [...visibleTickets].sort(
      (a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)
    );
    res.json({ success: true, tickets: sorted });
  });

  app.post('/api/support/tickets', async (req: Request, res: Response) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : 'Other';
    const category = ALLOWED_SUPPORT_CATEGORIES.has(rawCategory) ? rawCategory : 'Other';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (subject.length < 3 || subject.length > 120) {
      res
        .status(400)
        .json({ success: false, error: 'Please enter a subject between 3 and 120 characters.' });
      return;
    }
    if (message.length < 5 || message.length > 2000) {
      res
        .status(400)
        .json({ success: false, error: 'Please describe your issue (5 to 2000 characters).' });
      return;
    }

    const now = Date.now();
    const ticket: SupportTicketRecord = {
      id: `SUP-${Math.floor(100000 + Math.random() * 900000)}`,
      userId: auth.user.id,
      userEmail: auth.user.email,
      category,
      subject,
      message,
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
      replies: [],
    };

    if (!Array.isArray(auth.db.supportTickets)) {
      auth.db.supportTickets = [];
    }
    auth.db.supportTickets.unshift(ticket);
    await storage.writeDb(auth.db);

    res.status(201).json({
      success: true,
      ticket,
      message: `Support request #${ticket.id} submitted successfully.`,
    });
  });

  app.post('/api/admin/support/tickets/:id/reply', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;

    const { id } = req.params;
    const replyText = typeof req.body?.reply === 'string' ? req.body.reply.trim() : '';
    const requestedStatus =
      typeof req.body?.status === 'string' ? req.body.status.trim().toUpperCase() : '';

    if (replyText.length < 1 || replyText.length > 2000) {
      res
        .status(400)
        .json({ success: false, error: 'Reply message must be between 1 and 2000 characters.' });
      return;
    }

    const list = Array.isArray(auth.db.supportTickets) ? auth.db.supportTickets : [];
    const ticket = list.find((t) => t.id === id);
    if (!ticket) {
      res.status(404).json({ success: false, error: `Support ticket #${id} not found.` });
      return;
    }

    const now = Date.now();
    if (!Array.isArray(ticket.replies)) {
      ticket.replies = [];
    }
    ticket.replies.push({
      id: `REP-${now}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'SUPPORT',
      senderEmail: auth.admin.email,
      text: replyText,
      createdAt: now,
    });

    if (
      requestedStatus === 'OPEN' ||
      requestedStatus === 'IN_PROGRESS' ||
      requestedStatus === 'RESOLVED'
    ) {
      ticket.status = requestedStatus;
    } else if (ticket.status === 'OPEN') {
      ticket.status = 'IN_PROGRESS';
    }
    ticket.updatedAt = now;

    await storage.writeDb(auth.db);
    res.json({ success: true, ticket, message: `Reply sent to ticket #${ticket.id}.` });
  });

  // =========================================================================
  // Strict Admin-Only Management Endpoints
  // =========================================================================

  app.get('/api/admin/deposits', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    res.json({ success: true, deposits: auth.db.deposits });
  });

  app.post('/api/admin/deposits/:id/approve', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;

    const { id } = req.params;
    const deposit = auth.db.deposits.find((d) => d.id === id);
    if (!deposit) {
      res.status(404).json({ success: false, error: `Deposit #${id} not found.` });
      return;
    }
    if (deposit.status === 'REJECTED') {
      res.status(400).json({ success: false, error: 'Rejected deposits cannot be approved.' });
      return;
    }

    const matchedUser =
      auth.db.users.find((u) => u.id === deposit.userId) ||
      auth.db.users.find(
        (u) =>
          typeof deposit.userEmail === 'string' &&
          u.email.trim().toLowerCase() === deposit.userEmail.trim().toLowerCase()
      );
    const targetUid = matchedUser?.id || deposit.userId;
    const wallet = ensureUserWallet(auth.db, targetUid);

    if (deposit.status === 'APPROVED' && deposit.credited) {
      res.json({
        success: true,
        message: `Deposit #${id} was already approved.`,
        deposit,
        customerNewBalance: wallet.liveBalance,
        wallet,
      });
      return;
    }

    const bonusAmt =
      typeof deposit.bonusAmount === 'number'
        ? roundCents(deposit.bonusAmount)
        : deposit.bonusPercent
        ? roundCents(Number(deposit.amount) * (Number(deposit.bonusPercent) / 100))
        : 0;
    const totalCredit =
      typeof deposit.totalCreditAmount === 'number'
        ? roundCents(deposit.totalCreditAmount)
        : roundCents(Number(deposit.amount) + bonusAmt);

    const prevBal = wallet.liveBalance;
    wallet.liveBalance = roundCents(wallet.liveBalance + totalCredit);
    wallet.updatedAt = Date.now();
    auth.db.wallets[targetUid] = wallet;

    if (matchedUser) {
      deposit.userId = matchedUser.id;
    }
    deposit.bonusAmount = bonusAmt;
    deposit.totalCreditAmount = totalCredit;
    deposit.status = 'APPROVED';
    deposit.credited = true;
    deposit.reviewedAt = Date.now();
    deposit.reviewedBy = auth.admin.email;
    deposit.reviewedVia = 'ADMIN_PORTAL';

    const creditSummary =
      bonusAmt > 0
        ? `$${Number(deposit.amount).toFixed(2)} + $${bonusAmt.toFixed(2)} (${deposit.bonusPercent ?? 100}% Bonus) = $${totalCredit.toFixed(2)}`
        : `$${Number(deposit.amount).toFixed(2)}`;

    auth.db.adminLogs.unshift({
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      adminEmail: auth.admin.email,
      action: 'DEPOSIT_APPROVED',
      targetDepositId: deposit.id,
      targetUserId: targetUid,
      targetUserEmail: deposit.userEmail,
      amount: totalCredit,
      previousBalance: prevBal,
      newBalance: wallet.liveBalance,
      details: `Approved deposit #${deposit.id} (${creditSummary}) for ${deposit.userEmail}`,
    });

    await storage.writeDb(auth.db);

    res.json({
      success: true,
      message: `Deposit #${id} successfully approved! ${creditSummary} credited to ${deposit.userEmail}.`,
      deposit,
      customerNewBalance: wallet.liveBalance,
      wallet,
    });
  });

  app.post('/api/admin/deposits/:id/reject', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;

    const { id } = req.params;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const deposit = auth.db.deposits.find((d) => d.id === id);
    if (!deposit) {
      res.status(404).json({ success: false, error: `Deposit #${id} not found.` });
      return;
    }
    if (deposit.status === 'APPROVED') {
      res.status(400).json({ success: false, error: 'Already approved deposit cannot be rejected.' });
      return;
    }

    deposit.status = 'REJECTED';
    deposit.credited = false;
    deposit.reviewedAt = Date.now();
    deposit.reviewedBy = auth.admin.email;
    deposit.reviewedVia = 'ADMIN_PORTAL';
    deposit.note = reason || 'Rejected by Admin';

    auth.db.adminLogs.unshift({
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      adminEmail: auth.admin.email,
      action: 'DEPOSIT_REJECTED',
      targetDepositId: deposit.id,
      targetUserId: deposit.userId,
      targetUserEmail: deposit.userEmail,
      amount: deposit.amount,
      details: `Rejected deposit #${deposit.id} ($${Number(deposit.amount).toFixed(2)}) - ${deposit.note}`,
    });

    await storage.writeDb(auth.db);
    res.json({ success: true, message: `Deposit #${id} rejected.`, deposit });
  });

  app.delete('/api/admin/deposits/:id', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    const { id } = req.params;
    auth.db.deposits = auth.db.deposits.filter((d) => d.id !== id);
    await storage.writeDb(auth.db);
    res.json({ success: true, message: `Deposit #${id} deleted.` });
  });

  app.get('/api/admin/withdrawals', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    res.json({ success: true, withdrawals: auth.db.withdrawals });
  });

  app.post('/api/admin/withdrawals/:id/approve', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;

    const { id } = req.params;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    const w = auth.db.withdrawals.find((x) => x.id === id);
    if (!w) {
      res.status(404).json({ success: false, error: 'Withdrawal not found.' });
      return;
    }
    if (w.status !== 'PENDING') {
      res.status(400).json({ success: false, error: 'Only pending withdrawals can be approved.' });
      return;
    }

    const wallet = ensureUserWallet(auth.db, w.userId);
    wallet.lockedBalance = Math.max(0, roundCents(wallet.lockedBalance - Number(w.amount)));
    wallet.updatedAt = Date.now();
    auth.db.wallets[w.userId] = wallet;

    w.status = 'APPROVED';
    w.reviewedAt = Date.now();
    w.note = note || 'Paid by Admin';
    await storage.writeDb(auth.db);

    res.json({
      success: true,
      message: `Withdrawal #${id} approved & completed.`,
      withdrawal: w,
      customerWallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  app.post('/api/admin/withdrawals/:id/reject', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;

    const { id } = req.params;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const w = auth.db.withdrawals.find((x) => x.id === id);
    if (!w) {
      res.status(404).json({ success: false, error: 'Withdrawal not found.' });
      return;
    }
    if (w.status !== 'PENDING') {
      res.status(400).json({ success: false, error: 'Only pending withdrawals can be rejected.' });
      return;
    }

    const matchedUser =
      auth.db.users.find((u) => u.id === w.userId) ||
      auth.db.users.find(
        (u) =>
          typeof w.userEmail === 'string' &&
          u.email.trim().toLowerCase() === w.userEmail.trim().toLowerCase()
      );
    const targetUid = matchedUser?.id || w.userId;
    const wallet = ensureUserWallet(auth.db, targetUid);
    wallet.liveBalance = roundCents(wallet.liveBalance + Number(w.amount));
    wallet.lockedBalance = Math.max(0, roundCents(wallet.lockedBalance - Number(w.amount)));
    wallet.updatedAt = Date.now();
    auth.db.wallets[targetUid] = wallet;

    w.status = 'REJECTED';
    w.reviewedAt = Date.now();
    w.note = reason || 'Rejected by Admin';
    await storage.writeDb(auth.db);

    res.json({
      success: true,
      message: `Withdrawal #${id} rejected and refunded to Live wallet.`,
      withdrawal: w,
      customerWallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
    });
  });

  app.delete('/api/admin/withdrawals/:id', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    const { id } = req.params;
    auth.db.withdrawals = auth.db.withdrawals.filter((w) => w.id !== id);
    await storage.writeDb(auth.db);
    res.json({ success: true, message: `Withdrawal #${id} deleted.` });
  });

  app.get('/api/admin/users', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    const users = auth.db.users.map((u) => {
      const w = auth.db.wallets[u.id] || { liveBalance: 0, lockedBalance: 0 };
      const userDeposits = auth.db.deposits.filter(
        (d) =>
          d.userId === u.id ||
          (typeof d.userEmail === 'string' &&
            d.userEmail.trim().toLowerCase() === u.email.trim().toLowerCase())
      );
      const pendingDepositsAmount = userDeposits
        .filter((d) => d.status === 'PENDING')
        .reduce((s, d) => s + Number(d.totalCreditAmount ?? d.amount ?? 0), 0);
      const approvedDepositsAmount = userDeposits
        .filter((d) => d.status === 'APPROVED')
        .reduce((s, d) => s + Number(d.totalCreditAmount ?? d.amount ?? 0), 0);
      return {
        id: u.id,
        email: u.email,
        role: u.role,
        currency: u.currency,
        liveBalance: w.liveBalance,
        lockedBalance: w.lockedBalance,
        pendingDepositsAmount,
        approvedDepositsAmount,
        registeredAt: u.registeredAt,
        lastLoginAt: u.lastLoginAt,
      };
    });
    res.json({ success: true, users });
  });

  app.post('/api/admin/users/:userId/balance', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;

    const userId = String(req.params.userId || '');
    const targetUser = auth.db.users.find((u) => u.id === userId);
    if (!targetUser) {
      res.status(404).json({ success: false, error: 'Target user not found.' });
      return;
    }

    const cleanBalance = roundCents(Number(req.body?.newBalance));
    if (!Number.isFinite(cleanBalance) || cleanBalance < 0) {
      res.status(400).json({ success: false, error: 'Invalid balance amount.' });
      return;
    }
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Admin manual wallet adjustment';

    const wallet = ensureUserWallet(auth.db, userId);
    const previousBalance = wallet.liveBalance;
    wallet.liveBalance = cleanBalance;
    wallet.updatedAt = Date.now();
    auth.db.wallets[userId] = wallet;

    auth.db.adminLogs.unshift({
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      adminEmail: auth.admin.email,
      action: 'BALANCE_ADJUSTED',
      targetUserId: targetUser.id,
      targetUserEmail: targetUser.email,
      amount: roundCents(cleanBalance - previousBalance),
      previousBalance,
      newBalance: cleanBalance,
      details: `${reason} (${targetUser.email})`,
    });

    await storage.writeDb(auth.db);

    res.json({
      success: true,
      userId,
      wallet: {
        liveBalance: wallet.liveBalance,
        lockedBalance: wallet.lockedBalance,
      },
      message: `Balance updated to $${wallet.liveBalance.toFixed(2)}`,
    });
  });

  app.get('/api/admin/logs', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    res.json({ success: true, logs: auth.db.adminLogs });
  });

  app.get('/api/admin/stats', async (req: Request, res: Response) => {
    const auth = await requireAdminAuth(req, res);
    if (!auth) return;
    const pendingDeposits = auth.db.deposits.filter((d) => d.status === 'PENDING');
    const approvedDeposits = auth.db.deposits.filter((d) => d.status === 'APPROVED');
    const pendingWithdrawals = auth.db.withdrawals.filter((w) => w.status === 'PENDING');
    res.json({
      success: true,
      stats: {
        totalDeposits: auth.db.deposits.length,
        pendingDepositsCount: pendingDeposits.length,
        approvedDepositsCount: approvedDeposits.length,
        totalApprovedVolume: approvedDeposits.reduce(
          (s, d) => s + Number(d.totalCreditAmount ?? d.amount ?? 0),
          0
        ),
        totalWithdrawals: auth.db.withdrawals.length,
        pendingWithdrawalsCount: pendingWithdrawals.length,
      },
    });
  });

  // =========================================================================
  // Server-side Resend Email API Proxy
  // =========================================================================
  app.post('/api/send-email', async (req: Request, res: Response) => {
    const apiKey = stripWrappingQuotes(process.env.RESEND_API_KEY || '');
    if (!apiKey) {
      res.status(500).json({
        success: false,
        error: 'RESEND_API_KEY is not configured on the server environment.',
      });
      return;
    }

    const { subject, html, text, replyTo } = req.body || {};
    if (!subject || (!html && !text)) {
      res.status(400).json({
        success: false,
        error: 'Missing required email fields (subject and html/text).',
      });
      return;
    }

    const recipient = ADMIN_EMAIL;

    const sendWithFrom = async (fromAddress: string) => {
      const resendPayload: Record<string, unknown> = {
        from: fromAddress,
        to: [recipient],
        subject: String(subject),
        html: html ? String(html) : undefined,
        text: text ? String(text) : undefined,
      };

      if (typeof replyTo === 'string' && isValidEmail(replyTo.trim())) {
        resendPayload.reply_to = replyTo.trim();
      }

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resendPayload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
        name?: string;
      };

      return { response, data };
    };

    try {
      let { response: resendRes, data: resendData } = await sendWithFrom(RESEND_FROM_EMAIL);

      if (
        !resendRes.ok &&
        RESEND_FROM_EMAIL !== DEFAULT_FROM_EMAIL &&
        (resendRes.status === 403 || resendRes.status === 422)
      ) {
        console.warn(
          '[Resend API] Retrying with default onboarding sender after error:',
          resendData?.message || resendRes.status
        );
        const fallback = await sendWithFrom(DEFAULT_FROM_EMAIL);
        resendRes = fallback.response;
        resendData = fallback.data;
      }

      if (!resendRes.ok) {
        console.error('[Resend API Error]', resendRes.status, resendData);
        res.status(resendRes.status).json({
          success: false,
          recipient,
          error: resendData?.message || `Resend API rejected request (HTTP ${resendRes.status}).`,
        });
        return;
      }

      res.json({
        success: true,
        id: resendData.id,
        recipient,
        message: `Email delivered to ${recipient} via Resend!`,
      });
    } catch (err: any) {
      console.error('[Resend Dispatch Error]', err);
      res.status(502).json({
        success: false,
        recipient,
        error: err?.message || 'Failed to reach Resend API.',
      });
    }
  });

  // Always return clean JSON 404 for unknown /api/* endpoints (never fall through to index.html)
  app.use('/api', (req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: `API route not found: ${req.method} ${req.originalUrl || req.path}`,
    });
  });

  // Always return structured JSON on body-parser or unexpected /api errors (preserving CORS headers)
  app.use('/api', (err: any, req: Request, res: Response, _next: NextFunction) => {
    const origin = req.header('origin');
    const requestHost = req.header('x-forwarded-host') || req.header('host');
    const corsHeaders = buildValidatedCorsHeaders(origin, requestHost);
    for (const [key, value] of Object.entries(corsHeaders)) {
      res.setHeader(key, value);
    }
    const status = typeof err?.status === 'number' && err.status >= 400 ? err.status : 500;
    res.status(status).json({
      success: false,
      error: err?.message || 'Internal server error.',
    });
  });
}
