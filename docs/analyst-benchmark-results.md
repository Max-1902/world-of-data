# AI Analyst benchmark — 2026-12-30

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`. 12 questions, one run each. The checks detect specific failure classes (see `src/services/analystBench.ts`); passing them does not mean an answer is correct, and with this few runs the counts below are a place to look, not an accuracy figure.

| Category | Questions | Passed every check |
|---|---|---|
| rate | 4 | 3 |
| period | 3 | 3 |
| cross-country | 3 | 2 |
| level | 2 | 1 |

## Failed checks

- `rate-crude-stocks` — uses time-aware data for a change question: asked about change, but only snapshot data was fetched (news, markets)
- `cross-debt` — had the data to answer: every fetched result says "no data" for France, Italy, so the question was not answered
- `level-top-inflation` — cites fetched evidence: the answer cites no result id
- `level-top-inflation` — figures appear in fetched results: not in any fetched result and not labelled [background] or [inference]: 90

## Tool requests that failed

- `cross-debt`: 2

## Reading the results

9 of 12 questions passed every check. That is not "9 of 12 answers are right". Reading all twelve answers against the fetched data found:

- **A pass that should not reassure.** `cross-hormuz` says most of Japan's energy imports pass through the Strait of Hormuz. Nothing it fetched shows that. The checks look at figures, not at claims made in words.
- **Smaller unsupported wording in answers that passed.** `rate-de-growth` calls the 2025 figure "projected" and `rate-es-unemployment` says 2024 was "approaching historic lows"; the data says neither. `rate-infl-vs-growth` sets South Sudan's 2024 inflation beside a growth figure from 2015 (it states the year).
- **`rate-crude-stocks` had no stock data.** It answered "building" from two news headlines and never requested the weekly inventories. They would not have loaded: the US EIA was refusing the app's requests (HTTP 403).
- **`cross-debt` was not answered.** The World Bank series is empty for France and Italy. The answer said so, which is the right reply, but there is no ranking.
- **`level-top-inflation` names no result id**, and calls South Sudan's 91.4% part of a "triple-digit group". The flagged 90 comes from "above 90%", which is true of the data.

## How this score was made

The scoring was corrected after these answers were given, and the saved answers were scored again without asking the model anew. Before the corrections the same answers scored 6 of 12.

- Two kinds of minus sign were read as different numbers, and "down 3.06%" did not match −3.06. Three questions had figures wrongly flagged this way.
- A correct subtraction was flagged when its two figures stood on different lines (two questions).
- A question whose data came back empty for a country counted as passed. It now fails (one question, `cross-debt`).

The corrections were made after reading these answers, so they fit this run better than they may fit the next.

## Earlier run

The first run, earlier the same day, passed 3 of 12. Its answers were not saved, so it cannot be scored again with the corrected checks. Between the runs the data tool also learned to accept ordinary indicator names and official World Bank titles, which it had refused. Scoring, tool and chance all differ, so 3 and 9 do not measure an improvement.
