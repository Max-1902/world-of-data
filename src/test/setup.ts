import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

// jsdom has no canvas, so the real chart engine crashes there, sometimes after the test that rendered it has finished
// (seen as random CI failures). Tests assert on the options passed to ChartCanvas, never on drawn pixels.
vi.mock('../components/charts/echartsRuntime', () => ({
  createChart: () => ({ setOption: () => {}, resize: () => {}, on: () => {}, off: () => {}, dispose: () => {} }),
}))

// Hermetic by default: any test that forgets to mock `fetch` fails loudly instead of
// silently hitting a live API (flaky, slow, rate-limited, and against the free-tier-only rule).
// Tests opt in with mockFetch() from ./helpers, which replaces this stub.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    throw new Error(`Unmocked network call in test: ${String(input)}`)
  }))
})

// Unmount anything a component test rendered (no-op for the node-environment tests).
afterEach(() => cleanup())
