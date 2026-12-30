import { Compass, LineChart, Map, MessageCircle, Radio, X } from 'lucide-react'

const STEPS = [
  { title: 'Start with the outlook', text: 'See the world economy, then pick a country to follow its forecast and context.', icon: Compass, action: 'Open Outlook', target: 'home' as const },
  { title: 'Check the forecast record', text: 'Compare the model with the no-change baseline and IMF, then inspect forecasts scored against published outcomes.', icon: LineChart, action: 'Open Forecasts', target: 'predictions' as const },
  { title: 'Follow a map finding', text: 'Select a country on the map to open its profile, or search for a country to jump straight to its data.', icon: Map, action: 'Open country data', target: 'countryLookup' as const },
  { title: 'Ask the analyst', text: 'Ask a question in plain language. The investigation trail shows which dashboard results support the answer.', icon: MessageCircle, action: 'Open analyst', target: 'analyst' as const },
  { title: 'Compare shocks', text: 'Save demand, supply, or chokepoint scenarios and compare their separate first-order effects across economies.', icon: Radio, action: 'Open shock exposure', target: 'exposure' as const },
]

export default function GettingStarted({ open, onClose, onHome, onOpenPanel }: {
  open: boolean; onClose: () => void; onHome: () => void; onOpenPanel: (id: string) => void
}) {
  if (!open) return null
  function go(target: typeof STEPS[number]['target']) {
    onClose()
    if (target === 'home') onHome()
    else onOpenPanel(target)
  }
  return <div className="guide-scrim" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <section className="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <button className="guide-close" onClick={onClose} aria-label="Close getting started guide"><X size={17} /></button>
      <div className="guide-kicker">WORLD OF DATA · QUICK START</div>
      <h2 id="guide-title">Find a signal, follow the evidence.</h2>
      <p className="guide-intro">Choose a starting point. Every figure links back to a source, year, or stated assumption.</p>
      <div className="guide-steps">{STEPS.map(step => {
        const Icon = step.icon
        return <article className="guide-step" key={step.target}>
          <div className="guide-icon"><Icon size={17} /></div>
          <div><h3>{step.title}</h3><p>{step.text}</p><button className="cy-btn" onClick={() => go(step.target)}>{step.action} →</button></div>
        </article>
      })}</div>
      <button className="guide-done" onClick={onClose}>Close guide</button>
    </section>
  </div>
}
