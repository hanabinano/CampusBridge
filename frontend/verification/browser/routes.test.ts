import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import type { Schema } from '@/api/types'
import { initialPose, makeView } from '@/components/campus/view'
import { browserTest, button, result } from './fixture'

const task = {
  id: 1, title: '去小蓝房取件', termsVersion: 3, category: 'ERRAND', campus: '主校区', matchingMode: 'DIRECT_ACCEPT',
  requesterId: 4, requesterName: '小林', providerId: 2, providerName: '小陈', myRole: 'PROVIDER', status: 'IN_PROGRESS',
  description: '代取一个小包裹', completionStandard: '楼下当面交接', rewardType: 'FREE',
  location: '小蓝房快递站', locationPin: 'logistics', deliveryLocation: '第三社区 B 座', deliveryPin: 'dorm3-b',
  deadline: '2099-03-04T12:00:00', deliveryDeadline: '2099-03-05T12:00:00', cancellationAt: '2099-03-06T12:00:00'
} satisfies Schema<'TaskDetailView'>
const myFix = { latitude: 36.65016, longitude: 114.59145, accuracy: 18 }
const leaseId = '6163b7da-939d-4dac-b523-d95eeda20a23'

browserTest('附近任务按公开取件点在本机排序，隐藏已结束和非任务内容，选中后可预览路线', async page => {
  await flat(page)
  await mockLocation(page)
  await page.setViewportSize({ width: 375, height: 780 })
  const requests: string[] = []
  await page.route('**/api/v1/content?*', route => {
    const url = new URL(route.request().url())
    if (!url.searchParams.has('itemTypes')) return result(route, { items: [], total: 0 })
    requests.push(url.search)
    const item = { itemType: 'TASK', status: 'OPEN', deadline: task.deadline, category: 'ERRAND',
      deliveryLocation: '图书馆', deliveryPin: 'library' }
    const items = [
      { ...item, sourceId: 30, location: '小蓝房快递站', title: '取快递' },
      { ...item, sourceId: 35, location: '南门', title: '帮忙送图书' },
      { ...item, sourceId: 36, location: '宿舍楼下', title: '地点还没定' },
      { ...item, sourceId: 38, location: '东门', title: '任务已完成', status: 'COMPLETED' },
      { ...item, sourceId: 37, location: '东门', title: '普通帖子', itemType: 'POST' }
    ]
    return result(route, { items, total: items.length })
  })
  await page.goto('/?map=campus')
  const map = page.getByRole('dialog')
  await button(map, '附近任务').click()
  const list = map.getByRole('group', { name: '正在招募的任务' })
  await list.getByText('取快递').waitFor()
  assert.equal(await list.getByRole('article').count(), 3)
  assert.equal(await list.locator('strong').first().innerText(), '取快递')
  await button(map, '定位排序').click()
  await button(map, '重新定位').waitFor()
  assert.equal(await list.locator('strong').first().innerText(), '帮忙送图书')
  assert.equal(requests.length, 1)
  assert.deepEqual([...new URLSearchParams(requests[0]).keys()].sort(), ['itemTypes', 'page', 'size', 'sortBy'])
  await list.getByText('帮忙送图书').click()
  await map.locator('.track').waitFor()
  await button(map, '规划路线').click()
  await map.getByRole('complementary', { name: '配送路线' }).getByText('南门 → 图书馆').waitFor()
  assert.equal(await map.getByLabel('配送进度').count(), 0)
  await button(map, '返回任务').click()
  assert.equal(await map.getByRole('link', { name: '查看任务' }).getAttribute('href'), '/tasks/35')
  await button(map, '返回地点浏览').click()
  await button(map, '规划路线').waitFor()
})

browserTest('共享授权结果迟到时撤销旧租期，不上传任何坐标', async page => {
  await flat(page)
  await mockLocation(page)
  let resume!: () => void
  const hold = new Promise<void>(resolve => { resume = resolve })
  await page.route('**/api/v1/tasks/1/delivery', route => result(route, {}))
  await page.route('**/api/v1/tasks/1/delivery/sharing', async route => {
    await hold
    return result(route, { leaseId })
  })
  await page.route('**/api/v1/tasks/1/delivery/sharing/stop', route => result(route, null))
  const map = await workingMap(page)
  const started = page.waitForRequest('**/delivery/sharing')
  await button(map, '共享位置').click()
  await button(map, '同意并开启共享').click()
  await started
  await button(map, '停止共享').click()
  await map.getByRole('img', { name: '我的位置' }).waitFor({ state: 'hidden' })
  assert.equal(await button(map, '停止导航').count(), 0)
  const stopped = page.waitForResponse('**/delivery/sharing/stop')
  resume()
  assert.deepEqual((await stopped).request().postDataJSON(), { leaseId })
  assert.equal(await button(map, '停止共享').count(), 0)
})

async function flat(page: Page) {
  await page.addInitScript({ content: `
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  ` })
}

browserTest('点空地确认公开网格，在静态图隐藏地名后仍可修改，取消不会覆盖旧地址', async page => {
  await flat(page)
  await page.goto('/tasks/new')
  await page.getByText('跑腿取送', { exact: true }).click()
  await button(page, '地图选择任务地点').click()
  const map = page.getByRole('dialog', { name: '3D 校园地图' })
  await map.locator('[data-ready=true]').waitFor()
  await button(map, '显示地名').click()
  const box = (await map.locator('.map-viewport').boundingBox())!
  const view = makeView(box.width, box.height, initialPose(box.width, box.height, true), true)
  const [x, y] = view.project([0, 650])
  await page.mouse.click(box.x + x, box.y + y)
  await button(map, '确认选点').click()
  assert.equal(await page.getByLabel('取件地点', { exact: true }).inputValue(), '南门附近')
  await button(page, '地图选择任务地点').click()
  await button(map, '图书馆').click()
  await page.keyboard.press('Escape')
  assert.equal(await page.getByLabel('取件地点', { exact: true }).inputValue(), '南门附近')
})

browserTest('公开任务卡打开同页路线，不请求私有进度，不会把模糊的教学楼直接定位到某一栋', async page => {
  await flat(page)
  let privateReads = 0
  await page.route('**/api/v1/tasks/*/delivery', route => { privateReads++; return result(route, {}) })
  await page.route('**/api/v1/content?*', route => result(route, {
    items: [{ itemType: 'TASK', sourceId: 58, title: '代拿笔记', status: 'OPEN', category: 'ERRAND',
      location: '教学楼北门', deliveryLocation: '图书馆', deadline: task.deadline, createdAt: '2026-12-22T12:00:00' }], total: 1
  }))
  await page.goto('/?view=tasks')
  await button(page, '看路线').click()
  const map = page.getByRole('dialog', { name: '3D 校园地图' })
  await map.getByText(/有地点无法准确匹配/).waitFor()
  assert.equal(await button(map, '从我的位置导航').count(), 0)
  await button(map, '选择取件点').click()
  assert.equal(await map.getByText('候选地标').count(), 2)
  await button(map, '第一公共教学楼').click()
  await map.getByText('第一公共教学楼 → 图书馆').waitFor()
  await button(map, '关闭地图').click()
  assert.equal(new URL(page.url()).search, '?view=tasks')
  assert.equal(privateReads, 0)
})

async function mockLocation(page: Page) {
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation(myFix)
}

async function workingMap(page: Page, detail: Schema<'TaskDetailView'> = task) {
  await page.route('**/api/v1/tasks/1', route => result(route, detail))
  await page.goto('/tasks/1')
  await button(page, '配送进度与导航').click()
  const dialog = page.getByRole('dialog', { name: '3D 校园地图' })
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  return dialog
}

browserTest('主校区 3D 地图可从地点发起导航，按设备移动重算，暂停跟随后仍能浏览全程', async page => {
  await mockLocation(page)
  await page.goto('/?map=campus&place=library')
  const map = page.getByRole('dialog')
  await map.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  const original = page.url()
  await button(map, '去这里').click()
  await button(map, '用我的位置出发').click()
  await map.locator('.route-layer .track').waitFor()
  await button(map, '骑行').click()
  assert.equal(await button(map, '骑行').getAttribute('aria-pressed'), 'true')
  await button(map, '从我的位置导航').click()
  await button(map, '暂停跟随').click()
  const before = await map.locator('.estimate strong').innerText()
  await page.context().setGeolocation({ ...myFix, latitude: 36.65251 })
  await map.getByText(/已在图书馆附近/).waitFor()
  assert.notEqual(await map.locator('.estimate strong').innerText(), before)
  await button(map, '恢复跟随').click()
  await button(map, '全程').click()
  await button(map, '停止导航').click()
  assert.equal(await map.getByRole('img', { name: '我的位置' }).count(), 0)
  assert.equal(page.url(), original)
  await button(map, '返回地点浏览').click()
  await map.getByRole('heading', { name: '图书馆' }).waitFor()
})

browserTest('拒绝定位后可在窄屏静态图手动选两点、反向和查看分段，位置不写入 URL', async page => {
  await flat(page)
  await page.addInitScript({ content: `
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition(ok, fail) { fail({ code: 1 }) }
    } })
  ` })
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/?map=campus')
  const map = page.getByRole('dialog')
  await button(map, '规划路线').click()
  await button(map, '用我的位置出发').click()
  await map.getByText(/未获定位权限/).waitFor()
  await map.getByLabel('搜索起点').fill('南门')
  await button(map, '南门').click()
  await map.getByLabel('搜索终点').fill('图书馆')
  await button(map, '图书馆').click()
  await map.getByText('约 5 分钟', { exact: true }).waitFor()
  await button(map, '交换起终点').click()
  await map.getByText('图书馆 → 南门').click()
  await map.getByText(/沿图书馆南广场向南/).first().waitFor()
  await button(map, '收起路线面板').click()
  await button(map, '展开地点面板').click()
  assert.equal(new URL(page.url()).search, '?map=campus')
  assert.ok(await map.evaluate(el => el.scrollWidth <= el.clientWidth))
})

browserTest('地图选取两处公开地标，可取消或确认，手动改文字仅清除对应旧标记', async page => {
  await flat(page)
  await mockLocation(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/tasks/new')
  await page.getByText('跑腿取送', { exact: true }).click()
  const map = page.getByRole('dialog', { name: '3D 校园地图' })
  await button(page, '地图选择任务地点').click()
  await button(map, '查找我附近的地标').click()
  await map.getByText('附近的地标 · 直线距离').waitFor()
  await button(map, '南门').click()
  await button(map, '选择交付点').click()
  await map.getByLabel('搜索交付点').fill('第三社区B座')
  await button(map, '第三社区 B 座').click()
  await button(map, '确认选点').click()
  await map.waitFor({ state: 'detached' })
  assert.equal(await page.getByLabel('取件地点', { exact: true }).inputValue(), '南门')
  assert.equal(await page.getByLabel('交付地点', { exact: true }).inputValue(), '第三社区 B 座')
  await button(page, '地图选择交付地点').click()
  await button(map, '图书馆').click()
  await button(map, '关闭地图').click()
  assert.equal(await page.getByLabel('交付地点', { exact: true }).inputValue(), '第三社区 B 座')
  await page.getByLabel('取件地点', { exact: true }).fill('新约定地点')
  assert.equal(await button(page, '地图选择任务地点').innerText(), '地图选点')
  assert.equal(await button(page, '地图选择交付地点').innerText(), '已标记')
  assert.equal(new URL(page.url()).search, '')
})

browserTest('接单人仅导航时不共享，同意后只发 25 米网格，停止、切后台和关闭地图均撤销授权', async page => {
  await flat(page)
  await mockLocation(page)
  const writes: Array<[string, unknown]> = []
  await page.route('**/api/v1/tasks/1/delivery**', route => {
    const request = route.request()
    if (request.method() === 'GET') return result(route, { serverTime: new Date().toISOString() })
    const path = new URL(request.url()).pathname.split('/delivery/')[1]
    writes.push([path, request.postDataJSON()])
    return result(route, path === 'sharing' ? { leaseId } : null)
  })
  const map = await workingMap(page)
  await button(map, '从我的位置导航').click()
  await map.locator('.track').nth(1).waitFor()
  await button(map, '共享位置').click()
  assert.equal(writes.length, 0)
  await button(map, '同意并开启共享').click()
  await map.getByText('正在向发单人共享大致位置').waitFor()
  assert.deepEqual(writes, [['sharing', { termsVersion: 3 }], ['position', { leaseId, sequence: 1, x: 0, z: 700, accuracy: 25 }]])
  const stop = page.waitForResponse('**/delivery/sharing/stop')
  await button(map, '停止共享').click()
  await stop
  assert.equal(await button(map, '停止导航').count(), 1)
  for (const hide of [true, false]) {
    await button(map, '共享位置').click()
    await button(map, '同意并开启共享').click()
    await map.getByText('正在向发单人共享大致位置').waitFor()
    const stopped = page.waitForResponse('**/delivery/sharing/stop')
    if (hide) {
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await map.getByRole('img', { name: '我的位置' }).waitFor({ state: 'hidden' })
      await page.evaluate(() => {
        Reflect.deleteProperty(document, 'hidden')
        document.dispatchEvent(new Event('visibilitychange'))
      })
    } else await button(map, '关闭地图').click()
    assert.deepEqual((await stopped).request().postDataJSON(), { leaseId })
  }
  assert.equal(writes.filter(([path]) => path === 'sharing/stop').length, 3)
  assert.equal(await page.evaluate(() => JSON.stringify([location.href, localStorage, sessionStorage]).includes('114.59145')), false)
})

browserTest('接单人逐项确认配送，取件后只剩送达一段，标记到达不调用验收接口', async page => {
  await mockLocation(page)
  await flat(page)
  const stages: string[] = []
  await page.route('**/api/v1/tasks/1/delivery**', route => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON()
      assert.ok(route.request().url().endsWith('/stage'))
      assert.equal(body.termsVersion, 3)
      stages.push(body.stage)
    }
    return result(route, { stage: stages.at(-1), serverTime: new Date().toISOString() })
  })
  const map = await workingMap(page)
  await button(map, '从我的位置导航').click()
  await map.locator('.track').nth(1).waitFor()
  for (const label of ['出发取件', '已取件，开始配送', '标记已到达']) {
    await button(map, label).click()
    await button(map, '确认' + label).click()
    if (label === '已取件，开始配送') await map.locator('.track').nth(1).waitFor({ state: 'detached' })
  }
  await map.getByText(/请在任务详情中完成交付和验收/).waitFor()
  assert.deepEqual(stages, ['TO_PICKUP', 'DELIVERING', 'ARRIVED'])
  assert.equal(await button(map, '共享位置').count(), 0)
})

browserTest('发单人可在待确认地址和本人导航时看共享点，双方的到达时间分开标注', async page => {
  await flat(page)
  await mockLocation(page)
  const now = Date.now()
  await page.route('**/api/v1/tasks/1/delivery', route => result(route, {
    stage: 'TO_PICKUP', serverTime: new Date(now).toISOString(),
    position: { x: 400, z: -275, accuracy: 50, updatedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 60000).toISOString() }
  }))
  const map = await workingMap(page, { ...task, requesterId: 2, myRole: 'REQUESTER', providerId: 4,
    location: '教学楼北门', locationPin: undefined })
  await map.getByText(/接单人约在橙色标记处/).waitFor()
  assert.equal(await map.locator('.courier').count(), 1)
  assert.equal(await map.locator('.track').count(), 0)
  await button(map, '选择取件点').click()
  await button(map, '第一公共教学楼').click()
  await map.getByText(/接单人预计/).waitFor()
  assert.equal(await map.locator('.track').count(), 2)
  await button(map, '从我的位置导航').click()
  await map.getByText(/我预计/).waitFor()
  assert.equal(await map.locator('.courier').count(), 1)
  assert.equal(await map.getByRole('img', { name: '我的位置' }).count(), 1)
  await button(map, '停止导航').click()
  await map.getByText(/接单人预计/).waitFor()
})

browserTest('发单方只读最新共享点，服务器时钟独立，未到下一次轮询也会删除过期点', async page => {
  await flat(page)
  const now = Date.parse('2032-04-10T10:00:00Z')
  let active = true
  await page.route('**/api/v1/tasks/1/delivery', route => result(route, {
    stage: 'DELIVERING', serverTime: new Date(now).toISOString(),
    position: active ? { x: 400, z: -275, accuracy: 50, updatedAt: new Date(now - 58000).toISOString(),
      expiresAt: new Date(now + 2000).toISOString() } : undefined
  }))
  const map = await workingMap(page, { ...task, requesterId: 2, myRole: 'REQUESTER', providerId: 4 })
  await map.getByText(/接单人约在橙色标记处/).waitFor()
  active = false
  assert.equal(await map.locator('.courier').count(), 1)
  assert.equal(await button(map, '共享位置').count(), 0)
  assert.equal(await button(map, '标记已到达').count(), 0)
  await map.getByText(/暂无共享位置/).waitFor()
  assert.equal(await map.locator('.courier').count(), 0)
})
