// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import type { EChartsOption } from 'echarts'

const calls: Array<{ option: EChartsOption; opts: Record<string, unknown> }> = []
vi.mock('./echartsRuntime', () => ({
  createChart: () => ({
    setOption: (option: EChartsOption, opts: Record<string, unknown>) => calls.push({ option, opts }),
    resize: () => {}, on: () => {}, off: () => {}, dispose: () => {},
  }),
}))

const { ChartCanvas, optionSignature } = await import('./ChartCanvas')

const build = (values: number[]): EChartsOption => ({
  series: [{ type: 'line', data: values }],
  tooltip: { formatter: (v: unknown) => String(v) },
})

describe('ChartCanvas', () => {
  it('does not rebuild the chart when a parent re-renders with an equal option', async () => {
    calls.length = 0
    const { rerender } = render(<ChartCanvas option={build([1, 2, 3])} height={100} ariaLabel="test" />)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].opts.notMerge).toBe(true)

    rerender(<ChartCanvas option={build([1, 2, 3])} height={100} ariaLabel="test" />)
    expect(calls).toHaveLength(2)
    // Same values: a merge without animation, not a teardown that replays the draw-in.
    expect(calls[1].opts.notMerge).toBeUndefined()
    expect(calls[1].option.animation).toBe(false)

    rerender(<ChartCanvas option={build([1, 2, 4])} height={100} ariaLabel="test" />)
    expect(calls).toHaveLength(3)
    expect(calls[2].opts.notMerge).toBe(true)
  })

  it('fingerprints by value, including formatter source', () => {
    expect(optionSignature(build([1, 2]))).toBe(optionSignature(build([1, 2])))
    expect(optionSignature(build([1, 2]))).not.toBe(optionSignature(build([2, 1])))
    expect(optionSignature({ tooltip: { formatter: () => 'a' } })).not.toBe(optionSignature({ tooltip: { formatter: () => 'b' } }))
  })
})
