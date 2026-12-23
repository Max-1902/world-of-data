import { init, use } from 'echarts/core'
import type { EChartsType } from 'echarts/core'
import { LineChart, BarChart, ScatterChart, HeatmapChart } from 'echarts/charts'
import {
  AriaComponent, AxisPointerComponent, DataZoomComponent, GridComponent,
  MarkAreaComponent, MarkLineComponent, TooltipComponent, VisualMapContinuousComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([
  LineChart, BarChart, ScatterChart, HeatmapChart,
  AriaComponent, AxisPointerComponent, DataZoomComponent, GridComponent,
  MarkAreaComponent, MarkLineComponent, TooltipComponent, VisualMapContinuousComponent, CanvasRenderer,
])

// No useDirtyRect: it is experimental in ECharts and left half-painted labels after scrolling.
export function createChart(element: HTMLDivElement, width: number, height: number): EChartsType {
  return init(element, undefined, { renderer: 'canvas', width, height })
}
