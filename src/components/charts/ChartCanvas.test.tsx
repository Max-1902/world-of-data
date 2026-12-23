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

const { ChartCanvas, optionShape, optionSignature } = await import('./ChartCanvas')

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
    // `animation` is left alone, so a transition queued in the same frame is not cancelled.
    expect(calls[1].option.animation).toBeUndefined()

    // New values, same shape (e.g. another country): merged with animation, so the line moves to its new place.
    rerender(<ChartCanvas option={build([1, 2, 4, 8])} height={100} ariaLabel="test" />)
    expect(calls).toHaveLength(3)
    expect(calls[2].opts.notMerge).toBeUndefined()
    expect(calls[2].option.animation).toBe(true)

    // A series added: rebuilt, so nothing from the old option lingers.
    rerender(<ChartCanvas option={{ ...build([1]), series: [{ type: 'line', data: [1] }, { type: 'line', data: [2] }] }} height={100} ariaLabel="test" />)
    expect(calls).toHaveLength(4)
    expect(calls[3].opts.notMerge).toBe(true)

    // A key dropped (here the tooltip): rebuilt too, since a merge would keep the old one.
    rerender(<ChartCanvas option={{ series: [{ type: 'line', data: [1] }, { type: 'line', data: [2] }] }} height={100} ariaLabel="test" />)
    expect(calls[4].opts.notMerge).toBe(true)
  })

  it('describes shape without values', () => {
    expect(optionShape(build([1, 2]))).toBe(optionShape(build([5, 6, 7])))
    expect(optionShape({ yAxis: { min: 1 } })).toBe(optionShape({ yAxis: { min: 9 } }))
    expect(optionShape({ yAxis: { min: 1 } })).not.toBe(optionShape({ yAxis: {} }))
    expect(optionShape({ yAxis: { min: 1 } })).toBe(optionShape({ yAxis: { min: 1, max: undefined } }))
    expect(optionShape({ series: [{ type: 'line' }] })).not.toBe(optionShape({ series: [{ type: 'line' }, { type: 'line' }] }))
  })

  it('fingerprints by value, including formatter source', () => {
    expect(optionSignature(build([1, 2]))).toBe(optionSignature(build([1, 2])))
    expect(optionSignature(build([1, 2]))).not.toBe(optionSignature(build([2, 1])))
    expect(optionSignature({ tooltip: { formatter: () => 'a' } })).not.toBe(optionSignature({ tooltip: { formatter: () => 'b' } }))
  })
})
