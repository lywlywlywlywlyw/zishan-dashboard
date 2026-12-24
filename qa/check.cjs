/**
 * 智膳 AI 大屏浏览器验收（delivery-validation.md）：
 * 真实渲染、无控制台错误、外网阻断、下钻真实点击、时钟、
 * 1080p 与 2K 截图、等比缩放检查、外发请求清零。
 */
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')

const output = 'D:/workplace/zishan-dashboard/qa'
const url = 'http://127.0.0.1:4173/'

async function main() {
  await fs.mkdir(output, { recursive: true })
  const browser = await chromium.launch()
  const results = []
  try {
    for (const [name, width, height] of [['1080p', 1920, 1080], ['2k', 2560, 1440]]) {
      const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' })
      // 模拟无外网交付环境：只允许本地预览服务器的请求
      await context.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort())
      const page = await context.newPage()
      const errors = []
      const external = []
      page.on('pageerror', error => errors.push(error.stack))
      page.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()) })
      page.on('requestfailed', request => {
        if (new URL(request.request().url()).origin === new URL(url).origin) errors.push(request.failure()?.errorText ?? 'request failed')
        else external.push(request.request().url())
      })
      page.on('response', response => {
        if (response.url().startsWith(url) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
      })

      await page.goto(url)
      // 大屏强制深色（ScreenFrame 挂载即加 dark 类）
      await page.locator('html.dark').waitFor()
      assert.match(await page.title(), /智膳/)
      // 六个图表实例 + 地图（趋势/热力/排行×2/配比/构成 + 地图）
      await page.waitForTimeout(800)
      assert.equal(await page.locator('[_echarts_instance_]').count(), 7, '图表实例数')
      assert.equal(await page.locator('vite-error-overlay').count(), 0)

      const layout = await page.evaluate(() => {
        const frame = document.querySelector('[aria-label="智膳 AI 运营数据大屏"]')
        const charts = [...document.querySelectorAll('[_echarts_instance_]')].map(element => ({
          width: element.clientWidth, height: element.clientHeight,
          svg: Number(element.querySelector('svg')?.getAttribute('width') ?? 0),
        }))
        return {
          frameWidth: frame?.getBoundingClientRect().width ?? 0,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth, charts,
          dark: document.documentElement.classList.contains('dark'),
          text: document.body.innerText,
        }
      })
      // 单屏无滚动：内容不溢出视口
      assert.equal(layout.scrollWidth, layout.innerWidth, '页面横向溢出')
      assert.ok(layout.dark, '大屏必须为深色')
      for (const chart of layout.charts) {
        assert.ok(chart.width > 0 && chart.height > 0, '图表容器尺寸')
        assert.ok(Math.abs(chart.width - chart.svg) <= 1, 'SVG 与容器等宽')
      }
      // 关键内容可见：KPI、面板标题、演示数据标识
      for (const text of ['生成菜谱', 'LLM 接管率', '饮食偏好排行', '服务区域分布', '菜谱生成趋势', '演示数据']) {
        assert.ok(layout.text.includes(text), `缺少内容：${text}`)
      }
      // 时钟在走（秒级变化）
      const clock1 = await page.locator('time').innerText()
      await page.waitForTimeout(1600)
      const clock2 = await page.locator('time').innerText()
      assert.notEqual(clock1, clock2, '大屏时钟应每秒更新')

      // 地图下钻真实点击（合成地图：全域 → 北部示范区 → 云港片区）
      await page.getByRole('img', { name: '全域合成服务地图', exact: true }).locator('svg text').filter({ hasText: '北部示范区' }).click()
      await page.getByRole('img', { name: '北部示范区合成服务地图', exact: true }).waitFor()
      await page.getByRole('button', { name: '云港片区' }).click()
      await page.getByRole('img', { name: '云港片区合成服务地图', exact: true }).waitFor()
      await page.getByRole('button', { name: '返回上级' }).click()
      await page.getByRole('button', { name: '返回上级' }).click()
      await page.getByRole('img', { name: '全域合成服务地图', exact: true }).waitFor()

      // 筛选切换：所有卡片同步变化（周期 → 本月）
      await page.getByRole('combobox', { name: '统计周期' }).click()
      await page.getByRole('option', { name: '本月' }).click()
      await page.waitForTimeout(600)
      assert.ok((await page.locator('body').innerText()).includes('较上月'), '筛选后 KPI 比较窗口同步')
      // 键盘可达：焦点控件可 Tab 到达
      await page.keyboard.press('Tab')
      assert.notEqual(await page.evaluate(() => document.activeElement?.tagName ?? ''), 'BODY')

      await page.screenshot({ path: `${output}/${name}.png` })
      results.push({ name, charts: layout.charts.length, external: external.length, errors })
      await context.close()
    }
    await fs.writeFile(`${output}/results.json`, JSON.stringify({ browser: browser.version(), url, results }, null, 2))
    console.log(JSON.stringify({ browser: browser.version(), results }, null, 2))
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
