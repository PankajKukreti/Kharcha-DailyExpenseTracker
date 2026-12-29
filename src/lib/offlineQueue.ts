import type { Reminder } from './reminders';
import type { AppSettings, Transaction } from './store';

const QUEUE_STORAGE_KEY = 'kharcha_sync_queue_v1';

export interface PersistedOfflineQueue {
  uid: string;
  upsertTxs: Transaction[];
  deleteTxIds: string[];
  upsertRems: Reminder[];
  deleteRemIds: string[];
  pendingSettings: AppSettings | null;
}

export function loadOfflineQueue(uid: string): PersistedOfflineQueue {
  const empty: PersistedOfflineQueue = {
    uid,
    upsertTxs: [],
    deleteTxIds: [],
    upsertRems: [],
    deleteRemIds: [],
    pendingSettings: null,
  };
  if (typeof localStorage === 'undefined' || !uid) return empty;
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedOfflineQueue>;
    if (!parsed || parsed.uid !== uid) return empty;
    return {
      uid,
      upsertTxs: Array.isArray(parsed.upsertTxs) ? parsed.upsertTxs : [],
      deleteTxIds: Array.isArray(parsed.deleteTxIds)
        ? parsed.deleteTxIds.filter((id): id is string => typeof id === 'string')
        : [],
      upsertRems: Array.isArray(parsed.upsertRems) ? parsed.upsertRems : [],
      deleteRemIds: Array.isArray(parsed.deleteRemIds)
        ? parsed.deleteRemIds.filter((id): id is string => typeof id === 'string')
        : [],
      pendingSettings:
        parsed.pendingSettings && typeof parsed.pendingSettings === 'object'
          ? parsed.pendingSettings
          : null,
    };
  } catch {
    return empty;
  }
}

export function saveOfflineQueue(queue: PersistedOfflineQueue): void {
  if (typeof localStorage === 'undefined' || !queue.uid) return;
  try {
    const isEmpty =
      queue.upsertTxs.length === 0 &&
      queue.deleteTxIds.length === 0 &&
      queue.upsertRems.length === 0 &&
      queue.deleteRemIds.length === 0 &&
      !queue.pendingSettings;
    if (isEmpty) {
      localStorage.removeItem(QUEUE_STORAGE_KEY);
      return;
    }
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearOfflineQueue(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(QUEUE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
