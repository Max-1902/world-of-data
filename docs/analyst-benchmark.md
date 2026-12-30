# AI Analyst benchmark

## Current status

First live run: 2026-12-30, on the free default model. 3 of 12 questions passed every check. See [the results](analyst-benchmark-results.md), including which failures come from the model, the data tool and the checks themselves.

Changed since that run, and not yet measured by a new one: the data tool now accepts the indicator names it had refused and the World Bank's official titles, refuses a name it only partly matches instead of returning a different series ("GDP" had returned GDP growth), and names similar entries when it refuses; and the number check no longer flags the difference between two fetched figures on the same line. The last change alters the scoring, so a new score is not directly comparable with 3 of 12.

## Run it

1. Put `OPENROUTER_KEY` in `.env` and start the app with `npm run dev`.
2. In another terminal, run:

   ```bash
   BENCH_OUT=docs/analyst-benchmark-results.md npm run bench:analyst
   ```

The runner uses the default free model and the local server at `http://localhost:3000`. To select a model or a smaller set of questions, set `BENCH_MODEL` or `BENCH_ONLY` (comma-separated question ids). Each answer may fetch live public data, so results can change as sources and model versions change.

## How to read the scorecard

The twelve questions check for specific failure classes: whether an answer cites fetched results, uses time-aware data for change questions, keeps stated figures grounded in tool results, covers all requested countries, and names the requested period. A pass means those checks passed. It does not establish that the answer is correct, complete, or useful. Set `BENCH_LOG=<file>.json` to keep every request, result and answer, and review failed answers directly before changing prompts or models; run more than once before treating a pattern as stable.

The runner writes the model id and date with each scorecard. Keep past reports so changes can be compared over time. Do not treat results from different question sets as directly comparable.
