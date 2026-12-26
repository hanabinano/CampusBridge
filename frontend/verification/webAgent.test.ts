import assert from 'node:assert/strict'
import test from 'node:test'
import { RunAgentInputSchema } from '@ag-ui/core/schemas'
import { createCampusAgent, agentBase, type Thread } from '../src/api/webAgent'

const base: Thread = { threadId: 'example', timeline: [], pendingInterrupt: null }
const ask = { reason: 'ask_user', message: '请填写送达地点', interruptId: 'q1', surfaceId: 'destination' }
const approval = { reason: 'tool_approval', message: '确认发布', interruptId: 'i1', surfaceId: 'panel_a1', approvalId: 'a1' }
const pendingApproval = { approvalId: 'a1', actionName: 'publish_task', riskSummary: '会公开发布', summary: { draftId: 7 } }
const waiting = { ...base, pendingApproval, pendingInterrupt: approval }
const decision = { kind: 'decision', interruptId: 'i1', approvalId: 'a1', decision: 'approve' } as const
const message = { kind: 'message', text: '请查找主校区正在招募的跑腿任务' } as const
type Pending = Thread['pendingInterrupt']

function fixture(options: { next?: Pending; broken?: boolean; hold?: boolean; unauthorized?: boolean } = {}) {
  const session = {
    sessionVersion: '1', accessToken: 'test-only', refreshed: 0,
    isCurrent(v: string) { return v === this.sessionVersion },
    async renewSession() { this.refreshed++; return 'fresh-token' }
  }
  const requests: string[] = []
  const sent: Array<ReturnType<typeof RunAgentInputSchema.parse>> = []
  let started!: () => void
  const ready = new Promise<void>(resolve => { started = resolve })
  const transport: typeof fetch = async (url, init = {}) => {
    assert.equal(url, agentBase + '/threads/example/runs/stream')
    assert.equal(init.method, 'POST')
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer test-only')
    const body = RunAgentInputSchema.parse(JSON.parse(String(init.body)))
    sent.push(body)
    const { threadId, runId } = body
    assert.equal(threadId, 'example')
    started()
    if (options.hold) {
      return await new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
      })
    }
    if (options.unauthorized) return Response.json({ code: 'AUTHENTICATION_REQUIRED' }, { status: 401 })
    const pending = options.next
    const outcome = pending ? { type: 'interrupt', interrupts: [{
      id: pending.interruptId, reason: pending.reason, message: pending.message,
      metadata: { surfaceId: pending.surfaceId, approvalId: pending.approvalId }
    }] } : { type: 'success' }
    const surfaceId = 'task7'
    const operations = [
      { version: 'v0.9', createSurface: { surfaceId, catalogId: 'https://campusbridge.local/a2ui/v0_9/campus_catalog.json' } },
      { version: 'v0.9', updateComponents: { surfaceId, components: [{ id: 'root', component: 'TaskCard', taskId: 7, title: '归还图书' }] } }
    ]
    const events = [
      { type: 'RUN_STARTED', threadId, runId },
      { type: 'TEXT_MESSAGE_START', messageId: 'msg', role: 'assistant' },
      { type: 'TEXT_MESSAGE_CONTENT', messageId: 'msg', delta: '主' },
      { type: 'TEXT_MESSAGE_CONTENT', messageId: 'msg', delta: '校区' },
      { type: 'TEXT_MESSAGE_END', messageId: 'msg' },
      { type: 'ACTIVITY_SNAPSHOT', activityType: 'a2ui-surface', messageId: surfaceId, content: { a2ui_operations: operations } },
      ...options.broken ? [] : [{ type: 'RUN_FINISHED', threadId, runId, outcome }]
    ]
    const bytes = new TextEncoder().encode(events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join(''))
    const stream = new ReadableStream<Uint8Array>({ start(controller) {
      for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7))
      controller.close()
    } })
    return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } })
  }
  const client = createCampusAgent(session, async <T>(req: { url: string; method: string; baseURL: string }) => {
    assert.equal(req.baseURL, agentBase)
    requests.push(req.method + ' ' + req.url)
    return { ...base, pendingInterrupt: sent.length ? options.next ?? null : null } as T
  }, transport)
  return { client, sent, session, requests, ready }
}

test('创建会话，接收分片文本与任务卡，结束时恢复待回答问题', async () => {
  const { client, sent, requests } = fixture({ next: ask })
  const created = await client.create({ title: '主校区任务' })
  const thread = await client.open(created.threadId)
  let text = ''
  const cards: string[] = []
  const updated = await client.run(thread, message, {
    text(_id, delta) { text += delta },
    surface(id) { cards.push(id) }
  })
  assert.equal(text, '主校区')
  assert.deepEqual(cards, ['task7'])
  assert.equal(updated.pendingInterrupt?.interruptId, 'q1')
  assert.equal(sent[0].messages.length, 1)
  assert.equal(sent[0].messages[0].role, 'user')
  assert.deepEqual(requests, ['POST /threads', 'GET /threads/example', 'GET /threads/example'])
})

test('追问通过 resume 回复，不附带上一轮用户文本', async () => {
  const { client, sent } = fixture({ next: approval })
  const updated = await client.run({ ...base, pendingInterrupt: ask }, { kind: 'answer', interruptId: 'q1', payload: '主校区图书馆' })
  assert.deepEqual(sent[0].messages, [])
  assert.deepEqual(sent[0].resume, [{ interruptId: 'q1', status: 'resolved', payload: '主校区图书馆' }])
  assert.equal(updated.pendingInterrupt?.approvalId, 'a1')
})

for (const choice of ['approve', 'reject'] as const) {
  test('正式操作使用当前审批编号和单次决定 ' + choice, async () => {
    const { client, sent } = fixture()
    await client.run(waiting, { ...decision, decision: choice })
    assert.deepEqual(sent[0].messages, [])
    assert.deepEqual(sent[0].resume, [{ interruptId: 'i1', status: 'resolved',
      payload: { approvalId: 'a1', decisions: [{ type: choice }] } }])
  })
}

test('旧审批和普通消息不能替代当前确认，切换账号后停止提交', async () => {
  const { client, sent, session } = fixture()
  const t = waiting
  await assert.rejects(client.run({ ...base, pendingInterrupt: approval }, decision))
  await assert.rejects(client.run(t, { ...decision, approvalId: 'old' }))
  await assert.rejects(client.run(t, message))
  session.sessionVersion = '2'
  await assert.rejects(client.run(t, decision))
  assert.equal(sent.length, 0)
})

test('普通卡片动作通过 forwardedProps.userAction 提交', async () => {
  const { client, sent } = fixture()
  const action = { name: 'askTask', sourceComponentId: 'button', surfaceId: 'task7', context: { taskId: 7 } }
  await client.run(base, { kind: 'action', ...action })
  assert.deepEqual(sent[0].forwardedProps?.userAction, action)
  assert.deepEqual(sent[0].messages, [])
})

test('断流和登录失效均不自动重发审批', async () => {
  for (const scenario of [{ broken: true }, { unauthorized: true }]) {
    const { client, sent, session } = fixture(scenario)
    await assert.rejects(client.run(waiting, decision))
    assert.equal(sent.length, 1)
    assert.equal(session.refreshed, scenario.unauthorized ? 1 : 0)
  }
})

test('阻止并发点击，停止时同时取消浏览器请求和服务端执行', { timeout: 3000 }, async () => {
  const { client, sent, requests, ready } = fixture({ hold: true })
  const running = assert.rejects(client.run(base, message))
  await ready
  await assert.rejects(client.run(base, message))
  await client.stop()
  await running
  assert.equal(sent.length, 1)
  assert.deepEqual(requests, ['POST /threads/example/runs/' + sent[0].runId + '/cancel'])
})

test('跳过提问属于取消回复，不能跳过审批', async () => {
  const { client, sent } = fixture()
  await client.run({ ...base, pendingInterrupt: ask }, { kind: 'skip', interruptId: 'q1' })
  assert.deepEqual(sent[0].resume, [{ interruptId: 'q1', status: 'cancelled' }])
  await assert.rejects(client.run(waiting, { kind: 'skip', interruptId: 'i1' }))
  assert.equal(sent.length, 1)
})

test('中断恢复仍需匹配最新审批编号，拒绝伪造的面板', async () => {
  const { client, sent } = fixture()
  for (const reason of ['CONNECTION_RETRY', 'AUTHENTICATION_REQUIRED']) {
    const pendingInterrupt = { ...approval, reason }
    await assert.rejects(client.run({ ...waiting, pendingInterrupt: { ...pendingInterrupt, surfaceId: 'other' } }, decision))
    await client.run({ ...waiting, pendingInterrupt }, { ...decision, decision: 'reject' })
  }
  assert.equal(sent.length, 2)
})

test('读取旧记录时保留完整游标，会话归档与记忆请求使用用户令牌对应的接口', async () => {
  const { client, requests } = fixture()
  await client.list(2)
  await client.open('thread', '2026-12-25T11:11:11+08:00|msg:3')
  await client.archive('thread')
  await client.health()
  await client.memories(2)
  await client.saveMemory({ category: 'PREFERENCE', content: '我喜欢跑腿' })
  await client.saveMemory({ category: 'CONSTRAINT', content: '只在周末有空' }, 'memory-1')
  await client.saveProfile({ preferredCampuses: ['主校区'] })
  await client.forget('memory-1')
  assert.deepEqual(requests, [
    'GET /threads?page=2', 'GET /threads/thread?before=2026-12-25T11%3A11%3A11%2B08%3A00%7Cmsg%3A3',
    'DELETE /threads/thread', 'GET /health', 'GET /memories?page=2', 'POST /memories',
    'PATCH /memories/memory-1', 'PATCH /memories/profile', 'DELETE /memories/memory-1'
  ])
})
