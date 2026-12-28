// 30-Second "Private Lesson Brief" Share Link wired to public.game_plans + public.get_shared_game_plan.
// Stores a separate shared game plan with path_mode = 'private_lesson_brief' and a 36-char random UUID slug.
// Strictly allowlisted fields only (zero student names, emails, or user IDs). Zero coach login required.

import { supabase } from './supabase';

export const PRIVATE_LESSON_BRIEF_PATH_MODE = 'private_lesson_brief';

export interface BriefJointItem {
  label: string;
  reading: string;
  asymmetric?: boolean;
}

export interface BriefTechniqueItem {
  name: string;
  tier: string;
  category: string;
  kind?: 'agame' | 'stuck';
  bottleneck?: string;
  joints?: string[];
}

export interface BriefStuckItem {
  name: string;
  status: 'rom_gap' | 'unrated' | 'ready';
  headline: string;
  joints: string[];
}

export interface PrivateLessonBriefPayload {
  v: 1;
  belt?: string;
  generatedAt: string;
  stiffestJoints: BriefJointItem[];
  aGameName?: string;
  aGameReadyCount?: number;
  aGameTotalCount?: number;
  aGameTechniques: BriefTechniqueItem[];
  stuckSpots: BriefStuckItem[];
}

export interface SharedBriefRecord {
  planId: string | null;
  slug: string | null;
  url: string;
  source: 'supabase' | 'fallback';
}

export function formatBriefSummaryDescription(payload: PrivateLessonBriefPayload): string {
  const parts: string[] = [];
  if (payload.belt) parts.push(`Belt: ${payload.belt}`);
  if (payload.aGameName) {
    const counts = typeof payload.aGameReadyCount === 'number' && typeof payload.aGameTotalCount === 'number'
      ? ` (${payload.aGameReadyCount}/${payload.aGameTotalCount} Ready)`
      : '';
    parts.push(`Active A-Game: ${payload.aGameName}${counts}`);
  }
  if (payload.stiffestJoints.length > 0) {
    const jointsText = payload.stiffestJoints
      .map((j) => `${j.label} (${j.reading}${j.asymmetric ? ', uneven L/R' : ''})`)
      .join(' | ');
    parts.push(`Stiffest Joints: ${jointsText}`);
  }
  return parts.join('\n');
}

export function parseBriefDescription(description: string): {
  belt?: string;
  aGameLine?: string;
  stiffestJoints: BriefJointItem[];
  otherLines: string[];
} {
  const lines = (description || '').split('\n').map((l) => l.trim()).filter(Boolean);
  let belt: string | undefined;
  let aGameLine: string | undefined;
  const stiffestJoints: BriefJointItem[] = [];
  const otherLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('Belt:')) {
      belt = line.slice(5).trim();
    } else if (line.startsWith('Active A-Game:')) {
      aGameLine = line.slice(14).trim();
    } else if (line.startsWith('Stiffest Joints:')) {
      const raw = line.slice(16).trim();
      for (const seg of raw.split('|').map((s) => s.trim()).filter(Boolean)) {
        const m = /^(.+?)\s*\((.+)\)$/.exec(seg);
        if (m) {
          const readingRaw = m[2];
          const asymmetric = readingRaw.includes('uneven L/R');
          stiffestJoints.push({
            label: m[1].trim(),
            reading: readingRaw.replace(/,?\s*uneven L\/R/i, '').trim(),
            asymmetric,
          });
        } else {
          stiffestJoints.push({ label: seg, reading: '' });
        }
      }
    } else {
      otherLines.push(line);
    }
  }

  return { belt, aGameLine, stiffestJoints, otherLines };
}

export function buildBriefTechniquesJson(payload: PrivateLessonBriefPayload): BriefTechniqueItem[] {
  const aGame: BriefTechniqueItem[] = payload.aGameTechniques.slice(0, 8).map((t) => ({
    name: t.name,
    tier: t.tier,
    category: t.category || 'A-Game',
    kind: 'agame',
  }));
  const stuck: BriefTechniqueItem[] = payload.stuckSpots.slice(0, 8).map((s) => ({
    name: s.name,
    tier: s.status === 'ready' ? 'GREEN' : s.status === 'unrated' ? 'UNRATED' : 'YELLOW',
    category: 'Stuck in Sparring',
    kind: 'stuck',
    bottleneck: s.headline,
    joints: s.joints,
  }));
  return [...aGame, ...stuck];
}

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodePrivateLessonBrief(payload: PrivateLessonBriefPayload): string {
  return toBase64Url(JSON.stringify(payload));
}

export function decodePrivateLessonBrief(encoded: string): PrivateLessonBriefPayload | null {
  if (!encoded || encoded.length > 16000) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<PrivateLessonBriefPayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.stiffestJoints)) return null;
    return {
      v: 1,
      belt: typeof parsed.belt === 'string' ? parsed.belt.slice(0, 30) : undefined,
      generatedAt: typeof parsed.generatedAt === 'string' ? parsed.generatedAt : new Date().toISOString().slice(0, 10),
      stiffestJoints: parsed.stiffestJoints.slice(0, 3),
      aGameName: typeof parsed.aGameName === 'string' ? parsed.aGameName.slice(0, 80) : undefined,
      aGameReadyCount: typeof parsed.aGameReadyCount === 'number' ? parsed.aGameReadyCount : undefined,
      aGameTotalCount: typeof parsed.aGameTotalCount === 'number' ? parsed.aGameTotalCount : undefined,
      aGameTechniques: Array.isArray(parsed.aGameTechniques) ? parsed.aGameTechniques.slice(0, 8) : [],
      stuckSpots: Array.isArray(parsed.stuckSpots) ? parsed.stuckSpots.slice(0, 8) : [],
    };
  } catch {
    return null;
  }
}

export async function createPrivateLessonBriefLink(
  userId: string | undefined,
  payload: PrivateLessonBriefPayload,
  origin?: string,
): Promise<SharedBriefRecord> {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : 'https://romrxbjj.com');

  if (userId) {
    try {
      const slug = crypto.randomUUID();
      const summary = formatBriefSummaryDescription(payload);
      const techniques = buildBriefTechniquesJson(payload);
      const { data, error } = await supabase
        .from('game_plans')
        .insert({
          user_id: userId,
          sport: 'bjj',
          name: 'Private Lesson Brief',
          description: summary,
          path_mode: PRIVATE_LESSON_BRIEF_PATH_MODE,
          techniques,
          is_public: true,
          share_slug: slug,
        })
        .select('id')
        .single();

      if (!error && data?.id) {
        return {
          planId: String(data.id),
          slug,
          url: `${base}/game/${slug}`,
          source: 'supabase',
        };
      }
    } catch {
      // Fall through to offline link fallback
    }
  }

  return {
    planId: null,
    slug: null,
    url: `${base}/game/brief?d=${encodePrivateLessonBrief(payload)}`,
    source: 'fallback',
  };
}

export async function revokePrivateLessonBriefLink(userId: string | undefined, planId: string | null): Promise<boolean> {
  if (!userId || !planId) return false;
  try {
    const { error } = await supabase
      .from('game_plans')
      .update({ is_public: false, share_slug: null })
      .eq('user_id', userId)
      .eq('id', planId);
    return !error;
  } catch {
    return false;
  }
}
