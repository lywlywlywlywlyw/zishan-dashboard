/*
 * 数据层：唯一数据出口。页面与组件不得绕过本模块散落 fetch 或硬编码数据数组。
 * mock 与真实接口同构：接真实数据时把各 query 函数的实现换成 fetch（建议保持函数签名不变），
 * 调用方零改动；切换点集中在本文件顶部的 DATA_SOURCE。
 *
 * 智膳 AI 运营大屏口径：全部为可辨识的模拟数据，确定性生成（同筛选同结果），
 * 界面显著标注「演示数据」，不代表真实业务。接真实埋点时保持函数签名不变。
 */

export type Period = 'day' | 'week' | 'month'
export type Scene = 'all' | 'home' | 'health'
export interface Filters { period: Period; scene: Scene }

const DATA_SOURCE: 'mock' | 'api' = 'mock'
export const dataSourceLabel = DATA_SOURCE === 'mock' ? '演示数据' : '真实数据'

export interface Kpi { label: string; value: string; change: string; detail: string; trend: 'up' | 'down' | 'flat' }
export interface Row { name: string; value: number }
export interface RegionRow { name: string; orders: number; change: string; status: string }
export interface Cell { x: number; y: number; value: number }
export interface Series { name: string; values: number[] }

/** 确定性伪随机（FNV-1a）：同一字符串恒得同一 0-1 值，保证同筛选下所有图表数字互相咬合；末位数字变化也会充分扩散 */
function hash(input: string): number {
  let value = 2166136261
  for (const char of input) {
    value ^= char.charCodeAt(0)
    value = Math.imul(value, 16777619) >>> 0
  }
  return (value % 100000) / 100000
}

const PERIOD_SCALE: Record<Period, number> = { day: 1, week: 6.4, month: 27 }
const SCENE_SCALE: Record<Scene, number> = { all: 1, home: 0.58, health: 0.42 }
const PERIOD_LABEL: Record<Period, string> = { day: '较昨日', week: '较上周', month: '较上月' }

const scale = (filters: Filters) => PERIOD_SCALE[filters.period] * SCENE_SCALE[filters.scene]
const pct = (seed: string, filters: Filters) => `${(hash(seed + filters.period + filters.scene) * 24 - 6).toFixed(1)}%`

/** 核心指标：生成菜谱数 / LLM 接管率 / 活跃用户 / 平均生成时长（时长下降为好，tone 由调用方显式声明） */
export function queryKpis(filters: Filters): Kpi[] {
  const factor = scale(filters)
  const recipes = Math.round(1264 * factor)
  const users = Math.round(3860 * (0.8 + factor * 0.2))
  const llmRate = 72 + hash('llmRate' + filters.scene) * 20
  const seconds = 14 + hash('seconds' + filters.scene) * 10
  return [
    { label: '生成菜谱', value: recipes.toLocaleString('zh-CN'), change: pct('recipes', filters), detail: PERIOD_LABEL[filters.period], trend: 'up' },
    { label: 'LLM 接管率', value: `${llmRate.toFixed(1)}%`, change: pct('llmRate', filters), detail: PERIOD_LABEL[filters.period], trend: 'up' },
    { label: '活跃用户', value: users.toLocaleString('zh-CN'), change: pct('users', filters), detail: PERIOD_LABEL[filters.period], trend: 'up' },
    // 平均生成时长：下降为好（App 里 tone 传 good），不用涨红跌绿的默认映射
    { label: '平均生成时长', value: `${seconds.toFixed(1)} 秒`, change: `-${(hash('secondsDrop' + filters.period) * 9).toFixed(1)}%`, detail: PERIOD_LABEL[filters.period], trend: 'down' },
  ]
}

const WEEK_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const PERIOD_POINTS: Record<Period, number> = { day: 12, week: 7, month: 30 }

/** 时间轴标签：日按两小时时段、周按星期、月按日 */
export function queryLabels(filters: Filters): string[] {
  const points = PERIOD_POINTS[filters.period]
  if (filters.period === 'day') {
    return Array.from({ length: points }, (_, index) => `${String(index * 2).padStart(2, '0')}:00`)
  }
  return Array.from({ length: points }, (_, index) => filters.period === 'week' ? WEEK_LABELS[index] : `${index + 1}日`)
}

/** 趋势：生成 vs 收藏，两条线共用同一时间轴（构成关联而非孤立随机数） */
export function queryTrend(filters: Filters): { labels: string[]; series: Series[] } {
  const labels = queryLabels(filters)
  const factor = scale(filters)
  return {
    labels,
    series: [
      { name: '生成菜谱', values: labels.map((_, index) => Math.round((58 + hash(`trend${index}`) * 70) * factor)) },
      { name: '收藏菜谱', values: labels.map((_, index) => Math.round((24 + hash(`trend${index}`) * 30) * factor)) },
    ],
  }
}

/** 生成量迷你趋势（KPI 卡 sparkline 用）：取生成序列即可，不另造口径 */
export function querySparkline(filters: Filters): number[] {
  return queryTrend(filters).series[0].values
}

/** 偏好排行：用户选择的饮食偏好 TOP（单位：次） */
const PREFERENCES = ['快手菜', '低卡减脂', '高蛋白', '不吃辣', '无辣不欢', '素食']
export function queryPreferenceRank(filters: Filters): Row[] {
  return PREFERENCES.map((name, index) => ({
    name,
    value: Math.round((96 - index * 13) * PERIOD_SCALE[filters.period] * (0.7 + hash(name) * 0.6) * SCENE_SCALE[filters.scene]),
  }))
}

/** 场景构成：家常快炒 / 健身餐 / 养生汤羹 / 烘焙甜点（各分项求和 = 生成量口径，同一 factor 缩放） */
const SCENE_MIX = ['家常快炒', '健身餐', '养生汤羹', '烘焙甜点']
export function querySceneMix(filters: Filters): Row[] {
  const factor = scale(filters)
  return SCENE_MIX.map((name, index) => ({
    name,
    value: Math.round((52 - index * 9) * factor * (0.8 + hash(name) * 0.4)),
  }))
}

/** 食材热门榜：用户点选最多的食材（含「番茄+鸡蛋」这类经典组合的基座食材） */
const INGREDIENTS = ['鸡蛋', '番茄', '土豆', '鸡胸肉', '豆腐', '小葱', '牛肉', '西兰花']
export function queryIngredientRank(filters: Filters): Row[] {
  return INGREDIENTS.map((name, index) => ({
    name,
    value: Math.round((120 - index * 12) * PERIOD_SCALE[filters.period] * (0.75 + hash(name + 'ing') * 0.5) * SCENE_SCALE[filters.scene]),
  }))
}

/** 偏好命中堆叠柱：演示模式命中 vs LLM 生成命中（校验重试也算 LLM 命中），反映 RAG+LLM 双引擎配比 */
export function queryEngineStack(filters: Filters): { labels: string[]; series: Series[] } {
  const labels = queryLabels(filters).slice(-8)
  const factor = scale(filters)
  return {
    labels,
    series: [
      { name: 'LLM 生成', values: labels.map((_, index) => Math.round((30 + hash(`eng0${index}`) * 40) * factor)) },
      { name: '演示模板', values: labels.map((_, index) => Math.round((8 + hash(`eng1${index}`) * 14) * factor)) },
],
  }
}

/** 时段负载热力：近 7 天 × 12 个两小时时段（x=时段，y=天），饭点（10-13 / 16-19 时附近）高、深夜低 */
export const LOAD_HOUR_LABELS = Array.from({ length: 12 }, (_, index) => `${String(index * 2).padStart(2, '0')}:00`)
export const LOAD_DAY_LABELS = WEEK_LABELS
export function queryLoad(filters: Filters): Cell[] {
  const factor = PERIOD_SCALE[filters.period]
  return LOAD_DAY_LABELS.flatMap((day, y) =>
    LOAD_HOUR_LABELS.map((_, x) => {
      const dayFactor = 0.7 + hash(`load${day}`) * 0.5
      // 午饭（x≈5-6）与晚饭（x≈8-9）双峰，深夜低谷：模拟真实做饭查询作息
      const hourFactor = x >= 5 && x <= 6 ? 1 : x >= 8 && x <= 9 ? 0.92 : 0.22
      return { x, y, value: Math.round(20 * hash(`load${day}${x}`) * dayFactor * hourFactor * factor) }
    }),
  )
}

/** 区域订单量：地图填色数据；键为地图要素 properties.id，与 GeoJSON 关联不走展示名 */
export function regionValue(id: string, filters?: Filters): number {
  const factor = filters ? scale(filters) : 1
  return Math.round((120 + hash(id) * 800) * factor)
}

export function queryRegionRows(filters: Filters): RegionRow[] {
  return ['北部示范区', '南部示范区', '云港片区', '青丘片区', '星湖片区', '南苑片区'].map(name => ({
    name,
    orders: Math.round((300 + hash(name) * 2200) * scale(filters)),
    change: pct(name, filters),
    status: hash(name + filters.period) > 0.25 ? '服务正常' : '关注',
  }))
}
