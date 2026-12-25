import assert from 'node:assert/strict'
import { browserTest, button, post, result, siteUrl } from './fixture'

browserTest('首页按北京时间展示动态，切换任务后时间轴按截止时间标注', async page => {
  const requests: URL[] = []
  await page.route('**/api/v1/content?*', route => {
    const url = new URL(route.request().url())
    requests.push(url)
    const task = { itemType: 'TASK', sourceId: 9, status: 'OPEN', title: '帮取快递',
      createdAt: '2026-12-29T18:00:00', deadline: '2027-01-05T09:30:00' }
    const topic = { ...post, itemType: 'POST', sourceId: 1, createdAt: '2026-12-29T10:30:00Z', summary: post.content }
    const items = url.searchParams.get('itemTypes') === 'TASK' ? [task] : [topic, task]
    return result(route, { items, total: items.length })
  })
  await page.goto('/')
  const feed = page.getByRole('region', { name: '校园动态' })
  await feed.locator('time[datetime="2026-12-29"]').waitFor()
  assert.equal(await feed.locator('time[datetime="2026-12-29"]').count(), 1)
  await feed.getByText('18:30', { exact: true }).waitFor()
  await button(page, '找任务').click()
  await feed.locator('time[datetime="2027-01-05"]').waitFor()
  await feed.getByText('09:30 截止', { exact: true }).waitFor()
  assert.ok(requests.some(url => url.searchParams.get('sortBy') === 'DEADLINE'))
  await page.getByLabel('任务排序', { exact: true }).selectOption('CREATED_AT')
  await feed.locator('time[datetime="2026-12-29"]').waitFor()
  assert.equal(await feed.getByText('09:30 截止').count(), 0)
})

browserTest('打开地图不重新请求动态，关闭或浏览器后退保留原筛选与滚动位置', async page => {
  let loads = 0
  await page.route('**/api/v1/content?*', route => {
    loads++
    const items = Array.from({ length: 8 }, (_, i) => ({ ...post, itemType: 'POST', sourceId: i + 1,
      createdAt: '2026-12-29T18:30:00', summary: post.content }))
    return result(route, { items, total: items.length })
  })
  await page.goto('/?view=posts')
  await page.getByRole('article').first().waitFor()
  await page.evaluate(() => window.scrollTo(0, 640))
  const before = await page.evaluate(() => window.scrollY)
  const calls = loads
  await button(page, '展开 3D 校园地图').click()
  const dialog = page.getByRole('dialog', { name: '3D 校园地图' })
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  await dialog.getByRole('searchbox').fill('二社区')
  await dialog.getByRole('searchbox').press('Enter')
  await dialog.getByRole('heading', { name: '第二社区' }).waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  await page.waitForURL(siteUrl('/?view=posts'))
  assert.equal(loads, calls)
  assert.equal(await page.evaluate(() => window.scrollY), before)
  await button(page, '展开 3D 校园地图').click()
  await dialog.waitFor()
  await page.goBack()
  await dialog.waitFor({ state: 'detached' })
  assert.equal(new URL(page.url()).searchParams.get('view'), 'posts')
})

browserTest('窄屏从地点链接直接打开，缺少 WebGL 时仍可筛选和定位，关闭留在站内', async page => {
  await page.addInitScript({ content: `
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  ` })
  await page.setViewportSize({ width: 375, height: 760 })
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 36.65641, longitude: 114.59136 })
  await page.goto('/?map=campus&place=library')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('img', { name: '主校区全景示意图' }).waitFor()
  await dialog.getByRole('heading', { name: '图书馆' }).waitFor()
  assert.equal(await button(dialog, '俯视').count(), 0)
  await button(dialog, '关闭地点信息').click()
  await button(dialog, '校门').click()
  assert.equal(await dialog.getByRole('group', { name: '校园地点' }).getByRole('button').count(), 3)
  await button(dialog, '我的位置').click()
  await dialog.getByRole('img', { name: '我的位置' }).waitFor()
  await page.context().setGeolocation({ latitude: 36.61, longitude: 114.4 })
  await button(dialog, '我的位置').click()
  await dialog.getByText(/当前位置在主校区范围外/).waitFor()
  assert.equal(await dialog.getByRole('img', { name: '我的位置' }).count(), 0)
  await button(dialog, '关闭地图').click()
  await page.waitForURL(siteUrl())
  await page.getByRole('heading', { name: /河北工程大学/ }).waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
})

browserTest('只有点击我的位置才请求定位，拒绝权限后仍能搜索和分享地标', async page => {
  await page.addInitScript({ content: `
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition(ok, fail) {
        document.body.dataset.asked = 'yes'
        fail({ code: 1 })
      }
    } })
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(link) { document.body.dataset.shared = link }
    } })
  ` })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  assert.equal(await page.locator('canvas').count(), 0)
  await button(page, '3D 校园地图').click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  const body = page.locator('body')
  assert.equal(await body.getAttribute('data-asked'), null)
  if (await dialog.locator('canvas').isVisible()) {
    await button(dialog, '俯视').click()
    await button(dialog, '3D').click()
    await button(dialog, '重置视角').click()
    await button(dialog, '定位到图书馆').waitFor()
  }
  await button(dialog, '我的位置').click()
  await dialog.getByText(/未获定位权限/).waitFor()
  assert.equal(await body.getAttribute('data-asked'), 'yes')
  await dialog.getByRole('searchbox').fill('自习')
  await button(dialog, '图书馆').click()
  await button(dialog, '复制地点链接').click()
  await dialog.getByText('已复制图书馆的地图链接').waitFor()
  assert.equal(await body.getAttribute('data-shared'), siteUrl('/?map=campus&place=library'))
  await button(dialog, '关闭地图').click()
  await page.waitForURL(siteUrl())
})
