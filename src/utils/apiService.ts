import type {
  UserAccount,
  UserPersonalProfile,
  DepositRequest,
  WithdrawalRequest,
  AdminActivityLog,
  AiVerificationResult,
} from '../types/trading';
import type { User as FirebaseUser } from 'firebase/auth';
import { sendTestAdminEmail } from './emailOrderService';
import {
  ensureFirestoreUserProfile,
  updateFirestoreUserCurrency,
  updateFirestoreUserProfile,
  signInWithGoogleFirebase,
  registerWithEmailFirebase,
  loginWithEmailFirebase,
  sendFirebasePasswordReset,
  updateFirebaseUserPassword,
  signOutFirebase,
  setFirebaseAuthPersistence,
  auth,
} from '../firebase';

const TOKEN_KEY = 'quotex_auth_token_v2';
const USER_KEY = 'quotex_auth_user_v2';
const REGISTERED_EMAIL_KEY = 'quotex_registered_email';
const REGISTERED_USER_KEY = 'quotex_registered_user';
const SAVED_EMAILS_KEY = 'quotex_saved_emails_v1';
const PREFERRED_CURRENCY_KEY = 'quotex_selected_currency_v1';

export const ADMIN_EMAILS = ['tardingquotex614@gmail.com'];

export function isAuthorizedAdmin(
  user: Pick<UserAccount, 'email' | 'role'> | null | undefined
): boolean {
  if (!user || !user.email) return false;
  return user.role === 'ADMIN' && ADMIN_EMAILS.includes(user.email.trim().toLowerCase());
}

export interface StoredUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: 'CUSTOMER' | 'ADMIN';
  currency: 'USD' | 'PKR' | 'EUR';
  registeredAt: number;
  lastLoginAt: number;
  token?: string;
}

export interface WalletRecord {
  liveBalance: number;
  lockedBalance: number;
  updatedAt: number;
}

export interface StoredTradeRecord {
  id: string;
  userId: string;
  userEmail: string;
  accountType: 'demo' | 'live';
  assetId: string;
  assetName: string;
  direction: 'UP' | 'DOWN';
  amount: number;
  openPrice: number;
  openTime: number;
  duration: number;
  payoutPercent: number;
  status: 'OPEN' | 'WON' | 'LOST';
  closePrice?: number;
  closeTime?: number;
  netPnL?: number;
}

export class ApiError extends Error {
  status: number;
  data?: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getApiBaseUrl(): string {
  try {
    const raw = (import.meta as any)?.env?.VITE_API_BASE_URL;
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Invalid VITE_API_BASE_URL; fall back to same-origin relative /api routes
  }
  return '';
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

function buildApiCandidateUrls(path: string): string[] {
  const primary = resolveApiUrl(path);
  const candidates = [primary];

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cleanPath === '/api/send-email') {
    if (!candidates.includes('/.netlify/functions/send-email')) {
      candidates.push('/.netlify/functions/send-email');
    }
  } else if (cleanPath.startsWith('/api/')) {
    const netlifyDirect = `/.netlify/functions/api${cleanPath.slice('/api'.length)}`;
    if (!candidates.includes(netlifyDirect)) {
      candidates.push(netlifyDirect);
    }
    const base = getApiBaseUrl();
    if (base && !candidates.includes(cleanPath)) {
      candidates.push(cleanPath);
    }
  }

  return candidates;
}

async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers: extraHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...((extraHeaders as Record<string, string>) || {}),
  };

  if (auth) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const candidates = buildApiCandidateUrls(path);
  let lastNetworkError: unknown = null;
  let lastNonJsonStatus = 0;

  for (let i = 0; i < candidates.length; i++) {
    const targetUrl = candidates[i];
    const hasMore = i < candidates.length - 1;

    let res: Response;
    try {
      res = await fetch(targetUrl, {
        ...rest,
        headers,
      });
    } catch (err: any) {
      lastNetworkError = err;
      if (hasMore) continue;
      throw new ApiError(
        'Unable to reach the authentication server. Please check your connection or backend API configuration.',
        0
      );
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let data: any = null;
    let parsedJson = false;
    try {
      const text = await res.text();
      if (text) {
        data = JSON.parse(text);
        parsedJson = true;
      }
    } catch {
      data = null;
      parsedJson = false;
    }

    // If a rewrite fell through to static HTML (e.g., index.html 200 or Netlify 404 page), retry direct Netlify function path
    if (!parsedJson && !contentType.includes('application/json') && hasMore) {
      lastNonJsonStatus = res.status;
      continue;
    }

    if (!res.ok) {
      // If primary route returned 404/405/502 without valid API payload and fallback exists, try fallback
      if (
        (!parsedJson || (res.status === 404 && !data?.error)) &&
        hasMore
      ) {
        lastNonJsonStatus = res.status;
        continue;
      }
      const message =
        (data && (data.error || data.message)) || `Request failed with status ${res.status}`;
      throw new ApiError(message, res.status, data);
    }

    if (!parsedJson) {
      if (hasMore) {
        lastNonJsonStatus = res.status;
        continue;
      }
      throw new ApiError('Unexpected non-JSON response from server.', res.status);
    }

    return data as T;
  }

  if (lastNetworkError) {
    throw new ApiError(
      'Unable to reach the authentication server. Please check your connection or backend API configuration.',
      0
    );
  }
  throw new ApiError(
    `API endpoint unreachable (status ${lastNonJsonStatus || 404}).`,
    lastNonJsonStatus || 404
  );
}

function normalizeUserRole(user: UserAccount): UserAccount {
  return {
    ...user,
    role: ADMIN_EMAILS.includes((user.email || '').trim().toLowerCase()) ? 'ADMIN' : 'CUSTOMER',
  };
}

export const apiService = {
  getToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setToken(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {}
  },

  removeToken() {
    try {
      // ONLY clears active session markers — NEVER deletes registered email hint or server database account!
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {}
  },

  getPreferredCurrency(): 'USD' | 'PKR' | 'EUR' {
    const user = this.getStoredUser() || this.getRegisteredUser();
    if (user?.currency === 'PKR' || user?.currency === 'EUR' || user?.currency === 'USD') {
      return user.currency;
    }
    try {
      const saved = localStorage.getItem(PREFERRED_CURRENCY_KEY);
      if (saved === 'PKR' || saved === 'EUR' || saved === 'USD') return saved;
    } catch {}
    return 'USD';
  },

  setPreferredCurrency(currency: 'USD' | 'PKR' | 'EUR') {
    try {
      localStorage.setItem(PREFERRED_CURRENCY_KEY, currency);
    } catch {}
  },

  getStoredUser(): UserAccount | null {
    const token = this.getToken();
    if (!token) return null;

    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as UserAccount;
      if (!parsed || !parsed.id || !parsed.email) return null;
      return normalizeUserRole(parsed);
    } catch {
      return null;
    }
  },

  setStoredUser(user: UserAccount) {
    const normalized = normalizeUserRole(user);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(normalized));
      if (normalized.currency) {
        this.setPreferredCurrency(normalized.currency);
      }
      if (normalized.email) {
        const cleanEmail = normalized.email.trim().toLowerCase();
        localStorage.setItem(REGISTERED_EMAIL_KEY, cleanEmail);
        localStorage.setItem(REGISTERED_USER_KEY, JSON.stringify(normalized));
        this.addSavedEmail(cleanEmail);
      }
    } catch {}
  },

  getSavedEmails(): string[] {
    try {
      const raw = localStorage.getItem(SAVED_EMAILS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed)
        ? parsed.filter((e): e is string => typeof e === 'string' && e.includes('@'))
        : [];
      const primary = localStorage.getItem(REGISTERED_EMAIL_KEY);
      if (primary && primary.includes('@') && !list.includes(primary)) {
        return [primary, ...list].slice(0, 6);
      }
      return list.slice(0, 6);
    } catch {
      return [];
    }
  },

  addSavedEmail(email: string) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean || !clean.includes('@')) return;
    try {
      const existing = this.getSavedEmails().filter((e) => e !== clean);
      const next = [clean, ...existing].slice(0, 6);
      localStorage.setItem(SAVED_EMAILS_KEY, JSON.stringify(next));
    } catch {}
  },

  getRegisteredEmail(): string | null {
    try {
      return localStorage.getItem(REGISTERED_EMAIL_KEY) || this.getRegisteredUser()?.email || null;
    } catch {
      return null;
    }
  },

  setRegisteredEmail(email: string) {
    if (email) {
      try {
        const clean = email.trim().toLowerCase();
        localStorage.setItem(REGISTERED_EMAIL_KEY, clean);
        this.addSavedEmail(clean);
      } catch {}
    }
  },

  getRegisteredUser(): UserAccount | null {
    try {
      const raw = localStorage.getItem(REGISTERED_USER_KEY) || localStorage.getItem(USER_KEY);
      if (raw) {
        return normalizeUserRole(JSON.parse(raw) as UserAccount);
      }
    } catch {}
    return null;
  },

  // =========================================================================
  // Persistent Cloud (Firebase Auth + Firestore) + Server-Backed Auth API
  // =========================================================================

  async setRememberMe(rememberMe: boolean): Promise<void> {
    await setFirebaseAuthPersistence(rememberMe);
  },

  async syncFirebaseUser(
    firebaseUser: FirebaseUser,
    preferredCurrency?: 'USD' | 'PKR' | 'EUR'
  ): Promise<{
    success: boolean;
    user: UserAccount;
    token: string;
    wallet: { liveBalance: number; lockedBalance: number };
  }> {
    const resolvedCurrency = preferredCurrency ?? this.getPreferredCurrency();
    const idToken = await firebaseUser.getIdToken();
    const res = await apiFetch<{
      success: boolean;
      user: UserAccount;
      token: string;
      wallet: { liveBalance: number; lockedBalance: number };
    }>('/api/auth/firebase-session', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ idToken, currency: resolvedCurrency }),
    });

    const isGoogle = firebaseUser.providerData?.some((p) => p.providerId === 'google.com');
    const cloudProfile = await ensureFirestoreUserProfile(
      firebaseUser,
      res.user.currency || resolvedCurrency,
      isGoogle ? 'google' : 'password',
      res.user.id
    );

    const mergedProfile: UserPersonalProfile | undefined =
      res.user.profile || cloudProfile
        ? {
            nickname: res.user.profile?.nickname ?? cloudProfile?.nickname,
            firstName: res.user.profile?.firstName ?? cloudProfile?.firstName,
            lastName: res.user.profile?.lastName ?? cloudProfile?.lastName,
            dateOfBirth: res.user.profile?.dateOfBirth ?? cloudProfile?.dateOfBirth,
            country: res.user.profile?.country ?? cloudProfile?.country,
            address: res.user.profile?.address ?? cloudProfile?.address,
            avatarDataUrl: res.user.profile?.avatarDataUrl,
            emailVerified: res.user.profile?.emailVerified ?? firebaseUser.emailVerified,
          }
        : undefined;

    const mergedUser = normalizeUserRole({
      ...res.user,
      currency: cloudProfile?.currency || res.user.currency || resolvedCurrency,
      profile: mergedProfile,
    });

    this.setToken(res.token);
    this.setStoredUser(mergedUser);
    this.setPreferredCurrency(mergedUser.currency || resolvedCurrency);

    return {
      ...res,
      user: mergedUser,
      wallet: {
        liveBalance: Math.max(res.wallet?.liveBalance ?? 0, cloudProfile?.liveBalance ?? 0),
        lockedBalance: Math.max(res.wallet?.lockedBalance ?? 0, cloudProfile?.lockedBalance ?? 0),
      },
    };
  },

  async loginWithGoogle(
    preferredCurrency?: 'USD' | 'PKR' | 'EUR'
  ): Promise<{
    success: boolean;
    user: UserAccount;
    token: string;
    wallet: { liveBalance: number; lockedBalance: number };
  }> {
    const resolvedCurrency = preferredCurrency ?? this.getPreferredCurrency();
    const firebaseUser = await signInWithGoogleFirebase();
    return this.syncFirebaseUser(firebaseUser, resolvedCurrency);
  },

  async register(
    email: string,
    password: string,
    currency: 'USD' | 'PKR' | 'EUR' = 'USD'
  ): Promise<{
    success: boolean;
    user: UserAccount;
    token: string;
    wallet: { liveBalance: number; lockedBalance: number };
  }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    // Try permanent Firebase Auth cloud registration first
    let fbUser: FirebaseUser | null = null;
    try {
      const fbRes = await registerWithEmailFirebase(cleanEmail, cleanPassword);
      fbUser = fbRes.user;
    } catch (fbErr: any) {
      const code = typeof fbErr?.code === 'string' ? fbErr.code : '';
      if (code === 'auth/email-already-in-use') {
        throw new ApiError(
          'An account with this email is already registered! Please log in instead.',
          409,
          { code: 'EMAIL_ALREADY_REGISTERED' }
        );
      }
      if (code === 'auth/weak-password') {
        throw new ApiError('Password must be at least 6 characters.', 400);
      }
      if (code === 'auth/invalid-email') {
        throw new ApiError('Please enter a valid Gmail / Email address.', 400);
      }
      // For network or provider-disabled issues, fall through to Express backend registration
    }

    // Register on Express server too so local password hash & wallet are always created atomically
    try {
      const res = await apiFetch<{
        success: boolean;
        user: UserAccount;
        token: string;
        wallet: { liveBalance: number; lockedBalance: number };
      }>('/api/auth/register', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword, currency }),
      });

      if (fbUser) {
        await ensureFirestoreUserProfile(fbUser, currency, 'password', res.user.id);
      }

      const normalizedUser = normalizeUserRole(res.user);
      this.setToken(res.token);
      this.setStoredUser(normalizedUser);
      this.setPreferredCurrency(normalizedUser.currency || currency);

      return {
        ...res,
        user: normalizedUser,
      };
    } catch (serverErr: any) {
      // If Firebase succeeded and server already had a stale record or transient error, bridge via Firebase token
      if (fbUser && !(serverErr instanceof ApiError && serverErr.status === 409)) {
        return this.syncFirebaseUser(fbUser, currency);
      }
      throw serverErr;
    }
  },

  async login(
    email: string,
    password: string
  ): Promise<{
    success: boolean;
    user: UserAccount;
    token: string;
    wallet: { liveBalance: number; lockedBalance: number };
  }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    // 1. Try Firebase Auth cloud login first (survives container restarts & works across devices)
    const fbLogin = await loginWithEmailFirebase(cleanEmail, cleanPassword);
    if (fbLogin.user) {
      try {
        return await this.syncFirebaseUser(fbLogin.user, this.getPreferredCurrency());
      } catch (syncErr: any) {
        // If pre-existing local account needs local password verification, continue to Express login below
        if (!(syncErr instanceof ApiError && syncErr.status === 403)) {
          throw syncErr;
        }
      }
    }

    // 2. Authenticate against Express server DB (covers all existing accounts + fallback if Firebase Email/Password isn't enabled yet)
    const res = await apiFetch<{
      success: boolean;
      user: UserAccount;
      token: string;
      wallet: { liveBalance: number; lockedBalance: number };
    }>('/api/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email: cleanEmail, password }),
    });

    // Transparently migrate verified legacy accounts into Firebase Auth cloud so their password is never lost
    if (
      fbLogin.providerEnabled &&
      !fbLogin.user &&
      (fbLogin.errorCode === 'auth/user-not-found' || fbLogin.errorCode === 'auth/invalid-credential')
    ) {
      void registerWithEmailFirebase(cleanEmail, cleanPassword)
        .then((migrated) => {
          if (migrated.user) {
            void ensureFirestoreUserProfile(
              migrated.user,
              res.user.currency || 'USD',
              'password',
              res.user.id
            );
          }
        })
        .catch(() => {
          // Non-fatal background cloud migration
        });
    }

    const normalizedUser = normalizeUserRole(res.user);
    this.setToken(res.token);
    this.setStoredUser(normalizedUser);

    return {
      ...res,
      user: normalizedUser,
    };
  },

  async adminLogin(email?: string, password?: string, adminKey?: string) {
    return this.login(email || ADMIN_EMAILS[0], password || adminKey || '');
  },

  async logout(): Promise<void> {
    const token = this.getToken();
    this.removeToken();
    await signOutFirebase();
    if (token) {
      try {
        await fetch(resolveApiUrl('/api/auth/logout'), {
          method: 'POST',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
      } catch {
        // Session token already cleared locally; ignore network errors during logout
      }
    }
  },

  async getMe(): Promise<{
    success: boolean;
    user: UserAccount;
    wallet: { liveBalance: number; lockedBalance: number };
  }> {
    const res = await apiFetch<{
      success: boolean;
      user: UserAccount;
      wallet: { liveBalance: number; lockedBalance: number };
    }>('/api/auth/me', { method: 'GET' });

    const normalizedUser = normalizeUserRole(res.user);
    this.setStoredUser(normalizedUser);
    return {
      ...res,
      user: normalizedUser,
    };
  },

  async updateCurrency(currency: 'USD' | 'PKR' | 'EUR') {
    this.setPreferredCurrency(currency);
    void updateFirestoreUserCurrency(currency);
    if (!this.getToken()) {
      return { success: true, user: null };
    }
    const res = await apiFetch<{ success: boolean; user: UserAccount }>('/api/auth/currency', {
      method: 'POST',
      body: JSON.stringify({ currency }),
    });
    if (res.user) {
      const normalized = normalizeUserRole(res.user);
      this.setStoredUser(normalized);
      return { success: true, user: normalized };
    }
    return res;
  },

  async updateProfile(profile: UserPersonalProfile) {
    void updateFirestoreUserProfile({
      nickname: profile.nickname,
      firstName: profile.firstName,
      lastName: profile.lastName,
      dateOfBirth: profile.dateOfBirth,
      country: profile.country,
      address: profile.address,
    });
    const res = await apiFetch<{ success: boolean; user: UserAccount; message?: string }>(
      '/api/auth/profile',
      {
        method: 'POST',
        body: JSON.stringify(profile),
      }
    );
    if (res.user) {
      const normalized = normalizeUserRole(res.user);
      this.setStoredUser(normalized);
      return { ...res, user: normalized };
    }
    return res;
  },

  async sendResetCode(email: string) {
    // Also dispatch Firebase reset email in background if account exists in Firebase Auth
    void sendFirebasePasswordReset(email);
    return apiFetch<{
      success: boolean;
      message: string;
      code: string;
      email: string;
    }>('/api/auth/send-reset-code', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(email: string, code: string, newPassword: string) {
    const res = await apiFetch<{
      success: boolean;
      message: string;
      user: UserAccount;
      token: string;
      wallet: { liveBalance: number; lockedBalance: number };
    }>('/api/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, code, newPassword }),
    });

    const normalizedUser = normalizeUserRole(res.user);
    this.setToken(res.token);
    this.setStoredUser(normalizedUser);
    return {
      ...res,
      user: normalizedUser,
    };
  },

  async changePassword(currentPassword: string, newPassword: string) {
    const cleanNew = newPassword.trim();
    if (auth.currentUser && currentPassword) {
      await updateFirebaseUserPassword(currentPassword, cleanNew);
    }
    return apiFetch<{ success: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword: cleanNew }),
    });
  },

  // =========================================================================
  // Wallet & Trades API (Persisted in /data/quotex_db.json)
  // =========================================================================

  async getTradingSettings() {
    return apiFetch<{
      success: boolean;
      liveWinRate: number;
    }>('/api/trading/settings', { method: 'GET' });
  },

  async setLiveWinRate(liveWinRate: number) {
    return apiFetch<{
      success: boolean;
      liveWinRate: number;
      message?: string;
    }>('/api/admin/settings/live-win-rate', {
      method: 'POST',
      body: JSON.stringify({ liveWinRate }),
    });
  },

  async getWallet() {
    return apiFetch<{
      success: boolean;
      user: {
        id: string;
        email: string;
        role: 'CUSTOMER' | 'ADMIN';
        currency: 'USD' | 'PKR' | 'EUR';
      };
      wallet: {
        liveBalance: number;
        lockedBalance: number;
        updatedAt: number;
      };
    }>('/api/wallet', { method: 'GET' });
  },

  async createTrade(params: {
    id: string;
    assetId: string;
    assetName: string;
    direction: 'UP' | 'DOWN';
    amount: number;
    openPrice: number;
    openTime: number;
    duration: number;
    payoutPercent: number;
    accountType: 'live' | 'demo';
  }) {
    return apiFetch<{
      success: boolean;
      trade: StoredTradeRecord;
      liveBalance: number;
    }>('/api/trades', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async settleTrade(params: {
    tradeId: string;
    status: 'WON' | 'LOST';
    closePrice: number;
    closeTime?: number;
    amount?: number;
    payoutPercent?: number;
    accountType?: 'live' | 'demo';
    assetId?: string;
    assetName?: string;
    direction?: 'UP' | 'DOWN';
    openPrice?: number;
    openTime?: number;
    duration?: number;
  }) {
    return apiFetch<{
      success: boolean;
      trade: StoredTradeRecord;
      liveBalance: number;
    }>('/api/trades/settle', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getUserTrades() {
    if (!this.getToken()) return { success: false, trades: [] as StoredTradeRecord[] };
    try {
      return await apiFetch<{ success: boolean; trades: StoredTradeRecord[] }>('/api/trades', {
        method: 'GET',
      });
    } catch {
      return { success: false, trades: [] as StoredTradeRecord[] };
    }
  },

  async resolveTrade(tradeId: string, delta: number) {
    return apiFetch<{ success: boolean; tradeId: string; liveBalance: number }>(
      '/api/trades/resolve',
      {
        method: 'POST',
        body: JSON.stringify({ tradeId, delta }),
      }
    );
  },

  // =========================================================================
  // Customer Deposits & Withdrawals API
  // =========================================================================

  async submitDeposit(params: {
    amount: number;
    txId: string;
    method: string;
    methodId: string;
    screenshotData?: string;
    aiVerification?: AiVerificationResult;
    bonusPercent?: number;
  }) {
    return apiFetch<{
      success: boolean;
      deposit: DepositRequest;
      wallet: WalletRecord;
      liveBalance: number;
      message: string;
    }>('/api/deposits', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  importDepositFromReviewLink(_params: {
    depositId: string;
    email?: string;
    amount?: number;
    bonusPercent?: number;
    method?: string;
    methodId?: string;
    txId?: string;
    time?: number;
  }): DepositRequest | null {
    // Persistent database on server already holds all deposits across devices/browsers
    return null;
  },

  async getMyDeposits() {
    return apiFetch<{
      success: boolean;
      deposits: DepositRequest[];
      liveBalance: number;
    }>('/api/deposits/my', { method: 'GET' });
  },

  async requestWithdrawal(params: {
    amount: number;
    method: string;
    methodId: string;
    destinationAccount: string;
    accountTitle?: string;
  }) {
    return apiFetch<{
      success: boolean;
      withdrawal: WithdrawalRequest;
      liveBalance: number;
      message: string;
    }>('/api/withdrawals', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getMyWithdrawals() {
    return apiFetch<{
      success: boolean;
      withdrawals: WithdrawalRequest[];
    }>('/api/withdrawals/my', { method: 'GET' });
  },

  async cancelWithdrawal(id: string) {
    return apiFetch<{
      success: boolean;
      withdrawal: WithdrawalRequest;
      liveBalance: number;
      message: string;
    }>(`/api/withdrawals/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    });
  },

  // =========================================================================
  // Strict Admin-Only Management API
  // =========================================================================

  async getAdminDeposits() {
    return apiFetch<{ success: boolean; deposits: DepositRequest[] }>('/api/admin/deposits', {
      method: 'GET',
    });
  },

  async approveDeposit(depositId: string) {
    return apiFetch<{
      success: boolean;
      message: string;
      deposit: DepositRequest;
      customerNewBalance: number;
      wallet: WalletRecord;
    }>(`/api/admin/deposits/${encodeURIComponent(depositId)}/approve`, {
      method: 'POST',
    });
  },

  async rejectDeposit(depositId: string, reason?: string) {
    return apiFetch<{
      success: boolean;
      message: string;
      deposit: DepositRequest;
    }>(`/api/admin/deposits/${encodeURIComponent(depositId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async deleteDeposit(depositId: string) {
    return apiFetch<{ success: boolean; message: string }>(
      `/api/admin/deposits/${encodeURIComponent(depositId)}`,
      { method: 'DELETE' }
    );
  },

  async getAdminWithdrawals() {
    return apiFetch<{ success: boolean; withdrawals: WithdrawalRequest[] }>(
      '/api/admin/withdrawals',
      { method: 'GET' }
    );
  },

  async approveWithdrawal(withdrawalId: string, note?: string) {
    return apiFetch<{
      success: boolean;
      message: string;
      withdrawal: WithdrawalRequest;
      customerWallet: { liveBalance: number; lockedBalance: number };
    }>(`/api/admin/withdrawals/${encodeURIComponent(withdrawalId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
  },

  async rejectWithdrawal(withdrawalId: string, reason?: string) {
    return apiFetch<{
      success: boolean;
      message: string;
      withdrawal: WithdrawalRequest;
      customerWallet: { liveBalance: number; lockedBalance: number };
    }>(`/api/admin/withdrawals/${encodeURIComponent(withdrawalId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async deleteWithdrawal(withdrawalId: string) {
    return apiFetch<{ success: boolean; message: string }>(
      `/api/admin/withdrawals/${encodeURIComponent(withdrawalId)}`,
      { method: 'DELETE' }
    );
  },

  async adjustUserBalance(userId: string, newBalance: number, reason?: string) {
    return apiFetch<{
      success: boolean;
      userId: string;
      wallet: { liveBalance: number; lockedBalance: number };
      message: string;
    }>(`/api/admin/users/${encodeURIComponent(userId)}/balance`, {
      method: 'POST',
      body: JSON.stringify({ newBalance, reason }),
    });
  },

  async getAdminAuditLogs() {
    return apiFetch<{ success: boolean; logs: AdminActivityLog[] }>('/api/admin/logs', {
      method: 'GET',
    });
  },

  async getAdminUsers() {
    return apiFetch<{
      success: boolean;
      users: Array<{
        id: string;
        email: string;
        role: 'CUSTOMER' | 'ADMIN';
        currency: 'USD' | 'PKR' | 'EUR';
        liveBalance: number;
        lockedBalance: number;
        pendingDepositsAmount: number;
        approvedDepositsAmount: number;
        registeredAt: number;
        lastLoginAt: number;
      }>;
    }>('/api/admin/users', { method: 'GET' });
  },

  async getAdminStats() {
    return apiFetch<{
      success: boolean;
      stats: {
        totalDeposits: number;
        pendingDepositsCount: number;
        approvedDepositsCount: number;
        totalApprovedVolume: number;
        totalWithdrawals: number;
        pendingWithdrawalsCount: number;
      };
    }>('/api/admin/stats', { method: 'GET' });
  },

  async sendTestEmail(email?: string): Promise<{
    success: boolean;
    recipient: string;
    message: string;
    activationRequired?: boolean;
    error?: string;
  }> {
    const recipient = email || ADMIN_EMAILS[0];
    const result = await sendTestAdminEmail(recipient);
    return {
      success: result.delivered || result.activationRequired,
      recipient,
      activationRequired: result.activationRequired,
      message: result.message,
      error: !result.delivered && !result.activationRequired ? result.message : undefined,
    };
  },

  async getSupportTickets() {
    return apiFetch<{
      success: boolean;
      tickets: SupportTicket[];
    }>('/api/support/tickets', { method: 'GET' });
  },

  async createSupportTicket(params: { category: string; subject: string; message: string }) {
    return apiFetch<{
      success: boolean;
      ticket: SupportTicket;
      message: string;
    }>('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async replySupportTicket(ticketId: string, reply: string, status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED') {
    return apiFetch<{
      success: boolean;
      ticket: SupportTicket;
      message: string;
    }>(`/api/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
      method: 'POST',
      body: JSON.stringify({ reply, status }),
    });
  },
};

export interface SupportTicketReply {
  id: string;
  sender: 'CUSTOMER' | 'SUPPORT';
  senderEmail: string;
  text: string;
  createdAt: number;
}

export interface SupportTicket {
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

