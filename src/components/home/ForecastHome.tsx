import { Fragment, useEffect, useMemo, useState } from 'react'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { useHomeForecast } from '../../hooks/useHomeForecast'
import { FLAGSHIP_SERIES, g20Projections, type HomeForecast } from '../../utils/homeForecast'
import { FORECAST_HORIZON, coverageLabel, leadLabel } from '../../utils/forecastPolicy'
import { makeRecord, type ForecastRecord } from '../../utils/forecastRecord'
import { remember } from '../../services/forecastLog'
import { fetchWeo, type WeoPayload } from '../../services/imfWeo'
import type { WbCountry } from '../../services/countryLookup'
import { EvidenceTag, Metric, SourceLine, StatusLabel } from '../DataLabels'
import { SinceBlock } from '../forecast/SinceBlock'
import { LineChart } from '../charts/LineChart'
import { ChartFrame, type TableData } from '../charts/ChartFrame'
import { CorrMatrixCard } from '../charts/CorrMatrixCard'
import { AskAnalystButton } from '../AskAnalyst'
import HomeTier from './HomeTier'
import { BACKTEST_AS_OF, BACKTEST_ROWS } from '../../data/predictorBacktest'

/** An interval band wider than this many times the charted history's own range is stated in words, not drawn. */
const MAX_BAND_RATIO = 4
const HISTORY_YEARS = 25

const f1 = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`
const today = () => new Date().toISOString().slice(0, 10)

interface Props {
  onOpenPanel: (id: string) => void
  /** opens a country's full page (takes the World Bank name) */
  onOpenCountry: (name: string) => void
}

/**
 * The home page's forecast: what we expect (real GDP growth, three years, with its range), what changed since it was
 * last shown, what it rests on, what it cannot see, and how the G20 compare on the IMF's own projections. It reads
 * the same functions as the Predictions panel, so the number here is the number there.
 */
export function ForecastHome({ onOpenPanel, onOpenCountry }: Props) {
  const h = useHomeForecast()
  const name = h.country?.name ?? h.iso2
  const ok = h.result?.kind === 'ok' ? h.result : null
  const weoReady = h.weo !== 'loading' && h.weo !== null ? h.weo : null

  // While the next country loads, keep the last country's chart on screen (dimmed, under its own name) so the chart
  // can animate to the new figures instead of unmounting and drawing in again. An error or a too-short series clears it.
  const [held, setHeld] = useState<{ ok: HomeForecast; points: { x: number; y: number }[]; name: string } | null>(null)
  const pending = !h.result && h.seriesStatus !== 'error' && !h.listFailed
  if (ok && (held?.ok !== ok || held.points !== h.points || held.name !== name)) setHeld({ ok, points: h.points, name })
  if (!ok && !pending && held) setHeld(null)
  const detail = ok ? { ok, points: h.points, name } : pending ? held : null
  const detailStale = !ok && !!detail

  const [query, setQuery] = useState('')
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return h.countries.filter(c => c.name.toLowerCase().includes(q) || c.iso2.toLowerCase() === q || c.iso3.toLowerCase() === q).slice(0, 8)
  }, [query, h.countries])
  const pick = (iso2: string) => { h.select(iso2); setQuery('') }

  // remember what the card showed (same record the Predictions panel writes), so "what changed" works from either place
  const [memory, setMemory] = useState<{ previous: ForecastRecord | null; since: string; now: ForecastRecord } | null>(null)
  useEffect(() => {
    // while the next country loads, the held detail keeps the last country's "what changed" with it
    if (!ok || !h.country) { if (!pending) setMemory(null); return }
    const rec = makeRecord({
      key: `${h.country.iso2}|${FLAGSHIP_SERIES}`, issued: today(), model: ok.headline, series: h.points, points: ok.forecast.points,
      imf: weoReady ? { vintage: weoReady.vintage, points: ok.imf } : null,
    })
    setMemory({ ...remember(rec), now: rec })
  }, [ok, h.country, h.points, weoReady, pending])

  const byIso3 = useMemo(() => new Map(h.countries.map(c => [c.iso3, c])), [h.countries])

  // a G20 row expands to the country's general figures; inflation and unemployment load the first time a row expands
  // or the table switches to either measure
  const [measure, setMeasure] = useState<Measure>('gdp')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [extra, setExtra] = useState<{ cpi: WeoPayload | null; lur: WeoPayload | null } | 'loading' | null>(null)
  useEffect(() => {
    if ((!expanded && measure === 'gdp') || extra) return
    setExtra('loading')
    void Promise.all([fetchWeo('PCPIPCH'), fetchWeo('LUR')]).then(([cpi, lur]) => setExtra({ cpi, lur }))
  }, [expanded, measure, extra])
  const measured = measure === 'gdp' ? weoReady : extra && extra !== 'loading' ? extra[measure] : extra === 'loading' ? 'loading' : null
  const compareGdp = useMemo(() => weoReady ? g20Projections(weoReady) : null, [weoReady])
  const compareMeasured = useMemo(() => measured && measured !== 'loading' ? g20Projections(measured) : null, [measured])
  const compare = measure === 'gdp' ? compareGdp : compareMeasured
  const measureLabel = WEO_ROWS.find(([k]) => k === measure)![1]
  const toggleRow = (iso3: string, c: WbCountry | undefined) => {
    if (expanded === iso3) { setExpanded(null); return }
    setExpanded(iso3)
    if (c) pick(c.iso2)
  }
  const pageCountry = (expanded ? byIso3.get(expanded) : null) ?? h.country

  return (
    <>
      <section id="outlook-forecast" className="home-hero fh-hero" aria-label="Forecast">
        <div className="hero-copy">
          <div className="home-eyebrow"><span className="new-live-dot" /> FORECAST · REAL GDP GROWTH</div>
          <h2>Where is <em>{name}</em>’s economy heading?</h2>
          <p>{ok ? headlineSentence(ok) : 'A statistical projection from the country’s own history, with its range, its track record and the IMF’s figure beside it.'}</p>
          <div className="fh-pick cl-search">
            <label className="viz-field">
              <span>Country</span>
              <input className="viz-select" type="search" placeholder={h.countries.length ? `Search ${h.countries.length} economies…` : 'Loading country list…'}
                value={query} onChange={e => setQuery(e.target.value)} aria-label="Choose a country to forecast"
                onKeyDown={e => { if (e.key === 'Enter' && matches[0]) pick(matches[0].iso2) }} />
            </label>
            {matches.length > 0 && (
              <ul className="cl-matches" role="listbox" aria-label="Matching countries">
                {matches.map(m => <li key={m.iso2}><button role="option" aria-selected={m.iso2 === h.iso2} onClick={() => pick(m.iso2)}>{m.name}<span>{m.region}</span></button></li>)}
              </ul>
            )}
          </div>
          <button className="home-primary-cta" onClick={() => onOpenPanel('predictions')}>Full forecast, backtest and IMF comparison <ArrowRight size={16} /></button>
          {ok && <AskAnalystButton className="cy-btn fh-ask" draft={`Explain the ${name} real GDP growth forecast: what it rests on, how the model has done in backtests, and what it cannot see.`} />}
        </div>

        <aside className="fh-glance" aria-label={`${name} forecast at a glance`}>
          {ok ? <Glance f={ok} weoVintage={ok.imfVintage} /> : <GlanceStatus h={h} />}
        </aside>
      </section>

      {detail && (
        <section id="outlook-detail" className={`home-section fh-section${detailStale ? ' is-stale' : ''}`} aria-label="Forecast detail" aria-busy={detailStale}>
          {detailStale && <StatusLabel status="loading">{name}… still showing {detail.name}.</StatusLabel>}
          <ChartFrame
            title={`${detail.name}: real GDP growth, next ${FORECAST_HORIZON} years`}
            subtitle={`${detail.ok.lead ? 'IMF projection, the more accurate one in our test · this app’s own ' : ''}${ownLabel(detail.ok)}${!detail.ok.lead && detail.ok.imf.length ? ' · IMF projection' : ''}`}
            table={forecastTable(detail.ok, detail.points, detail.ok.imfVintage)}
            footer={<p className="viz-verdict">{limits(detail.ok, h.weo === null)}</p>}>
            <ForecastChart f={detail.ok} history={detail.points} name={detail.name} vintage={detail.ok.imfVintage} />
          </ChartFrame>

          <div className="fh-cols">
            <div className="fh-col">
              <div className="fh-card">{memory ? <SinceBlock memory={memory} unit="%" /> : null}</div>
              <div className="fh-card">
                <div className="pred-block-h">What it rests on</div>
                <ul className="ex-path">{detail.ok.basis.map((b, i) => <li key={i}><EvidenceTag kind={b.kind} /><div>{b.text}</div></li>)}</ul>
                <p className="viz-verdict">These are inputs, not causes. This app’s own model sees only this country’s growth history.</p>
              </div>
            </div>
            <div className="fh-col">
              <TestedCard onOpenPanel={onOpenPanel} />
              <div className="fh-card">
                <div className="pred-block-h">What could change it</div>
                <p className="viz-verdict">This app’s own model cannot see trade, prices, policy or shocks. Shock exposure traces which economies a shock reaches, step by step, from reported trade links, with the evidence behind each step labelled. It is separate from the forecast above and does not change the number: the forecast has no scenario analysis of its own yet.</p>
                <div className="fh-links">
                  <button className="text-link" onClick={() => onOpenPanel('exposure')}>Trace a shock <ArrowRight size={13} /></button>
                  <button className="text-link" onClick={() => onOpenPanel('nowcast')}>GDP nowcast, 40 economies <ArrowRight size={13} /></button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <HomeTier label="Around the forecast" note="Co-movement and the IMF’s view. Neither changes this app’s own model." />
      <section id="outlook-comovement" className="home-section fh-section" aria-label="What moves together">
        <div className="home-section-heading"><div><span className="section-kicker">NOT FORECAST EVIDENCE</span><h2>Co-movement across countries</h2><p>How indicators line up across economies today. This describes association; it does not show that one predicts another. Predictive evidence is the backtest above.</p></div></div>
        <div className="fh-card"><CorrMatrixCard onPick={() => onOpenPanel('countryAnalytics')} /></div>
      </section>

      {compareGdp && (
        <section id="outlook-imf" className="home-section fh-section" aria-label="Compare economies">
          <div className="home-section-heading">
            <div><span className="section-kicker">COMPARE ECONOMIES</span><h2>The G20 on the IMF’s projections</h2><p>The IMF’s own figures, not this app’s forecast. Select an economy for its key figures and to see its forecast above.</p></div>
            <div className="viz-toggle" role="group" aria-label="G20 measure">
              {WEO_ROWS.map(([k]) => <button key={k} className={measure === k ? 'on' : ''} aria-pressed={measure === k} onClick={() => setMeasure(k)}>{MEASURE_SHORT[k]}</button>)}
            </div>
          </div>
          <div className="fh-card">
            {measured === 'loading' && <StatusLabel status="loading">Loading the IMF’s {measureLabel.toLowerCase()} figures…</StatusLabel>}
            {measured === null && <StatusLabel status="error">The IMF’s {measureLabel.toLowerCase()} figures could not be loaded.</StatusLabel>}
            {compare && measured && measured !== 'loading' && <>
            <div className="viz-table-wrap fh-compare" role="region" aria-label={`G20 economies, IMF projections: ${measureLabel}`} tabIndex={0}><table className="viz-table">
              <thead><tr><th scope="col">Economy</th><th scope="col">{compare.years[0]} <span className="fh-proj">proj.</span></th><th scope="col">{compare.years[1]} <span className="fh-proj">proj.</span></th></tr></thead>
              <tbody>{compare.rows.map(r => {
                const c = byIso3.get(r.iso3)
                const open = expanded === r.iso3
                return (
                  <Fragment key={r.iso3}>
                    <tr className={c?.iso2 === h.iso2 ? 'fh-selected' : undefined}>
                      <th scope="row">
                        <button className="fh-row-btn" aria-expanded={open} aria-controls={`fh-detail-${r.iso3}`} onClick={() => toggleRow(r.iso3, c)}>
                          <ChevronDown size={14} strokeWidth={1.8} className={open ? 'fh-chev open' : 'fh-chev'} aria-hidden />{c ? c.name : r.iso3}
                        </button>
                      </th>
                      <td>{r.thisYear == null ? '—' : `${f1(r.thisYear)}%`}</td>
                      <td>{r.nextYear == null ? '—' : `${f1(r.nextYear)}%`}</td>
                    </tr>
                    {open && (
                      <tr className="fh-detail" id={`fh-detail-${r.iso3}`}>
                        <td colSpan={3}><CountryBrief iso3={r.iso3} country={c} gdp={weoReady!} extra={extra} years={compareGdp.years} /></td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}</tbody>
            </table></div>
            {pageCountry && (
              <button className="home-primary-cta fh-page-cta" onClick={() => onOpenCountry(pageCountry.name)}>
                {pageCountry.name}: full country page <ArrowRight size={16} />
              </button>
            )}
            <div className="cc-ev"><EvidenceTag kind="statistical" /><span>{measureLabel}, projected by the IMF and ranked by {compare.years[1]}, highest first. A forecast made with far more information than this app’s model, not a measurement.</span></div>
            <SourceLine source={`IMF, ${measured.vintage}`} asOf={measured.lastModified ? `updated ${measured.lastModified.slice(0, 10)}` : undefined} />
            </>}
          </div>
        </section>
      )}
    </>
  )
}

const WEO_ROWS = [['gdp', 'Real GDP growth'], ['cpi', 'Inflation (consumer prices)'], ['lur', 'Unemployment rate']] as const
type Measure = typeof WEO_ROWS[number][0]
const MEASURE_SHORT: Record<Measure, string> = { gdp: 'GDP growth', cpi: 'Inflation', lur: 'Unemployment' }

/**
 * A G20 row's expanded view: the World Bank's facts about the country and the IMF's figures for growth, inflation and
 * unemployment around the edition's year. Years before the edition's may be IMF estimates; the rest are projections.
 */
function CountryBrief({ iso3, country, gdp, extra, years }: {
  iso3: string; country: WbCountry | undefined; gdp: WeoPayload
  extra: { cpi: WeoPayload | null; lur: WeoPayload | null } | 'loading' | null; years: [number, number]
}) {
  const cols = [years[0] - 1, years[0], years[1]]
  const facts = country ? [['Region', country.region], ['Income level', country.incomeLevel], ['Capital', country.capital]].filter(([, v]) => v) : []
  const payload = (k: typeof WEO_ROWS[number][0]) => k === 'gdp' ? gdp : extra && extra !== 'loading' ? extra[k] : null
  return (
    <div className="fh-brief">
      {facts.length > 0 && (
        <dl className="fh-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      )}
      <table className="fh-brief-table">
        <thead><tr><th scope="col">IMF</th>{cols.map(y => <th key={y} scope="col">{y}</th>)}</tr></thead>
        <tbody>{WEO_ROWS.map(([k, label]) => {
          const data = payload(k)
          const vals = data?.values[iso3]
          return (
            <tr key={k}>
              <th scope="row">{label}</th>
              {cols.map(y => {
                const v = vals?.[String(y)]
                return <td key={y}>{typeof v === 'number' ? `${f1(v)}%` : k !== 'gdp' && extra === 'loading' ? '…' : '—'}</td>
              })}
            </tr>
          )
        })}</tbody>
      </table>
      <p className="fh-brief-note">{cols[0]} may be an IMF estimate; {cols[1]} and {cols[2]} are projections. Country facts: World Bank.</p>
    </div>
  )
}

/** The predictor backtest in one card: the honest count first, the rule and the full table one click away. */
function TestedCard({ onOpenPanel }: { onOpenPanel: (id: string) => void }) {
  const scored = BACKTEST_ROWS.filter(r => !r.exploratory)
  const passed = scored.filter(r => r.passed).length
  return (
    <div className="fh-card">
      <div className="pred-block-h">What has been tested as a predictor</div>
      <p className="viz-verdict"><b>{passed} of {scored.length}</b> candidate indicators improved next-year growth forecasts over this model, judged on forecasts they had not seen (backtest run {BACKTEST_AS_OF}).
        To pass, an indicator had to beat the model in both 1990–2009 and 2010–2024 and survive a significance test. None are added to the forecast until one does.</p>
      <div className="fh-links"><button className="text-link" onClick={() => onOpenPanel('drivers')}>Full test rule and results <ArrowRight size={13} /></button></div>
    </div>
  )
}

const ownLabel = (f: HomeForecast) => f.headline === 'ar' ? 'AR(2) forecast' : '“No change” forecast'

function headlineSentence(f: HomeForecast): string {
  if (f.lead) {
    const [a] = f.lead.points, z = f.lead.points[f.lead.points.length - 1], own = f.forecast.points[0]
    return `The IMF projects real GDP growth of ${f1(a.value)}% in ${a.year} (range ${f1(a.lo)} to ${f1(a.hi)}%) and ${f1(z.value)}% in ${z.year} (range ${f1(z.lo)} to ${f1(z.hi)}%). It leads here because it was more accurate than this app’s own model, which says ${f1(own.value)}% for ${own.year}. ${f.last.x}: ${f1(f.last.y)}% reported.`
  }
  const a = f.forecast.points[0], z = f.forecast.points[f.forecast.points.length - 1]
  const lead = f.headline === 'ar' ? 'Projected real GDP growth' : 'Real GDP growth held at the last reported value'
  return `${lead}: ${f1(a.value)}% in ${a.year} (range ${f1(a.lo)} to ${f1(a.hi)}%), ${f1(z.value)}% in ${z.year} (range ${f1(z.lo)} to ${f1(z.hi)}%). ${f.last.x}: ${f1(f.last.y)}% reported.`
}

function limits(f: HomeForecast, imfFailed: boolean): string {
  if (f.lead) return `The range around the IMF’s figure is this app’s, not the IMF’s: it is sized from past errors, and it held ${f.lead.policy.measured[0]}% of outcomes one year ahead and ${f.lead.policy.measured[2]}% three years ahead since 2016. No forecast here is a claim about what will happen. The tests use today’s revised World Bank figures, so a real-time test could differ.`
  const base = 'A statistical projection of this country’s own World Bank history, not a claim about what will happen. The backtests use today’s revised figures, so a real-time test would look worse.'
  const imf = imfFailed ? ' The IMF’s figures could not be loaded right now, so there is no outside benchmark.'
    : f.imf.length ? ' The IMF’s projection is shown beside it and beat this model in most economies in backtests.'
    : ' The IMF publishes no figure for this economy in the current edition, so there is no outside benchmark.'
  return base + imf
}

function Glance({ f, weoVintage }: { f: HomeForecast; weoVintage: string | null }) {
  const a = f.forecast.points[0]
  const imfFirst = f.imf.find(p => p.year === a.year)
  const label = coverageLabel(f.fallbackHorizons.includes(1) ? null : f.policy, 1)
  return (
    <div className="fh-glance-body">
      <Metric label={`${f.last.x} reported`} value={f1(f.last.y)} unit="%" evidence="observed" asOf="World Bank" />
      {f.lead && <Metric label={`${a.year} forecast (IMF)`} value={f1(f.lead.points[0].value)} unit="%" evidence="statistical" range={`${leadLabel(f.lead, 1)}: ${f1(f.lead.points[0].lo)} to ${f1(f.lead.points[0].hi)}%`} asOf={weoVintage ?? undefined} />}
      <Metric label={f.lead ? `${a.year}, this app’s own model` : `${a.year} forecast`} value={f1(a.value)} unit="%" evidence="statistical" range={`${label}: ${f1(a.lo)} to ${f1(a.hi)}%`} />
      {!f.lead && <Metric label={`${a.year} IMF projection`} value={imfFirst ? f1(imfFirst.value) : '—'} unit={imfFirst ? '%' : undefined} evidence={imfFirst ? 'statistical' : undefined}
        asOf={imfFirst && weoVintage ? weoVintage : 'no IMF figure for this year'} />}
      <div className="fh-model">This app’s model: {f.headline === 'ar' ? 'AR(2), fitted to this country’s own growth history' : '“no change”, the last reported value carried forward'}</div>
    </div>
  )
}

function GlanceStatus({ h }: { h: ReturnType<typeof useHomeForecast> }) {
  if (h.listFailed) return <StatusLabel status="error">The country list could not be loaded.</StatusLabel>
  if (h.seriesStatus === 'error') return <StatusLabel status="error">The World Bank’s figures could not be loaded right now.</StatusLabel>
  if (h.result?.kind === 'short') return <StatusLabel status="empty">{h.country?.name ?? h.iso2} has {h.result.n} years of reported growth; a forecast needs at least 15.</StatusLabel>
  return <StatusLabel status="loading">Real GDP growth, World Bank and IMF…</StatusLabel>
}

/** Every value the forecast chart draws, as text: the reported years, then the forecast with its range and the IMF's figure. */
function forecastTable(f: HomeForecast, history: { x: number; y: number }[], vintage: string | null): TableData {
  const imfAt = (year: number) => { const p = f.imf.find(i => i.year === year); return p ? `${f1(p.value)}%` : '—' }
  const leadRange = (year: number) => { const p = f.lead?.points.find(i => i.year === year); return p ? `${f1(p.lo)} to ${f1(p.hi)}%` : '—' }
  const label = coverageLabel(f.fallbackHorizons.includes(FORECAST_HORIZON) ? null : f.policy, FORECAST_HORIZON)
  return {
    columns: ['Year', 'Reported', f.headline === 'ar' ? 'AR(2) forecast' : 'No-change forecast', `Range (${label})`, vintage ? `IMF (${vintage.replace('World Economic Outlook', 'WEO')})` : 'IMF', ...(f.lead ? ['IMF range (sized by this app)'] : [])],
    rows: [
      ...[...f.forecast.points].reverse().map(p => [String(p.year), '—', `${f1(p.value)}%`, `${f1(p.lo)} to ${f1(p.hi)}%`, imfAt(p.year), ...(f.lead ? [leadRange(p.year)] : [])]),
      ...history.filter(p => p.x >= f.last.x - HISTORY_YEARS + 1).reverse().map(p => [String(p.x), `${f1(p.y)}%`, '—', '—', p.x === f.last.x ? imfAt(p.x) : '—', ...(f.lead ? ['—'] : [])]),
    ],
  }
}

function ForecastChart({ f, history, name, vintage }: { f: HomeForecast; history: { x: number; y: number }[]; name: string; vintage: string | null }) {
  const { forecast: fc, last } = f
  const shown = history.filter(p => p.x >= last.x - HISTORY_YEARS + 1)
  const ys = shown.map(p => p.y)
  const range = Math.max(Math.max(...ys, last.y) - Math.min(...ys, last.y), 1)
  const shownFc = f.lead?.points ?? fc.points
  const drawBand = shownFc.every(p => Number.isFinite(p.lo) && p.hi - p.lo <= MAX_BAND_RATIO * range)
  const end = shownFc[shownFc.length - 1]
  const line = (pick: 'value' | 'lo' | 'hi') => [{ t: last.x, v: last.y }, ...fc.points.map(p => ({ t: p.year, v: p[pick] }))]
  const label = f.lead ? `IMF ${leadLabel(f.lead, FORECAST_HORIZON)}` : coverageLabel(f.fallbackHorizons.includes(FORECAST_HORIZON) ? null : f.policy, FORECAST_HORIZON)
  return (
    <LineChart
      ariaLabel={`${name} real GDP growth, ${shown[0]?.x ?? last.x} to ${last.x}, with a ${FORECAST_HORIZON}-year forecast reaching ${f1(end.value)}%.`}
      xKind="year" height={230} fmtY={v => `${f1(v)}%`} refLines={[{ v: 0, label: '0' }]}
      forecastBoundary={last.x + 0.5} observedLabel="Reported"
      bands={[{ from: fc.points[0].year, to: end.year, label: 'Forecast period', opacity: 0.08 }]}
      areas={drawBand ? [{ key: 'ci', label, color: f.lead ? 'var(--series-5)' : 'var(--series-2)', opacity: 0.2, points: [{ t: last.x, lo: last.y, hi: last.y }, ...shownFc.map(p => ({ t: p.year, lo: p.lo, hi: p.hi }))] }] : []}
      series={[
        { key: 'hist', label: 'Reported', color: 'var(--series-1)', points: shown.map(p => ({ t: p.x, v: p.y })), markers: true },
        { key: 'fc', label: f.headline === 'ar' ? 'AR(2) forecast' : 'No-change forecast', color: 'var(--series-2)', points: line('value'), dashed: true, markers: true },
        ...(f.imf.length ? [{ key: 'imf', label: vintage ? `IMF (${vintage.replace('World Economic Outlook', 'WEO')})` : 'IMF', color: 'var(--series-5)', points: f.imf.map(p => ({ t: p.year, v: p.value })), dashed: true, markers: true }] : []),
      ]} />
  )
}
