/**
 * Minerals and mining: everything one country digs up (ResourcesPanel), and every country that produces one mineral
 * (MineralProducersPanel). Wired up in src/panels/registry.tsx.
 */
import { Fragment, useEffect, useMemo, useState } from 'react'
import { BGS_CREDIT, formatAmount, formatShare, type MineOutput } from '../../services/minerals'
import { fetchResourceRents, type ResourceRent } from '../../services/resources'
import { MetricRow, SectionLabel, SourceLine, StatusLabel } from '../DataLabels'
import { MineralHistory, MineralProfile, changeText, useMining } from '../MineralProfile'
import { ALL_COUNTRIES } from './countryDataShared'

// territories with their own mining figures (New Caledonia is a major nickel producer) that the app's country list leaves out
const TERRITORIES = [{ iso2: 'NC', name: 'New Caledonia' }, { iso2: 'GL', name: 'Greenland' }, { iso2: 'GF', name: 'French Guiana' }, { iso2: 'BQ', name: 'Caribbean Netherlands' }]
const PLACES = [...ALL_COUNTRIES, ...TERRITORIES]
const NAMES = new Map(PLACES.map(c => [c.iso2, c.name]))
const SORTED = PLACES.slice().sort((a, b) => a.name.localeCompare(b.name))

export function ResourcesPanel({ onCountryClick }: { onCountryClick?: (country: string) => void }) {
  const [iso2, setIso2] = useState('CL')
  const [rents, setRents] = useState<ResourceRent[] | 'loading'>('loading')
  const country = NAMES.get(iso2) ?? iso2
  useEffect(() => {
    let live = true
    setRents('loading')
    fetchResourceRents(iso2).then(r => { if (live) setRents(r) }, () => { if (live) setRents([]) })
    return () => { live = false }
  }, [iso2])
  return (
    <div className="mn-panel">
      <div className="mn-pick">
        <label className="viz-field"><span>Country</span>
          <select className="viz-select" value={iso2} onChange={e => setIso2(e.target.value)}>{SORTED.map(c => <option key={c.iso2} value={c.iso2}>{c.name}</option>)}</select>
        </label>
        {onCountryClick && <button className="cy-btn mn-go" onClick={() => onCountryClick(country)}>Open {country}</button>}
      </div>
      <MineralProfile country={country} iso2={iso2} />
      <SectionLabel>Natural-resource rents · share of GDP</SectionLabel>
      {rents === 'loading' ? <StatusLabel status="loading">World Bank resource rents…</StatusLabel>
        : rents.length ? <>{rents.map(r => <MetricRow key={r.label} label={r.label.replace(/ \(% of GDP\)$/, '')} value={r.value.toFixed(1)} unit="% of GDP" year={r.year} />)}<SourceLine source="World Bank Open Data" /></>
        : <StatusLabel status="empty">The World Bank reports no resource rents for {country}.</StatusLabel>}
    </div>
  )
}

export function MineralProducersPanel() {
  const { latest, before } = useMining()
  const [picked, setPicked] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const minerals = useMemo(() => {
    const m = new Map<string, MineOutput[]>()
    if (typeof latest === 'object') for (const r of latest.rows) m.set(r.key, [...(m.get(r.key) ?? []), r])
    for (const list of m.values()) list.sort((a, b) => b.value - a.value)
    return [...m].sort((a, b) => a[1][0].label.localeCompare(b[1][0].label))
  }, [latest])
  const then = useMemo(() => new Map((before?.rows ?? []).map(r => [`${r.iso2}|${r.key}`, r.value])), [before])

  if (latest === 'loading') return <div className="mn-panel"><StatusLabel status="loading">Output of every mineral, from the British Geological Survey…</StatusLabel></div>
  if (latest === 'error') return <div className="mn-panel"><StatusLabel status="error">The British Geological Survey could not be reached, so there are no producer figures right now.</StatusLabel></div>
  const key = picked ?? minerals.find(([, r]) => r[0].commodity === 'copper, mine')?.[0] ?? minerals[0]?.[0]
  const rows = minerals.find(([k]) => k === key)?.[1] ?? []
  const first = rows[0]
  return (
    <div className="mn-panel">
      <label className="viz-field"><span>Mineral</span>
        <select className="viz-select" value={key} onChange={e => { setPicked(e.target.value); setOpen(null) }}>
          {minerals.map(([k, r]) => <option key={k} value={k}>{r[0].label}{r[0].content ? ` (${r[0].content})` : ''} · {r.length} {r.length === 1 ? 'country' : 'countries'}</option>)}
        </select>
      </label>
      {first && (
        <>
          <SectionLabel>{first.label} · {latest.year}</SectionLabel>
          <p className="viz-foot">Listed output: {formatAmount(rows.reduce((s, r) => s + r.value, 0), first.unit)} from {rows.length} {rows.length === 1 ? 'country' : 'countries'}.{first.share === null && ' BGS leaves out major producers or mixes forms here, so this is not a world total.'}</p>
          <div className="viz-table-wrap mn-wrap">
            <table className="viz-table">
              <thead><tr><th scope="col">Country</th><th scope="col">Output</th><th scope="col">Since {latest.year - 10}</th><th scope="col">Of world</th></tr></thead>
              <tbody>
                {rows.map(r => {
                  const name = NAMES.get(r.iso2) ?? r.iso2
                  return (
                    <Fragment key={r.iso2}>
                      <tr className={open === r.iso2 ? 'mn-open' : undefined}>
                        <th scope="row"><button className="mn-btn" aria-expanded={open === r.iso2} onClick={() => setOpen(open === r.iso2 ? null : r.iso2)} title={r.note ?? undefined}>{name}</button></th>
                        <td><b>{formatAmount(r.value, r.unit)}</b>{r.estimated && <small> est.</small>}</td>
                        <td>{before ? changeText(r.value, then.get(`${r.iso2}|${r.key}`)) : '…'}</td>
                        <td>{formatShare(r.share)}</td>
                      </tr>
                      {open === r.iso2 && <tr><td className="mn-hist" colSpan={4}><MineralHistory row={r} country={name} /></td></tr>}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <SourceLine source={BGS_CREDIT} />
    </div>
  )
}
