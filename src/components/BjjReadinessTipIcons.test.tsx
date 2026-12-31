import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ReadinessTipIcon } from './ReadinessTipIcon'
import topicConfig from '../data/readiness-tip-topics.json'
import { suggestionTopic } from '../lib/readinessTipTopics'
import { GAUGE_SUGGESTIONS, type ReadinessDriver } from '../lib/unifiedReadiness'

describe('BJJ readiness tip icons', () => {
  it('renders different icons for three displayed tips with different drivers', () => {
    const tips = (['sleep', 'focus', 'body'] as const).map((driver) =>
      GAUGE_SUGGESTIONS.entries.find((tip) => tip.driver === driver && !tip.topic && !tip.sourceTag)!,
    )
    const html = renderToStaticMarkup(
      <ul>{tips.map((tip) => <li key={tip.id}><ReadinessTipIcon entry={tip} /></li>)}</ul>,
    )
    const drawings = html.match(/<svg[^>]*>.*?<\/svg>/g) ?? []
    expect(drawings).toHaveLength(3)
    expect(new Set(drawings).size).toBe(3)
    expect(Array.from(html.matchAll(/data-icon="([^"]+)"/g), (match) => match[1])).toEqual([
      'bjj-topic-sleep', 'bjj-topic-focus', 'bjj-topic-body',
    ])
  })

  it('uses the shared topic mapping and distinct v4e artwork', () => {
    const base = GAUGE_SUGGESTIONS.entries[0]
    const cases: [ReadinessDriver, string | undefined, string][] = [
      ['sleep', undefined, 'sleep'],
      ['energy', undefined, 'training'],
      ['body', undefined, 'body'],
      ['focus', undefined, 'focus'],
      ['none', undefined, 'body'],
      ['body', 'load', 'training'],
    ]
    for (const [driver, sourceTag, topic] of cases) {
      expect(suggestionTopic({ ...base, driver, sourceTag, topic: undefined })).toBe(topic)
    }
    for (const id of ['sug-l10', 'sug-g10', 'sug-h11']) {
      expect(suggestionTopic(GAUGE_SUGGESTIONS.entries.find((tip) => tip.id === id)!)).toBe('food')
    }

    const icons = Object.entries(topicConfig.icons)
    expect(new Set(icons.map(([, icon]) => icon)).size).toBe(icons.length)
    for (const [topic, icon] of icons) {
      expect(icon).toContain('data-icon="bjj-topic-' + topic + '"')
      expect(icon).toContain('viewBox="0 0 32 32"')
      expect(icon).not.toMatch(/<image|<use/)
    }
  })
})
