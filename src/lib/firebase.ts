import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { CategoryId, PaymentMode } from '../data/categories';
import { AppSettings, Transaction } from './store';
import { Reminder } from './reminders';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export { onAuthStateChanged };
export type { User };

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as { standalone?: boolean }).standalone)
  );
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|LinkedInApp|Twitter|TikTok|Snapchat|; wv\)/i.test(
    ua
  );
}

export function getReadableAuthError(error: unknown): string {
  if (isInAppBrowser()) {
    return 'In-app browsers block Google sign-in. Copy the link below and open it in Chrome or Safari.';
  }
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain not allowed in Firebase. Add "${host}" in Authorized domains (or install from kharchatracker.pages.dev).`;
    }
    case 'auth/popup-blocked':
      return 'Popup blocked on this device. Tap "Try full-page sign-in" or open in Chrome.';
    case 'auth/popup-closed-by-user':
      return isStandalonePwa()
        ? 'The installed app closed Google sign-in. Tap "Try full-page sign-in" or copy the link into Chrome.'
        : 'Sign-in window closed. Tap Sign in again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Tap Sign in once and wait.';
    case 'auth/missing-initial-state':
    case 'auth/operation-not-supported-in-this-environment':
      return 'This browser blocked the sign-in session. Copy the link below and sign in inside Chrome or Safari.';
    case 'auth/internal-error':
      return 'Sign-in could not connect inside this app window. Copy the link below into Chrome or Safari.';
    case 'auth/network-request-failed':
      return 'No internet connection. Try again when online.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked. Turn on cookies/storage and try again.';
    default:
      return code
        ? `Sign-in failed (${code}). Try full-page sign-in or open in Chrome.`
        : 'Sign-in did not finish. Try full-page sign-in or open in Chrome.';
  }
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function completeRedirectSignIn(): Promise<User | null> {
  const res = await getRedirectResult(auth);
  return res?.user ?? null;
}

export async function signOutFromGoogle(): Promise<void> {
  await signOut(auth);
}

const VALID_CATEGORIES = new Set<string>([
  'Subscriptions',
  'Food',
  'Health',
  'Entertainment',
  'Shopping',
  'Transport',
  'Groceries',
  'Bills',
  'Other',
]);

const VALID_PAYMENT_MODES = new Set<string>(['Cash', 'Card', 'UPI/Online', 'Bank']);

function sanitizeDocId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildExpensePayload(uid: string, tx: Transaction): Record<string, unknown> {
  const category = VALID_CATEGORIES.has(tx.category) ? tx.category : 'Other';
  const note = (tx.note || category).trim().slice(0, 80) || 'Expense';
  const amount = Math.min(100_000_000, Math.max(0.01, Math.abs(Number(tx.amount) || 0)));
  const date = /^\d{4}-\d{2}-\d{2}$/.test(tx.date)
    ? tx.date
    : new Date().toISOString().slice(0, 10);
  const createdAt =
    typeof tx.createdAt === 'number' && Number.isFinite(tx.createdAt) && tx.createdAt > 0
      ? Math.round(tx.createdAt)
      : Date.now();

  const payload: Record<string, unknown> = {
    ownerId: uid,
    amount,
    type: 'expense',
    category,
    note,
    date,
    createdAt,
    updatedAt: serverTimestamp(),
  };

  if (tx.paymentMode && VALID_PAYMENT_MODES.has(tx.paymentMode)) {
    payload.paymentMode = tx.paymentMode;
  }
  return payload;
}

export function buildUserProfilePayload(
  user: User,
  settings: AppSettings
): Record<string, unknown> {
  const currency = /^[A-Z]{3}$/.test(settings.currency) ? settings.currency : 'INR';
  const language =
    settings.language === 'hi' || settings.language === 'pa' ? settings.language : 'en';
  const accentTheme =
    settings.accentTheme === 'blue' || settings.accentTheme === 'emerald'
      ? settings.accentTheme
      : 'amber';
  const interests = (settings.selectedInterests ?? [])
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .slice(0, 15)
    .map((x) => x.trim().slice(0, 40));

  const payload: Record<string, unknown> = {
    uid: user.uid,
    currency,
    language,
    monthlyBudget: Math.min(100_000_000, Math.max(0, Number(settings.monthlyBudget) || 0)),
    autoListenOnOpen: Boolean(settings.autoListenOnOpen),
    soundEnabled: Boolean(settings.soundEnabled),
    voiceRepliesEnabled: Boolean(settings.voiceRepliesEnabled ?? true),
    hasCompletedOnboarding: Boolean(settings.hasCompletedOnboarding),
    hasSeenGuide: Boolean(settings.hasSeenGuide),
    accentTheme,
    selectedInterests: interests,
    updatedAt: serverTimestamp(),
  };

  if (user.displayName) payload.displayName = user.displayName.slice(0, 120);
  if (user.email) payload.email = user.email.slice(0, 160);
  if (user.photoURL) payload.photoURL = user.photoURL.slice(0, 500);
  return payload;
}

export async function saveUserProfileToCloud(user: User, settings: AppSettings): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    await setDoc(doc(db, 'users', user.uid), buildUserProfilePayload(user, settings), {
      merge: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertExpenseInCloud(uid: string, tx: Transaction): Promise<void> {
  const id = sanitizeDocId(tx.id);
  const path = `users/${uid}/expenses/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'expenses', id), buildExpensePayload(uid, tx));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpenseInCloud(uid: string, id: string): Promise<void> {
  const safeId = sanitizeDocId(id);
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudSnapshot(
  uid: string
): Promise<{ settings: Partial<AppSettings> | null; transactions: Transaction[] }> {
  const profilePath = `users/${uid}`;
  const expPath = `users/${uid}/expenses`;
  let settings: Partial<AppSettings> | null = null;
  const transactions: Transaction[] = [];

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (profileSnap.exists()) {
      const d = profileSnap.data();
      settings = {
        currency: typeof d.currency === 'string' ? d.currency : undefined,
        language:
          d.language === 'en' || d.language === 'hi' || d.language === 'pa'
            ? d.language
            : undefined,
        monthlyBudget: typeof d.monthlyBudget === 'number' ? d.monthlyBudget : undefined,
        autoListenOnOpen:
          typeof d.autoListenOnOpen === 'boolean' ? d.autoListenOnOpen : undefined,
        soundEnabled: typeof d.soundEnabled === 'boolean' ? d.soundEnabled : undefined,
        voiceRepliesEnabled:
          typeof d.voiceRepliesEnabled === 'boolean' ? d.voiceRepliesEnabled : undefined,
        hasCompletedOnboarding:
          typeof d.hasCompletedOnboarding === 'boolean' ? d.hasCompletedOnboarding : undefined,
        hasSeenGuide: typeof d.hasSeenGuide === 'boolean' ? d.hasSeenGuide : undefined,
        accentTheme:
          d.accentTheme === 'amber' || d.accentTheme === 'blue' || d.accentTheme === 'emerald'
            ? d.accentTheme
            : undefined,
        selectedInterests: Array.isArray(d.selectedInterests)
          ? d.selectedInterests.filter((x): x is string => typeof x === 'string')
          : undefined,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  try {
    const q = query(
      collection(db, 'users', uid, 'expenses'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.amount === 'number' && d.amount > 0 && typeof d.date === 'string') {
        transactions.push({
          id: docSnap.id,
          amount: Math.abs(d.amount),
          type: 'expense',
          category: (VALID_CATEGORIES.has(d.category) ? d.category : 'Other') as CategoryId,
          paymentMode: VALID_PAYMENT_MODES.has(d.paymentMode)
            ? (d.paymentMode as PaymentMode)
            : undefined,
          note: typeof d.note === 'string' ? d.note : 'Expense',
          date: d.date,
          createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, expPath);
  }

  return { settings, transactions };
}

export async function batchUploadExpensesToCloud(
  uid: string,
  list: Transaction[]
): Promise<void> {
  const path = `users/${uid}/expenses`;
  try {
    const chunkSize = 400;
    for (let i = 0; i < list.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = list.slice(i, i + chunkSize);
      chunk.forEach((tx) => {
        const id = sanitizeDocId(tx.id);
        batch.set(doc(db, 'users', uid, 'expenses', id), buildExpensePayload(uid, tx));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAllCloudUserData(uid: string): Promise<void> {
  const expPath = `users/${uid}/expenses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'expenses'),
      where('ownerId', '==', uid),
      limit(450)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    const remQ = query(
      collection(db, 'users', uid, 'reminders'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const remSnap = await getDocs(remQ);
    if (!remSnap.empty) {
      const remBatch = writeBatch(db);
      remSnap.forEach((d) => remBatch.delete(d.ref));
      await remBatch.commit();
    }
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, expPath);
  }
}

function buildReminderPayload(uid: string, r: Reminder): Record<string, unknown> {
  const category = VALID_CATEGORIES.has(r.category) ? r.category : 'Other';
  const note = (r.note || category).trim().slice(0, 80) || 'Reminder';
  const amount = Math.min(100_000_000, Math.max(0.01, Math.abs(Number(r.amount) || 0)));
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)
    ? r.dueDate
    : new Date().toISOString().slice(0, 10);
  const anchorDay = Math.min(31, Math.max(1, Math.round(Number(r.anchorDay) || 1)));
  const createdAt =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) && r.createdAt > 0
      ? Math.round(r.createdAt)
      : Date.now();

  const payload: Record<string, unknown> = {
    ownerId: uid,
    note,
    amount,
    category,
    dueDate,
    anchorDay,
    repeat: r.repeat === 'monthly' ? 'monthly' : 'once',
    paused: Boolean(r.paused),
    createdAt,
    updatedAt: serverTimestamp(),
  };
  if (r.lastHandledDate && /^\d{4}-\d{2}-\d{2}$/.test(r.lastHandledDate)) {
    payload.lastHandledDate = r.lastHandledDate;
  }
  return payload;
}

export async function upsertReminderInCloud(uid: string, r: Reminder): Promise<void> {
  const id = sanitizeDocId(r.id);
  const path = `users/${uid}/reminders/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'reminders', id), buildReminderPayload(uid, r));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteReminderInCloud(uid: string, id: string): Promise<void> {
  const safeId = sanitizeDocId(id);
  const path = `users/${uid}/reminders/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchUploadRemindersToCloud(uid: string, list: Reminder[]): Promise<void> {
  if (list.length === 0) return;
  const path = `users/${uid}/reminders`;
  try {
    const batch = writeBatch(db);
    list.slice(0, 200).forEach((r) => {
      const id = sanitizeDocId(r.id);
      batch.set(doc(db, 'users', uid, 'reminders', id), buildReminderPayload(uid, r));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToCloudReminders(
  uid: string,
  onData: (reminders: Reminder[], meta: { fromCache: boolean }) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}/reminders`;
  const q = query(
    collection(db, 'users', uid, 'reminders'),
    where('ownerId', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Reminder[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (typeof d.amount === 'number' && d.amount > 0 && typeof d.dueDate === 'string') {
          items.push({
            id: docSnap.id,
            note: typeof d.note === 'string' ? d.note : 'Reminder',
            amount: Math.abs(d.amount),
            category: (VALID_CATEGORIES.has(d.category) ? d.category : 'Other') as CategoryId,
            dueDate: d.dueDate,
            anchorDay:
              typeof d.anchorDay === 'number' && Number.isFinite(d.anchorDay)
                ? Math.min(31, Math.max(1, Math.round(d.anchorDay)))
                : 1,
            repeat: d.repeat === 'monthly' ? 'monthly' : 'once',
            paused: Boolean(d.paused),
            lastHandledDate:
              typeof d.lastHandledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.lastHandledDate)
                ? d.lastHandledDate
                : undefined,
            createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
          });
        }
      });
      items.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt);
      onData(items, { fromCache: snap.metadata.fromCache });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToCloudExpenses(
  uid: string,
  onData: (txs: Transaction[], meta: { fromCache: boolean }) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}/expenses`;
  const q = query(
    collection(db, 'users', uid, 'expenses'),
    where('ownerId', '==', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Transaction[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (typeof d.amount === 'number' && d.amount > 0 && typeof d.date === 'string') {
          items.push({
            id: docSnap.id,
            amount: Math.abs(d.amount),
            type: 'expense',
            category: (VALID_CATEGORIES.has(d.category) ? d.category : 'Other') as CategoryId,
            paymentMode: VALID_PAYMENT_MODES.has(d.paymentMode)
              ? (d.paymentMode as PaymentMode)
              : undefined,
            note: typeof d.note === 'string' ? d.note : 'Expense',
            date: d.date,
            createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
          });
        }
      });
      onData(items, { fromCache: snap.metadata.fromCache });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
