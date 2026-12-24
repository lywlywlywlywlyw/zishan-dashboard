import * as echarts from 'echarts/core'
import {
  BarChart,
  EffectScatterChart,
  FunnelChart,
  GaugeChart,
  HeatmapChart,
  LineChart,
  LinesChart,
  MapChart,
  PieChart,
  RadarChart,
  ScatterChart,
} from 'echarts/charts'
import {
  AriaComponent,
  DataZoomComponent,
  GeoComponent,
  GridComponent,
  LegendComponent,
  RadarComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'

/*
 * 按需注册（echarts/core + use）：名称与模块成对声明。业务工程删减未用工厂时同步删减对应的行以减小产物体积
 * （全套注册时图表分包约 757 KB）。src/test/charts.test.ts 用这两份名称表对照全部工厂输出——
 * 漏删在单测里就会报出，而不是上线后图表空白（Unknown series / component）。
 */
const charts = [
  ['bar', BarChart],
  ['effectScatter', EffectScatterChart],
  ['funnel', FunnelChart],
  ['gauge', GaugeChart],
  ['heatmap', HeatmapChart],
  ['line', LineChart],
  ['lines', LinesChart],
  ['map', MapChart],
  ['pie', PieChart],
  ['radar', RadarChart],
  ['scatter', ScatterChart],
] as const
const components = [
  ['aria', AriaComponent],
  ['dataZoom', DataZoomComponent],
  ['geo', GeoComponent],
  ['grid', GridComponent],
  ['legend', LegendComponent],
  ['radar', RadarComponent],
  ['tooltip', TooltipComponent],
  ['visualMap', VisualMapComponent],
] as const

export const registeredCharts: readonly string[] = charts.map(([type]) => type)
export const registeredComponents: readonly string[] = components.map(([type]) => type)

echarts.use([...charts, ...components].map(([, module]) => module).concat(SVGRenderer))
export { echarts }
export type { EChartsOption } from 'echarts'
