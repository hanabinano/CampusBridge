import assert from 'node:assert/strict'
import { chromium, type Page } from 'playwright'
import { preview } from 'vite'

// 只用于独立的临时演示库。此用例会真实发布一单、接单、推进取送进度，不接触模型或邮件服务。
const port = Number(process.env.CAMPUSBRIDGE_EPHEMERAL_DELIVERY_PORT)
assert.ok(Number.isSafeInteger(port) && port > 1024 && port < 65536, '请设置临时后端端口')
const target = 'http://127.0.0.1:' + port
assert.equal(process.env.CAMPUSBRIDGE_API_TARGET, target, '仅在本机临时演示环境运行')
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const browser = await chromium.launch()
const errors: string[] = []
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const stamp = (days: number) => {
  const time = new Date(Date.now() + days * 86400000 + 8 * 3600000)
  return time.toISOString().slice(0, 10).replace(/-/g, '/') + ' 12:00'
}

async function account(name: string, width: number) {
  const page = await browser.newPage({ baseURL: server.resolvedUrls!.local[0], locale: 'zh-CN',
    viewport: { width, height: 844 }, timezoneId: 'Asia/Shanghai', reducedMotion: 'reduce' })
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(16000)
  await page.goto('/tasks/new')
  await page.locator('input[type=email]').fill(name + '@campusbridge.test')
  await page.locator('input[autocomplete=current-password]').fill('password')
  await page.locator('form button[type=submit]').click()
  await page.waitForURL('**/tasks/new')
  return page
}

try {
  const sender = await account('chenyue', 1160)
  const runner = await account('liangfan', 390)
  const title = '图书馆取书送到三社区'
  await sender.getByText('跑腿取送', { exact: true }).click()
  await sender.getByLabel('任务标题').fill(title)
  await sender.getByLabel('任务说明', { exact: true }).fill('代取一本书，送到楼下')
  await sender.getByLabel('验收要求', { exact: true }).fill('当面交给本人')
  await button(sender, '地图选择任务地点').click()
  const map = sender.getByRole('dialog', { name: '3D 校园地图' })
  await map.locator('[data-ready=true]').waitFor()
  await map.getByLabel('搜索取件点').fill('图书馆')
  await map.getByRole('button', { name: '图书馆', exact: true }).click()
  await button(sender, '选择交付点').click()
  await map.getByLabel('搜索交付点').fill('第三社区B座')
  await map.getByRole('button', { name: '第三社区 B 座', exact: true }).click()
  await button(sender, '确认选点').click()
  for (const [label, date] of [['招募截止', stamp(1)], ['交付截止', stamp(2)]]) {
    const field = sender.getByLabel(label + '，必填')
    await field.fill(date)
    await field.press('Enter')
  }
  await sender.getByText('无偿互助', { exact: true }).click()
  await button(sender, '核对并发布').click()
  const published = sender.waitForResponse(r => r.url().endsWith('/api/v1/tasks') && r.request().method() === 'POST')
  await button(sender, '确认发布任务').click()
  const response = await published
  assert.ok(response.ok(), '创建任务失败 ' + response.status())
  const id: number = (await response.json()).data.id
  assert.ok(id > 0)
  await sender.waitForURL('**/tasks/' + id)
  console.log('公开标记已通过表单发布')
  await runner.goto('/tasks/' + id)
  await runner.getByRole('heading', { name: title }).waitFor()
  await button(runner, '直接接单').click()
  await button(runner, '立即接单').click()
  await button(runner, '我已完成').waitFor()
  await sender.reload()
  await button(sender, '配送进度与导航').click()
  await button(runner, '配送进度与导航').click()
  await map.getByText(/暂无共享位置/).waitFor()
  await runner.getByText('图书馆 → 第三社区 B 座').waitFor()
  await runner.context().grantPermissions(['geolocation'])
  await runner.context().setGeolocation({ latitude: 36.65016, longitude: 114.59145, accuracy: 16 })
  await button(runner, '从我的位置导航').click()
  await runner.locator('.route-layer .track').nth(1).waitFor()
  await button(runner, '出发取件').click()
  await button(runner, '确认出发取件').click()
  await button(runner, '已取件，开始配送').waitFor()
  await button(runner, '共享位置').click()
  await button(runner, '同意并开启共享').click()
  await runner.getByText('正在向发单人共享大致位置').waitFor()
  await map.getByText(/接单人约在橙色标记处/).waitFor()
  assert.equal(await map.locator('.track').count(), 2)
  console.log('发单方已自动收到进度、网格和两段路线')
  await sender.context().grantPermissions(['geolocation'])
  await sender.context().setGeolocation({ latitude: 36.65251, longitude: 114.59145, accuracy: 18 })
  await button(sender, '从我的位置导航').click()
  await map.getByText(/我预计/).waitFor()
  assert.equal(await map.locator('.courier').count(), 1)
  await button(sender, '停止导航').click()
  await map.getByText(/接单人预计/).waitFor()
  console.log('发单人可独立开启和停止本机导航，同时看到接单人标记')
  await button(runner, '已取件，开始配送').click()
  await button(runner, '确认已取件，开始配送').click()
  await button(runner, '标记已到达').waitFor()
  await button(sender, '刷新配送进度').click()
  await map.locator('.track').nth(1).waitFor({ state: 'detached' })
  assert.equal(await map.locator('.track').count(), 1)
  await button(runner, '标记已到达').click()
  await button(runner, '确认标记已到达').click()
  await runner.getByText(/请在任务详情中完成交付和验收/).waitFor()
  await button(sender, '刷新配送进度').click()
  await map.getByText(/请在任务详情中完成交付和验收/).waitFor()
  assert.equal(await map.locator('.courier').count(), 0)
  await button(runner, '关闭地图').click()
  await runner.reload()
  await button(runner, '我已完成').waitFor()
  assert.deepEqual(errors, [])
  console.log('已取件后仅剩配送段，到达即停共享，交付仍待本人提交')
} finally {
  await browser.close()
  await server.close()
}
