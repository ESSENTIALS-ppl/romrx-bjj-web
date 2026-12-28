// Persistent default filters (Gi / No-Gi ruleset and Belt) across sessions.

const STORAGE_KEY = 'romrx_bjj_default_filters_v1';

export type RulesetPref = 'all' | 'gi' | 'nogi';
export type BeltPref = 'all' | 'white' | 'blue' | 'purple' | 'brown' | 'black';

export interface SavedDefaultFilters {
  ruleset: RulesetPref;
  belt: BeltPref;
  /** Optional raw tag IDs from TechniqueLibrary for Gi/No-Gi and Belt groups */
  selectedTagIds?: string[];
}

const VALID_RULESETS: ReadonlySet<string> = new Set(['all', 'gi', 'nogi']);
const VALID_BELTS: ReadonlySet<string> = new Set(['all', 'white', 'blue', 'purple', 'brown', 'black']);

export const EMPTY_DEFAULT_FILTERS: SavedDefaultFilters = {
  ruleset: 'all',
  belt: 'all',
  selectedTagIds: [],
};

export function loadDefaultFilters(userId?: string): SavedDefaultFilters {
  if (typeof window === 'undefined' || !window.localStorage) return { ...EMPTY_DEFAULT_FILTERS };
  try {
    const raw = window.localStorage.getItem(userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY)
      ?? window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_DEFAULT_FILTERS };
    const parsed = JSON.parse(raw) as Partial<SavedDefaultFilters>;
    const ruleset: RulesetPref = parsed.ruleset && VALID_RULESETS.has(parsed.ruleset) ? parsed.ruleset : 'all';
    const belt: BeltPref = parsed.belt && VALID_BELTS.has(parsed.belt) ? parsed.belt : 'all';
    const selectedTagIds = Array.isArray(parsed.selectedTagIds)
      ? parsed.selectedTagIds.filter((x): x is string => typeof x === 'string')
      : [];
    return { ruleset, belt, selectedTagIds };
  } catch {
    return { ...EMPTY_DEFAULT_FILTERS };
  }
}

export function saveDefaultFilters(filters: SavedDefaultFilters, userId?: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const clean: SavedDefaultFilters = {
      ruleset: VALID_RULESETS.has(filters.ruleset) ? filters.ruleset : 'all',
      belt: VALID_BELTS.has(filters.belt) ? filters.belt : 'all',
      selectedTagIds: Array.isArray(filters.selectedTagIds)
        ? filters.selectedTagIds.filter((x): x is string => typeof x === 'string')
        : [],
    };
    const serialized = JSON.stringify(clean);
    if (userId) window.localStorage.setItem(`${STORAGE_KEY}:${userId}`, serialized);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function extractPersistedTagIds(
  selectedIds: string[],
  tags: ReadonlyArray<{ id: string; slug: string; isSystem: boolean }>,
): string[] {
  const byId = new Map(tags.map((t) => [t.id, t]));
  return selectedIds.filter((id) => {
    const tag = byId.get(id);
    if (!tag || !tag.isSystem) return false;
    const prefix = tag.slug.split('-')[0];
    return prefix === 'gi' || prefix === 'belt';
  });
}
