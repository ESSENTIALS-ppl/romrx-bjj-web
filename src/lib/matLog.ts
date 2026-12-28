// Low-friction general class & mat-time logging (2-tap log, total hours, Gi/No-Gi split, weekly streak).
// Wired to public.bjj_mat_logs (Avery schema contract 2026-12-28) with graceful localStorage fallback.
// No XP, no badges, no gamification bloat.

import { supabase } from './supabase';

const STORAGE_KEY = 'romrx_bjj_mat_log_v1';

export type MatRuleset = 'gi' | 'nogi' | 'both';

export interface MatSessionEntry {
  id: string;
  sessionDate: string; // YYYY-MM-DD
  durationMinutes: number;
  ruleset: MatRuleset;
  notes: string;
  createdAt: string;
}

export interface MatLogStats {
  totalSessions: number;
  totalMinutes: number;
  totalHours: number;
  giMinutes: number;
  nogiMinutes: number;
  giPct: number;
  nogiPct: number;
  sessionsThisWeek: number;
  weeklyStreak: number;
}

export function todayLocalYMD(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Monday-anchored ISO week key (YYYY-MM-DD of that week's Monday). */
function weekMondayKey(ymd: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(dt.getTime())) return null;
  const dow = dt.getDay(); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + offsetToMonday);
  return todayLocalYMD(dt);
}

function addDaysYMD(ymd: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  dt.setDate(dt.getDate() + deltaDays);
  return todayLocalYMD(dt);
}

export function computeMatLogStats(entries: MatSessionEntry[], now: Date = new Date()): MatLogStats {
  let totalMinutes = 0;
  let giMinutes = 0;
  let nogiMinutes = 0;

  const weeksWithSessions = new Set<string>();
  const currentWeekKey = weekMondayKey(todayLocalYMD(now)) ?? '';
  let sessionsThisWeek = 0;

  for (const e of entries) {
    const mins = Math.max(0, Math.round(e.durationMinutes));
    totalMinutes += mins;
    if (e.ruleset === 'gi') {
      giMinutes += mins;
    } else if (e.ruleset === 'nogi') {
      nogiMinutes += mins;
    } else {
      giMinutes += mins / 2;
      nogiMinutes += mins / 2;
    }
    const wk = weekMondayKey(e.sessionDate);
    if (wk) {
      weeksWithSessions.add(wk);
      if (wk === currentWeekKey) sessionsThisWeek++;
    }
  }

  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
  const giPct = totalMinutes > 0 ? Math.round((giMinutes / totalMinutes) * 100) : 0;
  const nogiPct = totalMinutes > 0 ? Math.max(0, 100 - giPct) : 0;

  let weeklyStreak = 0;
  if (currentWeekKey && weeksWithSessions.size > 0) {
    let cursor = weeksWithSessions.has(currentWeekKey)
      ? currentWeekKey
      : addDaysYMD(currentWeekKey, -7);
    while (weeksWithSessions.has(cursor)) {
      weeklyStreak++;
      cursor = addDaysYMD(cursor, -7);
    }
  }

  return {
    totalSessions: entries.length,
    totalMinutes,
    totalHours,
    giMinutes: Math.round(giMinutes),
    nogiMinutes: Math.round(nogiMinutes),
    giPct,
    nogiPct,
    sessionsThisWeek,
    weeklyStreak,
  };
}

function localKey(userId?: string): string {
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

export function loadLocalMatLog(userId?: string): MatSessionEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(localKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalMatLog(entries: MatSessionEntry[], userId?: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(localKey(userId), JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchMatLogEntries(userId: string | undefined): Promise<MatSessionEntry[]> {
  const local = loadLocalMatLog(userId);
  if (!userId) return local;
  try {
    const { data, error } = await supabase
      .from('bjj_mat_logs')
      .select('id, session_date, duration_minutes, ruleset, notes, created_at')
      .eq('user_id', userId)
      .order('session_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error || !data) return local;
    const remote: MatSessionEntry[] = (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      sessionDate: String(r.session_date ?? todayLocalYMD()),
      durationMinutes: Number(r.duration_minutes ?? 60),
      ruleset: (r.ruleset === 'gi' || r.ruleset === 'nogi' || r.ruleset === 'both' ? r.ruleset : 'gi') as MatRuleset,
      notes: typeof r.notes === 'string' ? r.notes : '',
      createdAt: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
    }));
    saveLocalMatLog(remote, userId);
    return remote;
  } catch {
    return local;
  }
}

export async function addMatLogEntry(
  userId: string | undefined,
  current: MatSessionEntry[],
  input: { sessionDate: string; durationMinutes: number; ruleset: MatRuleset; notes?: string },
): Promise<MatSessionEntry[]> {
  const entry: MatSessionEntry = {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `mat-${Date.now()}`,
    sessionDate: input.sessionDate || todayLocalYMD(),
    durationMinutes: Math.max(1, Math.min(600, Math.round(input.durationMinutes))),
    ruleset: input.ruleset,
    notes: (input.notes ?? '').trim().slice(0, 240),
    createdAt: new Date().toISOString(),
  };

  const next = [entry, ...current].sort((a, b) =>
    b.sessionDate.localeCompare(a.sessionDate) || b.createdAt.localeCompare(a.createdAt)
  );
  saveLocalMatLog(next, userId);

  if (userId) {
    try {
      const { data } = await supabase
        .from('bjj_mat_logs')
        .insert({
          user_id: userId,
          session_date: entry.sessionDate,
          duration_minutes: entry.durationMinutes,
          ruleset: entry.ruleset,
          notes: entry.notes || null,
        })
        .select('id, created_at')
        .single();
      if (data?.id) {
        const synced = next.map((x) =>
          x.id === entry.id
            ? { ...x, id: String(data.id), createdAt: typeof data.created_at === 'string' ? data.created_at : x.createdAt }
            : x
        );
        saveLocalMatLog(synced, userId);
        return synced;
      }
    } catch {
      // Graceful localStorage fallback already saved.
    }
  }
  return next;
}

export async function deleteMatLogEntry(
  userId: string | undefined,
  current: MatSessionEntry[],
  entryId: string,
): Promise<MatSessionEntry[]> {
  const next = current.filter((x) => x.id !== entryId);
  saveLocalMatLog(next, userId);

  if (userId) {
    try {
      await supabase
        .from('bjj_mat_logs')
        .delete()
        .eq('user_id', userId)
        .eq('id', entryId);
    } catch {
      // Graceful localStorage fallback already updated.
    }
  }
  return next;
}
