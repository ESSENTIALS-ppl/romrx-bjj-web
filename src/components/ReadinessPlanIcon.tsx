// Plan, peak pose and arrow icons from the approved v4e icons.
const ICONS: Record<string, string> = {
  "bjj-prep-mat": "<svg width=\"100%\" height=\"100%\" class=\"ico\" data-icon=\"bjj-prep-mat\" viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 7H28Q30 7 30 9V23Q30 25 28 25H4Q2 25 2 23V9Q2 7 4 7Z\"/><path d=\"M2 16H30M10 7V16M21 16V25\"/></svg>",
  "arrow-right": "<svg width=\"100%\" height=\"100%\" class=\"ico\" data-icon=\"arrow-right\" viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 16H27M19 8L27 16L19 24\"/></svg>",
}

export function ReadinessPlanIcon({ name }: { name: string }) {
  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white text-teal-700"
      data-result-part="plan-icon"
      aria-hidden="true"
    >
      <span className="block h-7 w-7" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
    </span>
  )
}

export function ReadinessArrow() {
  return <span className="inline-block h-6 w-6 shrink-0" data-result-part="arrow" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS['arrow-right'] }} />
}
