// Structured offline read cache for basement and warehouse gyms with no signal.
// Stores the last-loaded My Game eligibility, saved flows, Systems, My Full Plan, and techniques.

const PREFIX = 'romrx_bjj_offline_v1';

export interface CachedSnapshot<T> {
  savedAt: string;
  data: T;
}

function keyFor(userId: string | undefined, slot: string): string {
  return `${PREFIX}:${userId || 'anon'}:${slot}`;
}

export function saveOfflineSnapshot<T>(userId: string | undefined, slot: string, data: T): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const payload: CachedSnapshot<T> = {
      savedAt: new Date().toISOString(),
      data,
    };
    window.localStorage.setItem(keyFor(userId, slot), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadOfflineSnapshot<T>(userId: string | undefined, slot: string): CachedSnapshot<T> | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(keyFor(userId, slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSnapshot<T>;
    if (!parsed || typeof parsed.savedAt !== 'string' || parsed.data === undefined) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearOfflineSnapshot(userId: string | undefined, slot: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(keyFor(userId, slot));
  } catch {
    // ignore storage errors
  }
}

export function formatSnapshotAge(savedAt: string, now: Date = new Date()): string {
  const then = new Date(savedAt).getTime();
  if (Number.isNaN(then)) return 'recently';
  const diffMin = Math.max(0, Math.round((now.getTime() - then) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.round(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.round(diffHrs / 24);
  return `${diffDays}d ago`;
}
