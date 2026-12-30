/**
 * One country's minerals and mining: annual output (BGS, live) with its ten-year change and history, then reserves,
 * capacity and export controls (USGS snapshot). Used by the Minerals panel and the country page.
 */
import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  BGS_CREDIT, USGS_SOURCE, exportControls, fetchLatestMining, fetchMineralHistory, fetchMiningYear, formatAmount, formatShare, formatUsgs, usgsMinerals, usgsShare,
  type HistoryPoint, type MineOutput, type MiningYear,
} from '../services/minerals'
import { LineChart } from './charts/LineChart'
import { SectionLabel, SourceLine, StatusLabel } from './DataLabels'

export type Load<T> = T | 'loading' | 'error'

/** The newest BGS year and the one ten years before it. The second only adds the change, so it never holds up the first. */
export function useMining(): { latest: Load<MiningYear>; before: MiningYear | null } {
  const [latest, setLatest] = useState<Load<MiningYear>>('loading')
  const [before, setBefore] = useState<MiningYear | null>(null)
  useEffect(() => {
    let live = true
    void (async () => {
      const now = await fetchLatestMining()
      if (!live) return
      setLatest(now ?? 'error')
      if (!now) return
      const then = await fetchMiningYear(now.year - 10)
      if (live) setBefore(then)
    })()
    return () => { live = false }
  }, [])
  return { latest, before }
}

export function changeText(now: number, then: number | undefined): string {
  if (!then) return '—'
  const pct = (now / then - 1) * 100
  if (Math.abs(pct) < 0.5) return '0%'
  return pct >= 1000 ? `×${Math.round(now / then)}` : `${pct > 0 ? '+' : '−'}${Math.round(Math.abs(pct))}%`
}

export function MineralHistory({ row, country }: { row: MineOutput; country: string }) {
  const [points, setPoints] = useState<Load<HistoryPoint[]>>('loading')
  useEffect(() => {
    let live = true
    setPoints('loading')
    fetchMineralHistory(row).then(p => { if (live) setPoints(p ?? 'error') })
    return () => { live = false }
  }, [row])
  const series = useMemo(() => Array.isArray(points) ? [{ key: row.key, label: row.label, color: 'var(--series-1)', points: points.map(p => ({ t: p.year, v: p.value })) }] : [], [points, row])
  if (points === 'loading') return <StatusLabel status="loading">{row.label} since 1970…</StatusLabel>
  if (points === 'error') return <StatusLabel status="error">The British Geological Survey could not be reached for this history.</StatusLabel>
  if (points.length < 2) return <StatusLabel status="empty">Fewer than two years on record.</StatusLabel>
  const breaks = points.filter(p => p.note?.includes('Break in series')).map(p => p.year)
  return (
    <>
      <LineChart series={series} xKind="year" height={140} fmtY={v => formatAmount(v, row.unit)} ariaLabel={`${row.label} output in ${country}, ${points[0].year} to ${points[points.length - 1].year}`} />
      {row.note && <p className="viz-foot">{row.note}</p>}
      {breaks.length > 0 && <p className="viz-foot">Counted differently from {breaks.join(', ')} on (break in series), so earlier years are not directly comparable.</p>}
    </>
  )
}

export function MineralProfile({ country, iso2 }: { country: string; iso2: string }) {
  const { latest, before } = useMining()
  const [open, setOpen] = useState<string | null>(null)
  const usgs = useMemo(() => usgsMinerals(iso2), [iso2])
  const controls = useMemo(() => exportControls(iso2), [iso2])
  const then = useMemo(() => new Map((before?.byCountry.get(iso2) ?? []).map(r => [r.key, r.value])), [before, iso2])
  useEffect(() => setOpen(null), [iso2])
  const rows = typeof latest === 'object' ? latest.byCountry.get(iso2) ?? [] : []

  return (
    <div className="mn-root">
      <SectionLabel>Mineral and fuel output{typeof latest === 'object' ? ` · ${latest.year}` : ''}</SectionLabel>
      {latest === 'loading' ? <StatusLabel status="loading">Output of every mineral, from the British Geological Survey…</StatusLabel>
        : latest === 'error' ? <StatusLabel status="error">The British Geological Survey could not be reached. The USGS figures below are stored with the app.</StatusLabel>
        : !rows.length ? <StatusLabel status="empty">The British Geological Survey lists no mineral output for {country} in {latest.year}.</StatusLabel>
        : (
          <>
            <div className="viz-table-wrap mn-wrap">
              <table className="viz-table">
                <thead><tr><th scope="col">Mineral</th><th scope="col">Output</th><th scope="col">Since {latest.year - 10}</th><th scope="col">Of world</th></tr></thead>
                <tbody>
                  {rows.map(r => (
                    <Fragment key={r.key}>
                      <tr className={open === r.key ? 'mn-open' : undefined}>
                        <th scope="row"><button className="mn-btn" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)} title={r.note ?? undefined}>{r.label}</button>{r.content && <small> {r.content}</small>}</th>
                        <td><b>{formatAmount(r.value, r.unit)}</b>{r.estimated && <small> est.</small>}</td>
                        <td>{before ? changeText(r.value, then.get(r.key)) : '…'}</td>
                        <td>{formatShare(r.share)}</td>
                      </tr>
                      {open === r.key && <tr><td className="mn-hist" colSpan={4}><MineralHistory row={r} country={country} /></td></tr>}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="viz-foot">Click a mineral for its history since 1970. “Of world” is the share of all output BGS lists for that year; a dash means its list leaves out major producers or mixes forms.</p>
            <SourceLine source={BGS_CREDIT} />
          </>
        )}

      <SectionLabel>Reserves and capacity</SectionLabel>
      {usgs.length ? (
        <>
          <div className="viz-table-wrap mn-wrap">
            <table className="viz-table">
              <thead><tr><th scope="col">Mineral</th><th scope="col">2024</th><th scope="col">2025 est.</th><th scope="col">Of world</th></tr></thead>
              <tbody>
                {usgs.map(m => (
                  <Fragment key={m.mineral}>
                    <tr className="mn-group"><th scope="rowgroup" colSpan={4}>{m.mineral}{m.basis && <small> {m.basis}</small>}{m.critical && <small className="mn-crit" title="On the U.S. 2025 critical minerals list">US critical</small>}</th></tr>
                    {[...m.output, ...m.reserves].map(r => (
                      <tr key={r.k + r.s}>
                        <th scope="row" className="mn-stage">{r.s}</th>
                        <td>{r.k === 'P' ? formatUsgs(r.y['2024'], r.u) : ''}</td>
                        <td>{r.k === 'R' ? <b>{formatUsgs(r.y['2025'], r.u)}</b> : formatUsgs(r.y['2025'], r.u)}</td>
                        <td>{formatShare(usgsShare(r, '2025'))}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="viz-foot">Reserves are what could be mined economically when assessed, not everything in the ground. USGS and BGS can differ: ore or metal content, reporting years, estimates.</p>
          <SourceLine source={USGS_SOURCE.name} asOf={`retrieved ${USGS_SOURCE.retrieved}`} />
        </>
      ) : <StatusLabel status="empty">USGS lists no separate figures for {country} (it names only the main producers of each mineral).</StatusLabel>}

      {controls.length > 0 && (
        <>
          <SectionLabel>Mineral export controls</SectionLabel>
          {controls.map(c => <p key={c.type + c.what} className="mn-control"><b>{c.type.trim()}:</b> {c.what} <a href={c.url} target="_blank" rel="noopener noreferrer">Source</a></p>)}
          <SourceLine source={USGS_SOURCE.name} asOf="controls known on 21 November 2025" />
        </>
      )}
    </div>
  )
}
