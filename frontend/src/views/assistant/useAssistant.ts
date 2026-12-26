import { computed, nextTick, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { request } from '@/api/http'
import {
  AssistantError, createCampusAgent, type Input, type Reference, type Thread, type ThreadSummary
} from '@/api/webAgent'
import { announceChange } from '@/composables/tabChanges'
import { clearFeedMemory } from '@/composables/feedMemory'
import { useSessionStore } from '@/stores/session'
import { usePointsStore } from '@/stores/points'
import { useTaskOverviewStore } from '@/stores/task-overview'
import { display, toolLabel } from './labels'
import { parseSurface, positive, type Surface } from './surface'

type Row = { id: string; role: 'assistant' | 'user'; content?: string; surface?: Surface }
type Timeline = Thread['timeline']
function asId(value: unknown) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && positive(Number(value)) ? Number(value) : undefined
}
function errorMessage(cause: unknown) {
  if (cause instanceof AssistantError && cause.code === 'APPROVAL_STALE') return '内容有变化，请核对最新记录并重新发起确认'
  if (cause instanceof AssistantError && cause.code === 'WRITE_ALREADY_ATTEMPTED') return '已尝试执行，请先到我的任务核对结果'
  return cause instanceof Error && cause.message && !/failed to fetch|networkerror|load failed|aborted/i.test(cause.message)
    ? cause.message : '与助手的连接中断，请核对会话与业务记录'
}

function surfaceRow(id: string, operations: unknown[], previous?: Surface): Row | undefined {
  // Approvals are rendered separately and only after a canonical GET.
  if (id.startsWith('panel_')) return
  try {
    const surface = parseSurface(id, operations, previous)
    if (surface) return { id: 'surface:' + id, role: 'assistant', surface }
  } catch {
    return { id: 'surface:' + id, role: 'assistant', content: '这张卡片暂时无法展示，请到业务详情查看。' }
  }
}

function historyRows(items: Timeline) {
  const result: Row[] = []
  for (const item of items) {
    if (item.kind === 'surface') {
      const row = surfaceRow(item.surfaceId, item.operations)
      if (row) result.push(row)
    } else if (item.kind === 'form_reply') {
      result.push({ role: 'user', id: item.itemId, content: item.payload == null ? '已跳过补充' : display(item.payload) })
    } else {
      result.push({ role: item.role === 'user' ? 'user' : 'assistant', id: item.itemId, content: item.content })
    }
  }
  return result
}

export function useAssistant() {
  const session = useSessionStore()
  const version = session.sessionVersion
  const route = useRoute()
  const router = useRouter()
  const overview = useTaskOverviewStore()
  const points = usePointsStore()
  let client = createCampusAgent(session, request)
  let epoch = 0
  let listing = 0
  let created = ''
  const thread = shallowRef<Thread>()
  const rows = shallowRef<Row[]>([])
  const history = shallowRef<ThreadSummary[]>([])
  const page = ref(0)
  const more = ref(false)
  const loadingHistory = ref(false)
  const historyError = ref('')
  const text = ref('')
  const error = ref('')
  const status = ref('')
  const running = ref(false)
  const stopping = ref(false)
  const loading = ref(false)
  const blocked = ref(false)
  const modelMissing = ref(false)
  const checkingModel = ref(false)
  const scroll = useTemplateRef<HTMLElement>('timeline')
  const folded = ref(true)
  const busy = computed(() => running.value || loading.value || stopping.value)
  const pending = computed(() => thread.value?.pendingInterrupt)
  const approval = computed(() => {
    const id = pending.value?.surfaceId
    const item = thread.value?.timeline.find(i => i.kind === 'surface' && i.surfaceId === id)
    if (item?.kind !== 'surface') return undefined
    try { return parseSurface(item.surfaceId, item.operations) ?? undefined } catch { return undefined }
  })
  const reference = computed<Reference>(() => {
    if (route.params.threadId) return {}
    const taskId = asId(route.query.taskId)
    if (taskId) return { taskId, termsVersion: asId(route.query.termsVersion) }
    const draftId = asId(route.query.draftId)
    return draftId ? { draftId, draftVersion: asId(route.query.draftVersion) } : {}
  })
  const current = (op: number) => op === epoch && session.isCurrent(version)
  const threadLink = (id = '') => ({ name: 'assistant', params: { threadId: id } })

  async function checkModel() {
    if (checkingModel.value) return
    checkingModel.value = true
    error.value = ''
    try {
      const health = await client.health()
      modelMissing.value = health.mainAgentConfigured === false
    } catch {
      // Older gateways may not expose health. The stream endpoint remains authoritative.
      if (modelMissing.value) error.value = '暂时无法检查助手配置，请稍后重试'
    } finally { checkingModel.value = false }
  }
  const initialCheck = checkModel()

  async function loadHistory(next = 1) {
    const seq = ++listing
    loadingHistory.value = true
    historyError.value = ''
    try {
      const response = await client.list(next)
      if (seq !== listing) return
      const prior = next === 1 ? [] : history.value
      history.value = [...new Map([...prior, ...response.items].map(item => [item.threadId, item])).values()]
      page.value = next
      more.value = response.hasMore
    } catch (cause) {
      if (seq === listing) historyError.value = errorMessage(cause)
    } finally {
      if (seq === listing) loadingHistory.value = false
    }
  }

  function follow(force = false) {
    const element = scroll.value
    if (!element || (!force && element.scrollHeight - element.scrollTop - element.clientHeight > 96)) return
    void nextTick(() => {
      const panel = element.querySelector<HTMLElement>('[data-card="ApprovalConfirmPanel"]')
      element.scrollTop = panel ? panel.offsetTop - 12 : element.scrollHeight
    })
  }

  function restore(value: Thread, jump = false) {
    thread.value = value
    rows.value = historyRows(value.timeline)
    blocked.value = false
    follow(jump || !!value.pendingInterrupt)
  }

  async function load(before?: string) {
    const id = String(route.params.threadId || '')
    if (!id || busy.value) return
    const op = epoch
    const element = scroll.value
    loading.value = true
    error.value = ''
    try {
      const value = await client.open(id, before)
      if (!current(op)) return
      if (before && thread.value) {
        const height = element?.scrollHeight ?? 0
        const seen = new Set(thread.value.timeline.map(item => item.itemId))
        const older = value.timeline.filter(item => !seen.has(item.itemId))
        restore({ ...value, timeline: [...older, ...thread.value.timeline] })
        await nextTick()
        if (element) element.scrollTop += element.scrollHeight - height
      } else restore(value, true)
    } catch (cause) {
      if (!current(op)) return
      error.value = errorMessage(cause)
      if (!before) blocked.value = true
    } finally {
      if (current(op)) loading.value = false
    }
  }

  function reset() {
    epoch++
    void client.stop().catch(() => {})
    client = createCampusAgent(session, request)
    thread.value = undefined
    rows.value = []
    folded.value = true
    error.value = status.value = text.value = ''
    loading.value = blocked.value = running.value = stopping.value = false
  }

  watch(() => route.fullPath, () => {
    if (route.name !== 'assistant') return
    if (created && route.params.threadId === created) return
    reset()
    void load()
  }, { immediate: true })
  void loadHistory()
  onScopeDispose(() => {
    epoch++
    listing++
    void client.stop().catch(() => {})
  })

  function start() {
    if (busy.value) return
    if (route.params.threadId || Object.keys(route.query).length) void router.push(threadLink())
    else reset()
  }

  async function archive(id: string) {
    if (busy.value) return
    const op = epoch
    loading.value = true
    try {
      await client.archive(id)
      if (!current(op)) return
      if (route.params.threadId === id) await router.replace(threadLink())
      void loadHistory()
    } catch (cause) {
      if (current(op)) historyError.value = errorMessage(cause)
    } finally {
      if (current(op)) loading.value = false
    }
  }

  function reflectDecision() {
    const id = thread.value?.activeTaskContext?.taskId
    if (id) announceChange({ kind: 'task', taskId: id, action: 'updated' })
    else clearFeedMemory('TASK')
    void overview.refresh()
    if (points.account) void points.reload()
  }

  async function submit(input: Input, fromComposer = false) {
    if (busy.value || blocked.value || modelMissing.value) return
    const op = epoch
    const api = client
    const previousText = text.value
    loading.value = true
    error.value = ''
    try {
      await initialCheck
      if (!current(op) || modelMissing.value) return
      if (!thread.value) {
        if (route.params.threadId || input.kind !== 'message') return
        const { taskId, draftId } = reference.value
        // Conversation previews already come from the server. Do not copy raw input into titles.
        const title = taskId ? '任务 #' + taskId : draftId ? '草稿 #' + draftId : undefined
        const result = await api.create({ ...reference.value, title })
        if (!current(op)) return
        created = result.threadId
        try { await router.replace(threadLink(created)) } finally { created = '' }
        if (!current(op)) return
        const opened = await api.open(result.threadId)
        if (!current(op)) return
        restore(opened, true)
      }
      const active = thread.value!
      loading.value = false
      running.value = true
      status.value = '正在处理'
      if (fromComposer) text.value = ''
      const content = input.kind === 'message' ? input.text : input.kind === 'answer' ? display(input.payload) : ''
      if (content) rows.value = [...rows.value, { id: 'outgoing', role: 'user', content }]
      follow(true)
      const result = await api.run(active, input, {
        tool(name) { if (current(op)) status.value = toolLabel(name) },
        text(id, delta) {
          if (!current(op)) return
          status.value = '正在回复'
          const last = rows.value.at(-1)
          const key = 'stream:' + id
          if (last?.id === key) rows.value = [...rows.value.slice(0, -1), { ...last, content: last.content + delta }]
          else rows.value = [...rows.value, { id: key, role: 'assistant', content: delta }]
          follow()
        },
        surface(id, operations) {
          if (!current(op)) return
          const existing = rows.value.find(item => item.surface?.id === id)
          const next = surfaceRow(id, operations, existing?.surface)
          const kept = rows.value.filter(item => item.id !== 'surface:' + id)
          rows.value = !next ? kept : existing ? rows.value.map(item => item === existing ? next : item) : [...kept, next]
          follow()
        }
      })
      if (current(op)) restore(result)
    } catch (cause) {
      if (!current(op)) return
      if (fromComposer) text.value = previousText
      error.value = errorMessage(cause)
      if (cause instanceof AssistantError && cause.code === 'SERVICE_UNAVAILABLE' && cause.message === '主模型尚未配置') {
        modelMissing.value = true
        error.value = ''
      }
      const id = String(route.params.threadId || '')
      if (id) {
        blocked.value = true
        try {
          const recovered = await api.open(id)
          if (current(op)) restore(recovered)
        } catch {
          if (current(op)) error.value += '。请重新读取会话后再操作'
        }
      }
    } finally {
      if (current(op)) {
        loading.value = running.value = false
        status.value = ''
        if (input.kind === 'decision' && input.decision === 'approve') reflectDecision()
        void loadHistory()
      }
    }
  }

  function send() {
    const content = text.value.trim()
    if (!content || (pending.value && pending.value.reason !== 'ask_user')) return
    void submit(pending.value
      ? { kind: 'answer', interruptId: pending.value.interruptId, payload: content }
      : { kind: 'message', text: content }, true)
  }

  async function stop() {
    if (!running.value || stopping.value) return
    const op = epoch
    stopping.value = true
    try { await client.stop() } catch {
      if (current(op)) error.value = '请核对最新会话，已发生的业务操作无法撤销'
    } finally {
      if (current(op)) stopping.value = false
    }
  }

  return {
    thread, rows, history, page, more, loadingHistory, historyError, text, error, status, running,
    stopping, loading, blocked, folded, busy, pending, approval, reference,
    modelMissing, checkingModel, checkModel,
    threadLink, loadHistory, load, start, archive, submit, send, stop
  }
}
