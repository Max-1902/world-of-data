/**
 * Runs the AI Analyst benchmark (src/services/analystBench.ts) against a real model and writes a markdown report.
 *
 * This makes model calls through the app's own /api/openrouter proxy, and the analyst's tools fetch live data, so it
 * is run on purpose and never by `npm test`. The model defaults to the free DEFAULT_MODEL; naming a paid model bills
 * the OpenRouter key in .env (and the proxy refuses it unless OPENROUTER_ALLOWED_MODELS allows it).
 *
 *   npm run dev                                           # another terminal: serves /api/*
 *   BENCH_OUT=docs/analyst-benchmark-results.md npm run bench:analyst
 *
 * Optional: BENCH_MODEL=<openrouter id>, BENCH_ONLY=<question-id,question-id>, BENCH_BASE=<dev server URL>,
 * BENCH_LOG=<json file> to keep every run (requests, results, answer, answering model) for reading the failures.
 * BENCH_RESCORE=<a saved BENCH_LOG file> scores those answers again with the current checks: no model call, no server,
 * nothing fetched. The report keeps the date in BENCH_DATE (the day the answers were given).
 * It runs under Vitest only to get Vite's `import.meta.env`, which the services read.
 *
 * The browser-only inputs are empty here: no crisis or flight data and both layers off, so questions about those are
 * "not measured" (the benchmark's questions use the country, market and series tools).
 */
import fs from 'node:fs'
import { it } from 'vitest'
import { runAgent } from '../src/services/aiAgent'
import { analystSystemPrompt } from '../src/services/analystTiers'
import { buildDashboardContext, DEFAULT_MODEL, type DSMessage } from '../src/services/openrouter'
import { BENCH_QUESTIONS, renderReport, scoreRun, type BenchRun, type BenchScore } from '../src/services/analystBench'

const OUT = process.env.BENCH_OUT
const LOG = process.env.BENCH_LOG
const MODEL = process.env.BENCH_MODEL || DEFAULT_MODEL
const ONLY = (process.env.BENCH_ONLY ?? '').split(',').map(s => s.trim()).filter(Boolean)
// The services call relative URLs (/api/...), which a browser resolves against the page; here, against the dev server.
const BASE = process.env.BENCH_BASE ?? 'http://localhost:3000'

it('runs the analyst benchmark', async () => {
  if (!OUT) throw new Error('set BENCH_OUT to the markdown file to write, e.g. BENCH_OUT=docs/analyst-benchmark-results.md')
  const questions = ONLY.length ? BENCH_QUESTIONS.filter(q => ONLY.includes(q.id)) : BENCH_QUESTIONS
  if (!questions.length) throw new Error(`no benchmark question matches ${ONLY.join(', ')}`)

  if (process.env.BENCH_RESCORE) {
    if (!process.env.BENCH_DATE) throw new Error('set BENCH_DATE to the day the saved answers were given')
    const saved = JSON.parse(fs.readFileSync(process.env.BENCH_RESCORE, 'utf8')) as (BenchRun & { id: string; answeredBy?: string })[]
    const scores = saved.map(r => {
      const q = BENCH_QUESTIONS.find(x => x.id === r.id)
      if (!q) throw new Error(`the saved run has an unknown question: ${r.id}`)
      return scoreRun(q, r)
    })
    fs.writeFileSync(OUT, renderReport(scores, { model: [...new Set(saved.map(r => r.answeredBy ?? MODEL))].join(', '), date: process.env.BENCH_DATE }))
    return
  }

  const realFetch = globalThis.fetch
  globalThis.fetch = ((input, init) => realFetch(typeof input === 'string' && input.startsWith('/') ? BASE + input : input, init)) as typeof fetch

  const ctx = { crises: [], flights: [], trajectories: [], flightsLayer: false, crisesLayer: false }
  // the same instructions and limits the app uses for this model's tier (free or paid)
  const { prompt, profile } = analystSystemPrompt(buildDashboardContext([], [], [], '', '', '', { flightsLayer: false, crisesLayer: false }), MODEL)
  const system: DSMessage = { role: 'system', content: prompt }

  const scores: BenchScore[] = []
  const runs: unknown[] = []
  for (const q of questions) {
    process.stderr.write(`${q.id} … `)
    try {
      const run = await runAgent({ messages: [system, { role: 'user', content: q.question }], model: MODEL, ctx, maxRounds: profile.rounds, perRound: profile.perRound })
      const score = scoreRun(q, run)
      runs.push({ id: q.id, question: q.question, ...run, checks: score.checks })
      scores.push(score)
      process.stderr.write(score.passed ? 'ok\n' : `failed: ${score.checks.filter(c => !c.pass).map(c => c.id).join(', ')}\n`)
    } catch (e) {
      process.stderr.write(`error: ${e instanceof Error ? e.message : e}\n`)
    }
  }
  if (scores.length < questions.length) process.stderr.write(`${questions.length - scores.length} question(s) errored and are missing from the report.\n`)
  if (LOG) fs.writeFileSync(LOG, JSON.stringify(runs, null, 2))
  fs.writeFileSync(OUT, renderReport(scores, { model: MODEL, date: new Date().toISOString().slice(0, 10) }))
  process.stderr.write(`wrote ${OUT}\n`)
})
