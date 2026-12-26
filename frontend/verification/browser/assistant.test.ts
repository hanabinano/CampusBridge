import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import type { RunAgentInput } from '@ag-ui/core'
import type { Thread } from '../../src/api/webAgent'
import catalog from '../../src/views/assistant/campus_catalog.json'
import { browserTest, button, result, token } from './fixture'

const id = 'th_test'
const path = '/assistant/' + id
const base: Thread = { threadId: id, title: '校园互助', timeline: [], pendingInterrupt: null }
const question = { reason: 'ask_user', message: '送到哪里？', surfaceId: 'place', interruptId: 'q1' }
const approval = { reason: 'tool_approval', message: '发布任务', interruptId: 'i1', surfaceId: 'panel_a1', approvalId: 'a1' }
const approvalData = { approvalId: 'a1', actionName: 'publish_task', riskSummary: '将冻结 8 积分', summary: { draftId: 7, rewardAmount: 8 } }
const complete: Thread = { ...base, timeline: [{ kind: 'message', itemId: 'answer', role: 'assistant', content: '本次操作已处理' }] }

function surface(surfaceId: string, root: Record<string, unknown>, model: Record<string, unknown> = {}) {
  const operations = [
    { version: 'v0.9', createSurface: { surfaceId, catalogId: catalog.catalogId } },
    { version: 'v0.9', updateComponents: { surfaceId, components: [{ id: 'root', ...root }] } },
    { version: 'v0.9', updateDataModel: { surfaceId, path: '', value: model } }
  ]
  return { kind: 'surface' as const, itemId: 'surface:' + surfaceId, surfaceId, operations }
}
function waiting(interruptId = approval.interruptId): Thread {
  return {
    ...base, pendingInterrupt: approval, pendingApproval: approvalData,
    timeline: [surface(approval.surfaceId, {
      component: 'ApprovalConfirmPanel', interruptId, approvalId: 'a1', actionTitle: '发布任务',
      riskNotice: '将冻结 8 积分', summaryRows: [{ key: 'rewardAmount', value: 8 }]
    })]
  }
}

async function mock(page: Page, initial: Thread, replies: Thread[] = [], options: { incomplete?: boolean; stale?: boolean } = {}) {
  let thread = initial
  const creates: Record<string, unknown>[] = []
  const turns: RunAgentInput[] = []
  const invalid: string[] = []
  const auth: string[] = []
  await page.route('**/api/agent/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const endpoint = request.method() + ' ' + url.pathname.slice('/api/agent/v1'.length)
    auth.push(request.headers().authorization)
    if (endpoint === 'GET /health') return result(route, { mainAgentConfigured: true })
    if (endpoint === 'GET /threads') return result(route, { items: [{ threadId: id, title: thread.title }], page: 1, size: 20, hasMore: false })
    if (endpoint === 'POST /threads') {
      creates.push(request.postDataJSON())
      return result(route, { threadId: id })
    }
    if (endpoint === 'GET /threads/' + id) {
      if (url.searchParams.get('before') === 'before|01') return result(route, {
        ...base, timeline: [{ kind: 'message', itemId: 'earlier', role: 'user', content: '较早的需求' }]
      })
      return result(route, thread)
    }
    if (endpoint === 'POST /threads/' + id + '/runs/stream') {
      const body: RunAgentInput = request.postDataJSON()
      turns.push(body)
      thread = replies.shift() ?? complete
      if (options.stale) return route.fulfill({
        status: 409, json: { code: 'APPROVAL_STALE', message: '审批已经过期，请重新核对' }
      })
      const event = { threadId: id, runId: body.runId }
      const events = [
        { type: 'RUN_STARTED', ...event },
        { type: 'TEXT_MESSAGE_START', messageId: 'message', role: 'assistant' },
        { type: 'TEXT_MESSAGE_CONTENT', messageId: 'message', delta: '临时回答' },
        { type: 'TEXT_MESSAGE_END', messageId: 'message' },
        ...options.incomplete ? [] : [{ type: 'RUN_FINISHED', outcome: { type: 'success' }, ...event }]
      ]
      return route.fulfill({ contentType: 'text/event-stream', body: events.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') })
    }
    invalid.push(endpoint)
    return route.fulfill({ status: 404 })
  })
  return { turns, creates, verify() {
    assert.deepEqual(invalid, [])
    assert.ok(auth.length > 0 && auth.every(value => value === 'Bearer ' + token))
  } }
}

browserTest('助手只在发送时建会话，保留任务版本、历史卡片、早期消息和业务链接', async page => {
  const card = surface('task9', { component: 'TaskList', items: { path: '/tasks' } }, {
    tasks: [{ id: 9, title: '图书馆取书', rewardType: 'ONLINE', rewardAmount: 8, campus: '主校区' }]
  })
  const state = await mock(page, base, [{ ...base, timeline: [card], hasMore: true, nextBefore: 'before|01' }])
  await page.goto('/assistant?taskId=9&termsVersion=3')
  await page.getByText('任务 #9', { exact: true }).waitFor()
  assert.equal(state.creates.length, 0)
  const field = page.getByRole('textbox', { name: '给助手发消息' })
  await field.fill('查一下要求')
  await field.press('Enter')
  await page.waitForURL('**' + path)
  await page.getByText('图书馆取书').waitFor()
  assert.equal(state.creates[0].taskId, 9)
  assert.equal(state.creates[0].termsVersion, 3)
  assert.equal(state.turns.length, 1)
  assert.equal(state.turns[0].messages.length, 1)
  assert.equal(await page.getByText('临时回答').count(), 0)
  await page.reload()
  await button(page, '加载更早的消息').click()
  await page.getByText('较早的需求').waitFor()
  const link = page.getByRole('link', { name: '图书馆取书' })
  assert.equal(await link.getAttribute('href'), '/tasks/9')
  assert.equal(await link.count(), 1)
  state.verify()
})

browserTest('手机恢复澄清表单，提交后刷新审批，重复点击确认仅发送一次决定', async page => {
  await page.setViewportSize({ width: 360, height: 760 })
  const ask = { ...base, pendingInterrupt: question, timeline: [
    surface('place', { component: 'TextField', label: '送达地点', value: { path: '/destination' } }, { destination: '' })
  ] }
  const state = await mock(page, ask, [waiting(), complete])
  await page.goto(path)
  await page.getByLabel('送达地点').fill('主校区图书馆')
  await button(page, '提交补充信息').click()
  await page.getByText('将冻结 8 积分').waitFor()
  assert.deepEqual(state.turns[0].resume, [{ interruptId: 'q1', status: 'resolved', payload: { destination: '主校区图书馆' } }])
  await page.reload()
  const confirm = button(page, '确认执行')
  await confirm.waitFor()
  assert.equal(await page.getByLabel('给助手发消息').count(), 0)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await confirm.evaluate(el => { (el as HTMLButtonElement).click(); (el as HTMLButtonElement).click() })
  await page.getByText('本次操作已处理').waitFor()
  assert.equal(state.turns.length, 2)
  assert.deepEqual(state.turns[1].messages, [])
  assert.deepEqual(state.turns[1].resume, [{ interruptId: 'i1', status: 'resolved', payload: {
    approvalId: 'a1', decisions: [{ type: 'approve' }]
  } }])
  assert.equal(await confirm.count(), 0)
  state.verify()
})

browserTest('恢复旧面板时无法确认，普通消息也不能替代审批', async page => {
  const state = await mock(page, waiting('old'))
  await page.goto(path)
  await page.getByText('待确认的内容不完整', { exact: false }).waitFor()
  assert.equal(await button(page, '确认执行').count(), 0)
  assert.equal(await page.getByLabel('给助手发消息').count(), 0)
  assert.equal(state.turns.length, 0)
  state.verify()
})

for (const kind of ['stale', 'incomplete'] as const) {
  browserTest('助手遇到' + (kind === 'stale' ? '审批失效' : '流式响应中断') + '时重新读取状态且不重发决定', async page => {
    const state = await mock(page, waiting(), [complete], { [kind]: true })
    await page.goto(path)
    await button(page, '拒绝').click()
    await page.getByText('本次操作已处理').waitFor()
    await page.getByRole('link', { name: '核对我的任务' }).waitFor()
    assert.equal(state.turns.length, 1)
    assert.deepEqual(state.turns[0].resume?.[0].payload, { approvalId: 'a1', decisions: [{ type: 'reject' }] })
    assert.equal(await button(page, '确认执行').count(), 0)
    state.verify()
  })
}

browserTest('助手未配置模型时不创建空会话，仍可读取历史，配置后可重试', async page => {
  const state = await mock(page, base)
  let configured = false
  await page.route('**/api/agent/v1/health', route => result(route, { mainAgentConfigured: configured }))
  await page.goto('/assistant')
  await page.getByText('管理员尚未配置主模型', { exact: false }).waitFor()
  await page.getByRole('link', { name: '校园互助' }).first().waitFor()
  const input = page.getByRole('textbox', { name: '给助手发消息' })
  assert.equal(await input.isDisabled(), true)
  assert.equal(state.creates.length, 0)
  configured = true
  await button(page, '重新检查').click()
  await input.fill('主校区有什么任务？')
  await input.press('Enter')
  await page.getByText('本次操作已处理').waitFor()
  assert.equal(state.creates.length, 1)
  state.verify()
})

browserTest('刷新后按最近的搜索翻页与查看指定序号，不让客户端指定业务编号', async page => {
  await page.setViewportSize({ width: 360, height: 740 })
  const search = { tool: 'search_community_posts' as const, page: 1, count: 2, hasMore: true, canPaginate: true }
  const state = await mock(page, { ...base, activeSearch: search }, [
    { ...base, activeTaskContext: { taskId: 8 }, activeSearch: { ...search, page: 2, hasMore: false, selectedPosition: 1 } }, complete
  ])
  await page.goto(path)
  assert.equal(await button(page, '上一页').count(), 0)
  await button(page, '下一页').click()
  await page.getByText('校园帖子 · 第 2 页').waitFor()
  await page.getByRole('link', { name: '上次查看的任务 #8' }).waitFor()
  await page.reload()
  await button(page, '上一页').waitFor()
  assert.equal(await button(page, '下一页').count(), 0)
  const input = page.getByRole('textbox', { name: '给助手发消息' })
  await input.fill('先不要翻页')
  assert.equal(await button(page, '看详情').isDisabled(), true)
  await input.clear()
  await page.getByRole('combobox', { name: '选择列表序号' }).selectOption('2')
  await button(page, '看详情').click()
  await page.getByText('本次操作已处理').waitFor()
  assert.equal(state.turns.length, 2)
  assert.equal(state.turns[0].messages[0].content, '沿用刚才的校园帖子列表，看下一页。')
  assert.equal(state.turns[1].messages[0].content, '沿用刚才的校园帖子列表，查看本页第 2 条的详情。')
  assert.equal(state.turns[1].messages.length, 1)
  assert.equal(await page.getByRole('navigation', { name: '接着查询' }).count(), 0)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  state.verify()
})

browserTest('手机上管理记忆，限制输入长度、保留失败内容、取消或确认删除，偏好单独保存', async page => {
  await page.setViewportSize({ width: 360, height: 720 })
  const state = await mock(page, base)
  const entries: { memoryId: string; category: string; content: string; source: string }[] = []
  const writes: string[] = []
  await page.route('**/api/agent/v1/memories**', async route => {
    const request = route.request()
    const key = request.method() + ' ' + new URL(request.url()).pathname.slice('/api/agent/v1'.length)
    if (key === 'GET /memories') return result(route, { items: entries, page: 1, hasMore: false, profile: {} })
    writes.push(key)
    if (key === 'DELETE /memories/m-1') {
      entries.length = 0
      return result(route, null)
    }
    const data = request.postDataJSON()
    if (key === 'PATCH /memories/profile') return result(route, data)
    if (data.content.includes('取件码')) return route.fulfill({
      status: 400, json: { code: 'VALIDATION_FAILED', message: '请去掉隐私内容' }
    })
    entries[0] = { memoryId: 'm-1', source: 'USER_DECLARED', ...data }
    return result(route, entries[0])
  })
  await page.goto('/assistant')
  await button(page, '偏好与记忆').click()
  await button(page, '添加记忆').click()
  const input = page.getByRole('textbox', { name: '记忆内容' })
  await input.fill('周'.repeat(201))
  assert.equal(await button(page, '保存记忆').isDisabled(), true)
  await input.fill('请记住取件码')
  await button(page, '保存记忆').click()
  await page.getByText('请去掉隐私内容', { exact: false }).first().waitFor()
  assert.equal(await input.inputValue(), '请记住取件码')
  await input.fill('我周六上午有空')
  await page.getByRole('radio', { name: '限制' }).check()
  await button(page, '保存记忆').click()
  await page.getByText('我周六上午有空', { exact: true }).waitFor()
  assert.equal(entries[0].category, 'CONSTRAINT')
  await button(page, '编辑记忆').click()
  await input.fill('我周三上午有空')
  await button(page, '保存记忆').click()
  await page.getByText('我周三上午有空', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await button(page, '删除记忆').click()
  await button(page, '取消').click()
  await page.getByText('删除记忆？').waitFor({ state: 'hidden' })
  assert.equal(entries.length, 1)
  await button(page, '删除记忆').click()
  await button(page, '删除').click()
  await page.getByText('还没有保存的记忆').waitFor()
  await button(page, '任务偏好').click()
  await page.getByLabel('沟通偏好').fill('优先用中文')
  await button(page, '保存偏好').click()
  await page.getByText('偏好已保存').waitFor()
  assert.deepEqual(writes, ['POST /memories', 'POST /memories', 'PATCH /memories/m-1', 'DELETE /memories/m-1', 'PATCH /memories/profile'])
  assert.equal(state.creates.length, 0)
  state.verify()
})

browserTest('连续表单复用同一张卡片时按中断编号清空旧选择，保留选项类型', async page => {
  const picker = (interruptId: string, label: string, selected: number[], multiple = false): Thread => ({
    ...base, pendingInterrupt: { ...question, message: label, interruptId },
    timeline: [surface('place', {
      component: 'ChoicePicker', label, value: { path: '/places' },
      options: [{ value: 1, label: '图书馆' }, { value: 2, label: '体育馆' }],
      variant: multiple ? 'multipleSelection' : 'mutuallyExclusive'
    }, { places: selected })]
  })
  const state = await mock(page, picker('pick1', '取件地点', [1]), [
    picker('pick2', '送达地点', []), picker('pick3', '经过地点', [2], true), complete
  ])
  await page.goto(path)
  const choose = page.getByRole('combobox', { name: '取件地点' })
  assert.equal(await choose.inputValue(), '1')
  await choose.selectOption('2')
  await button(page, '提交补充信息').click()
  const next = page.getByRole('combobox', { name: '送达地点' })
  assert.equal(await next.inputValue(), '')
  await button(page, '提交补充信息').click()
  await page.getByText('请填写要补充的信息').waitFor()
  assert.equal(state.turns.length, 1)
  await next.selectOption('1')
  await button(page, '提交补充信息').click()
  const multiple = page.getByRole('listbox', { name: '经过地点' })
  await multiple.selectOption(['1', '2'])
  await button(page, '提交补充信息').click()
  await page.getByText('本次操作已处理').waitFor()
  assert.deepEqual(state.turns.map(turn => turn.resume), [
    [{ interruptId: 'pick1', status: 'resolved', payload: { places: [2] } }],
    [{ interruptId: 'pick2', status: 'resolved', payload: { places: [1] } }],
    [{ interruptId: 'pick3', status: 'resolved', payload: { places: [1, 2] } }]
  ])
  state.verify()
})
