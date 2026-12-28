import type { LucideIcon } from 'lucide-react'
import { PageHeader } from './PageHeader'
import { SectionCard } from './SectionCard'

export function ComingSoon({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} />
      <SectionCard>
        <div className="flex flex-col items-center text-center py-8 space-y-5 max-w-sm mx-auto" data-testid="coming-soon">
          <div className="w-16 h-16 rounded-full bg-teal-light flex items-center justify-center">
            <Icon size={28} className="text-teal" aria-hidden="true" />
          </div>
          <h2 className="font-display font-bold text-charcoal text-xl">Coming Soon</h2>
        </div>
      </SectionCard>
    </div>
  )
}
