// 1-Tap "Stuck in Sparring" flag with instant Base ROM bottleneck surfacing.
// Wired to public.bjj_sparring_flags (Avery schema contract 2026-12-28) with graceful localStorage fallback.

import { supabase } from './supabase';
import { isUnratedTier } from './techniqueUnrated';

const STORAGE_KEY = 'romrx_bjj_stuck_sparring_v1';

export interface StuckSparringItem {
  techniqueId?: string;
  techniqueCode: string;
  techniqueName: string;
  category?: string;
  flaggedAt: string;
  note?: string;
}

export interface TechniqueLookupRow {
  technique_id: string;
  technique_code: string;
  techniques?: {
    code?: string;
    name?: string;
    category?: string;
  };
}

export interface RomBottleneckResult {
  status: 'rom_gap' | 'unrated' | 'ready';
  headline: string;
  detail: string;
  jointLabels: string[];
}

const JOINT_LABELS: Record<string, string> = {
  hip_er: 'Hip External Rotation',
  hip_er_l: 'Left Hip External Rotation',
  hip_er_r: 'Right Hip External Rotation',
  hip_ir: 'Hip Internal Rotation',
  hip_ir_l: 'Left Hip Internal Rotation',
  hip_ir_r: 'Right Hip Internal Rotation',
  hip_abd: 'Hip Abduction',
  hip_abd_l: 'Left Hip Abduction',
  hip_abd_r: 'Right Hip Abduction',
  hip_flex: 'Straight-Leg Raise',
  hip_flex_l: 'Left Straight-Leg Raise',
  hip_flex_r: 'Right Straight-Leg Raise',
  shoulder_er: 'Shoulder External Rotation',
  shoulder_er_l: 'Left Shoulder External Rotation',
  shoulder_er_r: 'Right Shoulder External Rotation',
  shoulder_flex: 'Shoulder Flexion',
  shoulder_flex_l: 'Left Shoulder Flexion',
  shoulder_flex_r: 'Right Shoulder Flexion',
  ankle_df: 'Ankle Dorsiflexion',
  ankle_df_l: 'Left Ankle Dorsiflexion',
  ankle_df_r: 'Right Ankle Dorsiflexion',
  thoracic_rot: 'Thoracic Rotation',
  thoracic_rot_l: 'Left Thoracic Rotation',
  thoracic_rot_r: 'Right Thoracic Rotation',
  cervical_rot: 'Neck Rotation',
  cervical_rot_l: 'Left Neck Rotation',
  cervical_rot_r: 'Right Neck Rotation',
  cervical_flex: 'Neck Flexion',
  cervical_ext: 'Neck Extension',
  cervical_lat: 'Neck Side Bend',
  lumbar_flex: 'Low Back Flexion',
  lumbar_ext: 'Low Back Extension',
};

export function humanizeJointKey(key: string): string {
  const clean = key.trim().toLowerCase();
  if (JOINT_LABELS[clean]) return JOINT_LABELS[clean];
  return clean
    .replace(/_l$/, ' (L)')
    .replace(/_r$/, ' (R)')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function analyzeRomBottleneck(input: {
  tier?: string | null;
  flag?: string | null;
  limiting_joints?: string[] | null;
}): RomBottleneckResult {
  const tier = input.tier ?? null;
  const joints = Array.from(
    new Set((input.limiting_joints ?? []).filter((j): j is string => Boolean(j && j.trim())).map(humanizeJointKey))
  );

  if (isUnratedTier(tier)) {
    return {
      status: 'unrated',
      headline: 'Unrated in Base ROM',
      detail: 'A required joint for this technique was skipped in ROMRx Base. Measure it in Base to see if mobility is the bottleneck.',
      jointLabels: joints,
    };
  }

  if (tier === 'RED' || tier === 'YELLOW' || Boolean(input.flag)) {
    const label = tier === 'RED' || input.flag ? 'At Risk' : 'Developing';
    const jointText = joints.length > 0
      ? `Below target in: ${joints.join(', ')}.`
      : 'One or more measured joints are below the target range for this position.';
    return {
      status: 'rom_gap',
      headline: `Base ROM gap (${label})`,
      detail: `${jointText} Target these joints in your 5-min pre-class warm-up.`,
      jointLabels: joints,
    };
  }

  return {
    status: 'ready',
    headline: 'Mobility is Ready',
    detail: 'All measured joints meet target for this technique. Focus on timing, frames, or grip sequence.',
    jointLabels: [],
  };
}

function localKey(userId?: string): string {
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

export function loadLocalStuckItems(userId?: string): StuckSparringItem[] {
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

export function saveLocalStuckItems(items: StuckSparringItem[], userId?: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(localKey(userId), JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleStuckInList(
  items: StuckSparringItem[],
  item: { techniqueId?: string; techniqueCode: string; techniqueName: string; category?: string },
): { next: StuckSparringItem[]; added: boolean } {
  const code = item.techniqueCode.toUpperCase();
  const exists = items.some((x) =>
    (item.techniqueId && x.techniqueId && x.techniqueId === item.techniqueId) ||
    x.techniqueCode.toUpperCase() === code
  );
  if (exists) {
    return {
      next: items.filter((x) =>
        !(item.techniqueId && x.techniqueId && x.techniqueId === item.techniqueId) &&
        x.techniqueCode.toUpperCase() !== code
      ),
      added: false,
    };
  }
  const entry: StuckSparringItem = {
    techniqueId: item.techniqueId,
    techniqueCode: code,
    techniqueName: item.techniqueName,
    category: item.category,
    flaggedAt: new Date().toISOString(),
  };
  return {
    next: [entry, ...items],
    added: true,
  };
}

/**
 * Loads active Stuck in Sparring flags from public.bjj_sparring_flags,
 * mapping technique_id (uuid) back to technique code/name using the loaded eligibility list.
 */
export async function fetchStuckSparringFlags(
  userId: string | undefined,
  lookup: ReadonlyArray<TechniqueLookupRow> = [],
): Promise<StuckSparringItem[]> {
  const local = loadLocalStuckItems(userId);
  if (!userId) return local;
  try {
    const { data, error } = await supabase
      .from('bjj_sparring_flags')
      .select('technique_id, flagged, note, updated_at, techniques(code, name, category)')
      .eq('user_id', userId)
      .eq('flagged', true)
      .order('updated_at', { ascending: false });

    if (error || !data) return local;

    const byId = new Map<string, TechniqueLookupRow>();
    for (const row of lookup) {
      if (row.technique_id) byId.set(row.technique_id, row);
    }

    const remote: StuckSparringItem[] = (data as Array<Record<string, unknown>>)
      .map((row) => {
        const tid = String(row.technique_id ?? '');
        const hit = byId.get(tid);
        const joinedRaw = Array.isArray(row.techniques) ? row.techniques[0] : row.techniques;
        const joined = joinedRaw && typeof joinedRaw === 'object' && !Array.isArray(joinedRaw)
          ? joinedRaw as Record<string, unknown>
          : undefined;
        const joinedCode = typeof joined?.code === 'string' ? joined.code : '';
        const joinedName = typeof joined?.name === 'string' ? joined.name : '';
        const joinedCategory = typeof joined?.category === 'string' ? joined.category : undefined;
        const code = (hit?.technique_code || hit?.techniques?.code || joinedCode).toUpperCase();
        const name = hit?.techniques?.name || joinedName || code || tid;
        return {
          techniqueId: tid,
          techniqueCode: code || tid,
          techniqueName: name,
          category: hit?.techniques?.category || joinedCategory,
          flaggedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
          note: typeof row.note === 'string' ? row.note : undefined,
        };
      })
      .filter((r) => Boolean(r.techniqueId));

    saveLocalStuckItems(remote, userId);
    return remote;
  } catch {
    return local;
  }
}

export async function syncToggleStuckSparring(
  userId: string | undefined,
  current: StuckSparringItem[],
  item: { techniqueId?: string; techniqueCode: string; techniqueName: string; category?: string; note?: string | null },
): Promise<StuckSparringItem[]> {
  const { next, added } = toggleStuckInList(current, item);
  saveLocalStuckItems(next, userId);

  if (!userId || !item.techniqueId) return next;
  try {
    await supabase.from('bjj_sparring_flags').upsert(
      {
        user_id: userId,
        technique_id: item.techniqueId,
        flagged: added,
        note: item.note ?? null,
      },
      { onConflict: 'user_id,technique_id' },
    );
  } catch {
    // Graceful localStorage fallback already saved.
  }
  return next;
}
