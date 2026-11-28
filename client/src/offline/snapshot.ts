import { dehydrate, hydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import type { AuthStatus } from '../api/auth';
import { signedInPerson } from '../api/person';
import { useConnectionStore } from '../store/connectionStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { clearRecents } from '../utils/paletteRecents';
import {
  SNAPSHOT_VERSION,
  isOfflineQuery,
  mergeSavedQueries,
  snapshotUsable,
} from '../utils/offline';
import { deleteValue, readValue, writeValue } from './storage';

// The offline copy: what the app last loaded (accounts, budget, transactions, reports...)
// saved on this device, so Allotment still opens when its server can't be reached. It's
// restored before the first render (which also makes every start instant), refreshed a
// moment after new data arrives while connected, and deleted on sign-out, when the server
// asks for a login again, or when turned off in Settings → Server. Each save keeps pages
// saved earlier too (see mergeSavedQueries), so offline you can open more than the last
// page you looked at.
//
// Not used in the desktop app: its server runs inside the app, so there is never a
// window without it, and the budget file is already on the same disk.

const KEY = 'snapshot';
const SAVE_DELAY_MS = 1_500;
const RESTORE_TIMEOUT_MS = 1_500;

interface Snapshot {
  version: number;
  savedAt: number;
  /** Multi-user mode: whose budget it is (api/person.ts); absent on a single-user server */
  person?: string | null;
  state: DehydratedState;
}

/** Only the person signed in on this page may see a copy (multi-user: one browser, two people) */
const ownCopy = (snapshot: Snapshot) => (snapshot.person ?? null) === signedInPerson();

interface OfflineCopyState {
  /** A copy was restored at startup (the app can open without the server) */
  restored: boolean;
  /** When the data on screen was last current: the copy's time, or the last load from the server */
  dataAsOf: number | null;
}

export const useOfflineCopy = create<OfflineCopyState>(() => ({ restored: false, dataAsOf: null }));

export const offlineCopySupported = () => typeof window !== 'undefined' && !window.__API_BASE__;
const enabled = () => offlineCopySupported() && usePreferencesStore.getState().keepOfflineCopy;

/** Loads the saved copy into the cache. Resolves quickly even if storage is slow or missing. */
export async function restoreOfflineCopy(qc: QueryClient): Promise<void> {
  if (!enabled()) return;
  const timeout = new Promise<undefined>((r) => setTimeout(() => r(undefined), RESTORE_TIMEOUT_MS));
  const snapshot = await Promise.race([readValue<Snapshot>(KEY), timeout]);
  if (!snapshot || !snapshotUsable(snapshot, Date.now()) || !ownCopy(snapshot)) return;
  try {
    hydrate(qc, snapshot.state);
    // Restored data renders immediately (and stays usable offline), while marking it stale
    // ensures an online reload refreshes from the server right away instead of waiting staleTime.
    void qc.invalidateQueries({ refetchType: 'none' });
    useOfflineCopy.setState({ restored: true, dataAsOf: snapshot.savedAt });
  } catch {
    // A damaged copy: start without it
  }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function signedOut(qc: QueryClient) {
  const auth = qc.getQueryData<AuthStatus>(['auth-status']);
  return !!auth && auth.enabled && !auth.authenticated;
}

const canSave = (qc: QueryClient) =>
  // Only while connected and signed in: never overwrite a good copy with a half-failed cache
  enabled() && !signedOut(qc) && useConnectionStore.getState().status === 'connected';

async function save(qc: QueryClient) {
  if (!canSave(qc)) return;
  const state = dehydrate(qc, {
    shouldDehydrateQuery: (q) => q.state.data !== undefined && isOfflineQuery(q.queryKey),
    shouldDehydrateMutation: () => false,
  });
  // Saved as plain finished answers (no in-flight promises or errors)
  state.queries = state.queries.map(({ promise: _promise, ...q }) => ({
    ...q,
    state: {
      ...q.state,
      status: 'success',
      fetchStatus: 'idle',
      error: null,
      fetchFailureCount: 0,
      fetchFailureReason: null,
    },
  }));
  const previous = await readValue<Snapshot>(KEY);
  // Signed out or turned off while reading: don't bring the copy back
  if (!canSave(qc)) return;
  const now = Date.now();
  if (previous && snapshotUsable(previous, now) && ownCopy(previous)) {
    state.queries = mergeSavedQueries(state.queries, previous.state.queries, now);
  }
  await writeValue(KEY, {
    version: SNAPSHOT_VERSION,
    savedAt: now,
    person: signedInPerson(),
    state,
  } satisfies Snapshot);
}

/** Writes the current offline copy immediately (used when switching app shell modes) */
export function saveOfflineCopyNow(qc: QueryClient): Promise<void> {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  return save(qc);
}

/** Keeps the copy up to date as data loads. Call once, after restoreOfflineCopy. */
export function startOfflineCopy(qc: QueryClient) {
  qc.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (!isOfflineQuery(event.query.queryKey)) return;
    useOfflineCopy.setState({ dataAsOf: Date.now() });
    if (!enabled()) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = undefined;
      void save(qc);
    }, SAVE_DELAY_MS);
  });
  if (typeof window !== 'undefined') {
    // Closing the tab mid-wait: save now
    window.addEventListener('pagehide', () => {
      if (saveTimer === undefined) return;
      clearTimeout(saveTimer);
      saveTimer = undefined;
      void save(qc);
    });
  }
}

/**
 * When the data on screen was last current: the oldest answer the page is showing (a page
 * from an earlier save can be older than the rest), else the last time anything loaded.
 */
export function shownDataAsOf(qc: QueryClient): number | null {
  let oldest: number | null = null;
  for (const q of qc.getQueryCache().findAll({ type: 'active' })) {
    if (q.state.data === undefined || !isOfflineQuery(q.queryKey)) continue;
    if (oldest === null || q.state.dataUpdatedAt < oldest) oldest = q.state.dataUpdatedAt;
  }
  return oldest ?? useOfflineCopy.getState().dataAsOf;
}

/**
 * Deletes the copy from this device (sign-out, login required again, or turned off), and the
 * search palette's recent destinations with it: both name things in this budget.
 */
export function clearOfflineCopy(): Promise<void> {
  clearRecents();
  clearTimeout(saveTimer);
  saveTimer = undefined;
  useOfflineCopy.setState({ restored: false });
  return deleteValue(KEY);
}
