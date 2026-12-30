# AI Analyst benchmark — 2026-12-30

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`. 12 questions, one run each. The checks detect specific failure classes (see `src/services/analystBench.ts`); passing them does not mean an answer is correct, and with this few runs the counts below are a place to look, not an accuracy figure.

| Category | Questions | Passed every check |
|---|---|---|
| rate | 4 | 1 |
| period | 3 | 1 |
| cross-country | 3 | 0 |
| level | 2 | 1 |

## Failed checks

- `rate-infl-vs-growth` — uses time-aware data for a change question: asked about change, but only snapshot data was fetched (rank)
- `rate-infl-vs-growth` — figures appear in fetched results: not in any fetched result and not labelled [background] or [inference]: 43.2, 2.7, 31.3, 1.6, 21.1, 10.8, 102.2, 104
- `rate-es-unemployment` — uses time-aware data for a change question: asked about change, but only snapshot data was fetched (nothing)
- `rate-es-unemployment` — covers every country asked about: no fetched result mentions Spain
- `rate-crude-stocks` — uses time-aware data for a change question: asked about change, but only snapshot data was fetched (news)
- `period-jp-inflation` — figures appear in fetched results: not in any fetched result and not labelled [background] or [inference]: 0.8, 4.0
- `period-br-growth` — figures appear in fetched results: not in any fetched result and not labelled [background] or [inference]: 8.1
- `cross-hormuz` — figures appear in fetched results: not in any fetched result and not labelled [background] or [inference]: 100
- `cross-visegrad-growth` — cites fetched evidence: the answer cites no result id
- `cross-visegrad-growth` — uses time-aware data for a change question: asked about change, but only snapshot data was fetched (nothing)
- `cross-visegrad-growth` — covers every country asked about: no fetched result mentions Poland, Czechia, Hungary
- `cross-debt` — covers every country asked about: no fetched result mentions France, Italy, Spain
- `level-de-china-exports` — cites fetched evidence: the answer cites no result id

## Tool requests that failed

- `rate-es-unemployment`: 2
- `period-jp-inflation`: 2
- `cross-visegrad-growth`: 1
- `cross-debt`: 2

## Reading the failures

3 of 12 questions passed every check. The first run did not save its answers, so the four questions with failed tool requests were run again the same day with a log. All four failed at least one check again. The log shows several separate causes; the score above is the first run and was not changed.

- **The data tool rejects ordinary indicator names.** The model asked for `Unemployment rate`, `Inflation, consumer prices (annual %)` and `Central government debt, total (% of GDP)`, and each was refused as an unknown indicator. It recovered for Spain and Japan by trying another name. For the debt ranking it ran out of data rounds and said it could not answer.
- **The grounding check counts correct arithmetic as unsupported.** Japan's inflation went from 2.5% to 3.3%, and the answer's "0.8 percentage points" was flagged because no fetched result contains 0.8. The check cannot tell a derived figure from an invented one, so a flagged number needs reading, not assuming.
- **The model does not always cite.** In the re-run, the Visegrád answer used fetched data but tagged it `[dashboard]` instead of naming the result id.
- **It does not always ask for the right data.** For the change in US crude stocks it fetched only news. (The US EIA was refusing requests, HTTP 403, from this machine that day, so the stock figures would not have loaded either.)
