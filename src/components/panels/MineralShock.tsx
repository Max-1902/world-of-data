import { useMemo, useState } from 'react'
import { Map as MapIcon } from 'lucide-react'
import { MINERAL_PRODUCTS, MINERAL_TRADE, suppliersOf, usgsFacts } from '../../services/mineralTrade'
import { showDerivedOnMap } from '../../services/countryAnalytics'
import { ISO2_TO_ISO3 } from '../../services/economies'
import { fmtPct, fmtTonnes, fmtUsd, traceMineral, type MineralRow } from '../../utils/mineralExposure'
import { useOpenMap } from '../OpenMapContext'
import { StatusLabel } from '../DataLabels'
import { Method } from './countryLookup/shared'
import { ALL_COUNTRIES, type MapLinkProps } from './countryDataShared'
import { PathSteps } from './ExposurePath'

const NAMES = new Map(ALL_COUNTRIES.map(c => [c.iso2, c.name]))
const nameOf = (iso2: string) => NAMES.get(iso2) ?? iso2
const PRODUCTS = [...MINERAL_PRODUCTS].sort((a, b) => a.label.localeCompare(b.label))
type SortBy = 'amount' | 'share'

function Row({ r, open, onToggle, cut }: { r: MineralRow; open: boolean; onToggle: () => void; cut: boolean }) {
  return (
    <>
      <tr className={`ex-row ${open ? 'open' : ''}`} onClick={onToggle} aria-expanded={open}>
        <th scope="row">{open ? '▾' : '▸'} {r.name}</th>
        <td>{fmtUsd(r.usd)}</td>
        <td>{r.tonnes === null ? '—' : fmtTonnes(r.tonnes, r.estimated)}</td>
        <td>{fmtPct(r.share)}</td>
        {cut && <td>{r.lost ? `${r.lost.tonnes === null ? fmtUsd(r.lost.usd) : fmtTonnes(r.lost.tonnes, r.estimated)} (${fmtPct(r.lost.share)})` : '—'}</td>}
        <td>{r.year}</td>
      </tr>
      {open && <tr className="ex-detail"><td colSpan={cut ? 6 : 5}><PathSteps steps={r.path} /></td></tr>}
    </>
  )
}

/** Shock Exposure, mineral supply: one supplier cuts exports of one mineral; who buys it there, how much, and what else they have. */
export function MineralShock({ panelState, onToggleLayer }: MapLinkProps) {
  const openMap = useOpenMap()
  const [hs, setHs] = useState('2504')
  const [picked, setPicked] = useState('CN')
  const [size, setSize] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('amount')
  const [openRow, setOpenRow] = useState<string | null>(null)
  const product = PRODUCTS.find(p => p.hs === hs) ?? PRODUCTS[0]
  const suppliers = useMemo(() => suppliersOf(product), [product])
  // a supplier that sells none of this mineral gives way to its largest seller
  const supplier = suppliers.some(s => s.iso2 === picked) ? picked : suppliers[0]?.iso2
  const n = Number(size)
  const valid = size.trim() !== '' && n > 0 && n <= 100
  const res = useMemo(
    () => (supplier ? traceMineral(product, supplier, nameOf, usgsFacts(product, supplier), MINERAL_TRADE.minShare, valid ? n : undefined) : null),
    [product, supplier, valid, n],
  )
  const rows = useMemo(() => (res ? sortBy === 'share' ? [...res.rows].sort((a, b) => b.share - a.share) : res.rows : []), [res, sortBy])

  function showOnMap() {
    if (!res || !supplier) return
    showDerivedOnMap({
      id: `derived:mineral:${product.hs}:${supplier}`, label: `${product.label} from ${nameOf(supplier)} (% of the country's imports of it)`, short: 'Mineral share',
      group: 'Trade & finance', source: 'UN Comtrade (computed)', scale: 'linear', format: fmtPct,
    }, res.rows.flatMap(r => { const iso3 = ISO2_TO_ISO3.get(r.iso2); return iso3 ? [{ iso3, name: r.name, value: r.share, year: String(r.year) }] : [] }))
    if (panelState && onToggleLayer && !panelState.countryAnalytics) onToggleLayer('countryAnalytics')
    openMap()
  }

  return (
    <>
      <div className="ex-controls">
        <label>Mineral
          <select value={product.hs} onChange={e => { setHs(e.target.value); setOpenRow(null) }}>{PRODUCTS.map(p => <option key={p.hs} value={p.hs}>{p.label}</option>)}</select>
        </label>
        <label>Supplier
          <select value={supplier} onChange={e => { setPicked(e.target.value); setOpenRow(null) }}>{suppliers.map(s => <option key={s.iso2} value={s.iso2}>{nameOf(s.iso2)} · {fmtUsd(s.usd)}</option>)}</select>
        </label>
        <label title="Optional. An assumption you set, not a forecast">Assumed cut in exports, %
          <input type="number" inputMode="decimal" min={0} max={100} value={size} placeholder="none" onChange={e => setSize(e.target.value)} />
        </label>
      </div>
      {size.trim() !== '' && !valid && <StatusLabel status="empty">A cut has to be above 0 and at most 100%.</StatusLabel>}
      {res && (
        <section className="viz-card" aria-label={res.title}>
          <header className="viz-head">
            <div style={{ minWidth: 0 }}>
              <h3 className="viz-title">{res.title}</h3>
              <p className="viz-sub">HS {product.hs}: {product.official}</p>
            </div>
            {panelState && onToggleLayer && (
              <button className="cy-btn" onClick={showOnMap} title="Shade the map's countries by the share of their imports that comes from this supplier" style={{ flexShrink: 0 }}>
                <MapIcon size={11} /> Show on map
              </button>
            )}
          </header>
          <PathSteps steps={res.shared} />
          <div className="viz-toggle" role="group" aria-label="Sort importers" style={{ marginBottom: 6 }}>
            <button className={sortBy === 'amount' ? 'on' : ''} aria-pressed={sortBy === 'amount'} onClick={() => setSortBy('amount')}>Largest amount</button>
            <button className={sortBy === 'share' ? 'on' : ''} aria-pressed={sortBy === 'share'} onClick={() => setSortBy('share')}>Most dependent</button>
          </div>
          <div className="viz-table-wrap ex-table-wrap">
            <table className="viz-table">
              <thead><tr>
                <th scope="col">Importer</th><th scope="col">Bought there</th><th scope="col">Weight</th><th scope="col">Share of its imports</th>
                {valid && <th scope="col">Missing after the cut</th>}<th scope="col">Year</th>
              </tr></thead>
              <tbody>{rows.map(r => <Row key={r.iso2} r={r} cut={valid} open={openRow === r.iso2} onToggle={() => setOpenRow(o => o === r.iso2 ? null : r.iso2)} />)}</tbody>
            </table>
          </div>
          <div className="viz-foot">
            Click an importer for its full path. {res.rows.length} of {res.importers} importers of this mineral buy it from {nameOf(supplier!)}.
            {res.below.length > 0 && <> Below {MINERAL_TRADE.minShare}% or none reported: {res.below.join(', ')}.</>}
          </div>
          <Method caveats={<ul className="ex-caveats">{res.caveats.map(c => <li key={c}>{c}</li>)}</ul>}>
            Reported imports (UN Comtrade, retrieved {MINERAL_TRADE.retrieved}) and USGS output figures. The size of the cut, when given, is your assumption and every buyer loses the
            same share. Not scaled to GDP, so it can't be saved next to the other scenarios. Nothing is estimated or forecast here.
          </Method>
        </section>
      )}
    </>
  )
}
