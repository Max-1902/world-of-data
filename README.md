# World of Data

An economic outlook dashboard that answers three questions: where is an economy heading, how far can that forecast be trusted, and who gets hurt if something breaks? It covers GDP growth, inflation and unemployment for 217 economies, shows whichever forecast was more accurate when tested, and traces shocks through sourced trade links. Country pages, a map and an AI analyst use the same data. Risk, security, infrastructure and news are there as background; none of it feeds a forecast.

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![React](https://img.shields.io/badge/React-18-61dafb) ![Mapbox](https://img.shields.io/badge/Mapbox_GL-v3-000000) ![Vite](https://img.shields.io/badge/Vite-6-646cff)

**Try it:** [download the desktop app](https://github.com/Max-1902/world-of-data/releases/latest) for macOS, Windows or Linux (it asks for a free Mapbox token), or [run it from source](#run-it).

![Demo of Shock Exposure: a 10% fall in what China buys, traced to the economies that sell to it, then an oil shock and a cut in graphite supply](docs/screenshots/00-shock-exposure.gif)

*Who gets hurt if China buys less? The shock size is an assumption you set; the trade shares are reported data.*

![Outlook: where the world economy is heading, from the IMF's World Economic Outlook, with world, advanced and emerging growth since 2000](docs/screenshots/01-outlook.png)

Every number is computed in the browser from public data. Each one is labelled as **observed** (as the source reports it), **statistical** (estimated, with its uncertainty) or **assumption** (set by the user or a scenario), and carries its source and year.

## Forecasts

Statistical projections with the backtest that decides whether each is shown. Not AI output.

![Forecasts: Germany's real GDP growth since 2000 with the AR(2) forecast, the naive baseline, the IMF's projection and a 95% interval labelled with the coverage it achieved](docs/screenshots/02-forecast.png)

**GDP, inflation and unemployment for 217 economies.** The model for each series was picked by a rolling-origin backtest across every World Bank economy. AR(2) won for GDP growth: 8% below "no change" one year ahead on average, though in no single economy was the gain statistically significant after correcting for testing many countries, and the IMF still beats it in 142 of 185 economies. For inflation and unemployment no model tested beat "no change", so the app's own model for those is "no change". Intervals were calibrated on forecasts made before 2010, and the label states what they held since. Each card also backtests the model on the selected country and says when it doesn't win.

**Where the IMF leads.** For GDP growth and inflation the headline is the IMF's projection, not this app's model, because it was more accurate in a [test fixed in advance](docs/imf-combination-protocol.md). One year ahead its error was 38% lower for growth (lower in 167 of 182 economies) and 41% lower for inflation (122 of 132), on forecasts made from data to 2007–2024. For unemployment it failed the test, so "no change" stays. The app adds what the IMF doesn't publish: a range sized from past errors. For growth that range held 93.5% of outcomes one year ahead but only 86.3% three years ahead, and the label says so. The app's own model stays beside it and keeps being scored. [Results](docs/imf-combination-results.md).

| | |
|---|---|
| ![GDP nowcast: this quarter's real GDP growth for an EU economy from the months of industrial production already published](docs/screenshots/03-nowcast.png) | ![Gas storage forecast: next week's US natural-gas storage change against the model's earlier forecasts, with its 80% range and backtest verdict](docs/screenshots/04-gas-storage.png) |
| **GDP nowcast (40 economies)**: this quarter's growth before it is published, from industrial production (EU members from Eurostat, 13 others from the OECD). The rule was committed before any real data was scored. It is the headline only where it beat "same as last quarter" in both 2005–2014 and 2015 on (16 of 27 EU economies on the first run; 10 of the 13 others, with two months of production known). | **Gas storage, next week**: the five-year seasonal norm plus a share of last week's departure from it. Over 563 out-of-sample weeks (2016–2026, as of 30 Oct 2026) its average miss was 29.2 Bcf against 30.9 Bcf for the norm (Diebold–Mariano, p = 0.004), and its 80% range held 81.5% of outcomes. |

**Forecast memory.** The app records each forecast in the browser when its inputs change, says what changed since the last visit (new data, a model switch, a new IMF edition), and scores past forecasts once their outcome is published. Nothing is backfilled. The G20's forecasts are also recorded daily by a local job into a committed ledger (`public/data/forecast-ledger.json`, started 2026-12-23), whether or not anyone opens the app, and the browser's own record can be exported and merged on another device.

## Drivers and shocks

![Drivers: a backtest of six candidate indicators added to the GDP forecast, none of which improved it out of sample](docs/screenshots/05-drivers.png)

**What drives growth.** Six candidate indicators (inflation, private credit, current account, unemployment, real interest rate, world growth) were each added to AR(2) and scored on forecasts the model had not seen. The pass bar was fixed before any accuracy was computed. None of the six passed, and the page says so. Unemployment data starts too late for it to have been able to pass. Read the write-up, [I tested six growth indicators and none helped](docs/six-indicators-none-helped.md), or the [full results](docs/predictor-backtest-results.md).

![Shock exposure: a demand shock traced to the economies it reaches, each step labelled as observed data, a statistical estimate or an assumption](docs/screenshots/06-shock-exposure.png)

**How shocks spread.** Pick a shock ("China buys less", "supply from Russia is cut", "Hormuz closes") and see which economies it reaches, through which link, and how much as a share of their GDP. Each step is shown with its source and year. Shares outside a country's reported top partners become ranges, never guesses. With an assumed shock size, the implied change in GDP growth is added as a statistical step, with its interval. Results are first-order: goods only, no rerouting.

![Disasters and markets: recent GDACS Orange and Red alerts with how each affected country's stock-market fund moved against the world market, and the base rate for the same kind of alert since 2009](docs/screenshots/11-disasters-markets.png)

**Disasters and markets.** For each recent GDACS Orange or Red alert, how the affected country's US-listed stock-market fund moved against the world market (ACWI), compared with its own ordinary weeks. Below it, every past alert of the same kind since 2009, measured the same way, with how many unusual moves chance alone would give. The event study runs in the browser, and every step is labelled as observed, statistical or an assumption.

## Countries, map and comparisons

| | |
|---|---|
| ![Country page for Germany: World Bank figures with their year, the IMF's projections and the forecast, with tabs for trade, risk, infrastructure and news](docs/screenshots/07-country-page.png) | ![Map with every country coloured by one indicator, its legend, coverage and reporting year](docs/screenshots/08-map.png) |
| **Country pages**: the economy first (World Bank figures with year and freshness, IMF projections, the forecast), then trade exposure, risk and security, infrastructure, live activity and news. | **The map** colours countries by any of 50 indicators (World Bank, Our World in Data, Ember), either by value or by distance from the trend. It shows coverage and fades stale values. Overlays add conflict events, disasters, outages, energy infrastructure, trade routes and chokepoints. |

![Co-movement: a Spearman rank correlation matrix of twelve country indicators, each cell printed with its value](docs/screenshots/09-comovement.png)

**What moves together**: Spearman rank correlations across countries for twelve indicators, with a scatter, trend line and outliers for any pair you click. This is association between countries at one point in time. It is not evidence that one indicator predicts another; the Drivers page tests that.

## AI analyst

![The AI analyst answering a question with the data it requested, each result cited by id and its chart drawn from that result](docs/screenshots/10-ai-analyst.png)

The analyst answers by requesting the dashboard's own data, not from memory. It writes a request such as `[DATA:series|Germany,France|GDP growth]`. The browser runs it against the same services the panels use and returns the result with an id (R1, R2, …) for the model to cite, for up to four rounds. Forecasts, statistics and charts are computed locally. The model writes `[CHART:R2]` and the panel draws that result's data, so it cannot supply a plotted value. Every answer shows its investigation trail: each query, its source and the exact text the model received.

It runs on any OpenRouter model, and the default is a free one. A rule-based Watchlist sits beside the chat and flags countries whose conflict activity is unusually high for them, without a prompt.

**Benchmark status:** in its latest live run (2026-12-30, one run on the free default model) the analyst passed every check on 9 of 12 questions. The scoring was corrected after that run; the same answers scored 6 before. The [results](docs/analyst-benchmark-results.md) cover the failures and also a passing answer that makes an unsupported claim. Treat its answers as a starting point and check the cited data. The checks ([`src/services/analystBench.ts`](src/services/analystBench.ts)) look for known failure classes; they are not a measure of truth or overall accuracy.

## How it works

```mermaid
flowchart LR
  UI["Browser: panels, map, forecasts, backtests, statistics"]
  AG["Analyst loop, in the browser"]
  FREE["Keyless sources: World Bank, IMF, Eurostat, Our World in Data, USGS, GDACS, ..."]
  PX["/api functions: server-side keys, CORS"]
  KEYED["Finnhub, EIA, NYT, ACLED, OpenSky, FIRMS, Cloudflare Radar, RSS"]
  LLM["OpenRouter: language model"]
  UI -->|"direct, no key"| FREE
  UI --> PX --> KEYED
  AG -->|"tools: the same fetches the panels use"| UI
  AG -->|"/api/openrouter"| LLM
```

There is no database and no application server. State lives in the browser. A few small functions in `api/` keep API keys off the client and add CORS headers where a source has none. Every data source is free. Where a key is needed, it is on the provider's free tier.

Curated datasets (energy sites, sanctions, …) are entered by hand from named sources. Each of the 252 military sites is checked against, and links to, a public record; 55 of the previous 307 were removed as closed, duplicated or unconfirmed. [`DATA_PROVENANCE.md`](DATA_PROVENANCE.md) lists each source and what has been re-verified. Architecture and conventions are in [`ARCHITECTURE.md`](ARCHITECTURE.md).

## Run it

**Desktop app.** Get the installer from the [latest release](https://github.com/Max-1902/world-of-data/releases/latest). The builds are not signed with a paid certificate, so the first launch needs one extra step: on macOS, System Settings → Privacy & Security → **Open Anyway**; on Windows, **More info → Run anyway**. The app then asks for your keys. Only a free Mapbox token is required. Details are in [`desktop/README.md`](desktop/README.md).

**From source.**

```bash
npm install
cp .env.example .env   # only VITE_MAPBOX_TOKEN is required; every other key is optional
npm run dev            # Vite plus the /api functions, on http://localhost:3000
npm test               # about 2,000 tests, fully offline
npm run typecheck
```

The test suite is hermetic: any network call a test doesn't mock fails, so it runs offline and in CI with no keys.

Stack: Vite, React 18, TypeScript (strict), Mapbox GL v3, plain SVG charts.
