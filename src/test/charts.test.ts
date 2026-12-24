import { describe, expect, it } from 'vitest'
import { registeredCharts, registeredComponents } from '@/lib/charts'
import { resolveChartTheme } from '@/lib/chart-theme'
import {
  buildFunnelOption,
  buildGaugeOption,
  buildGeoOption,
  buildHeatmapOption,
  buildMapLinesSeries,
  buildMapScatterSeries,
  buildRadarOption,
  buildRankOption,
  buildScatterOption,
  buildShareOption,
  buildStackedBarOption,
  buildTrendOption,
} from '@/lib/options'

const theme = resolveChartTheme()

/** option 顶层键 → 提供它的注册组件（xAxis / yAxis 由 grid 提供） */
const componentOf: Record<string, string> = {
  xAxis: 'grid',
  yAxis: 'grid',
  grid: 'grid',
  tooltip: 'tooltip',
  legend: 'legend',
  dataZoom: 'dataZoom',
  radar: 'radar',
  visualMap: 'visualMap',
  geo: 'geo',
}
/** 不经工厂、由组件直接渲染的系列类型：RegionMap 的填色地图 */
const componentSeries = ['map']

const point = { name: '枢纽', coord: [116.4, 39.9] as [number, number], value: 30 }
const flow = { from: [116.4, 39.9] as [number, number], to: [121.4, 31.2] as [number, number] }

const options: [string, Record<string, unknown>][] = [
  ['buildTrendOption', buildTrendOption(theme, ['周一'], [{ name: '营收', values: [42] }])],
  ['buildRankOption', buildRankOption(theme, [{ name: '线上', value: 91 }], '单量')],
  ['buildShareOption', buildShareOption(theme, [{ name: '企业服务', value: 38 }])],
  ['buildStackedBarOption', buildStackedBarOption(theme, ['周一'], [{ name: '咨询', values: [12] }])],
  ['buildScatterOption', buildScatterOption(theme, [{ x: 1, y: 2, size: 3 }], { xAxis: '频次', yAxis: '客单' })],
  ['buildRadarOption', buildRadarOption(theme, [{ name: '忠诚度', max: 100 }], [{ name: '高价值', values: [80] }])],
  ['buildFunnelOption', buildFunnelOption(theme, [{ name: '访问', value: 100 }])],
  ['buildGaugeOption', buildGaugeOption(theme, { name: 'CPU', value: 72 })],
  ['buildHeatmapOption', buildHeatmapOption(theme, ['00:00'], ['周一'], [{ x: 0, y: 0, value: 3 }])],
  ['地图叠加（geo + 打点 + 飞线）', { geo: buildGeoOption(theme, 'demo'), series: [buildMapScatterSeries(theme, [point]), buildMapLinesSeries(theme, [flow])] }],
]

const seriesOf = (option: Record<string, unknown>) => {
  const series: unknown = option.series ?? []
  return (Array.isArray(series) ? series : [series]) as { type: string }[]
}

describe('按需注册完整性', () => {
  it('全部工厂输出只使用已注册的图表类型与组件', () => {
    const missing: string[] = []
    for (const [name, option] of options) {
      for (const { type } of seriesOf(option)) if (!registeredCharts.includes(type)) missing.push(`${name}: 图表 ${type}`)
      for (const key of Object.keys(option)) {
        const component = componentOf[key]
        if (component && !registeredComponents.includes(component)) missing.push(`${name}: 组件 ${component}（${key}）`)
      }
    }
    expect(missing).toEqual([])
  })
  it('已注册的图表类型都有使用方（删减工厂时须同步删减注册项）', () => {
    const used = new Set([...options.flatMap(([, option]) => seriesOf(option).map(series => series.type)), ...componentSeries])
    expect(registeredCharts.filter(type => !used.has(type))).toEqual([])
  })
})
