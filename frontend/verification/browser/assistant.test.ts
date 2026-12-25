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
