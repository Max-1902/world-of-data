# AI Analyst benchmark

## Current status

No live model run has been recorded yet. A run needs an OpenRouter API key available to the local `/api/openrouter` proxy. The workspace used for this report does not have `OPENROUTER_API_KEY` configured, so there are no scores to publish.

## Run it

1. Put `OPENROUTER_API_KEY` in `.env` and start the app with `npm run dev`.
2. In another terminal, run:

   ```bash
   BENCH_OUT=docs/analyst-benchmark-results.md npm run bench:analyst
   ```

The runner uses the default free model and the local server at `http://localhost:3000`. To select a model or a smaller set of questions, set `BENCH_MODEL` or `BENCH_ONLY` (comma-separated question ids). Each answer may fetch live public data, so results can change as sources and model versions change.

## How to read the scorecard

The twelve questions check for specific failure classes: whether an answer cites fetched results, uses time-aware data for change questions, keeps stated figures grounded in tool results, covers all requested countries, and names the requested period. A pass means those checks passed. It does not establish that the answer is correct, complete, or useful. Review failed answers directly before changing prompts or models; run more than once before treating a pattern as stable.

The runner writes the model id and date with each scorecard. Keep past reports so changes can be compared over time. Do not treat results from different question sets as directly comparable.
