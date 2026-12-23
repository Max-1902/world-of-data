/**
 * Stands in for components/charts/echartsRuntime in every test (aliased in vitest.config.ts). jsdom has no canvas, so the
 * real engine crashes there, sometimes after the test that rendered it has finished. Tests assert on the options passed
 * to ChartCanvas, never on drawn pixels. An alias, not a vi.mock in setup.ts: that one did not reach every test file.
 */
export const createChart = () => ({ setOption: () => {}, resize: () => {}, on: () => {}, off: () => {}, dispose: () => {} })
