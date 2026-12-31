import { useLayoutEffect, useRef, useState } from 'react'

export function BjjReadinessResultFooter({ onSkip }: { onSkip: () => void }) {
  const container = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLSpanElement>(null)
  const [stacked, setStacked] = useState(false)

  useLayoutEffect(() => {
    const update = () => {
      if (!container.current || !measure.current) return
      setStacked(measure.current.getBoundingClientRect().width > container.current.getBoundingClientRect().width + 0.5)
    }
    update()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (container.current) observer?.observe(container.current)
    if (measure.current) observer?.observe(measure.current)
    window.addEventListener('resize', update)
    let active = true
    void document.fonts?.ready.then(() => { if (active) update() })
    return () => {
      active = false
      observer?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <div ref={container} className="relative flex w-full justify-center text-xs text-slate-500">
      <div
        className={stacked
          ? 'flex max-w-full flex-col items-center justify-center gap-1 text-center'
          : 'flex items-center justify-center gap-1 whitespace-nowrap text-center'}
        data-testid="bjj-readiness-result-skip"
      >
        <button
          type="button"
          onClick={onSkip}
          className="shrink-0 text-teal-700 font-semibold hover:text-slate-700 underline underline-offset-2 text-center"
        >
          Skip
        </button>
        <span className={stacked ? 'text-center' : 'whitespace-nowrap'}>
          {stacked ? "Your coach's plan comes first." : "· Your coach's plan comes first."}
        </span>
      </div>
      <span aria-hidden="true" className="pointer-events-none invisible absolute h-0 w-0 overflow-hidden">
        <span ref={measure} className="inline-flex items-center gap-1 whitespace-nowrap">
          <span className="font-semibold">Skip</span>
          <span>· Your coach's plan comes first.</span>
        </span>
      </span>
    </div>
  )
}
