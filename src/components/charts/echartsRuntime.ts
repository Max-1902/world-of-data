import { init, use } from 'echarts/core'
import type { EChartsType } from 'echarts/core'
import { LineChart, BarChart, ScatterChart, HeatmapChart } from 'echarts/charts'
import {
  AriaComponent, AxisPointerComponent, DataZoomComponent, GridComponent,
  MarkAreaComponent, MarkLineComponent, TooltipComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([
  LineChart, BarChart, ScatterChart, HeatmapChart,
  AriaComponent, AxisPointerComponent, DataZoomComponent, GridComponent,
  MarkAreaComponent, MarkLineComponent, TooltipComponent, CanvasRenderer,
])

export function createChart(element: HTMLDivElement, width: number, height: number): EChartsType {
  return init(element, undefined, { renderer: 'canvas', useDirtyRect: true, width, height })
}
