// /technique/:code: PUBLIC technique page (no account). Technique content only, never user data.
// Name, position, tags, System links, CTA to romrx.io/bjj. Shares link here. Flag OFF: route not mounted.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getTechniqueRepo, noteTagFor, SHARE_CTA_URL, TAGS_BY_CODE, capitalize, type PublicTechnique as PT } from '../lib/bjjTechnique'
import { COPY } from '../components/bjjTechnique/copy'
import { PublicFooter, PublicHeader } from '../components/PublicHeader'
import { PUBLIC_TECHNIQUE_JOINTS } from '../lib/publicTechniqueJoints'
import { formatJoint } from '../lib/utils'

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
    <div className="mt-6 rounded-2xl bg-teal-dark text-white p-6 sm:p-8 text-center">
      <p className="text-base">{COPY.SHARED_CTA_LINE}</p>
      <a href={SHARE_CTA_URL} className="mt-4 rounded-xl bg-white text-teal-dark font-semibold px-5 py-3 min-h-[44px] inline-flex items-center justify-center" data-testid="public-cta">{COPY.SHARED_CTA_BUTTON}</a>
    </div>
  )
  const tags = data ? TAGS_BY_CODE[data.technique.code] : undefined
  const joints = data ? (PUBLIC_TECHNIQUE_JOINTS[data.technique.code] ?? []) : []
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <PublicHeader />
      {data === undefined ? (
        <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-10" aria-busy="true">
          <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </main>
      ) : data === null ? (
        <main className="flex-1 w-full px-4 py-10 max-w-[480px] mx-auto" data-testid="public-unavailable">
          <h1 className="text-xl font-bold text-charcoal">{COPY.SHARED_UNAVAILABLE_HEADLINE}</h1>
          <p className="mt-2 text-sm text-gray-600">{COPY.SHARED_UNAVAILABLE_BODY}</p>
          {cta}
        </main>
      ) : (
        <main className="flex-1 w-full px-4 py-8 sm:py-12 max-w-2xl mx-auto" data-testid="public-technique">
          <p className="text-xs uppercase tracking-wide text-charcoal-light">{COPY.SHARED_BRAND_LINE}</p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-display font-bold text-charcoal wrap-anywhere">{data.technique.name}</h1>
          {noteTagFor(data.technique.code) && <p className="mt-3 text-xs text-delay-tier bg-gold-light/70 rounded-lg px-3 py-2">{noteTagFor(data.technique.code)}</p>}
          <section className="mt-6 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6" aria-label="Technique summary">
            <h2 className="text-base font-semibold text-charcoal">About this technique</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div><dt className="text-xs text-charcoal-light">Position</dt><dd className="mt-1 font-medium text-charcoal">{tags?.position ? capitalize(tags.position) : data.technique.category}</dd></div>
              <div><dt className="text-xs text-charcoal-light">Type</dt><dd className="mt-1 font-medium text-charcoal">{capitalize(tags?.type ?? data.technique.category)}</dd></div>
              {tags?.gi && <div><dt className="text-xs text-charcoal-light">Gi or No-Gi</dt><dd className="mt-1 font-medium text-charcoal">{tags.gi === 'both' ? 'Gi & No-Gi' : tags.gi === 'nogi' ? 'No-Gi' : 'Gi'}</dd></div>}
              {data.technique.belt && <div><dt className="text-xs text-charcoal-light">Belt reference</dt><dd className="mt-1 font-medium text-charcoal">{capitalize(data.technique.belt)} Belt</dd></div>}
            </dl>
            <div className="mt-5 pt-5 border-t border-slate-100">
              <h3 className="text-xs font-normal text-charcoal-light">Range of motion compared</h3>
              <p className="mt-1 text-sm font-medium text-charcoal leading-relaxed">
                {joints.length > 0 ? joints.map(j => formatJoint(j) + (j === 'hip_flex' ? ' (Straight-Leg Raise)' : '')).join(' · ') : 'No specific joint requirements listed.'}
              </p>
              <p className="mt-2 text-xs text-charcoal-light leading-relaxed">Readiness compares your range of motion to what a position needs. Belt labels are reference context only.</p>
            </div>
          </section>
          {data.systemLinks.length > 0 && (
            <section className="mt-6 space-y-3" aria-label="Systems">
              <h2 className="text-base font-semibold text-charcoal">Part of these systems</h2>
              {data.systemLinks.map((l, i) => (
                <div key={i} className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                  <p className="text-sm font-semibold text-charcoal wrap-anywhere">{l.systemName}</p>
                  {l.from && <p className="mt-1 text-sm text-gray-700">From: {l.from}</p>}
                  {l.to && <p className="mt-1 text-sm text-gray-700">Leads to: {l.to}</p>}
                </div>
              ))}
            </section>
          )}
          {cta}
        </main>
      )}
      <PublicFooter />
    </div>
  )
}
