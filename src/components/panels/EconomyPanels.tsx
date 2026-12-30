/**
 * Country economy panels: World Bank macro indicators.
 * Wired up in src/panels/registry.tsx.
 */
import { useState, useEffect, useMemo } from 'react'
import { TRADE_PROFILES } from '../../services/tradeStats'
import { fetchCountryEcon, formatEconValue, groupIndicators, type CountryEconData } from '../../services/worldbank'
import { OnMapButton } from './OnMapButton'
import { MetricRow, SectionLabel, StatusLabel } from '../DataLabels'
import { freshness } from '../../utils/freshness'

import { ALL_COUNTRIES, type MapLinkProps, infoStrip } from './countryDataShared'

// ── Global Economy Panel ──────────────────────────────────────────────────

export function GlobalEconomyPanel({ onCountryClick, panelState, onToggleLayer }: { onCountryClick?: (country: string) => void } & MapLinkProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [econData, setEconData] = useState<CountryEconData | null>(null)
  const [econLoading, setEconLoading] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!selected) { setEconData(null); return }
    setEconLoading(true)
    fetchCountryEcon(selected).then(d => { setEconData(d); setEconLoading(false) }).catch(() => setEconLoading(false))
  }, [selected])

  // Merge: trade profiles first (with balance), then all other countries
  const tradeMap = new Map(TRADE_PROFILES.map(t => [t.iso2, t]))
  const allEntries = ALL_COUNTRIES.map(c => ({ ...c, trade: tradeMap.get(c.iso2) ?? null }))
  // Sort: countries with trade profiles first (by balance), then alphabetical
  const sorted = allEntries.sort((a, b) => {
    if (a.trade && !b.trade) return -1
    if (!a.trade && b.trade) return 1
    if (a.trade && b.trade) return (b.trade.tradeBalance ?? 0) - (a.trade.tradeBalance ?? 0)
    return a.name.localeCompare(b.name)
  })
  const filtered = search.trim()
    ? sorted.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.iso2.toLowerCase().includes(search.toLowerCase()))
    : sorted
  const maxBal = Math.max(...TRADE_PROFILES.map(t => Math.abs(t.tradeBalance ?? 0)), 1)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', fontFamily: 'Inter, -apple-system, sans-serif' }}>
      <div style={{ padding: '4px 8px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder={`Search ${ALL_COUNTRIES.length} countries…`}
          style={{
            width: '100%', background: 'var(--border)', border: '1px solid var(--border)', color: 'var(--text1)',
            padding: '4px 6px', fontSize: 10.5, fontFamily: 'inherit', outline: 'none',
          }}
        />
      </div>
      <div style={infoStrip}>
        <span>{filtered.length} countries · {TRADE_PROFILES.length} with trade profiles · Click for World Bank data</span>
        <OnMapButton indicatorId="NY.GDP.MKTP.CD" panelState={panelState} onToggleLayer={onToggleLayer} />
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '2px 8px' }}>
        {filtered.map(c => {
          const t = c.trade
          const isOpen = selected === c.name
          const bal = t?.tradeBalance ?? null
          const balColor = bal != null ? (bal >= 0 ? 'var(--accent)' : 'var(--red)') : 'var(--text3)'
          const barW = bal != null ? Math.abs(bal) / maxBal * 100 : 0
          return (
            <div key={c.iso2} style={{ borderBottom: '1px solid var(--border)', marginBottom: 1 }}>
              <button
                onClick={() => { setSelected(isOpen ? null : c.name); onCountryClick?.(c.name) }}
                style={{
                  width: '100%', textAlign: 'left', background: isOpen ? 'var(--accent-soft)' : 'none',
                  border: 'none', padding: '3px 0', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
                }}
              >
                <span style={{ fontSize: 9.5, fontWeight: 700, color: t ? 'var(--accent)' : 'var(--text3)', width: 20, flexShrink: 0 }}>{c.iso2}</span>
                <span style={{ fontSize: 10.5, color: t ? 'var(--text1)' : 'var(--text2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                {bal != null && (
                  <>
                    <div style={{ width: 50, height: 3, background: 'var(--border)', borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}>
                      <div style={{ width: `${barW}%`, height: '100%', background: balColor, borderRadius: 1 }} />
                    </div>
                    <span style={{ fontSize: 9, color: balColor, fontWeight: 700, width: 38, textAlign: 'right', flexShrink: 0 }}>
                      {bal >= 0 ? '+' : ''}{bal}B
                    </span>
                  </>
                )}
              </button>
              {isOpen && (
                <div style={{ padding: '4px 0 6px 20px' }}>
                  {t && (
                    <>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 4 }}>
                        {t.tradeToGDP != null && (
                          <span style={{ fontSize: 9, padding: '1px 4px', background: 'var(--accent-soft)', border: '1px solid var(--accent)22', color: 'var(--accent)' }}>
                            Trade/GDP {t.tradeToGDP}%
                          </span>
                        )}
                        <span style={{ fontSize: 9, padding: '1px 4px', background: 'var(--amber-soft)', border: '1px solid var(--amber)22', color: 'var(--amber)' }}>
                          {t.currency}
                        </span>
                        <span style={{ fontSize: 9, padding: '1px 4px', background: 'color-mix(in srgb, var(--series-5) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--series-5) 13%, transparent)', color: 'var(--series-5)' }}>
                          {t.incomeGroup}
                        </span>
                      </div>
                      <SectionLabel>Top exports · share of goods exports</SectionLabel>
                      {t.topExports.slice(0, 4).map(e => <MetricRow key={e.product} label={e.product} value={`${e.pct}%`} tone="accent" year={t.year} stale={freshness(t.year, 'macro', t.iso2)?.stale} />)}
                      <SectionLabel>Top export partners</SectionLabel>
                      {t.topExportPartners.slice(0, 3).map(p => <MetricRow key={p.country} label={p.country} value={`${p.pct}%`} tone="accent" year={t.year} stale={freshness(t.year, 'macro', t.iso2)?.stale} />)}
                      {t.dependencies && t.dependencies.length > 0 && (
                        <>
                          <SectionLabel tone="down">Dependencies (editorial)</SectionLabel>
                          {t.dependencies.slice(0, 3).map(d => (
                            <div key={d} style={{ fontSize: 9, color: 'var(--text2)' }}>▸ {d}</div>
                          ))}
                        </>
                      )}
                    </>
                  )}
                  {/* World Bank live data */}
                  {econLoading && <StatusLabel status="loading">World Bank data…</StatusLabel>}
                  {econData && econData.indicators.length > 0 && (() => {
                    const groups = groupIndicators(econData.indicators)
                    return Object.entries(groups).map(([groupName, indicators]) => (
                      <div key={groupName}>
                        <SectionLabel>{groupName}</SectionLabel>
                        {indicators.map(ind => {
                          if (ind.value == null) return null
                          const isGrowth = ind.id.includes('.ZG') || ind.id === 'SP.POP.GROW'
                          const fresh = ind.year ? freshness(ind.year, 'macro', c.iso2) : null
                          return (
                            <MetricRow key={ind.id} label={ind.label} value={formatEconValue(ind.id, ind.value)} year={ind.year}
                              tone={isGrowth ? (ind.value >= 0 ? 'up' : 'down') : 'accent'} stale={fresh?.stale} staleLabel={fresh?.label ?? undefined} />
                          )
                        })}
                      </div>
                    ))
                  })()}
                  {!t && !econLoading && !econData && (
                    <div style={{ fontSize: 9.5, color: 'var(--text2)', fontStyle: 'italic' }}>Click to load World Bank economic data</div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
