/**
 * Scores the GDP nowcast for the non-EU economies, as written down in docs/nowcast-extension-protocol.md. Uses the app's
 * own queries, parser and model unchanged; reads the live OECD API and writes docs/nowcast-extension-results.md.
 *
 * Usage: npx tsx scripts/backtest-nowcast.ts
 */
import fs from 'node:fs'
import { ISO2_TO_ISO3 } from '../src/services/economies'
import { NOWCAST_ECONOMIES, oecdUrls, parseOecdCsv } from '../src/services/eurostatNowcast'
import { backtestNowcast, type PeriodScore } from '../src/utils/nowcast'

const cell = (s: PeriodScore | null) => (s ? `${s.rmseModel.toFixed(2)} vs ${s.rmseNaive.toFixed(2)} (${s.n})` : 'not scored')
const rows: string[] = []
const passes = [0, 0, 0]
const economies = NOWCAST_ECONOMIES.filter(e => e.source === 'OECD')
const iso3 = economies.map(e => ISO2_TO_ISO3.get(e.geo)!)
// two bulk requests for all economies, split by REF_AREA: the API allows few requests an hour
async function bulk(url: string): Promise<Map<string, Map<string, number>>> {
  // Node's default "Accept-Language: *" makes the OECD server answer HTTP 500; browsers send a real one
  const res = await fetch(url, { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(60_000) })
  if (!res.ok) throw new Error(`OECD HTTP ${res.status}, retry-after ${res.headers.get('retry-after')}`)
  const [head, ...lines] = (await res.text()).trim().split(/\r?\n/)
  const area = head.split(',').indexOf('REF_AREA')
  return new Map(iso3.map(c => [c, parseOecdCsv([head, ...lines.filter(l => l.split(',')[area] === c)].join('\n'))]))
}
const urls = oecdUrls(iso3.join('+'))
const [gdps, ips] = await Promise.all([bulk(urls.gdp), bulk(urls.ip)])
const data = iso3.map(c => ({ gdp: gdps.get(c)!, ip: ips.get(c)! }))
economies.forEach((e, i) => {
  const { gdp, ip } = data[i]
  const q = [...gdp.keys()], m = [...ip.keys()]
  for (const k of [1, 2, 3] as const) {
    const b = backtestNowcast(gdp, ip, k)
    if (b.modelQualifies) passes[k - 1]++
    rows.push(`| ${k === 1 ? `${e.name} (GDP ${q[0]} to ${q[q.length - 1]}, production to ${m[m.length - 1]})` : ''} | ${k} | ${cell(b.early)} | ${cell(b.late)} | ${cell(b.pandemic)} | ${b.modelQualifies ? 'yes' : 'no'} |`)
  }
})
const md = `# GDP nowcast beyond the EU: results

Run ${new Date().toISOString().slice(0, 10)} by \`scripts/backtest-nowcast.ts\` on the protocol in \`docs/nowcast-extension-protocol.md\` (written and committed first). OECD data, current vintage, not real-time.

Root-mean-square error in percentage points, bridge model vs "same as last quarter" (quarters scored). The model qualifies only if it is lower in both periods; 2020–21 is shown but not counted. ${economies.length} economies were tested without a correction for multiple testing.

Qualified: ${passes.map((n, i) => `${n} of ${economies.length} with ${i + 1} month${i ? 's' : ''} of production known`).join(', ')}.

| Economy | Months known | 2005–2014 | 2015 on | 2020–21 | Qualifies |
|---|---|---|---|---|---|
${rows.join('\n')}
`
fs.writeFileSync('docs/nowcast-extension-results.md', md)
console.log(md)
