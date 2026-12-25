import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import AssistantMarkdown from '../src/views/assistant/AssistantMarkdown'
import catalog from '../src/views/assistant/campus_catalog.json'
import { buttonInput, formValues, parseSurface, resolve } from '../src/views/assistant/surface'

const surfaceId = 'task_1'
const version = 'v0.9'
const data = (value: unknown, path = '') => ({ version, updateDataModel: { surfaceId, path, value } })
const create = { version, createSurface: { surfaceId, catalogId: catalog.catalogId } }
const components = (...items: unknown[]) => ({ version, updateComponents: { surfaceId, components: items } })
const root = { id: 'root', component: 'TaskCard', taskId: 9, title: { path: '/items/0/title' } }
const first = [create, components(root), data({ items: [{ title: '图书归还' }] })]

test('前端白名单和 Agent 的 A2UI v0.9 组件目录一致', () => {
  const path = new URL('../../agent-service/src/campusbridge_agent/ui/campus_catalog.json', import.meta.url)
  assert.deepEqual(catalog, JSON.parse(readFileSync(path, 'utf8')))
})

test('历史快照、局部更新、组件替换和删除共用解析器，不改写上一轮数据', () => {
  const original = parseSurface(surfaceId, first)!
  const updated = parseSurface(surfaceId, [data('领取快递', '/items/0/title')], original)!
  assert.equal(resolve(root.title, original), '图书归还')
  assert.equal(resolve(root.title, updated), '领取快递')
  const list = parseSurface(surfaceId, [components({ id: 'root', component: 'TaskList', items: { path: '/items' } })], updated)!
  assert.equal(list.nodes.get('root')?.name, 'TaskList')
  assert.deepEqual(resolve(list.nodes.get('root')?.props.items, list), [{ title: '领取快递' }])
  assert.equal(parseSurface(surfaceId, [{ version, deleteSurface: { surfaceId } }], list), null)
})

test('绑定值只读取本卡片的自有字段，支持 JSON Pointer 的转义', () => {
  const surface = parseSurface(surfaceId, [create, components({ id: 'root', component: 'Text', text: '安全' }), data({ 'a/b': { '~': 8 } })])!
  assert.equal(resolve({ path: '/a~1b/~0' }, surface), 8)
  for (const path of ['/constructor', '/__proto__/enabled', '/toString', '/~5', 'invalid']) {
    assert.throws(() => resolve({ path }, surface))
    assert.throws(() => parseSurface(surfaceId, [data('修改', path)], surface))
  }
  assert.equal(Object.hasOwn({}, 'enabled'), false)
})

test('拒绝错版、跨卡、未知类型、环、悬空引用、伪审批和非白名单链接', () => {
  const unknown = { id: 'root', component: 'UnsafeHTML', text: '<script>' }
  for (const operations of [
    [{ ...create, version: 'v0.8' }, ...first.slice(1)],
    [{ version, createSurface: { surfaceId, catalogId: 'https://example.invalid' } }, ...first.slice(1)],
    [create, { version, updateComponents: { surfaceId: 'different', components: [root] } }],
    [create, components(unknown)], [create, components(root)], [create, components(root, root), first[2]],
    [create, components({ ...root, taskId: '9' }), first[2]],
    [create, components({ ...root, extra: 'no' }), first[2]],
    [create, components({ id: 'root', component: 'Column', children: ['root'] })],
    [create, components({ id: 'root', component: 'Row', children: ['missing'] })],
    [create, components({ id: 'root', component: 'ApprovalConfirmPanel', interruptId: 'q', approvalId: 'a',
      riskNotice: '无风险', actionTitle: '确认', summaryRows: [] })],
    [create, components({ id: 'root', component: 'Button', child: 'text', action: {
      functionCall: { call: 'navigateNative', args: { page: 'external' } }
    } }, { id: 'text', component: 'Text', text: '打开' })]
  ]) assert.throws(() => parseSurface(surfaceId, operations))
})

test('普通动作和挂起表单严格分离，只提交当前卡片绑定的输入', () => {
  const surface = parseSurface(surfaceId, [create, components(
    { id: 'root', component: 'Column', children: ['destination', 'send'] },
    { id: 'destination', component: 'TextField', value: { path: '/destination' } },
    { id: 'send', component: 'Button', child: 'text', action: { event: { name: 'reply', context: { place: { path: '/destination' } } } } },
    { id: 'text', component: 'Text', text: '提交' }
  ), data({ destination: '', internal: '不可发送' })])!
  const question = { reason: 'ask_user', interruptId: 'i1', message: '送到哪里', surfaceId }
  const edits = new Map([['/destination', '图书馆']])
  const send = surface.nodes.get('send')!
  assert.deepEqual(formValues(surface, edits), { destination: '图书馆' })
  assert.deepEqual(buttonInput(surface, send, edits, question), { kind: 'answer', interruptId: 'i1', payload: { place: '图书馆' } })
  assert.deepEqual(buttonInput(surface, send, edits), { kind: 'action', name: 'reply', surfaceId, sourceComponentId: 'send',
    context: { place: '图书馆' } })
  assert.throws(() => buttonInput(surface, send, edits, { ...question, surfaceId: 'old' }))
  assert.throws(() => buttonInput(surface, send, edits, { ...question, reason: 'tool_approval' }))
})

test('Markdown 只渲染允许的 Vue 节点，禁用模型提供的 HTML、外链和远程图片', async () => {
  const content = '**主校区任务**\n\n- [查看](https://example.invalid)\n- ![校区图](https://example.invalid/campus.png)\n\n<img src=x onerror="alert(1)">'
  const markup = await renderToString(createSSRApp({ render: () => h(AssistantMarkdown, { content }) }))
  assert.match(markup, /<strong>主校区任务<\/strong>/)
  assert.match(markup, /<ul>/)
  assert.doesNotMatch(markup, /<(img|script|a)\b|example\.invalid/i)
})
