import { useEffect, useMemo, useState } from 'react'
import { ChefHat, Clock, Flame, UtensilsCrossed, Users } from 'lucide-react'
import { useChartTheme } from '@/hooks/use-chart-theme'
import { Badge } from '@/components/ui/badge'
import { Chart } from '@/components/chart'
import { KpiCard, type KpiTone } from '@/components/kpi-card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { ScreenFrame } from '@/components/big-screen/screen-frame'
import { Panel } from '@/components/big-screen/panel'
import { RegionMap } from '@/components/region-map'
import {
  buildHeatmapOption,
  buildRankOption,
  buildShareOption,
  buildStackedBarOption,
  buildTrendOption,
} from '@/lib/options'
import {
  LOAD_DAY_LABELS,
  LOAD_HOUR_LABELS,
  dataSourceLabel,
  queryEngineStack,
  queryIngredientRank,
  queryKpis,
  queryLoad,
  queryPreferenceRank,
  queryRegionRows,
  querySceneMix,
  querySparkline,
  queryTrend,
  type Filters,
  type Period,
  type RegionRow,
  type Scene,
} from '@/data/source'

// KPI 图标与指标一一对应：生成菜谱 / LLM 接管率 / 活跃用户 / 平均生成时长
const KPI_ICONS = [<UtensilsCrossed key="gen" />, <Flame key="llm" />, <Users key="users" />, <Clock key="time" />]

const PERIOD_TEXT: Record<Period, string> = { day: '今日', week: '本周', month: '本月' }
const PERIOD_LABEL_TEXT: Record<Period, string> = { day: '较昨日', week: '较上周', month: '较上月' }
const SCENE_TEXT: Record<Scene, string> = { all: '全部场景', home: '家常厨房', health: '健身健康' }

/** 大屏时钟：数据时间与口径在大屏上可见（scenarios.md 指挥大屏数据契约） */
function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return now.toLocaleString('zh-CN', { hour12: false })
}

export default function App() {
  const chartTheme = useChartTheme('dark')
  const clock = useClock()
  const [period, setPeriod] = useState<Period>('week')
  const [scene, setScene] = useState<Scene>('all')
  const filters: Filters = useMemo(() => ({ period, scene }), [period, scene])

  // 数据层是唯一数据出口：筛选变化只改 filters，所有图表/表格从 source.ts 取同一口径
  const kpis = queryKpis(filters)
  const sparkline = querySparkline(filters)
  const trend = queryTrend(filters)
  const preferenceRank = queryPreferenceRank(filters)
  const sceneMix = querySceneMix(filters)
  const ingredientRank = queryIngredientRank(filters)
  const engineStack = queryEngineStack(filters)
  const load = queryLoad(filters)
  const regionRows = queryRegionRows(filters)

  const trendOption = useMemo(() => buildTrendOption(chartTheme, trend.labels, trend.series, { slider: false }), [chartTheme, trend])
  const preferenceOption = useMemo(() => buildRankOption(chartTheme, preferenceRank, '选择次数'), [chartTheme, preferenceRank])
  const mixOption = useMemo(() => buildShareOption(chartTheme, sceneMix, { narrow: true }), [chartTheme, sceneMix])
  const engineOption = useMemo(() => buildStackedBarOption(chartTheme, engineStack.labels, engineStack.series), [chartTheme, engineStack])
  const loadOption = useMemo(() => buildHeatmapOption(chartTheme, LOAD_HOUR_LABELS, LOAD_DAY_LABELS, load), [chartTheme, load])
  const ingredientOption = useMemo(() => buildRankOption(chartTheme, ingredientRank, '点选次数'), [chartTheme, ingredientRank])

  const peak = load.reduce((best, cell) => (cell.value > best.value ? cell : best), load[0])
  const llmRate = Number(kpis[1].value.replace('%', ''))
  // 平均生成时长下降为好：tone 显式声明，不依赖涨跌默认映射
  const kpiTone: (index: number) => KpiTone | undefined = index => (index === 3 ? 'good' : undefined)

  const regionColumns: DataTableColumn<RegionRow>[] = [
    { key: 'name', header: '片区', cell: row => <span className="font-medium">{row.name}</span> },
    { key: 'orders', header: '生成量', numeric: true, sortValue: row => row.orders, cell: row => row.orders.toLocaleString('zh-CN') },
    {
      key: 'change',
      header: PERIOD_LABEL_TEXT[period],
      numeric: true,
      sortValue: row => Number(row.change),
      cell: row => <span className={row.change.startsWith('-') ? 'text-destructive' : 'text-success'}>{row.change}</span>,
    },
    { key: 'status', header: '状态', cell: row => <Badge variant={row.status === '关注' ? 'destructive' : 'secondary'}>{row.status}</Badge> },
  ]

  return <ScreenFrame title="智膳 AI 运营数据大屏" className="gap-3 p-5">
    {/* 顶部标题栏：标题 + 时钟 + 筛选 + 演示数据徽章 */}
    <header className="flex items-center justify-between gap-6 border-b border-primary/40 pb-2">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary shadow-[0_0_24px_hsl(var(--primary)/0.3)]">
          <ChefHat className="size-6" />
        </span>
        <div>
          <h1 className="text-xl font-bold tracking-wide">智膳 AI · 运营数据大屏</h1>
          <p className="text-xs text-muted-foreground">菜谱生成服务运行态势 · {dataSourceLabel} · 仅用于界面演示</p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>统计周期</span>
          <Select value={period} onValueChange={value => setPeriod(value as Period)}>
            <SelectTrigger className="w-24" aria-label="统计周期"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(PERIOD_TEXT) as Period[]).map(key => <SelectItem key={key} value={key}>{PERIOD_TEXT[key]}</SelectItem>)}
            </SelectContent>
          </Select>
          <span>场景</span>
          <Select value={scene} onValueChange={value => setScene(value as Scene)}>
            <SelectTrigger className="w-28" aria-label="业务场景"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(SCENE_TEXT) as Scene[]).map(key => <SelectItem key={key} value={key}>{SCENE_TEXT[key]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Badge variant="secondary">{dataSourceLabel}</Badge>
        <time className="tabular-nums text-lg text-primary" aria-label="当前时间">{clock}</time>
      </div>
    </header>

    {/* KPI 条：≤ 6，每张卡一个结论 */}
    <section aria-label="核心指标" className="grid grid-cols-4 gap-4">
      {kpis.map((kpi, index) => (
        <KpiCard
          key={kpi.label}
          {...kpi}
          tone={kpiTone(index)}
          icon={KPI_ICONS[index]}
          sparkline={index === 0 ? { points: sparkline, color: chartTheme.primary } : undefined}
          progress={index === 1 ? { value: llmRate, label: '演示口径 · 目标 90%' } : undefined}
        />
      ))}
    </section>

    {/* 中区：左列（偏好排行 + 引擎配比）/ 中央地图 / 右列（场景构成 + 明细） */}
    <section className="grid min-h-0 flex-1 grid-cols-[minmax(0,5fr)_minmax(0,7fr)_minmax(0,5fr)] gap-4">
      <div className="grid min-h-0 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4">
        <Panel title="饮食偏好排行" footer={`条形升序排列 · 单位：次 · ${PERIOD_TEXT[period]}`} className="min-h-0">
          <Chart option={preferenceOption} theme="dark" label={`饮食偏好排行：${preferenceRank.map(row => `${row.name}${row.value}次`).join('、')}`} height="100%" />
        </Panel>
        <Panel title="生成引擎配比" footer="LLM 生成含偏好校验重试 · 演示模板为无 Key 回退" className="min-h-0">
          <Chart option={engineOption} theme="dark" label={`生成引擎配比堆叠柱：${engineStack.series.map(series => series.name).join('、')}两条序列`} height="100%" />
        </Panel>
      </div>

      <Panel title="服务区域分布" extra={<span className="text-xs text-muted-foreground">点击区域下钻 · 合成演示地图</span>} className="min-h-0">
        {/* RegionMap 是看板卡片形态，大屏里仅复用其图表与下钻能力，去外框由内部 Card 自带 */}
        {/* 紧凑高度 + 隐藏面包屑卡片头由 RegionMap 内部自适应；大屏只需图表与下钻 */}
        <RegionMap theme="dark" filters={filters} chartHeight={430} />
      </Panel>

      <div className="grid min-h-0 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4">
        <Panel title="菜谱场景构成" footer="各分项求和 ≈ 生成菜谱总量 · 同一筛选口径" className="min-h-0">
          <Chart option={mixOption} theme="dark" label={`菜谱场景构成：${sceneMix.map(row => `${row.name}${row.value}`).join('、')}`} height="100%" />
        </Panel>
        <Panel title="片区生成明细" className="min-h-0">
          <div className="h-full overflow-hidden text-xs">
            <DataTable columns={regionColumns} rows={regionRows.slice(0, 3)} rowKey={row => row.name} />
            <p className="mt-1 text-[11px] text-muted-foreground">仅展示 TOP 3 片区 · 其余片区见服务区域分布</p>
          </div>
        </Panel>
      </div>
    </section>

    {/* 底部条：生成/收藏趋势 + 时段负载热力 + 食材热门榜 */}
    <section className="grid h-[270px] grid-cols-3 gap-4">
      <Panel title={`菜谱生成趋势 · ${PERIOD_TEXT[period]}`} footer={`${trend.labels[0]} 至 ${trend.labels.at(-1)} · ${SCENE_TEXT[scene]}`} className="min-h-0">
        <Chart option={trendOption} theme="dark" label={`菜谱生成趋势：生成与收藏两条折线，${trend.labels[0]} 至 ${trend.labels.at(-1)}`} height="100%" />
      </Panel>
      <Panel title="查询时段负载" footer={`颜色越深负载越高；峰值 ${LOAD_DAY_LABELS[peak.y]} ${LOAD_HOUR_LABELS[peak.x]}（${peak.value}）`} className="min-h-0">
        <Chart option={loadOption} theme="dark" label={`查询时段负载热力图：横轴 ${LOAD_HOUR_LABELS[0]} 至 ${LOAD_HOUR_LABELS.at(-1)}，纵轴周一至周日，峰值 ${LOAD_DAY_LABELS[peak.y]} ${LOAD_HOUR_LABELS[peak.x]} 为 ${peak.value}`} height="100%" />
      </Panel>
      <Panel title="热门食材 TOP 8" footer="用户点选食材次数 · 含经典组合基座食材" className="min-h-0">
        <Chart option={ingredientOption} theme="dark" label={`热门食材排行：${ingredientRank.slice(0, 3).map(row => `${row.name}${row.value}次`).join('、')}等`} height="100%" />
      </Panel>
    </section>
  </ScreenFrame>
}
