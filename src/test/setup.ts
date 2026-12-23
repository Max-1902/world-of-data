import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// How long findBy*/waitFor keep looking. The default of 1 s is shorter than a slow lazy import on a busy machine, and a
// longer testTimeout does not extend it, so the Mac updater failed good commits.
configure({ asyncUtilTimeout: 8_000 })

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
