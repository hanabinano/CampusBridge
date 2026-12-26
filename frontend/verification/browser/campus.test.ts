import assert from 'node:assert/strict'
import { initialPose, makeView, previewView } from '@/components/campus/view'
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

browserTest('失效地点回到全校并保留原动态，跨分类查找保留输入内容', async page => {
  await page.addInitScript({ content: `
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition() { throw new Error('blocked') }
    } })
  ` })
  await page.setViewportSize({ width: 320, height: 650 })
  await page.goto('/?view=posts&map=campus&place=missing')
  const dialog = page.getByRole('dialog')
  await dialog.getByText(/地点暂未收录/).waitFor()
  await page.waitForURL(siteUrl('/?view=posts&map=campus'))
  await button(dialog, '我的位置').click()
  await dialog.getByText(/当前环境无法获取位置/).waitFor()
  await button(dialog, '校门').click()
  const input = dialog.getByRole('searchbox')
  await input.fill('图书馆')
  await button(dialog, '搜索所有分类').click()
  assert.equal(await input.inputValue(), '图书馆')
  await button(dialog, '图书馆').click()
  await page.waitForURL(url => url.searchParams.get('place') === 'library')
  await button(dialog, '关闭地图').click()
  await page.waitForURL(siteUrl('/?view=posts'))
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

browserTest('关掉地名后可直接点楼，拖动不选楼，缩略图可跳转，关闭说明保留筛选', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?map=campus&view=posts')
  const dialog = page.getByRole('dialog')
  const viewport = dialog.locator('.map-viewport[data-ready=true]')
  await viewport.waitFor({ timeout: 20000 })
  const real = await dialog.locator('canvas').isVisible()
  const surface = real ? dialog.locator('canvas') : dialog.locator('.map-preview')
  if (real) await button(dialog, '俯视').click()
  await button(dialog, '显示地名').click()
  await dialog.locator('.place-marker:visible').first().waitFor({ state: 'hidden' })
  const { width, height } = (await surface.boundingBox())!
  const view = real ? makeView(width, height, initialPose(width, height, false, true)) : previewView(width, height)
  const [x, y] = view.project([597, -334], 8)
  await surface.click({ position: { x, y } })
  await dialog.getByRole('heading', { name: '校医院' }).waitFor()
  await page.waitForURL(url => url.searchParams.get('place') === 'hospital')
  assert.equal(new URL(page.url()).searchParams.get('view'), 'posts')
  const locator = button(dialog, '校园缩略图，点击跳转到对应区域')
  await locator.waitFor()
  const dot = locator.locator('circle')
  const oldX = Number(await dot.getAttribute('cx'))
  await locator.click({ position: { x: 39, y: 60 } })
  await page.waitForFunction(x => Number(document.querySelector('.campus-locator circle')?.getAttribute('cx')) < x - 100, oldX)
  await button(dialog, '重置视角').click()
  await button(dialog, '定位到图书馆').waitFor()
  if (real) await button(dialog, '平移模式').click()
  await button(dialog, '显示地名').click()
  const box = (await surface.boundingBox())!
  const startX = box.x + box.width / 2
  const startY = box.y + box.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 50, startY + 24, { steps: 3 })
  await page.mouse.move(startX, startY)
  await page.mouse.up()
  assert.equal(await dialog.getByRole('region', { name: '地点信息' }).count(), 0)
  const input = dialog.getByRole('searchbox')
  await input.fill('食堂')
  await input.press('ArrowDown')
  await input.press('ArrowDown')
  await input.press('Enter')
  await dialog.getByRole('heading', { name: '第二餐厅' }).waitFor()
  await button(dialog, '关闭地点信息').click()
  assert.equal(await input.inputValue(), '食堂')
  assert.equal(await dialog.getByRole('group', { name: '校园地点' }).getByRole('button').count(), 3)
  await page.waitForURL(url => !url.searchParams.has('place'))
  await button(dialog, '关闭地图').click()
  await page.waitForURL(siteUrl('/?view=posts'))
})

browserTest('窄屏兼容全图支持可展开的列表、键盘平移和缩放，标注避开屏幕控件', async page => {
  await page.addInitScript({ content: `
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args)
    }
  ` })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?map=campus')
  const dialog = page.getByRole('dialog')
  const image = dialog.getByRole('img', { name: '主校区全景示意图' })
  await button(dialog, '定位到图书馆').waitFor()
  await button(dialog, '展开地点列表').click()
  const list = dialog.getByRole('group', { name: '校园地点' })
  assert.ok(await list.evaluate(el => el.clientHeight > 120 && el.scrollHeight > el.clientHeight))
  await button(dialog, '校门').click()
  await button(list, '东门').click()
  await button(dialog, '定位到东门').waitFor()
  await dialog.getByRole('heading', { name: '东门' }).waitFor()
  await button(dialog, '关闭地点信息').click()
  assert.equal(await button(dialog, '校门').getAttribute('aria-pressed'), 'true')
  await button(dialog, '重置视角').click()
  await button(dialog, '定位到图书馆').waitFor()
  const original = await image.evaluate(el => el.style.backgroundPosition)
  await image.press('ArrowRight')
  await page.waitForFunction(pos => document.querySelector<HTMLElement>('.map-preview')?.style.backgroundPosition !== pos, original)
  await image.press('+')
  await image.press('+')
  await button(dialog, '校园缩略图，点击跳转到对应区域').waitFor()
  await image.press('Home')
  await button(dialog, '定位到图书馆').waitFor()
  for (const [width, height] of [[320, 610], [390, 844], [760, 375], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    // 动态视口的高度和横竖屏媒体查询可能分帧生效，等兼容图已按新尺寸投影再量标注。
    await page.waitForFunction(([w, h]) => {
      const view = document.querySelector<HTMLElement>('.map-viewport')!
      const preview = document.querySelector<HTMLElement>('.map-preview')!
      return innerWidth === w && innerHeight === h && document.querySelector('dialog')!.clientHeight === h
        && parseFloat(preview.style.backgroundSize) === Math.min(view.clientWidth, view.clientHeight)
    }, [width, height])
    const overlaps = await dialog.evaluate(root => {
      const markers = [...root.querySelectorAll('.place-marker:not([hidden])')].map(item => item.getBoundingClientRect())
      const tools = [...root.querySelectorAll('[data-map-tool]')].map(el => el.getBoundingClientRect()).filter(r => r.width)
      return markers.filter((a, i) => a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight ||
        [...tools, ...markers.slice(0, i)].some(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)).length
    })
    assert.equal(overlaps, 0, width + 'px')
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= innerWidth && el.scrollHeight <= innerHeight))
  }
})

browserTest('收起地图面板保留地点，丢失 WebGL 后可继续在全图搜索和分享', async page => {
  await page.addInitScript({ content: `
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText() { throw new Error('unavailable') }
    } })
  ` })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?map=campus&place=study-east')
  const dialog = page.getByRole('dialog')
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  await button(dialog, '收起地点面板').click()
  await dialog.getByRole('link', { name: /OpenStreetMap/ }).waitFor()
  await button(dialog, '展开地点面板').click()
  await dialog.getByRole('heading', { name: '第二公共教学楼' }).waitFor()
  if (await dialog.locator('canvas').isVisible()) {
    await dialog.locator('canvas').evaluate(el => el.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
  }
  await dialog.getByRole('img', { name: '主校区全景示意图' }).waitFor()
  await button(dialog, '定位到第二公共教学楼').waitFor()
  const input = dialog.getByRole('searchbox')
  await input.fill('３８－４００９')
  await input.press('Enter')
  await dialog.getByRole('heading', { name: '生命科学与食品工程学院' }).waitFor()
  await button(dialog, '复制地点链接').click()
  const field = dialog.getByRole('textbox', { name: '地点链接' })
  assert.equal(await field.inputValue(), siteUrl('/?map=campus&place=bioscience'))
  await button(dialog, '关闭地图').click()
  await page.waitForURL(siteUrl())
})

browserTest('手机双指缩放不误选，课表搜索后可切换近景并返回楼群', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  const touch = await page.context().newCDPSession(page)
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  await page.goto('/?map=campus')
  const dialog = page.getByRole('dialog')
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  await dialog.locator('canvas').waitFor()
  const library = (await button(dialog, '定位到图书馆').boundingBox())!
  const x = Math.round(library.x + library.width / 2) + 38
  const y = Math.round(library.y + 10)
  // 第一根手指在地名按钮上，第二根手指在模型上。手势结束不能触发地名的点击。
  const pinch = (span: number) => [{ id: 1, x: x - span, y }, { id: 2, x: x + span, y }]
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pinch(43) })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pinch(113) })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await button(dialog, '校园缩略图，点击跳转到对应区域').waitFor()
  assert.equal(await dialog.getByRole('region', { name: '地点信息' }).count(), 0)
  assert.equal(new URL(page.url()).searchParams.has('place'), false)
  const input = dialog.getByRole('searchbox')
  await input.fill('J02东302')
  await input.press('Enter')
  await dialog.getByRole('heading', { name: '第二公共教学楼' }).waitFor()
  await page.waitForURL(url => url.searchParams.get('place') === 'study-east')
  await button(dialog, '近看东门廊').click()
  await button(dialog, '返回全貌').click()
  await button(dialog, '定位到第二公共教学楼').waitFor()
  await button(dialog, '关闭地点信息').click()
  assert.equal(await input.inputValue(), 'J02东302')
  await button(dialog, '关闭地图').click()
  await page.waitForURL(siteUrl())
})

browserTest('在地名上拖动和滚轮缩放不误选，单击与键盘能选中，平移到边界后可立即返回', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?map=campus')
  const dialog = page.getByRole('dialog')
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  const canvas = dialog.locator('canvas')
  await canvas.waitFor()
  const library = button(dialog, '定位到图书馆')
  await library.hover()
  const box = (await library.boundingBox())!
  const compass = button(dialog, '朝向正北').locator('svg')
  const initial = await compass.getAttribute('style')
  await page.mouse.down()
  await page.mouse.move(box.x + 114, box.y + 8)
  await page.mouse.up()
  await page.waitForFunction(value => document.querySelector('.compass svg')?.getAttribute('style') !== value, initial)
  assert.equal(await dialog.getByRole('region', { name: '地点信息' }).count(), 0)
  await button(dialog, '重置视角').click()
  for (let i = 0; i < 2; i++) {
    await library.hover()
    await page.mouse.wheel(0, -300)
  }
  const dot = dialog.locator('.campus-locator circle')
  await dot.waitFor()
  assert.equal(new URL(page.url()).searchParams.has('place'), false)
  await button(dialog, '重置视角').click()
  await dot.waitFor({ state: 'hidden' })
  await library.click()
  await dialog.getByRole('heading', { name: '图书馆' }).waitFor()
  await button(dialog, '重置视角').click()
  await button(dialog, '定位到精工湖').press('Enter')
  await dialog.getByRole('heading', { name: '精工湖' }).waitFor()
  await button(dialog, '俯视').click()
  await button(dialog, '3D').waitFor()
  await dot.waitFor()
  for (let i = 0; i < 20; i++) await canvas.press('ArrowLeft')
  await page.waitForFunction(() => Number(document.querySelector('.campus-locator circle')?.getAttribute('cx')) < -810)
  const left = Number(await dot.getAttribute('cx'))
  await canvas.press('ArrowRight')
  await page.waitForFunction(x => Number(document.querySelector('.campus-locator circle')?.getAttribute('cx')) > x + 10, left)
})

browserTest('手机能查找已核实的宿舍楼座，复制后重新打开仍对准同一座楼', async page => {
  await page.addInitScript({ content: `
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(link) { document.body.dataset.shared = link }
    } })
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  ` })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 375, height: 710 })
  await page.goto('/?map=campus')
  const dialog = page.getByRole('dialog')
  const search = dialog.getByRole('searchbox')
  await search.fill('三社区Ｂ座')
  await search.press('Enter')
  await dialog.getByRole('heading', { name: '第三社区 B 座' }).waitFor()
  await button(dialog, '定位到第三社区 B 座').waitFor()
  assert.equal(await button(dialog, 'B 座').getAttribute('aria-pressed'), 'true')
  await button(dialog, 'C 座').click()
  const url = siteUrl('/?map=campus&place=dorm3-c')
  await page.waitForURL(url)
  await button(dialog, '复制地点链接').click()
  await dialog.getByText('已复制第三社区 C 座的地图链接').waitFor()
  assert.equal(await page.locator('body').getAttribute('data-shared'), url)
  await page.reload()
  await button(dialog, '定位到第三社区 C 座').waitFor()
  await button(dialog, '收起地点面板').click()
  await button(dialog, '展开地点面板').click()
  await dialog.getByRole('heading', { name: '第三社区 C 座' }).waitFor()
  await button(dialog, '整个社区').click()
  await page.waitForURL(siteUrl('/?map=campus&place=dorm3'))
  await button(dialog, '关闭地点信息').click()
  await search.fill('21B')
  await search.press('Enter')
  await dialog.getByText(/暂未核实 B 座/).waitFor()
  await dialog.getByRole('heading', { name: '第二社区' }).waitFor()
  await page.waitForURL(siteUrl('/?map=campus&place=dorm2'))
})

browserTest('在校内成功定位会显示直线距离，坐标不写进链接或存储，校外定位保留视图', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript({ content: `
    let requests = 0
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition(ok) {
        ok({ coords: { longitude: ++requests === 1 ? 114.59136 : 114.41, latitude: 36.65641, accuracy: 23.5 } })
      }
    } })
  ` })
  await page.goto('/?map=campus')
  const dialog = page.getByRole('dialog')
  await dialog.locator('[data-ready=true]').waitFor({ timeout: 20000 })
  const here = dialog.getByRole('img', { name: '我的位置' })
  await button(dialog, '我的位置').click()
  await dialog.getByText(/设备定位精度约 24 米/).waitFor()
  await here.waitFor()
  await button(dialog, '图书馆').click()
  await dialog.getByText('距标注点直线约 350 米').waitFor()
  await page.waitForURL(siteUrl('/?map=campus&place=library'))
  const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  assert.doesNotMatch(storage, /114\.59136|36\.65641/)
  await button(dialog, '我的位置').click()
  await dialog.getByText(/主校区范围外/).waitFor()
  await here.waitFor({ state: 'hidden' })
  await dialog.getByRole('heading', { name: '图书馆' }).waitFor()
  assert.equal(page.url(), siteUrl('/?map=campus&place=library'))
})
