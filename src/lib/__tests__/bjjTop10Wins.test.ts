import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  buildPreClassWarmup,
  formatTimerMMSS,
  nextWarmupStepIndex,
  prevWarmupStepIndex,
  TOTAL_WARMUP_SECONDS,
} from '../preClassWarmup';
import { rankStarterSystems } from '../starterSystems';
import {
  analyzeRomBottleneck,
  humanizeJointKey,
  toggleStuckInList,
  loadLocalStuckItems,
  saveLocalStuckItems,
  fetchStuckSparringFlags,
  syncToggleStuckSparring,
} from '../stuckSparring';
import { computeMatLogStats, type MatSessionEntry } from '../matLog';
import {
  extractPersistedTagIds,
  loadDefaultFilters,
  saveDefaultFilters,
} from '../defaultFilters';
import {
  formatSnapshotAge,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
  clearOfflineSnapshot,
} from '../offlineCache';
import {
  buildBriefTechniquesJson,
  decodePrivateLessonBrief,
  encodePrivateLessonBrief,
  formatBriefSummaryDescription,
  parseBriefDescription,
  type PrivateLessonBriefPayload,
} from '../privateLessonBrief';
import type { TechniqueEligibility } from '../../hooks/useProfile';
import { supabase } from '../supabase';

function makeElig(code: string, name: string, tier: string, opts?: { flag?: string | null; limiting_joints?: string[] }): TechniqueEligibility {
  return {
    id: `id-${code}`,
    technique_id: `uuid-${code}`,
    technique_code: code,
    tier,
    flag: opts?.flag ?? null,
    limiting_joints: opts?.limiting_joints ?? null,
    techniques: { code, name, belt: 'white', category: 'Guards' },
  };
}

function makeMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

describe('Feature 1: 5-Minute Pre-Class Mat-Side Warm-Up', () => {
  it('picks top 3 stiffest/most uneven joints and splits 300s cleanly', () => {
    const assessment = {
      hip_ir_l: 20, hip_ir_r: 36, // asymmetric 16 deg -> #1
      shoulder_flex_l: 120, shoulder_flex_r: 125, // stiff -> #2
      ankle_df_l: 22, ankle_df_r: 22, // stiff -> #3
      hip_er_l: 50, hip_er_r: 50, // healthy
      thoracic_rot: 55, // healthy
    };
    const steps = buildPreClassWarmup(assessment);
    expect(steps).toHaveLength(3);
    expect(steps[0].jointKey).toBe('hip_ir');
    expect(steps[0].isAsymmetric).toBe(true);
    const total = steps.reduce((sum, s) => sum + s.durationSec, 0);
    expect(total).toBe(TOTAL_WARMUP_SECONDS);
  });

  it('falls back to 3 general prep drills when assessment is missing', () => {
    const steps = buildPreClassWarmup(null);
    expect(steps).toHaveLength(3);
    expect(steps.reduce((s, x) => s + x.durationSec, 0)).toBe(300);
  });

  it('formats countdown timers and clamps step progression', () => {
    expect(formatTimerMMSS(100)).toBe('01:40');
    expect(formatTimerMMSS(0)).toBe('00:00');
    expect(formatTimerMMSS(-5)).toBe('00:00');
    expect(nextWarmupStepIndex(0, 3)).toBe(1);
    expect(nextWarmupStepIndex(2, 3)).toBe(2);
    expect(prevWarmupStepIndex(0)).toBe(0);
    expect(prevWarmupStepIndex(2)).toBe(1);
  });
});

describe('Feature 2: Built for Your Current Mobility Starter Systems', () => {
  it('ranks starter systems by live Ready % and never counts Unrated or flagged as Ready', () => {
    const elig: TechniqueEligibility[] = [
      // Half Guard Foundation: 4 Ready, 1 Developing, 1 Unrated -> 67%
      makeElig('WG7', 'Half Guard', 'GREEN'),
      makeElig('WS8', 'Underhook Sweep', 'GREEN'),
      makeElig('WS9', 'Old School Sweep', 'GREEN'),
      makeElig('BS13', 'Dogfight', 'GREEN'),
      makeElig('WX9', 'Kimura', 'YELLOW'),
      makeElig('WC1', 'Side Control', 'UNRATED'),
      // Pressure Passing: 1 Ready, 1 flagged GREEN (not Ready!), 1 UNRATED -> 33%
      makeElig('BP4', 'Body Lock Pass', 'GREEN'),
      makeElig('BP5', 'Smash Pass', 'GREEN', { flag: 'DELAY_TECHNIQUE' }),
      makeElig('BP15', 'Over/Under Pass', 'UNRATED'),
    ];
    const ranked = rankStarterSystems(elig);
    expect(ranked[0].id).toBe('starter-half-guard');
    expect(ranked[0].readyPct).toBe(67);
    expect(ranked[0].unratedCount).toBe(1);
    expect(ranked[0].bucket).toBe('play_today');

    const pressure = ranked.find((s) => s.id === 'starter-pressure-passing')!;
    expect(pressure.readyCount).toBe(1);
    expect(pressure.readyPct).toBe(25); // 1 of 4 matched (BP4, BP5, BP15, WC1)
    expect(pressure.bucket).toBe('build_next');
  });
});

describe('Feature 3: Stuck in Sparring Flag & Base ROM Bottleneck', () => {
  it('detects ROM gap, Unrated, and Ready bottlenecks cleanly', () => {
    const gap = analyzeRomBottleneck({ tier: 'YELLOW', limiting_joints: ['hip_ir_l', 'hip_flex'] });
    expect(gap.status).toBe('rom_gap');
    expect(gap.jointLabels).toContain('Left Hip Internal Rotation');
    expect(gap.jointLabels).toContain('Straight-Leg Raise');

    const unrated = analyzeRomBottleneck({ tier: 'UNRATED' });
    expect(unrated.status).toBe('unrated');

    const ready = analyzeRomBottleneck({ tier: 'GREEN', flag: null, limiting_joints: [] });
    expect(ready.status).toBe('ready');
    expect(humanizeJointKey('shoulder_er_r')).toBe('Right Shoulder External Rotation');
  });

  it('toggles stuck flags and persists to localStorage fallback', () => {
    const storage = makeMemoryStorage();
    (globalThis as unknown as { window: { localStorage: ReturnType<typeof makeMemoryStorage> } }).window = { localStorage: storage };

    const first = toggleStuckInList([], { techniqueId: 'u1', techniqueCode: 'WS8', techniqueName: 'Underhook Sweep' });
    expect(first.added).toBe(true);
    expect(first.next).toHaveLength(1);
    saveLocalStuckItems(first.next, 'user-1');
    expect(loadLocalStuckItems('user-1')).toHaveLength(1);

    const second = toggleStuckInList(first.next, { techniqueId: 'u1', techniqueCode: 'WS8', techniqueName: 'Underhook Sweep' });
    expect(second.added).toBe(false);
    expect(second.next).toHaveLength(0);
  });
});

describe('Feature 3: Stuck in Sparring hydration from joined techniques', () => {
  const updated = '2026-12-28T18:00:00.000Z';
  const joined = { code: 'xx1', name: 'Library Only Technique', category: 'Escapes' };
  let response: { data: unknown[] | null; error: { message: string } | null };
  let throws: boolean;
  const select = vi.fn();
  const upsert = vi.fn();

  beforeEach(() => {
    const storage = makeMemoryStorage();
    (globalThis as unknown as { window: { localStorage: ReturnType<typeof makeMemoryStorage> } }).window = { localStorage: storage };
    response = { data: [], error: null };
    throws = false;
    select.mockClear();
    upsert.mockClear();
    vi.spyOn(supabase, 'from').mockImplementation(((table: string) => {
      expect(table).toBe('bjj_sparring_flags');
      if (throws) throw new Error('offline');
      const query = {
        select: (columns: string) => { select(columns); return query; },
        eq: () => query,
        order: async () => response,
        upsert: async (...args: unknown[]) => { upsert(...args); return { error: null }; },
      };
      return query;
    }) as unknown as typeof supabase.from);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ['object', joined],
    ['array', [joined]],
  ])('hydrates non-eligibility flags from a joined %s after reload', async (_shape, techniques) => {
    response = { data: [{ technique_id: 'uuid-xx1', flagged: true, note: 'Work on framing', updated_at: updated, techniques }], error: null };
    const items = await fetchStuckSparringFlags('user-1', []);
    const expected = [{
      techniqueId: 'uuid-xx1',
      techniqueCode: 'XX1',
      techniqueName: 'Library Only Technique',
      category: 'Escapes',
      flaggedAt: updated,
      note: 'Work on framing',
    }];
    expect(select).toHaveBeenCalledWith('technique_id, flagged, note, updated_at, techniques(code, name, category)');
    expect(items).toEqual(expected);
    expect(loadLocalStuckItems('user-1')).toEqual(expected);
  });

  it('preserves eligibility lookup and handles missing joined techniques', async () => {
    response = {
      data: [
        { technique_id: 'uuid-WG7', flagged: true, note: null, updated_at: updated, techniques: null },
        { technique_id: 'uuid-empty', flagged: true, note: null, updated_at: updated, techniques: [] },
        { technique_id: 'uuid-legacy', flagged: true, note: null, updated_at: updated },
      ],
      error: null,
    };
    const items = await fetchStuckSparringFlags('user-1', [makeElig('WG7', 'Half Guard', 'GREEN')]);
    expect(items[0]).toMatchObject({ techniqueCode: 'WG7', techniqueName: 'Half Guard', category: 'Guards' });
    expect(items[1]).toMatchObject({ techniqueCode: 'uuid-empty', techniqueName: 'uuid-empty' });
    expect(items[2]).toMatchObject({ techniqueCode: 'uuid-legacy', techniqueName: 'uuid-legacy' });
  });

  it('keeps local flags when the remote query fails and syncs clearing a hydrated flag', async () => {
    response = { data: [{ technique_id: 'uuid-xx1', flagged: true, note: null, updated_at: updated, techniques: joined }], error: null };
    const items = await fetchStuckSparringFlags('user-1', []);
    response = { data: null, error: { message: 'query failed' } };
    expect(await fetchStuckSparringFlags('user-1', [])).toEqual(items);
    response = { data: null, error: null };
    expect(await fetchStuckSparringFlags('user-1', [])).toEqual(items);
    throws = true;
    expect(await fetchStuckSparringFlags('user-1', [])).toEqual(items);
    expect(await fetchStuckSparringFlags(undefined, [])).toEqual([]);
    throws = false;
    expect(await syncToggleStuckSparring('user-1', items, items[0])).toEqual([]);
    expect(upsert).toHaveBeenCalledWith(
      { user_id: 'user-1', technique_id: 'uuid-xx1', flagged: false, note: null },
      { onConflict: 'user_id,technique_id' },
    );
  });
});

describe('Feature 4: Low-Friction Mat Log Stats & Weekly Streak', () => {
  it('computes total hours, Gi/No-Gi split, and consecutive weekly streak', () => {
    const now = new Date(2026, 11, 28, 13, 0, 0); // Mon Dec 28, 2026
    const entries: MatSessionEntry[] = [
      { id: '1', sessionDate: '2026-12-28', durationMinutes: 90, ruleset: 'gi', notes: '', createdAt: '2026-12-28T10:00:00Z' },
      { id: '2', sessionDate: '2026-12-22', durationMinutes: 60, ruleset: 'nogi', notes: '', createdAt: '2026-12-22T10:00:00Z' },
      { id: '3', sessionDate: '2026-12-16', durationMinutes: 60, ruleset: 'both', notes: '', createdAt: '2026-12-16T10:00:00Z' },
    ];
    const stats = computeMatLogStats(entries, now);
    expect(stats.totalSessions).toBe(3);
    expect(stats.totalMinutes).toBe(210);
    expect(stats.totalHours).toBe(3.5);
    expect(stats.giMinutes).toBe(120); // 90 + 30
    expect(stats.nogiMinutes).toBe(90); // 60 + 30
    expect(stats.giPct).toBe(57);
    expect(stats.nogiPct).toBe(43);
    expect(stats.sessionsThisWeek).toBe(1);
    expect(stats.weeklyStreak).toBe(3);
  });
});

describe('Feature 5: 30-Second Private Lesson Brief Payload', () => {
  it('formats and parses allowlisted brief description and techniques without PII', () => {
    const payload: PrivateLessonBriefPayload = {
      v: 1,
      belt: 'blue',
      generatedAt: '2026-12-28',
      stiffestJoints: [
        { label: 'Hip Internal Rotation', reading: 'L 20 / R 36 deg', asymmetric: true },
        { label: 'Ankle Dorsiflexion', reading: 'L 22 / R 22 deg', asymmetric: false },
      ],
      aGameName: 'Half Guard Foundation',
      aGameReadyCount: 4,
      aGameTotalCount: 6,
      aGameTechniques: [{ name: 'Half Guard Underhook Sweep', tier: 'GREEN', category: 'Sweeps' }],
      stuckSpots: [{ name: 'Knee Cut Pass', status: 'rom_gap', headline: 'Base ROM gap (Developing)', joints: ['Hip Internal Rotation'] }],
    };

    const desc = formatBriefSummaryDescription(payload);
    const parsed = parseBriefDescription(desc);
    expect(parsed.belt).toBe('blue');
    expect(parsed.stiffestJoints).toHaveLength(2);
    expect(parsed.stiffestJoints[0].asymmetric).toBe(true);

    const techs = buildBriefTechniquesJson(payload);
    expect(techs.some((t) => t.kind === 'agame')).toBe(true);
    expect(techs.some((t) => t.kind === 'stuck')).toBe(true);

    const roundtrip = decodePrivateLessonBrief(encodePrivateLessonBrief(payload));
    expect(roundtrip?.aGameName).toBe('Half Guard Foundation');
    expect(roundtrip?.stuckSpots).toHaveLength(1);
  });
});

describe('Feature 6: Saved Default Filters & Offline Read Cache', () => {
  beforeEach(() => {
    const storage = makeMemoryStorage();
    (globalThis as unknown as { window: { localStorage: ReturnType<typeof makeMemoryStorage> } }).window = { localStorage: storage };
  });

  it('persists only Gi/No-Gi and Belt system tags across sessions', () => {
    const tags = [
      { id: 't-gi', slug: 'gi-nogi', isSystem: true },
      { id: 't-belt', slug: 'belt-blue', isSystem: true },
      { id: 't-pos', slug: 'position-guard', isSystem: true },
      { id: 't-custom', slug: 'custom-mine', isSystem: false },
    ];
    const kept = extractPersistedTagIds(['t-gi', 't-belt', 't-pos', 't-custom'], tags);
    expect(kept).toEqual(['t-gi', 't-belt']);

    saveDefaultFilters({ ruleset: 'nogi', belt: 'blue', selectedTagIds: kept }, 'u1');
    const loaded = loadDefaultFilters('u1');
    expect(loaded.ruleset).toBe('nogi');
    expect(loaded.belt).toBe('blue');
    expect(loaded.selectedTagIds).toEqual(['t-gi', 't-belt']);
  });

  it('saves, loads, formats age, and clears offline snapshots', () => {
    expect(saveOfflineSnapshot('u1', 'saved_plans', [{ id: 'p1', name: 'Half Guard' }])).toBe(true);
    const snap = loadOfflineSnapshot<Array<{ id: string; name: string }>>('u1', 'saved_plans');
    expect(snap?.data[0].name).toBe('Half Guard');
    expect(formatSnapshotAge(snap!.savedAt, new Date())).toBe('just now');
    clearOfflineSnapshot('u1', 'saved_plans');
    expect(loadOfflineSnapshot('u1', 'saved_plans')).toBeNull();
  });
});
