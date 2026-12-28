// Live database rows and saved plans may still contain the older romanization.
const JUDO_NAMES: Record<string, string> = {
  tomoenage: 'Tomoe Nage',
  koshiguruma: 'Koshi Guruma',
  kouchigari: 'Ko Uchi Gari',
}

export function normalizeJudoName(name: string): string {
  if (!name) return name
  return name.replace(/tomoenage|koshiguruma|kouchigari/gi, m => JUDO_NAMES[m.toLowerCase()])
}

export const BELT_REFERENCE_NOTE = 'Belt labels are reference context only. They do not indicate competition legality. Check your academy and competition rules.'
