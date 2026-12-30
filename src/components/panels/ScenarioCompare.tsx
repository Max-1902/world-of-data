import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { EXPOSURE_PROFILES } from '../../services/tradePartners'
import { CHOKEPOINTS, EIA_CHOKEPOINTS_SOURCE } from '../../services/chokepoints'
import type { Scenario } from '../../services/scenarios'
import { fmtRange, traceExposure, type ExposureRow, type Gdp, type Shock } from '../../utils/exposure'

/** As many columns as stay readable next to each other. */
export const MAX_COMPARED = 4
const TOP = 15

export function scenarioShock(s: Omit<Scenario, 'id'>): Shock | null {
  if (s.kind !== 'oil') return { kind: s.kind, partner: s.target, sizePct: s.size }
  const chokepoint = CHOKEPOINTS.find(c => c.id === s.target)
  return chokepoint ? { kind: 'oil', chokepoint, pricePct: s.size } : null
}

export function scenarioLabel(s: Omit<Scenario, 'id'>): string {
  const pct = s.size === undefined ? '' : `${Math.abs(s.size)}%`
  if (s.kind === 'oil') return `${CHOKEPOINTS.find(c => c.id === s.target)?.name ?? s.target}${pct ? `, fuel prices ${s.size! < 0 ? '−' : '+'}${pct}` : ''}`
  return `${s.kind === 'demand' ? 'Demand from' : 'Supply from'} ${s.target}${pct ? ` −${pct}` : ''}`
}

/** What a column shows for one economy: the effect of a sized shock, else its exposure. */
const shown = (r: ExposureRow | undefined) => (r ? r.effect ?? r.net ?? { lo: r.lo, hi: r.hi } : null)
const magnitude = (v: { lo: number; hi: number } | null) => (v ? Math.abs(v.lo + v.hi) / 2 : 0)

/** Saved scenarios as columns, economies as rows. Each column is its own first-order trace; they are never added up. */
export function ScenarioCompare({ scenarios, gdp, onLoad, onRemove }: {
  scenarios: Scenario[]; gdp: ReadonlyMap<string, Gdp>; onLoad: (s: Scenario) => void; onRemove: (id: string) => void
}) {
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [all, setAll] = useState(false)
  const picked = scenarios.filter(s => !off.has(s.id)).slice(0, MAX_COMPARED)
  const pickedIds = new Set(picked.map(s => s.id))

  const columns = useMemo(() => picked.flatMap(s => {
    const shock = scenarioShock(s)
    return shock ? [{ s, rows: new Map(traceExposure(shock, EXPOSURE_PROFILES, gdp, EIA_CHOKEPOINTS_SOURCE).rows.map(r => [r.iso2, r])) }] : []
    // eslint-disable-next-line react-hooks/exhaustive-deps -- picked is rebuilt every render; its ids say when it changed
  }), [picked.map(s => s.id).join('\n'), gdp])
  const economies = useMemo(() => {
    const names = new Map(columns.flatMap(c => [...c.rows.values()].map(r => [r.iso2, r.name] as const)))
    return [...names].map(([iso2, name]) => {
      const values = columns.map(c => magnitude(shown(c.rows.get(iso2))))
      return { iso2, name, max: Math.max(...values), spread: Math.max(...values) - Math.min(...values) }
    })
      .sort((a, b) => b.max - a.max || a.name.localeCompare(b.name))
  }, [columns])
  const biggestSpread = columns.length > 1 && columns.every(c => c.s.size !== undefined)
    ? [...economies].sort((a, b) => b.spread - a.spread)[0]
    : null

  function toggle(id: string) {
    const next = new Set(off)
    if (pickedIds.has(id)) next.add(id)
    else {
      next.delete(id)
      // make room: a full table drops its last column for the one just asked for
      if (picked.length >= MAX_COMPARED) next.add(picked[picked.length - 1].id)
      // scenarios beyond the limit were hidden without being switched off; keep them hidden
      for (const s of scenarios) if (s.id !== id && !pickedIds.has(s.id)) next.add(s.id)
    }
    setOff(next)
  }

  if (!scenarios.length) return null
  const mixed = columns.some(c => c.s.size === undefined) && columns.some(c => c.s.size !== undefined)
  return (
    <section className="viz-card" aria-label="Saved scenarios compared">
      <header className="viz-head"><div style={{ minWidth: 0 }}>
        <h3 className="viz-title">Saved scenarios side by side</h3>
        <p className="viz-sub">Effect on each economy, % of its GDP, before any rerouting. Up to {MAX_COMPARED} at a time.</p>
      </div></header>
      <ul className="ex-saved">
        {scenarios.map(s => (
          <li key={s.id}>
            <label><input type="checkbox" checked={pickedIds.has(s.id)} onChange={() => toggle(s.id)} /> {scenarioLabel(s)}</label>
            <button className="cy-btn" onClick={() => onLoad(s)} aria-label={`Open ${scenarioLabel(s)}`}>Open</button>
            <button className="cy-btn" onClick={() => onRemove(s.id)} aria-label={`Delete ${scenarioLabel(s)}`}><X size={11} /></button>
          </li>
        ))}
      </ul>
      {columns.length > 0 && <>
        {biggestSpread && <p className="viz-verdict">The largest difference between these assumptions is for <b>{biggestSpread.name}</b>: the estimated impact ranges differ by {biggestSpread.spread.toFixed(2)} pp of GDP. This compares the displayed first-order estimates; it does not combine the shocks.</p>}
        <div className="viz-table-wrap ex-table-wrap">
          <table className="viz-table">
            <thead><tr><th scope="col">Economy</th>{columns.map(c => <th scope="col" key={c.s.id}>{scenarioLabel(c.s)}{c.s.size === undefined && (c.s.kind === 'oil' ? ' (net fuel trade)' : ' (exposure)')}</th>)}</tr></thead>
            <tbody>{(all ? economies : economies.slice(0, TOP)).map(e => (
              <tr key={e.iso2}><th scope="row">{e.name}</th>{columns.map(c => { const v = shown(c.rows.get(e.iso2)); return <td key={c.s.id}>{v ? fmtRange(v.lo, v.hi) : '—'}</td> })}</tr>
            ))}</tbody>
          </table>
        </div>
        {economies.length > TOP && <button className="cy-btn" onClick={() => setAll(a => !a)}>{all ? `Show the ${TOP} most affected` : `Show all ${economies.length}`}</button>}
        <p className="viz-foot">
          Sorted by each economy's largest figure. The sizes are your assumptions. Columns are separate first-order traces: do not add them up, since one shock can cause or offset another.
          {mixed && <> A column without a size shows exposure, not an effect, so it is not comparable with the sized ones.</>}
        </p>
      </>}
    </section>
  )
}
