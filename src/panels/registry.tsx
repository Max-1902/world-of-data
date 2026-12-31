/**
 * Panel Registry — single source of truth for all panels.
 *
 * Adding a panel: add one entry here. The dock, observe tray, and settings
 * automatically pick it up via group/order.
 */
import { lazy } from 'react'
import type { PanelDef, PanelGroup, PanelSection } from './types'
import type { PanelState } from '../types'
import { AnalystSlot } from '../components/panels/aiAnalyst/AnalystWindow'
// Every panel is code-split: its chunk (and the datasets it pulls in) loads only when the panel is first shown.
// PanelHost supplies the Suspense boundary.
const NewsPanel = lazy(() => import('../components/panels/NewsPanels').then(m => ({ default: m.NewsPanel })))
const CrisisWatchPanel = lazy(() => import('../components/panels/NewsPanels').then(m => ({ default: m.CrisisWatchPanel })))
const IntelBriefPanel = lazy(() => import('../components/panels/NewsPanels').then(m => ({ default: m.IntelBriefPanel })))
const IntelPanel = lazy(() => import('../components/panels/OverviewPanels').then(m => ({ default: m.IntelPanel })))
const LayersPanel = lazy(() => import('../components/panels/OverviewPanels').then(m => ({ default: m.LayersPanel })))
const RiskPanel = lazy(() => import('../components/panels/OverviewPanels').then(m => ({ default: m.RiskPanel })))
const ThreatPanel = lazy(() => import('../components/panels/OverviewPanels').then(m => ({ default: m.ThreatPanel })))
const MarketsPanel = lazy(() => import('../components/panels/MarketPanels').then(m => ({ default: m.MarketsPanel })))
const OutagesPanel = lazy(() => import('../components/panels/OutagesPanel').then(m => ({ default: m.OutagesPanel })))
const DrugTrafficPanel = lazy(() => import('../components/panels/SecurityPanels').then(m => ({ default: m.DrugTrafficPanel })))
const SanctionsPanel = lazy(() => import('../components/panels/SecurityPanels').then(m => ({ default: m.SanctionsPanel })))
const MilitaryPanel = lazy(() => import('../components/panels/SecurityPanels').then(m => ({ default: m.MilitaryPanel })))
const NuclearPanel = lazy(() => import('../components/panels/SecurityPanels').then(m => ({ default: m.NuclearPanel })))
const AirspacePanel = lazy(() => import('../components/panels/SecurityPanels').then(m => ({ default: m.AirspacePanel })))
const LiveFeedPanel = lazy(() => import('../components/panels/LiveFeedPanel').then(m => ({ default: m.LiveFeedPanel })))
const GlobalEconomyPanel = lazy(() => import('../components/panels/EconomyPanels').then(m => ({ default: m.GlobalEconomyPanel })))
const ResourcesPanel = lazy(() => import('../components/panels/MineralPanels').then(m => ({ default: m.ResourcesPanel })))
const MilitaryInstallationsByCountryPanel = lazy(() => import('../components/panels/CountryBrowserPanels').then(m => ({ default: m.MilitaryInstallationsByCountryPanel })))
const NuclearFacilitiesByCountryPanel = lazy(() => import('../components/panels/CountryBrowserPanels').then(m => ({ default: m.NuclearFacilitiesByCountryPanel })))
const InfrastructureByCountryPanel = lazy(() => import('../components/panels/CountryBrowserPanels').then(m => ({ default: m.InfrastructureByCountryPanel })))
const MineralProducersPanel = lazy(() => import('../components/panels/MineralPanels').then(m => ({ default: m.MineralProducersPanel })))
const TradePartnersByCountryPanel = lazy(() => import('../components/panels/CountryBrowserPanels').then(m => ({ default: m.TradePartnersByCountryPanel })))
const TradeProductsByCountryPanel = lazy(() => import('../components/panels/CountryBrowserPanels').then(m => ({ default: m.TradeProductsByCountryPanel })))
const MilitaryPersonnelPanel = lazy(() => import('../components/panels/RankingPanels').then(m => ({ default: m.MilitaryPersonnelPanel })))
const InfraIndicatorsPanel = lazy(() => import('../components/panels/RankingPanels').then(m => ({ default: m.InfraIndicatorsPanel })))
const DriversPanel = lazy(() => import('../components/panels/DriversPanel'))
const OwidPanel = lazy(() => import('../components/panels/RankingPanels').then(m => ({ default: m.OwidPanel })))
const DataCentersPanel = lazy(() => import('../components/panels/RankingPanels').then(m => ({ default: m.DataCentersPanel })))
const HumanitarianPanel = lazy(() => import('../components/panels/HumanitarianPanel').then(m => ({ default: m.HumanitarianPanel })))
const DisasterAlertsPanel = lazy(() => import('../components/panels/DisasterAlertsPanel').then(m => ({ default: m.DisasterAlertsPanel })))
const CountryAnalyticsPanel = lazy(() => import('../components/panels/CountryAnalyticsPanel').then(m => ({ default: m.CountryAnalyticsPanel })))
const AnalyticsPanel = lazy(() => import('../components/panels/AnalyticsPanel').then(m => ({ default: m.AnalyticsPanel })))
const CountryLookupPanel = lazy(() => import('../components/panels/CountryLookupPanel').then(m => ({ default: m.CountryLookupPanel })))
const PredictionsPanel = lazy(() => import('../components/panels/PredictionsPanel').then(m => ({ default: m.PredictionsPanel })))
const NowcastPanel = lazy(() => import('../components/panels/NowcastPanel'))
const GasStorageForecastPanel = lazy(() => import('../components/panels/GasStorageForecast').then(m => ({ default: m.GasStorageForecastPanel })))
const InventoriesPanel = lazy(() => import('../components/panels/InventoriesPanel').then(m => ({ default: m.InventoriesPanel })))
const ExposurePanel = lazy(() => import('../components/panels/ExposurePanel'))
const DisasterMarketsPanel = lazy(() => import('../components/panels/DisasterMarketsPanel').then(m => ({ default: m.DisasterMarketsPanel })))
const WatchlistPanel = lazy(() => import('../components/panels/WatchlistPanel').then(m => ({ default: m.WatchlistPanel })))

/* ── Registry ──────────────────────────────────────────────────────────────── */

const PANELS: PanelDef[] = [
  // ── OVERVIEW ──────────────────────────────────────────────────────────────────
  {
    id: 'threat', title: 'Threat Level', group: 'overview', section: 'headline', map: ['crises'], sources: ['acled'], minHeight: 300,
    dotColor: 'orange', desc: 'Composite global threat index',
    render: (p) => <ThreatPanel crises={p.crises} flights={p.flights} />,
  },
  {
    id: 'risk', title: 'Risk Matrix', group: 'overview', section: 'headline', map: ['crises'], sources: ['acled'],
    dotColor: 'red', desc: 'Country-level threat assessment',
    render: (p) => <RiskPanel crises={p.crises} />,
  },
  {
    id: 'intel', title: 'Incidents', group: 'overview', section: 'events', map: ['crises'], sources: ['acled'],
    dotColor: 'red', desc: 'Active conflict & event tracking',
    render: (p) => <IntelPanel crises={p.crises} />,
  },
  {
    id: 'crisiswatch', title: 'Crisis Monitor', group: 'overview', section: 'events', map: 'none', sources: ['rss'],
    dotColor: 'orange', desc: 'ICG conflict tracking — 70+ states',
    render: () => <CrisisWatchPanel />,
  },
  {
    id: 'watchlist', title: 'Watchlist', group: 'overview', section: 'yours', map: ['crises'], sources: ['acled'],
    dotColor: 'yellow', desc: 'Countries you watch — alerts on new events & rising trends',
    render: (p) => <WatchlistPanel crises={p.crises} onCountryClick={p.onCountryClick} />,
  },
  // ── ECONOMY ───────────────────────────────────────────────────────────────────
  {
    id: 'markets', title: 'Markets', group: 'markets', section: 'live', map: ['stocks'], sources: ['markets'],
    dotColor: 'grn', desc: 'Consolidated financial data feed',
    render: () => <MarketsPanel />,
  },
  {
    id: 'economy', title: 'Economy', group: 'markets', section: 'macro', map: 'inline', sources: ['worldbank', { name: 'UN Comtrade and World Bank (trade snapshot)', asOf: 'retrieved 2026-12-23' }],
    dotColor: 'blue', desc: 'Global trade profiles & World Bank data',
    render: (p) => <GlobalEconomyPanel onCountryClick={p.onCountryClick} panelState={p.panelState} onToggleLayer={p.onToggleLayer} />,
  },
  {
    id: 'owid', title: 'Global Trends', group: 'markets', section: 'macro', map: 'inline', sources: ['owid'],
    dotColor: 'amber', desc: 'Agriculture, violence & war, energy & environment, innovation & tech (Our World in Data)',
    render: (p) => <OwidPanel onCountryClick={p.onCountryClick} panelState={p.panelState} onToggleLayer={p.onToggleLayer} />,
  },
  {
    id: 'drivers', title: 'What drives growth', group: 'markets', section: 'drivers', map: 'none',
    sources: [{ name: 'Predictor backtest on World Bank WDI and FRED Brent (docs/predictor-backtest-results.md)', asOf: '2026-10-28' }],
    dotColor: 'green', desc: 'Which indicators improve a one-year-ahead GDP-growth forecast, tested out of sample: none of the seven candidates did',
    render: () => <DriversPanel />,
  },
  {
    id: 'exposure', title: 'Shock Exposure', group: 'markets', section: 'exposure', map: 'inline', sources: ['worldbank', { name: 'UN Comtrade and World Bank (trade snapshot)', asOf: 'retrieved 2026-12-23' }, { name: 'UN Comtrade (mineral imports)', asOf: 'retrieved 2026-12-30' }, { name: 'USGS Mineral Commodity Summaries 2026', asOf: 'retrieved 2026-12-30' }, { name: 'EIA World Oil Transit Chokepoints', asOf: '2024 flows' }],
    dotColor: 'orange', desc: 'Pick a shock (a buyer, a supplier, an oil chokepoint, one mineral) and trace which economies it reaches, step by step',
    render: (p) => <ExposurePanel panelState={p.panelState} onToggleLayer={p.onToggleLayer} />,
  },
  {
    id: 'disasterMarkets', title: 'Disasters & Markets', group: 'markets', section: 'exposure', map: ['disasters'],
    sources: ['gdacs', 'yahoo', { name: 'US-listed single-country funds (iShares, Global X, VanEck), names checked on Yahoo Finance', asOf: '2026-11-01' }],
    dotColor: 'orange', desc: 'After a major earthquake, storm, flood or eruption: did the affected country\'s stock market move unusually, and how often has that happened before?',
    render: () => <DisasterMarketsPanel />,
  },
  {
    id: 'tradePartnersByCountry', title: 'Trade Partners', group: 'markets', section: 'trade', map: ['tradeStats'], sources: [{ name: 'UN Comtrade and World Bank (trade snapshot)', asOf: 'retrieved 2026-12-23' }],
    dotColor: 'grn', desc: 'Top export/import partner countries — click to fly to',
    render: (p) => <TradePartnersByCountryPanel onGeoSearch={p.onCountryClick} onCountryClick={p.onCountryClick} />,
  },
  {
    id: 'tradeProductsByCountry', title: 'Trade Products', group: 'markets', section: 'trade', map: ['tradeStats'], sources: [{ name: 'UN Comtrade and World Bank (trade snapshot)', asOf: 'retrieved 2026-12-23' }],
    dotColor: 'blue', desc: 'Top exported/imported product categories by country',
    render: (p) => <TradeProductsByCountryPanel onCountryClick={p.onCountryClick} />,
  },
  {
    id: 'resources', title: 'Minerals & Mining', group: 'markets', section: 'resources', map: ['resources'], minHeight: 820, sources: ['bgs', 'worldbank', { name: 'USGS Mineral Commodity Summaries 2026', asOf: 'retrieved 2026-12-30' }],
    dotColor: 'amber', desc: 'Everything a country mines, in tonnes: output since 1970, reserves, capacity and export controls',
    render: (p) => <ResourcesPanel onCountryClick={p.onCountryClick} />,
  },
  {
    id: 'resourcesByCountry', title: 'Who Mines What', group: 'markets', section: 'resources', map: ['resources'], minHeight: 460, sources: ['bgs'],
    dotColor: 'amber', desc: 'Pick a mineral: every country that produces it, how much, and how that has changed',
    render: () => <MineralProducersPanel />,
  },
  // ── FORECASTS & ANALYSIS ──────────────────────────────────────────────────────
  {
    id: 'predictions', title: 'Predictions', group: 'analysis', section: 'forecasts', map: 'none', sources: ['worldbank', 'imfweo'], minHeight: 900,
    dotColor: 'green', desc: 'GDP growth, inflation and unemployment forecast from a country’s own history — AR model vs. a naive baseline, backtested out of sample (World Bank)',
    render: () => <PredictionsPanel />,
  },
  {
    id: 'nowcast', title: 'GDP Nowcast', group: 'analysis', section: 'forecasts', map: 'none', sources: ['eurostat', 'oecd'], minHeight: 760,
    dotColor: 'blue', desc: 'This quarter’s GDP growth for 40 economies before it is published, from industrial production — backtested against “same as last quarter” under a rule fixed in advance (Eurostat, OECD)',
    render: () => <NowcastPanel />,
  },
  {
    id: 'gasForecast', title: 'Gas Storage Forecast', group: 'analysis', section: 'explore', map: 'none', sources: ['eia'], minHeight: 700,
    dotColor: 'green', desc: 'Next week’s change in US natural-gas storage — a seasonal model vs. the 5-year norm and last week, backtested week by week in time order (EIA, free key)',
    render: () => <GasStorageForecastPanel />,
  },
  {
    id: 'inventories', title: 'Energy Inventories', group: 'analysis', section: 'explore', map: 'none', sources: ['eia'], minHeight: 900,
    dotColor: 'amber', desc: 'Weekly US crude, gasoline, distillate and natural-gas stocks against the same week in the previous five years (EIA, free key)',
    render: () => <InventoriesPanel />,
  },
  {
    id: 'analyst', title: 'Analyst chat', group: 'analysis', section: 'ai', map: 'none', sources: ['ai'],
    dotColor: 'blue', desc: 'AI-assisted situational assessment',
    // one shared analyst (AnalystWindowProvider in App) is moved into this slot, or into its pop-out window
    render: (p) => <AnalystSlot {...p} />,
  },
  {
    id: 'countryAnalytics', title: 'Country Analytics', group: 'analysis', section: 'explore', map: 'inline', sources: ['worldbank', 'owid'],
    dotColor: 'blue', desc: 'Compare any two country indicators (economy, population, military, society): trend, correlation, outliers and a map of the results (World Bank)',
    render: (p) => <CountryAnalyticsPanel panelState={p.panelState} onToggleLayer={p.onToggleLayer} onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'analytics', title: 'Hazard Analytics', group: 'analysis', section: 'explore', map: 'inline', sources: ['usgs', 'firms'],
    dotColor: 'blue', desc: 'Earthquake and wildfire data analysed in the browser: trends, magnitude law, heatmaps — plotted as 3D hexagons on the map',
    render: (p) => <AnalyticsPanel panelState={p.panelState} onToggleLayer={p.onToggleLayer} onGeoSearch={p.onGeoSearch} />,
  },
  // ── COUNTRY LOOKUP ────────────────────────────────────────────────────────────
  {
    id: 'countryLookup', title: 'Country Lookup', group: 'country', section: 'profile', map: 'none', sources: ['worldbank', 'ecb', 'eurostat', 'bis'],
    dotColor: 'blue', minHeight: 1400,
    desc: "One country's full World Bank record by category, ECB/Eurostat data for Europe, and an analysis of that economy's own history",
    render: () => <CountryLookupPanel />,
  },
  // ── SECURITY & DEFENSE ────────────────────────────────────────────────────────
  {
    id: 'airspace', title: 'Airspace', group: 'security', section: 'live', map: ['airspace'], sources: ['opensky', { name: 'Rough FIR boxes (hand-drawn); hourly traffic baselines measured from OpenSky by scripts/record.ts' }],
    dotColor: 'red', desc: 'Unusually low air traffic by region, against measured hourly baselines (not NOTAMs)',
    render: (p) => <AirspacePanel flights={p.flights} />,
  },
  {
    id: 'sanctions', title: 'Sanctions', group: 'security', section: 'pressure', map: ['sanctions'], sources: [{ name: 'OFAC SDN list, EU sanctions map, UN Security Council resolutions (curated)' }],
    dotColor: 'red', desc: 'OFAC EU UN UK sanctions registry',
    render: () => <SanctionsPanel />,
  },
  {
    id: 'drugs', title: 'Narcotics', group: 'security', section: 'pressure', map: 'none', sources: ['gdelt'],
    dotColor: 'red', desc: 'Trafficking routes & seizure data',
    render: () => <DrugTrafficPanel />,
  },
  {
    id: 'militaryPersonnel', title: 'Force Size', group: 'security', section: 'military', map: 'inline', sources: ['worldbank'],
    dotColor: 'red', desc: 'Armed forces personnel ranked by country (World Bank)',
    render: (p) => <MilitaryPersonnelPanel onCountryClick={p.onCountryClick} panelState={p.panelState} onToggleLayer={p.onToggleLayer} />,
  },
  {
    id: 'military', title: 'Installations', group: 'security', section: 'military', map: ['military'], sources: [{ name: 'Wikidata and Wikipedia (each site checked; list not exhaustive)', asOf: 'checked 2026-12-30' }],
    dotColor: 'blue', desc: 'Military bases & force posture',
    render: (p) => <MilitaryPanel onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'militaryInstallationsByCountry', title: 'Bases by Country', group: 'security', section: 'military', map: ['military'], sources: [{ name: 'Wikidata and Wikipedia (each site checked; list not exhaustive)', asOf: 'checked 2026-12-30' }],
    dotColor: 'blue', desc: 'Military bases by country — click to fly to',
    render: (p) => <MilitaryInstallationsByCountryPanel onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'nuclear', title: 'Nuclear', group: 'security', section: 'nuclear', map: ['nuclear'], sources: [{ name: 'IAEA PRIS, World Nuclear News, NRC (curated subset)' }, { name: 'Weapons sites: Wikidata and Wikipedia (each site checked)', asOf: 'checked 2026-12-30' }],
    dotColor: 'yellow', desc: 'Reactors & weapons storage sites',
    render: () => <NuclearPanel />,
  },
  {
    id: 'nuclearFacilitiesByCountry', title: 'Nuclear Sites by Country', group: 'security', section: 'nuclear', map: ['nuclear'], sources: [{ name: 'IAEA PRIS, World Nuclear News, NRC (curated subset)' }, { name: 'Weapons sites: Wikidata and Wikipedia (each site checked)', asOf: 'checked 2026-12-30' }],
    dotColor: 'yellow', desc: 'Reactors & weapons sites by country — click to fly to',
    render: (p) => <NuclearFacilitiesByCountryPanel onGeoSearch={p.onGeoSearch} />,
  },
  // ── INFRASTRUCTURE ────────────────────────────────────────────────────────────
  {
    id: 'disasters', title: 'Disaster Alerts', group: 'geo', section: 'live', map: ['disasters'], sources: ['gdacs'],
    dotColor: 'orange', desc: 'GDACS Orange/Red: quakes, cyclones, floods, volcanoes, drought',
    render: (p) => <DisasterAlertsPanel onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'outages', title: 'Connectivity', group: 'geo', section: 'live', map: ['outages'], sources: ['ioda', 'radar'],
    dotColor: 'yellow', desc: 'Internet disruption monitoring (IODA alerts, Cloudflare Radar verified outages)',
    render: (p) => <OutagesPanel onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'humanitarian', title: 'Humanitarian', group: 'geo', section: 'people', map: ['humanitarian'], sources: ['unhcr'],
    dotColor: 'blue', desc: 'UNHCR displacement & border status',
    render: (p) => <HumanitarianPanel crises={p.crises} flights={p.flights} onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'infraIndicators', title: 'Power Output', group: 'geo', section: 'capacity', map: 'inline', sources: ['owid'],
    dotColor: 'blue', desc: 'Countries ranked by electricity generated, with source mix (Ember via Our World in Data)',
    render: (p) => <InfraIndicatorsPanel onCountryClick={p.onCountryClick} panelState={p.panelState} onToggleLayer={p.onToggleLayer} />,
  },
  {
    id: 'infrastructureByCountry', title: 'Infrastructure Sites', group: 'geo', section: 'capacity', map: ['infrastructure'], sources: ['wri', { name: 'GRanD, EIA, IEA, Global Energy Monitor (curated major facilities)' }],
    dotColor: 'amber', desc: 'Dams, pipelines, LNG, power plants by country — click to fly to',
    render: (p) => <InfrastructureByCountryPanel onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'datacenters', title: 'Data Centers', group: 'geo', section: 'capacity', map: ['datacenters'], sources: ['osm'],
    dotColor: 'blue', desc: 'Data center facilities worldwide (OpenStreetMap) — click to fly to',
    render: (p) => <DataCentersPanel onGeoSearch={p.onGeoSearch} />,
  },
  {
    id: 'layers', title: 'Overlays', group: 'geo', section: 'map', map: 'none', sources: [],
    dotColor: 'blue', desc: 'Map layer configuration',
    render: (p) => <LayersPanel panelState={p.panelState} onToggleLayer={p.onToggleLayer} deepstateMode={p.deepstateMode} onDeepstateToggle={p.onDeepstateToggle} />,
  },
  // ── NEWS & MEDIA ──────────────────────────────────────────────────────────────
  {
    id: 'news', title: 'Signals', group: 'news', section: 'reporting', map: ['news'], sources: ['rss', 'gnews', 'gdelt', 'nyt'],
    dotColor: 'grn', desc: 'Aggregated open-source reporting',
    render: () => <NewsPanel />,
  },
  {
    id: 'brief', title: 'Briefing', group: 'news', section: 'reporting', map: 'none', sources: ['rss', 'gnews', 'gdelt', 'nyt'],
    dotColor: 'red', desc: 'Correlated intel for active query',
    render: (p) => <IntelBriefPanel query={p.searchQuery ?? ''} crises={p.crises} flights={p.flights} />,
  },
  {
    id: 'livefeed', title: 'Live Feed', group: 'news', section: 'video', map: 'none', sources: [{ name: "Broadcasters' own YouTube live streams (curated channel list)" }], minHeight: 640,
    dotColor: 'red', desc: 'Live news broadcasts — CNN, FOX, NBC, CBS, Euronews, DW, Sky News, France 24',
    render: () => <LiveFeedPanel />,
  },
]

/* ── Lookup helpers ────────────────────────────────────────────────────────── */

/** Map from panel ID to its definition */
export const PANEL_MAP = new Map(PANELS.map(p => [p.id, p]))

/**
 * Banners in the right-hand dock, per workspace, in display order. Each workspace reads top-down from the most
 * immediate or most aggregated view to the detail behind it; panels sit under the banner named by their `section`.
 */
export const GROUP_SECTIONS: Record<PanelGroup, PanelSection[]> = {
  overview: [
    { id: 'headline', title: 'Headline risk', desc: 'How tense the world looks right now: one composite score, then the countries driving it.' },
    { id: 'events', title: 'What is happening', desc: 'The live events behind those numbers: incidents by type and ICG\'s monthly conflict tracking.' },
    { id: 'yours', title: 'Your countries', desc: 'Countries you follow, with alerts on new events and rising trends.' },
  ],
  markets: [
    { id: 'live', title: 'Markets today', desc: 'The fastest-moving signal: index and asset prices from the live feed.' },
    { id: 'macro', title: 'Macro indicators', desc: 'Slower, structural data per country: World Bank economic profiles and long-run global trends.' },
    { id: 'drivers', title: 'What drives growth', desc: 'Which indicators help predict a country\'s next-year GDP growth, judged only on forecasts the model had not seen. Co-movement is not prediction, and this page keeps them apart.' },
    { id: 'exposure', title: 'How shocks spread', desc: 'Pick a shock and trace which economies it reaches through sourced trade links. Every step is labelled as reported data, a statistical estimate, or an assumption.' },
    { id: 'trade', title: 'Trade', desc: 'Who each country trades with, and what it exports and imports.' },
    { id: 'resources', title: 'Minerals & mining', desc: 'Output, reserves and capacity of every mineral, by country.' },
  ],
  analysis: [
    { id: 'forecasts', title: 'Forecasts', desc: 'Statistical projections computed in your browser and backtested out of sample. Evidence first: these numbers are measured, not generated.' },
    { id: 'ai', title: 'AI analyst', desc: 'A language model reasoning over the dashboard\'s live data. Inference, not evidence: in its latest benchmark run (30 Dec 2026, free model) it passed every check on 9 of 12 questions, and one passing answer still made an unsupported claim, so check the results it cites.' },
    { id: 'explore', title: 'Explore the data', desc: 'Open-ended analysis: compare any two country indicators, study earthquake and wildfire patterns, or follow the weekly EIA gas storage data and its forecast.' },
  ],
  country: [
    { id: 'profile', title: 'One country in depth', desc: 'A single country\'s full World Bank record by category, ECB/Eurostat data for Europe, and an analysis of its own history.' },
  ],
  security: [
    { id: 'live', title: 'Live alerts', desc: 'Unusually low air traffic against measured hourly baselines, updated continuously. Not NOTAMs.' },
    { id: 'pressure', title: 'Sanctions & illicit trade', desc: 'Economic pressure and criminal flows: sanctions registries and narcotics trafficking.' },
    { id: 'military', title: 'Military posture', desc: 'How large each armed force is, and where its installations are.' },
    { id: 'nuclear', title: 'Nuclear', desc: 'Reactors and weapons storage sites, worldwide and by country.' },
  ],
  geo: [
    { id: 'live', title: 'Live disruptions', desc: 'What is breaking right now: major natural disasters and internet outages.' },
    { id: 'people', title: 'Humanitarian impact', desc: 'Displacement and border status (UNHCR).' },
    { id: 'capacity', title: 'Energy & digital capacity', desc: 'Electricity generated per country, key infrastructure sites, and data centers.' },
    { id: 'map', title: 'Map layers', desc: 'Choose which of these datasets are drawn on the map.' },
  ],
  news: [
    { id: 'reporting', title: 'Reporting', desc: 'Aggregated open-source news, and a briefing filtered by your current search.' },
    { id: 'video', title: 'Live video', desc: 'Live news broadcasts.' },
  ],
}

const sectionRank = (p: PanelDef) => GROUP_SECTIONS[p.group].findIndex(s => s.id === p.section)

/** Get all panels for a group, ordered by section, then by registry order within a section */
export function panelsForGroup(group: PanelGroup): PanelDef[] {
  return PANELS.filter(p => p.group === group).sort((a, b) => sectionRank(a) - sectionRank(b))
}

/** The map layers a workspace's panels draw (their `map` lists), deduplicated, in registry order. */
export function layersForGroup(group: PanelGroup): (keyof PanelState)[] {
  return [...new Set(panelsForGroup(group).flatMap(p => Array.isArray(p.map) ? p.map : []))]
}

/**
 * All workspaces in display order, which is also the sidebar's order: the forecasts and the economy they rest on
 * first, then one country, then the context domains. `name` is the one name a workspace goes by everywhere (sidebar,
 * dock heading, panel library, search); `label` is the same name in capitals for headings.
 * `core` workspaces are what the app is for, the economic outlook; the sidebar tucks the rest away as background.
 */
const WORKSPACES: { id: PanelGroup; name: string; core?: true }[] = [
  { id: 'analysis', name: 'Forecasts & analysis', core: true },
  { id: 'markets',  name: 'Economy', core: true },
  { id: 'country',  name: 'Countries', core: true },
  { id: 'overview', name: 'Risk' },
  { id: 'security', name: 'Security & defence' },
  { id: 'geo',      name: 'Infrastructure & hazards' },
  { id: 'news',     name: 'News' },
]
export const GROUP_ORDER: { id: PanelGroup; name: string; label: string; core?: true }[] = WORKSPACES.map(w => ({ ...w, label: w.name.toUpperCase() }))
