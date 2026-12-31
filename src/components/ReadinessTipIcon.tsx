import config from '../data/readiness-tip-topics.json'
import { suggestionTopic } from '../lib/readinessTipTopics'
import type { SuggestionEntry } from '../lib/unifiedReadiness'

export function ReadinessTipIcon({ entry }: { entry: SuggestionEntry }) {
  const topic = suggestionTopic(entry)
  const icons: Record<string, string> = config.icons
  return (
    <span
      className={['training', 'focus', 'body'].includes(topic)
        ? 'inline-flex shrink-0 items-center justify-center w-8 h-8 rounded-full border-2 border-teal text-teal-700 [&>svg]:h-6 [&>svg]:w-6'
        : 'inline-flex shrink-0 items-center justify-center w-8 h-8 text-teal-700 [&>svg]:h-8 [&>svg]:w-8'}
      data-tip-topic={topic}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icons[topic] }}
    />
  )
}
