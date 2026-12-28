import { Link } from 'react-router-dom'
import { ResultsNav } from './ResultsNav'
import { isTechniqueLibraryOn } from '../lib/bjjTechnique/flag'

export function ActiveBaseResults() {
  return (
    <div className="min-h-screen bg-charcoal">
      <ResultsNav />
      <main className="max-w-lg mx-auto px-4 py-10">
        <section className="bg-charcoal-dark rounded-2xl border border-teal/30 p-6 space-y-4" data-testid="active-base-results">
          <h1 className="font-display font-bold text-warm-white text-2xl">Your ROMRx Base membership is active</h1>
          <p className="text-sm text-warm-white/80 leading-relaxed">
            You already have ROMRx Base. You do not need to buy it again.
          </p>
          <p className="text-sm text-warm-white/80 leading-relaxed">
            ROMRx +BJJ launches Spring 2027. It is a separate product with its own charge, and your ROMRx Base membership does not include it.
          </p>
          {isTechniqueLibraryOn() && (
            <Link to="/demo/techniques" className="inline-flex items-center justify-center w-full min-h-[44px] py-3 px-4 bg-gold text-charcoal font-display font-bold rounded-2xl hover:bg-gold-hover">
              Explore the ROMRx +BJJ demo
            </Link>
          )}
        </section>
      </main>
    </div>
  )
}
