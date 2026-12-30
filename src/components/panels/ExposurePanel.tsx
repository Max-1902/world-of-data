import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Map as MapIcon } from 'lucide-react'
import { EXPOSURE_PROFILES } from '../../services/tradePartners'
import { MAX_SCENARIOS, loadScenarios, scenarioId, storeScenarios, type Scenario } from '../../services/scenarios'
import { CHOKEPOINTS, EIA_CHOKEPOINTS_SOURCE } from '../../services/chokepoints'
import { countryAnalytics, showDerivedOnMap, sliceOf } from '../../services/countryAnalytics'
import { ISO2_TO_ISO3, ISO3_TO_ISO2 } from '../../services/economies'
import type { IndicatorMeta } from '../../services/countryIndicators'
import { fmtRange, gdpByIso2, mapRows, partnerNames, traceExposure, type ExposureResult, type ExposureRow, type Macro, type Shock } from '../../utils/exposure'
import { SENS_FROM, type Sensitivity } from '../../utils/sensitivity'
import { loadSensitivities } from '../../services/exportSensitivity'
import { useOpenMap } from '../OpenMapContext'
import { StatusLabel } from '../DataLabels'
import { Method } from './countryLookup/shared'
import type { MapLinkProps } from './countryDataShared'
import { ScenarioCompare, scenarioShock } from './ScenarioCompare'
import { PathSteps } from './ExposurePath'
import { MineralShock } from './MineralShock'

const GDP_ID = 'NY.GDP.MKTP.CD'
type Kind = Shock['kind']
const KINDS: { id: Kind; label: string }[] = [
  { id: 'demand', label: 'Demand falls in…' },
  { id: 'supply', label: 'Supply cut from…' },
  { id: 'oil', label: 'Oil chokepoint' },
]
type Tab = Kind | 'mineral'
const TABS: { id: Tab; label: string }[] = [...KINDS, { id: 'mineral', label: 'Mineral supply' }]
const OIL_CHOKEPOINTS = CHOKEPOINTS.filter(c => c.oilFlowMbd != null)
const PARTNERS = partnerNames(EXPOSURE_PROFILES)
const YEAR_OF = new Map(EXPOSURE_PROFILES.map(p => [p.iso2, String(p.year)]))
const EXPORTS_ID = 'NE.EXP.GNFS.CD'

/** The statistical inputs of a sized demand scenario, loaded only when one is asked for. */
function useMacro(enabled: boolean): { status: 'idle' | 'loading' | 'ready' | 'error'; macro?: Macro; error?: string } {
  const [sens, setSens] = useState<{ status: 'idle' | 'loading' | 'ready' | 'error'; map?: Map<string, Sensitivity>; error?: string }>({ status: 'idle' })
  const exportsSlice = useSyncExternalStore(countryAnalytics.subscribe, () => sliceOf(countryAnalytics.getState(), EXPORTS_ID))
  useEffect(() => {
    if (!enabled) return
    void countryAnalytics.load(EXPORTS_ID)
    let live = true
    setSens(s => s.status === 'ready' ? s : { status: 'loading' })
    loadSensitivities().then(map => { if (live) setSens({ status: 'ready', map }) }, e => { if (live) setSens({ status: 'error', error: e instanceof Error ? e.message : String(e) }) })
    return () => { live = false }
  }, [enabled])
  const totalExports = useMemo(() => gdpByIso2(exportsSlice.rows, ISO3_TO_ISO2), [exportsSlice.rows])
  if (!enabled) return { status: 'idle' }
  if (sens.status === 'error' || exportsSlice.status === 'error') return { status: 'error', error: sens.error ?? exportsSlice.error ?? undefined }
  if (sens.status !== 'ready' || exportsSlice.status !== 'ready') return { status: 'loading' }
  return { status: 'ready', macro: { sensitivity: sens.map!, totalExports } }
}

const ppText = (v: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(2)} pp`

function Row({ r, rank, open, onToggle, oil, growth }: { r: ExposureRow; rank: number; open: boolean; onToggle: () => void; oil: boolean; growth: boolean }) {
  return (
    <>
      <tr className={`ex-row ${open ? 'open' : ''}`} onClick={onToggle} aria-expanded={open}>
        <td>{rank}</td>
        <th scope="row">{open ? '▾' : '▸'} {r.name}</th>
        <td>{oil && r.net ? fmtRange(r.net.lo, r.net.hi) : fmtRange(r.lo, r.hi)}{r.bounded && <span className="ex-bound" title="This partner is below the reported cut-off, so its share is only known to be smaller than that"> range</span>}</td>
        {oil && <td className={r.direction === 'loss' ? 'ex-loss' : r.direction === 'gain' ? 'ex-gain' : ''}>{r.direction === 'loss' ? 'Net importer' : r.direction === 'gain' ? 'Net exporter' : 'Unclear'}</td>}
        <td>{r.effect ? fmtRange(r.effect.lo, r.effect.hi) : '—'}</td>
        {growth && <td title={r.growth ? `range ${ppText(r.growth.lo)} to ${ppText(r.growth.hi)}` : undefined}>{r.growth ? <>{ppText(r.growth.mid)}{r.growth.crossesZero && <span className="ex-bound"> n.s.</span>}</> : '—'}</td>}
      </tr>
      {open && <tr className="ex-detail"><td colSpan={(oil ? 5 : 4) + (growth ? 1 : 0)}><PathSteps steps={r.path} /></td></tr>}
    </>
  )
}

/**
 * Shock Exposure: pick a shock, see which economies it reaches through sourced trade links, and inspect the path behind
 * each one — every step labelled as observed data or as an assumption the shock makes.
 */
export default function ExposurePanel(props: MapLinkProps) {
  const [tab, setTab] = useState<Tab>('demand')
  return (
    <div className="ex-panel">
      <div className="viz-toggle ex-kinds" role="group" aria-label="Shock type">
        {TABS.map(t => <button key={t.id} className={tab === t.id ? 'on' : ''} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      {tab === 'mineral' ? <MineralShock {...props} /> : <TradeShock {...props} kind={tab} setKind={setTab} />}
    </div>
  )
}

/** The shocks measured against GDP: a buyer's demand, a supplier's goods, an oil chokepoint. */
function TradeShock({ panelState, onToggleLayer, kind, setKind }: MapLinkProps & { kind: Kind; setKind: (k: Kind) => void }) {
  const openMap = useOpenMap()
  const [partner, setPartner] = useState('China')
  const [chokeId, setChokeId] = useState(() => (OIL_CHOKEPOINTS.find(c => /hormuz/i.test(c.name)) ?? OIL_CHOKEPOINTS[0])?.id ?? '')
  const [size, setSize] = useState('')
  const [openRow, setOpenRow] = useState<string | null>(null)

  useEffect(() => { setOpenRow(null) }, [kind])

  const gdpSlice = useSyncExternalStore(countryAnalytics.subscribe, () => sliceOf(countryAnalytics.getState(), GDP_ID))
  useEffect(() => { void countryAnalytics.load(GDP_ID) }, [])
  const gdp = useMemo(() => gdpByIso2(gdpSlice.rows, ISO3_TO_ISO2), [gdpSlice.rows])

  const sizeNum = Number(size)
  const shock = useMemo<Shock | null>(() => {
    const s = size.trim() && Number.isFinite(sizeNum) ? sizeNum : undefined
    if (kind === 'oil') {
      const c = OIL_CHOKEPOINTS.find(x => x.id === chokeId)
      return c ? { kind, chokepoint: c, pricePct: s } : null
    }
    return { kind, partner, sizePct: s }
  }, [kind, partner, chokeId, size, sizeNum])

  const [saved, setSaved] = useState<Scenario[]>(loadScenarios)
  const [saveError, setSaveError] = useState(false)
  const current: Omit<Scenario, 'id'> = { kind, target: kind === 'oil' ? chokeId : partner, ...(size.trim() && Number.isFinite(sizeNum) && sizeNum !== 0 ? { size: sizeNum } : {}) }
  const isSaved = saved.some(s => s.id === scenarioId(current))
  function keep(list: Scenario[]) { setSaved(list); setSaveError(!storeScenarios(list)) }
  function openScenario(s: Scenario) {
    setKind(s.kind); setSize(s.size === undefined ? '' : String(s.size)); setOpenRow(null)
    if (s.kind === 'oil') setChokeId(s.target); else setPartner(s.target)
  }

  const wantsGrowth = !!shock && shock.kind === 'demand' && !!shock.sizePct && shock.sizePct > 0
  const macro = useMacro(wantsGrowth)
  const res: ExposureResult | null = useMemo(
    () => (shock && gdpSlice.status === 'ready' ? traceExposure(shock, EXPOSURE_PROFILES, gdp, EIA_CHOKEPOINTS_SOURCE, macro.macro) : null),
    [shock, gdp, gdpSlice.status, macro.macro],
  )
  const growthCol = wantsGrowth && macro.status === 'ready'
  const oil = kind === 'oil'

  function showOnMap() {
    if (!res || !shock) return
    const what = shock.kind === 'oil' ? 'Net fuel trade (% of GDP)' : shock.kind === 'demand' ? `Sales to ${shock.partner} (% of GDP)` : `Purchases from ${shock.partner} (% of GDP)`
    const meta: IndicatorMeta = {
      id: `derived:exposure:${shock.kind}:${shock.kind === 'oil' ? shock.chokepoint.id : shock.partner}`,
      label: what, short: shock.kind === 'oil' ? 'Net fuels' : 'Exposure', group: 'Trade & finance',
      source: 'UN Comtrade and World Bank (computed)', scale: 'linear', format: v => fmtRange(v, v),
    }
    showDerivedOnMap(meta, mapRows(res, ISO2_TO_ISO3, iso2 => YEAR_OF.get(iso2) ?? ''))
    if (panelState && onToggleLayer && !panelState.countryAnalytics) onToggleLayer('countryAnalytics')
    openMap()
  }

  return (
    <>
      <div className="ex-controls">
        {oil ? (
          <label>Chokepoint
            <select value={chokeId} onChange={e => setChokeId(e.target.value)}>
              {OIL_CHOKEPOINTS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        ) : (
          <label>{kind === 'demand' ? 'Buyer' : 'Supplier'}
            <select value={partner} onChange={e => setPartner(e.target.value)}>
              {PARTNERS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
        )}
        <label title="Optional. An assumption you set, not a forecast">{oil ? 'Assumed fuel price change, %' : 'Assumed fall, %'}
          <input type="number" inputMode="decimal" value={size} placeholder="none" onChange={e => setSize(e.target.value)} />
        </label>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="cy-btn" disabled={isSaved || saved.length >= MAX_SCENARIOS || !scenarioShock(current) || (kind !== 'oil' && sizeNum < 0)}
          onClick={() => keep([...saved, { id: scenarioId(current), ...current }])}>{isSaved ? 'Scenario saved' : 'Save scenario to compare'}</button>
        {saved.length >= MAX_SCENARIOS && !isSaved && <span className="viz-foot">{MAX_SCENARIOS} saved is the limit; delete one first.</span>}
        {saveError && <StatusLabel status="error">The browser could not store this, so it is lost on reload.</StatusLabel>}
      </div>

      {gdpSlice.status === 'error' && <StatusLabel status="error">World Bank GDP could not be loaded{gdpSlice.error ? ` (${gdpSlice.error})` : ''}, so nothing can be scaled to GDP.</StatusLabel>}
      {(gdpSlice.status === 'idle' || gdpSlice.status === 'loading') && <StatusLabel status="loading">World Bank GDP…</StatusLabel>}

      {res && (
        <section className="viz-card" aria-label={res.title}>
          <header className="viz-head">
            <div style={{ minWidth: 0 }}>
              <h3 className="viz-title">{res.title}</h3>
              <p className="viz-sub">How the shock travels. Each step says whether it is reported data, a statistical estimate, or an assumption.</p>
            </div>
            {panelState && onToggleLayer && (
              <button className="cy-btn" onClick={showOnMap} title="Shade the map's countries by this exposure (exact values only)" style={{ flexShrink: 0 }}>
                <MapIcon size={11} /> Show on map
              </button>
            )}
          </header>
          <PathSteps steps={res.shared} />
          {wantsGrowth && macro.status === 'loading' && <StatusLabel status="loading">Estimating each economy's export → GDP growth sensitivity from World Bank history…</StatusLabel>}
          {wantsGrowth && macro.status === 'error' && <StatusLabel status="error">The history needed for the GDP growth effect could not be loaded{macro.error ? ` (${macro.error})` : ''}; the trade effect below still holds.</StatusLabel>}
          {kind === 'demand' && !wantsGrowth && <p className="viz-foot">Type an assumed fall to add each economy's estimated effect on GDP growth.</p>}
          {kind === 'supply' && <p className="viz-foot">GDP growth effects are estimated for demand shocks only: a supply cut works through imports and prices, which this does not model.</p>}

          <div className="viz-table-wrap ex-table-wrap">
            <table className="viz-table">
              <thead><tr>
                <th scope="col">#</th><th scope="col">Economy</th>
                <th scope="col">{oil ? 'Net fuel trade, % GDP' : `${kind === 'demand' ? 'Sales to' : 'Bought from'} ${partner}, % GDP`}</th>
                {oil && <th scope="col">A higher price…</th>}
                <th scope="col">Assumed-shock effect, % GDP</th>
                {growthCol && <th scope="col" title="Statistical: through each country's historical export → GDP growth association">GDP growth effect</th>}
              </tr></thead>
              <tbody>
                {res.rows.map((r, i) => <Row key={r.iso2} r={r} rank={i + 1} oil={oil} growth={growthCol} open={openRow === r.iso2} onToggle={() => setOpenRow(o => o === r.iso2 ? null : r.iso2)} />)}
              </tbody>
            </table>
          </div>
          <div className="viz-foot">
            Click an economy for its full path. {res.rows.length} of the {EXPOSURE_PROFILES.length} economies with UN Comtrade profiles ranked
            {res.skipped.length > 0 && <> ({res.skipped.length} skipped: {res.skipped.map(s => s.name).join(', ')}, no GDP figure)</>}; every other economy is not covered.
          </div>
          <Method caveats={<ul className="ex-caveats">{res.caveats.map(c => <li key={c}>{c}</li>)}</ul>}>
            Arithmetic on reported figures: a partner's or product's share of goods trade × that trade as a share of GDP. The shock size, when given, is
            your assumption and its effect is first-order.{growthCol
              ? <> The GDP growth effect is estimated: for each economy, least squares of GDP growth on real export growth, {SENS_FROM} onward, at least 15 years,
                  with a 95% interval, specified before any result was seen. It is an association, not a forecast.</>
              : <> Nothing else is estimated or forecast.</>}
          </Method>
        </section>
      )}
      {gdpSlice.status === 'ready' && <ScenarioCompare scenarios={saved} gdp={gdp} onLoad={openScenario} onRemove={id => keep(saved.filter(s => s.id !== id))} />}
    </>
  )
}
