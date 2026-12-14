// /technique/:code: PUBLIC technique page (no account). Technique content only, never user data.
// Name, position, tags, System links, CTA to romrx.io/bjj. Shares link here. Flag OFF: route not mounted.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getTechniqueRepo, noteTagFor, SHARE_CTA_URL, TAGS_BY_CODE, capitalize, type PublicTechnique as PT } from '../lib/bjjTechnique'
import { COPY } from '../components/bjjTechnique/copy'

export function PublicTechnique() {
  const { code = '' } = useParams()
  const [data, setData] = useState<PT | null | undefined>(undefined)
  useEffect(() => {
    const repo = getTechniqueRepo()
    if (!repo) { setData(null); return }
    let live = true
    repo.getPublicTechnique(code).then(d => { if (live) setData(d) }, () => { if (live) setData(null) })
    return () => { live = false }
  }, [code])
  useEffect(() => {
    document.title = data ? (data.technique.name.length > 45 ? data.technique.name.slice(0, 42).trimEnd() + '...' : data.technique.name) + ' | ROMRx +BJJ' : 'BJJ technique | ROMRx +BJJ'
  }, [data])
  const cta = (
    <div className="mt-6 rounded-2xl bg-teal-dark text-white p-5 text-center">
      <p className="text-sm">{COPY.SHARED_CTA_LINE}</p>
      <a href={SHARE_CTA_URL} className="mt-3 inline-block rounded-xl bg-white text-teal-dark font-semibold px-5 py-3 min-h-[44px] inline-flex items-center justify-center" data-testid="public-cta">{COPY.SHARED_CTA_BUTTON}</a>
    </div>
  )
  if (data === undefined) return <div className="min-h-screen bg-surface" aria-busy="true" />
  if (data === null) {
    return (
      <main className="min-h-screen bg-surface px-4 py-10 max-w-[480px] mx-auto" data-testid="public-unavailable">
        <h1 className="text-xl font-bold text-charcoal">{COPY.SHARED_UNAVAILABLE_HEADLINE}</h1>
        <p className="mt-2 text-sm text-gray-600">{COPY.SHARED_UNAVAILABLE_BODY}</p>
        {cta}
      </main>
    )
  }
  const tags = TAGS_BY_CODE[data.technique.code]
  return (
    <main className="min-h-screen bg-surface px-4 py-8 max-w-[480px] md:max-w-2xl mx-auto" data-testid="public-technique">
      <p className="text-xs uppercase tracking-wide text-gray-600">{COPY.SHARED_BRAND_LINE}</p>
      <h1 className="mt-1 text-2xl font-bold text-charcoal wrap-anywhere">{data.technique.name}</h1>
      {tags?.position && <p className="mt-1 text-sm text-gray-600">{capitalize(tags.position)}</p>}
      {noteTagFor(data.technique.code) && <p className="mt-2 text-xs text-gray-600">{noteTagFor(data.technique.code)}</p>}
      {data.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tags">
          {data.tags.map(t => <li key={t} className="rounded-full bg-white border border-gray-200 px-3 py-1 text-xs text-gray-700">{t}</li>)}
        </ul>
      )}
      {data.systemLinks.length > 0 && (
        <section className="mt-6 space-y-3" aria-label="Systems">
          {data.systemLinks.map((l, i) => (
            <div key={i} className="rounded-2xl bg-white border border-gray-200 p-4">
              <p className="text-sm font-semibold text-charcoal wrap-anywhere">{l.systemName}</p>
              {l.from && <p className="mt-1 text-sm text-gray-700">From: {l.from}</p>}
              {l.to && <p className="text-sm text-gray-700">Leads to: {l.to}</p>}
            </div>
          ))}
        </section>
      )}
      {cta}
    </main>
  )
}
