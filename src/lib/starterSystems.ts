// Curated A-game starter systems ranked automatically by the athlete's live Ready % from Base ROM.
// Strictly respects the skipped-joint = Unrated lock: Unrated and flagged techniques never count as Ready.

import type { TechniqueEligibility } from '../hooks/useProfile';
import { isUnratedTier } from './techniqueUnrated';

export interface StarterSystemSpec {
  id: string;
  name: string;
  tagline: string;
  pathMode: 'offense' | 'defense';
  techniqueCodes: string[];
}

export interface RankedStarterSystem extends StarterSystemSpec {
  matchedTechniques: TechniqueEligibility[];
  readyCount: number;
  developingCount: number;
  atRiskCount: number;
  unratedCount: number;
  totalCount: number;
  readyPct: number;
  bucket: 'play_today' | 'build_next';
}

export const STARTER_SYSTEMS: StarterSystemSpec[] = [
  {
    id: 'starter-half-guard',
    name: 'Half Guard Foundation',
    tagline: 'Knee shield frames to underhook sweeps and top control.',
    pathMode: 'defense',
    techniqueCodes: ['WG7', 'WS8', 'WS9', 'BS13', 'WX9', 'WC1'],
  },
  {
    id: 'starter-pressure-passing',
    name: 'Pressure Passing',
    tagline: 'Heavy hips, body locks, and tight passes to side control.',
    pathMode: 'offense',
    techniqueCodes: ['BP4', 'BP5', 'BP15', 'WP3', 'WC1', 'WX2'],
  },
  {
    id: 'starter-closed-guard',
    name: 'Closed Guard Control',
    tagline: 'Classic closed guard sweeps paired with high-percentage finishes.',
    pathMode: 'defense',
    techniqueCodes: ['WG1', 'BS1', 'WS1', 'BS3', 'WX4', 'WX3'],
  },
  {
    id: 'starter-top-control',
    name: 'Top Control & Mount',
    tagline: 'Pin from side control and knee on belly to mount finishes.',
    pathMode: 'offense',
    techniqueCodes: ['WC1', 'WC4', 'WC3', 'WX5', 'WX6', 'BX9'],
  },
  {
    id: 'starter-back-attacks',
    name: 'Back Control & Finishes',
    tagline: 'Leg drag to back control with clean gi and no-gi chokes.',
    pathMode: 'offense',
    techniqueCodes: ['WP5', 'WC6', 'WX7', 'WX8', 'BX15', 'BX16'],
  },
];

export function rankStarterSystems(eligibility: TechniqueEligibility[]): RankedStarterSystem[] {
  const byCode = new Map<string, TechniqueEligibility>();
  for (const e of eligibility) {
    const code = (e.technique_code || e.techniques?.code || '').toUpperCase();
    if (code) byCode.set(code, e);
  }

  const ranked = STARTER_SYSTEMS.map((spec): RankedStarterSystem => {
    const matched: TechniqueEligibility[] = [];
    let readyCount = 0;
    let developingCount = 0;
    let atRiskCount = 0;
    let unratedCount = 0;

    for (const code of spec.techniqueCodes) {
      const hit = byCode.get(code.toUpperCase());
      if (!hit) continue;
      matched.push(hit);
      if (isUnratedTier(hit.tier)) {
        unratedCount++;
      } else if (hit.tier === 'GREEN' && !hit.flag) {
        readyCount++;
      } else if (hit.tier === 'YELLOW' && !hit.flag) {
        developingCount++;
      } else {
        atRiskCount++;
      }
    }

    const totalCount = matched.length;
    const readyPct = totalCount > 0 ? Math.round((readyCount / totalCount) * 100) : 0;

    return {
      ...spec,
      matchedTechniques: matched,
      readyCount,
      developingCount,
      atRiskCount,
      unratedCount,
      totalCount,
      readyPct,
      bucket: readyPct >= 60 ? 'play_today' : 'build_next',
    };
  });

  return ranked
    .filter((s) => s.totalCount > 0)
    .sort((a, b) => {
      if (b.readyPct !== a.readyPct) return b.readyPct - a.readyPct;
      if (b.readyCount !== a.readyCount) return b.readyCount - a.readyCount;
      return a.name.localeCompare(b.name);
    });
}
