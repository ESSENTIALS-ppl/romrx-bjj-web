import { describe, expect, it } from 'vitest'

const jsonFiles = import.meta.glob('../data/**/*.json', { eager: true, import: 'default' })
const sourceFiles = import.meta.glob('../**/*.{ts,tsx,js,jsx,csv,md}', { eager: true, query: '?raw', import: 'default' })
// "morning" is excluded because it is a noun, as in "morning light".
const doubleVerb = /Consider keeping (?!morning\b)\w+ing\b/

type Entry = { location: string; text: string }

function collect(value: unknown, location: string, out: Entry[]) {
  if (typeof value === 'string') out.push({ location, text: value })
  else if (Array.isArray(value)) value.forEach((item, i) => collect(item, location + '[' + i + ']', out))
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) collect(item, location + '.' + key, out)
  }
}

describe('tip grammar', () => {
  it('detects the double verb pattern', () => {
    expect('Consider keeping making time for people who matter to you.').toMatch(doubleVerb)
    expect('Consider keeping hitting your Zone Fuel protein target every day.').toMatch(doubleVerb)
    expect('Consider making time for people who matter to you.').not.toMatch(doubleVerb)
    expect('Consider keeping protein as a regular part of your meals.').not.toMatch(doubleVerb)
    expect('Consider keeping morning light as part of your routine.').not.toMatch(doubleVerb)
  })

  it('never uses Consider keeping followed by another word ending in ing', () => {
    const strings: Entry[] = []
    for (const [file, data] of Object.entries(jsonFiles)) collect(data, file, strings)
    expect(Object.keys(jsonFiles)).toContain('../data/gauge-suggestions.json')
    expect(Object.keys(jsonFiles)).toContain('../data/readiness-sport-copy.json')
    for (const [file, data] of Object.entries(sourceFiles)) {
      if (/\.(test|spec)\.[^.]+$/.test(file)) continue
      if (typeof data === 'string') {
        data.split('\n').forEach((text, i) => strings.push({ location: file + ':' + (i + 1), text }))
      }
    }
    const failures = strings.filter(({ text }) => doubleVerb.test(text))
    expect(failures).toEqual([])
  })
})
