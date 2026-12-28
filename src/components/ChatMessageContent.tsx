import { Fragment, type ReactNode } from 'react'

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <Fragment key={i}>{part}</Fragment>)
}

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }

export function ChatMessageContent({ text }: { text: string }) {
  const blocks: Block[] = []
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const bullet = /^(?:[-*•])\s+(.+)$/.exec(line)
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line)
    const match = bullet ?? numbered
    if (match) {
      const kind = bullet ? 'ul' : 'ol'
      const last = blocks[blocks.length - 1]
      if (last && last.kind === kind) last.items.push(match[1])
      else blocks.push({ kind, items: [match[1]] })
    } else {
      blocks.push({ kind: 'p', text: line.replace(/^#{1,6}\s+/, '') })
    }
  }
  return (
    <div className="space-y-2 wrap-anywhere">
      {blocks.map((b, i) => {
        if (b.kind === 'p') return <p key={i}>{inline(b.text)}</p>
        const items = b.items.map((item, j) => <li key={j} className="pl-1">{inline(item)}</li>)
        return b.kind === 'ul'
          ? <ul key={i} className="list-disc pl-5 space-y-1.5">{items}</ul>
          : <ol key={i} className="list-decimal pl-5 space-y-1.5">{items}</ol>
      })}
    </div>
  )
}
