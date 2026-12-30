/**
 * Checks every site in src/data/military-sites.json against its cited Wikidata item and that item's English Wikipedia
 * article (both free and keyless), and rewrites what is taken from them: position, description, article title.
 *
 *   node scripts/check-military.mjs           # report and rewrite
 *   node scripts/check-military.mjs --report  # report only
 *
 * A site is dropped, with the reason printed, when:
 *  - its item has no position, or Wikidata and Wikipedia put it more than 5 km apart and neither was picked by hand (`pos`);
 *  - the item is in another country than `host` (unless `hostByHand`: some items name the operating country), or records an end date;
 *  - `check` is "airport" or "town" (the record is a shared airport, or the town the base is in) and the article never
 *    mentions the military use.
 * The `nuclear` flag is kept only if the article itself mentions nuclear weapons or the forces that carry them.
 * Name, type, operator and host are entered by hand.
 */
import fs from 'node:fs'

const FILE = new URL('../src/data/military-sites.json', import.meta.url)
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'))
const MAX_KM = 5
const HOST = { US: 'United States', UK: 'United Kingdom', UAE: 'United Arab Emirates', 'N.Korea': 'North Korea', 'S.Korea': 'South Korea', 'S.Africa': 'South Africa', Czechia: 'Czech Republic', Bosnia: 'Bosnia and Herzegovina', China: "People's Republic of China" }
// territories whose items name the sovereign, or whose status is disputed: the host is set by the repo's own rule (DATA_PROVENANCE.md)
const HOST_BY_HAND = new Set(['Greenland', 'Guam', 'Cyprus', 'Falklands', 'Gibraltar', 'Ascension Is.', 'S.China Sea', 'Diego Garcia', 'Kosovo', 'BIOT'])
const MILITARY = /air ?base|air force|military|naval|navy|submarine|missile|army/i
const NUCLEAR = /nuclear[- ](weapon|bomb|warhead|missile|sharing|arm|test|deterr|capable|strike)|ballistic missile submarine|intercontinental|\bICBM|\bB61\b|\bSSBN|atomic (weapon|bomb)|strategic (bomber|rocket|missile|submarine)|missile silo/i

async function get(url) {
  for (let a = 0; a < 6; a++) {
    const r = await fetch(url, { headers: { 'user-agent': 'world-of-data-dataset-check/1.0' }, signal: AbortSignal.timeout(30_000) })
    if (r.ok) return r.json()
    if (r.status !== 429 && r.status < 500) throw new Error(`HTTP ${r.status}`)
    await new Promise(s => setTimeout(s, 1000 * (Number(r.headers.get('retry-after')) || 2 ** a)))
  }
  throw new Error('rate-limited')
}
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))
const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) }
const best = c => { const live = (c ?? []).filter(x => x.rank !== 'deprecated' && x.mainsnak.datavalue); return live.find(x => x.rank === 'preferred') ?? live[0] }

async function entities(ids, props) {
  const parts = await Promise.all(chunk(ids, 50).map((c, i) => new Promise(s => setTimeout(s, i * 250)).then(() => get('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', format: 'json', ids: c.join('|'), props, languages: 'en', sitefilter: 'enwiki' })))))
  return Object.assign({}, ...parts.map(p => p.entities))
}
const E = await entities([...new Set(data.sites.map(s => s.q))], 'claims|descriptions|labels|sitelinks')
const countryIds = c => (c?.P17 ?? []).filter(x => x.mainsnak.datavalue && x.rank !== 'deprecated' && !x.qualifiers?.P582).map(x => x.mainsnak.datavalue.value.id)
const countries = await entities([...new Set(Object.values(E).flatMap(e => countryIds(e.claims)))], 'labels')
const titles = [...new Set(Object.values(E).map(e => e.sitelinks?.enwiki?.title).filter(Boolean))]
const pages = {}
for (const c of chunk(titles, 40)) {
  const j = await get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'coordinates|revisions', rvprop: 'content', rvslots: 'main', colimit: 'max', titles: c.join('|') }))
  for (const p of j.query.pages) pages[p.title] = { pos: p.coordinates?.[0] && { lat: p.coordinates[0].lat, lng: p.coordinates[0].lon }, text: p.revisions?.[0]?.slots.main.content ?? '' }
}

const kept = [], dropped = [], moved = [], unflagged = []
for (const s of data.sites) {
  const e = E[s.q], c = e?.claims ?? {}, title = e?.sitelinks?.enwiki?.title, page = pages[title]
  const drop = why => dropped.push(`${s.id}: ${why}`)
  const v = best(c.P625)?.mainsnak.datavalue.value
  const wd = v && { lat: v.latitude, lng: v.longitude }, wp = page?.pos
  const gap = wd && wp ? km(wd, wp) : 0
  if (gap > MAX_KM && !s.pos) { drop(`Wikidata and Wikipedia are ${gap.toFixed(0)} km apart (was: Wikidata ${km(s, wd).toFixed(0)} km, Wikipedia ${km(s, wp).toFixed(0)} km from the marker)`); continue }
  const pos = s.pos === 'wikipedia' ? wp : wd ?? wp
  if (!pos) { drop('no position in the cited record'); continue }
  const end = best(c.P576) ?? best(c.P3999)
  if (end) { drop(`closed ${end.mainsnak.datavalue.value.time?.slice(1, 5)}`); continue }
  const names = countryIds(c).map(id => countries[id]?.labels.en?.value)
  if (!HOST_BY_HAND.has(s.host) && !s.hostByHand && names.length && !names.some(n => n === (HOST[s.host] ?? s.host) || n === s.host)) { drop(`host "${s.host}", but the record says ${names.join(', ')}`); continue }
  if (s.check !== 'site' && !MILITARY.test(page?.text ?? '')) { drop(`the article on the ${s.check} never mentions a military use`); continue }
  if (km(s, pos) > MAX_KM) moved.push(`${s.id} ${km(s, pos).toFixed(0)} km`)
  const { nuclear, lat: _a, lng: _b, desc: _c, article: _d, ...rest } = s
  const isNuclear = nuclear && NUCLEAR.test(`${e.descriptions.en?.value} ${e.labels.en?.value} ${page?.text}`)
  if (nuclear && !isNuclear) unflagged.push(s.id)
  kept.push({ ...rest, lat: +pos.lat.toFixed(4), lng: +pos.lng.toFixed(4), ...(isNuclear ? { nuclear: true } : {}), desc: e.descriptions.en?.value ?? '', ...(title ? { article: title } : {}) })
}
console.log(`${kept.length} kept, ${dropped.length} dropped\n\nDROPPED\n${dropped.join('\n')}\n\nMOVED more than ${MAX_KM} km\n${moved.join('\n')}\n\nNUCLEAR FLAG REMOVED\n${unflagged.join('\n')}`)
if (!process.argv.includes('--report')) {
  const sites = kept.map(s => '  ' + JSON.stringify(s)).join(',\n')
  fs.writeFileSync(FILE, `{\n"checked": ${JSON.stringify(new Date().toISOString().slice(0, 10))},\n"sites": [\n${sites}\n]\n}\n`)
}
