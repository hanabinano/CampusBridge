import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import type { Thread } from '../../src/api/webAgent'
import { parseSurface, records, resolve } from '../../src/views/assistant/surface'

// Opt-in only. Uses the seeded account, creates one conversation and invokes the configured model.
const url = new URL(process.env.CAMPUSBRIDGE_WEB_URL ?? 'http://127.0.0.1:5173')
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), '请指向本机演示环境')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL: url.origin, locale: 'zh-CN' })
  page.setDefaultTimeout(15000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  let requests = 0
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/runs/stream')) requests++
  })
  await page.goto('/assistant')
  await page.locator('input[type=email]').fill('chenyue@campusbridge.test')
  await page.locator('input[autocomplete=current-password]').fill('password')
  await page.locator('form button[type=submit]').click()
  await page.waitForURL('**/assistant')
  const input = page.getByRole('textbox', { name: '给助手发消息' })
  await input.fill('请只查询一条主校区正在招募的跑腿任务，展示任务卡。请勿接单、申请或修改数据。')
  const streaming = page.waitForResponse(r => r.url().endsWith('/runs/stream'))
  await input.press('Enter')
  const stream = await streaming
  assert.equal(stream.status(), 200)
  assert.match(stream.headers()['content-type'], /^text\/event-stream/)
  const result = await stream.text()
  assert.match(result, /"RUN_FINISHED"/)
  assert.doesNotMatch(result, /"RUN_ERROR"/)
  await page.locator('.timeline .working').waitFor({ state: 'detached', timeout: 90000 })
  const label = page.locator('[data-card=TaskList] .record__item').first()
  await label.waitFor()
  const id = new URL(page.url()).pathname.split('/').at(-1)
  const restored = page.waitForResponse(r => r.url().endsWith('/api/agent/v1/threads/' + id))
  await page.reload()
  const thread: Thread = (await (await restored).json()).data
  assert.equal(thread.pendingInterrupt, null)
  const saved = thread.timeline.find(item => item.kind === 'surface')
  assert.ok(saved?.kind === 'surface')
  const card = parseSurface(saved.surfaceId, saved.operations)
  assert.ok(card && card.nodes.get('root')?.name === 'TaskList')
  const items = records(resolve(card.nodes.get('root')?.props.items, card))
  assert.equal(items.length, 1)
  const [task] = items
  assert.equal(task.campus, '主校区')
  assert.equal(task.category, 'ERRAND')
  const link = label.getByRole('link')
  assert.equal(await link.getAttribute('href'), '/tasks/' + task.id)
  const detail = page.waitForResponse(r => r.url().endsWith('/api/v1/tasks/' + task.id))
  await link.click()
  const record = (await (await detail).json()).data
  for (const key of ['id', 'title', 'termsVersion', 'category', 'campus', 'location', 'rewardType', 'rewardAmount']) {
    assert.equal(task[key] ?? null, record[key] ?? null, '任务卡与业务详情不一致，字段 ' + key)
  }
  await page.getByRole('link', { name: '问助手', exact: true }).first().click()
  await page.locator('.context').waitFor()
  const context = new URL(page.url()).searchParams
  assert.equal(context.get('taskId'), String(task.id))
  assert.equal(context.get('termsVersion'), String(task.termsVersion))
  assert.equal(requests, 1)
  assert.deepEqual(errors, [])
  console.log('真实登录、流式查询、刷新恢复和业务详情核对通过，任务 #' + task.id)
} finally {
  await browser.close()
}
