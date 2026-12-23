/**
 * The trade profiles with every partner above 0.1% of a reporter's goods trade and the exact fuels share, for the shock
 * exposure traces (utils/exposure.ts). Same UN Comtrade download, reporters and years as src/data/trade-profiles.json;
 * both files are written by scripts/build-trade.mjs. Separate so only the exposure views load it.
 */
import generated from '../data/trade-partners.json'
import { TRADE_PROFILES, type TradeProfile } from './tradeStats'

interface Raw { year: number; exports: [string, number][]; imports: [string, number][]; fuelExports: number; fuelImports: number }
const reporters = generated.reporters as unknown as Record<string, Raw>

export const TRADE_PARTNERS_RETRIEVED = generated.retrieved

export const EXPOSURE_PROFILES: TradeProfile[] = TRADE_PROFILES.map(p => {
  const d = reporters[p.iso2]
  // figures from another year must not be mixed into this profile's totals
  if (!d || d.year !== p.year) return p
  return { ...p, detail: { exports: new Map(d.exports), imports: new Map(d.imports), minShare: generated.minShare, fuelExports: d.fuelExports, fuelImports: d.fuelImports } }
})
