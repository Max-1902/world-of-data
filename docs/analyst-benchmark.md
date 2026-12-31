# AI Analyst benchmark

## Current status

Latest run: 2026-12-30, on the free default model. 9 of 12 questions passed every check, after the scoring was corrected; the same answers scored 6 of 12 before. See [the results](analyst-benchmark-results.md), including a passing answer with an unsupported claim and why the first run's 3 of 12 is not comparable.

## Run it

1. Put `OPENROUTER_KEY` in `.env` and start the app with `npm run dev`.
2. In another terminal, run:

   ```bash
   BENCH_OUT=docs/analyst-benchmark-results.md npm run bench:analyst
   ```

The runner uses the default free model and the local server at `http://localhost:3000`. To select a model or a smaller set of questions, set `BENCH_MODEL` or `BENCH_ONLY` (comma-separated question ids). Each answer may fetch live public data, so results can change as sources and model versions change.

To score a saved log again after changing the checks, without calling the model, set `BENCH_RESCORE=<file>.json` and `BENCH_DATE=<day of the run>`.

## How to read the scorecard

The twelve questions check for specific failure classes: whether an answer cites fetched results, uses time-aware data for change questions, keeps stated figures grounded in tool results, covers all requested countries, names the requested period, and had data for what was asked. A pass means those checks passed. It does not establish that the answer is correct, complete, or useful. Set `BENCH_LOG=<file>.json` to keep every request, result and answer, and review the answers directly, passing ones included, before changing prompts or models; run more than once before treating a pattern as stable.

The runner writes the model id and date with each scorecard. Keep past reports so changes can be compared over time. Do not treat results from different question sets as directly comparable.
