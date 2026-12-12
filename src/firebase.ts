import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Default to persistent local browser storage so logins stay saved across reloads & restarts
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('[Firebase Auth] Persistence initialization note:', err?.message || err);
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface FirestoreUserProfile {
  uid: string;
  traderId: string;
  email: string;
  role: 'CUSTOMER' | 'ADMIN';
  currency: 'USD' | 'PKR' | 'EUR';
  liveBalance: number;
  lockedBalance: number;
  authProvider: 'google' | 'password';
  nickname?: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  country?: string;
  address?: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeTraderId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (cleaned.length >= 3 && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `QX-${Math.floor(100000 + Math.random() * 900000)}`;
}

function normalizeCurrency(val?: string): 'USD' | 'PKR' | 'EUR' {
  return val === 'PKR' || val === 'EUR' ? val : 'USD';
}

export async function setFirebaseAuthPersistence(rememberMe: boolean): Promise<void> {
  try {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );
  } catch {
    // Ignore storage persistence fallback errors in restricted iframes
  }
}

export async function ensureFirestoreUserProfile(
  firebaseUser: FirebaseUser,
  preferredCurrency: 'USD' | 'PKR' | 'EUR' = 'USD',
  authProvider: 'google' | 'password' = 'google',
  suggestedTraderId?: string
): Promise<FirestoreUserProfile | null> {
  if (!firebaseUser?.uid || !firebaseUser.email) return null;

  // Firestore rules enforce verified email on writes; read/sync only when verified
  const uid = firebaseUser.uid.slice(0, 128);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid,
        traderId: typeof data.traderId === 'string' ? data.traderId : sanitizeTraderId(suggestedTraderId || `QX-${uid.slice(0, 6).toUpperCase()}`),
        email: typeof data.email === 'string' ? data.email : firebaseUser.email.trim().toLowerCase(),
        role: data.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
        currency: normalizeCurrency(data.currency),
        liveBalance: typeof data.liveBalance === 'number' ? data.liveBalance : 0,
        lockedBalance: typeof data.lockedBalance === 'number' ? data.lockedBalance : 0,
        authProvider: data.authProvider === 'password' ? 'password' : 'google',
        nickname: typeof data.nickname === 'string' ? data.nickname : undefined,
        firstName: typeof data.firstName === 'string' ? data.firstName : undefined,
        lastName: typeof data.lastName === 'string' ? data.lastName : undefined,
        dateOfBirth: typeof data.dateOfBirth === 'string' ? data.dateOfBirth : undefined,
        country: typeof data.country === 'string' ? data.country : undefined,
        address: typeof data.address === 'string' ? data.address : undefined,
      };
    }

    if (!firebaseUser.emailVerified) {
      return null;
    }

    const traderId = sanitizeTraderId(
      suggestedTraderId || `QX-${Math.floor(100000 + Math.random() * 900000)}`
    );
    const cleanEmail = firebaseUser.email.trim().toLowerCase().slice(0, 254);
    const currency = normalizeCurrency(preferredCurrency);

    await setDoc(ref, {
      uid,
      traderId,
      email: cleanEmail,
      role: 'CUSTOMER',
      currency,
      liveBalance: 0,
      lockedBalance: 0,
      authProvider,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid,
      traderId,
      email: cleanEmail,
      role: 'CUSTOMER',
      currency,
      liveBalance: 0,
      lockedBalance: 0,
      authProvider,
    };
  } catch (error) {
    // Only escalate Firestore permission errors when user is verified (expected to succeed)
    if (firebaseUser.emailVerified) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Logged via structured FirestoreErrorInfo; do not block trading UI if offline
      }
    }
    return null;
  }
}

export async function updateFirestoreUserCurrency(
  currency: 'USD' | 'PKR' | 'EUR'
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      currency: normalizeCurrency(currency),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } catch {
      // Logged with structured FirestoreErrorInfo
    }
  }
}

export async function updateFirestoreUserProfile(profile: {
  nickname?: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  country?: string;
  address?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof profile.nickname === 'string') payload.nickname = profile.nickname.trim().slice(0, 40);
  if (typeof profile.firstName === 'string') payload.firstName = profile.firstName.trim().slice(0, 60);
  if (typeof profile.lastName === 'string') payload.lastName = profile.lastName.trim().slice(0, 60);
  if (typeof profile.dateOfBirth === 'string') payload.dateOfBirth = profile.dateOfBirth.trim().slice(0, 20);
  if (typeof profile.country === 'string') payload.country = profile.country.trim().slice(0, 60);
  if (typeof profile.address === 'string') payload.address = profile.address.trim().slice(0, 200);

  try {
    await updateDoc(doc(db, 'users', user.uid), payload);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } catch {
      // Logged with structured FirestoreErrorInfo
    }
  }
}

export async function signInWithGoogleFirebase(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function registerWithEmailFirebase(
  email: string,
  password: string
): Promise<{ user: FirebaseUser | null; providerEnabled: boolean; errorCode?: string }> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-fatal if verification email dispatch is throttled
    }
    return { user: cred.user, providerEnabled: true };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return { user: null, providerEnabled: false, errorCode: code };
    }
    throw err;
  }
}

export async function loginWithEmailFirebase(
  email: string,
  password: string
): Promise<{ user: FirebaseUser | null; providerEnabled: boolean; errorCode?: string }> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return { user: cred.user, providerEnabled: true };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return { user: null, providerEnabled: false, errorCode: code };
    }
    return { user: null, providerEnabled: true, errorCode: code };
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<boolean> {
  try {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    return true;
  } catch {
    return false;
  }
}

export async function updateFirebaseUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.email) return false;
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    return true;
  } catch {
    return false;
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors if no Firebase session exists
  }
}
