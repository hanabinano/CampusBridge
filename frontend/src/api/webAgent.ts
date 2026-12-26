import { HttpAgent, type AgentSubscriber, type RunAgentParameters } from '@ag-ui/client'

export const agentBase = '/api/agent/v1'

export class AssistantError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message)
  }
}

type Session = {
  accessToken: string | null
  sessionVersion: string
  renewSession?(version: string, token: string): Promise<string>
  isCurrent(version: string): boolean
}

type Method = 'GET' | 'POST' | 'DELETE' | 'PATCH'
type RequestFn = <T>(options: {
  method: Method
  baseURL: string
  url: string
  data?: unknown
  timeout?: number
}) => Promise<T>

export type Profile = {
  preferredCampuses?: string[] | null
  preferredTaskCategories?: string[] | null
  typicalAvailableWindows?: string[] | null
  rewardPreference?: string | null
  communicationStyle?: string | null
  privacyPreferences?: { avoidPreciseDormInPublicText?: boolean | null } | null
}
type Page<T> = { items: T[]; page: number; size: number; hasMore: boolean }
export type Memory = {
  memoryId: string
  category: 'PREFERENCE' | 'EXPERIENCE' | 'CONSTRAINT'
  content: string
  source: 'USER_DECLARED' | 'AGENT_INFERRED'
}
export type MemoryWrite = Pick<Memory, 'category' | 'content'>
export type Memories = Page<Memory> & { profile: Profile }
export type ActiveSearch = {
  tool: 'search_open_tasks' | 'list_my_tasks' | 'search_community_posts'
  page: number
  count: number
  hasMore: boolean
  canPaginate: boolean
  selectedPosition?: number | null
}
export type Approval = {
  approvalId: string
  actionName: string
  riskSummary: string
  summary: Record<string, unknown>
}
export type Pending = {
  interruptId: string
  reason: string
  message: string
  surfaceId: string
  approvalId?: string
}
export type ThreadSummary = {
  threadId: string
  title?: string | null
  lastMessagePreview?: string | null
  activeDraftId?: number | null
  updatedAt?: string
}
export interface Thread extends ThreadSummary {
  timeline: Array<{ itemId: string } & (
    { kind: 'message'; role: string; content: string } |
    { kind: 'form_reply'; payload: unknown } |
    { kind: 'surface'; surfaceId: string; operations: unknown[] }
  )>
  pendingInterrupt: Pending | null
  pendingApproval?: Approval | null
  activeSearch?: ActiveSearch | null
  activeTaskContext?: { taskId: number; termsVersion?: number; proofId?: number } | null
  activeDraftVersion?: number | null
  hasMore?: boolean
  nextBefore?: string | null
}
export type Reference = { title?: string; taskId?: number; termsVersion?: number; draftId?: number; draftVersion?: number }
export type Input =
  | { kind: 'message'; text: string }
  | { kind: 'skip'; interruptId: string }
  | { kind: 'answer'; interruptId: string; payload: string | Record<string, unknown> }
  | { kind: 'action'; name: string; surfaceId: string; sourceComponentId: string; context: Record<string, unknown> }
  | { kind: 'decision'; interruptId: string; approvalId: string; decision: 'approve' | 'reject' }

export type Render = {
  text?(messageId: string, delta: string): void
  tool?(name: string): void
  surface?(surfaceId: string, operations: unknown[]): void
}

export function currentApproval(thread: Thread) {
  const { pendingApproval: details, pendingInterrupt: pending } = thread
  if (pending && details && ['tool_approval', 'AUTHENTICATION_REQUIRED', 'CONNECTION_RETRY'].includes(pending.reason) &&
      pending.approvalId === details.approvalId && pending.surfaceId === 'panel_' + details.approvalId) {
    return { details, pending }
  }
}

function prepare(agent: HttpAgent, input: Input, thread: Thread): RunAgentParameters {
  const pending = thread.pendingInterrupt
  if (pending) {
    if (!('interruptId' in input) || input.interruptId !== pending.interruptId) {
      throw new Error('请先处理当前提问或审批')
    }
    agent.pendingInterrupts = [{
      id: pending.interruptId, reason: pending.reason, message: pending.message,
      metadata: { surfaceId: pending.surfaceId, approvalId: pending.approvalId }
    }]
    const resume = (payload: unknown): RunAgentParameters => ({
      resume: [{ interruptId: pending.interruptId, status: 'resolved', payload }]
    })
    if (pending.reason === 'ask_user' && input.kind === 'answer') return resume(input.payload)
    if (pending.reason === 'ask_user' && input.kind === 'skip') {
      return { resume: [{ interruptId: pending.interruptId, status: 'cancelled' }] }
    }
    if (currentApproval(thread) && input.kind === 'decision' && pending.approvalId &&
        pending.approvalId === input.approvalId && ['approve', 'reject'].includes(input.decision)) {
      return resume({ approvalId: input.approvalId, decisions: [{ type: input.decision }] })
    }
    throw new Error('审批或提问已变化，请刷新后重新核对')
  }
  if (thread.pendingApproval) throw new Error('审批信息不完整，请重新读取会话')
  if (input.kind === 'message') {
    const content = input.text.trim()
    if (!content || Array.from(content).length > 8000) throw new Error('请输入 1 至 8000 字')
    agent.addMessage({ id: crypto.randomUUID(), role: 'user', content })
    return {}
  }
  if (input.kind === 'action') {
    const { name, surfaceId, sourceComponentId, context } = input
    return { forwardedProps: { userAction: { name, surfaceId, sourceComponentId, context } } }
  }
  throw new Error('当前没有待处理的提问或审批')
}

/** Create one instance per assistant view. A new SDK transport per turn keeps prior messages off the wire. */
export function createCampusAgent(session: Session, request: RequestFn, transport = globalThis.fetch.bind(globalThis)) {
  const version = session.sessionVersion
  let active: { agent: HttpAgent; path: string; runId: string; stopped: boolean } | undefined
  const current = () => session.isCurrent(version) && !!session.accessToken
  function check() {
    if (!current()) throw new Error('登录会话已改变，请重新打开助手')
  }
  const pathOf = (id: string) => '/threads/' + encodeURIComponent(id)
  async function rest<T>(method: Method, url: string, data?: unknown, timeout?: number) {
    check()
    const result = await request<T>({ method, baseURL: agentBase, url, data, timeout })
    check()
    return result
  }
  const open = (id: string, before?: string) =>
    rest<Thread>('GET', pathOf(id) + (before ? '?before=' + encodeURIComponent(before) : ''))
  const create = (data: Reference = {}) => rest<ThreadSummary>('POST', '/threads', data)
  const list = (page = 1) => rest<Page<ThreadSummary>>('GET', '/threads?page=' + page)
  const archive = (id: string) => rest<void>('DELETE', pathOf(id))
  const health = () => rest<{ mainAgentConfigured?: boolean }>('GET', '/health', undefined, 4000)
  const memories = (page = 1) => rest<Memories>('GET', '/memories?page=' + page)
  const saveMemory = (data: MemoryWrite, id?: string) => id
    ? rest<Memory>('PATCH', '/memories/' + encodeURIComponent(id), data)
    : rest<Memory>('POST', '/memories', data)
  const saveProfile = (profile: Profile) => rest<Profile>('PATCH', '/memories/profile', profile)
  const forget = (id: string) => rest<void>('DELETE', '/memories/' + encodeURIComponent(id))

  async function run(thread: Thread, input: Input, render: Render = {}) {
    check()
    if (active) throw new Error('上一轮尚未完成')
    const path = pathOf(thread.threadId)
    const agent = new HttpAgent({
      threadId: thread.threadId,
      url: agentBase + path + '/runs/stream',
      fetch: async (url, init) => {
        check()
        const headers = new Headers(init.headers)
        const token = session.accessToken!
        headers.set('Authorization', 'Bearer ' + token)
        // Streaming POSTs must never use the notification client's automatic reconnect.
        const response = await transport(url, { ...init, headers, redirect: 'error', credentials: 'same-origin', cache: 'no-store' })
        if (!response.ok) {
          if (response.status === 401 && session.renewSession) {
            await response.body?.cancel()
            await session.renewSession(version, token)
            throw new Error('登录已更新，请查看会话状态后再操作')
          }
          const error = await response.json().catch(() => null)
          throw new AssistantError(typeof error?.message === 'string' ? error.message : '暂时无法连接助手', error?.code)
        }
        if (!response.headers.get('content-type')?.startsWith('text/event-stream')) {
          await response.body?.cancel()
          throw new Error('未收到事件流，请检查代理配置')
        }
        return response
      }
    })
    const trigger = prepare(agent, input, thread)
    const turn = { agent, path, runId: crypto.randomUUID(), stopped: false }
    active = turn
    let finished = false
    let failure: AssistantError | undefined
    const visible = () => current() && !turn.stopped && active === turn
    const subscriber: AgentSubscriber = {
      onToolCallStartEvent({ event }) {
        if (visible()) render.tool?.(event.toolCallName)
      },
      onTextMessageContentEvent({ event }) {
        if (visible()) render.text?.(event.messageId, event.delta)
      },
      onActivitySnapshotEvent({ event }) {
        const operations = event.content.a2ui_operations
        if (visible() && event.activityType === 'a2ui-surface' && Array.isArray(operations)) {
          render.surface?.(event.messageId, operations)
        }
      },
      onRunFinishedEvent({ event }) {
        finished = event.threadId === thread.threadId && event.runId === turn.runId
      },
      onRunErrorEvent({ event }) { failure = new AssistantError(event.message, event.code) }
    }
    try {
      await agent.runAgent({ ...trigger, runId: turn.runId }, subscriber)
      check()
      if (turn.stopped) throw new Error('已请求停止，请核对最新会话')
      if (failure) throw failure
      if (!finished) throw new Error('本轮结果未知，请重新读取会话')
      // Replace the provisional UI with the canonical timeline, including any pending approval.
      return await open(thread.threadId)
    } catch (error) {
      if (turn.stopped) throw new Error('已请求停止，请核对最新会话')
      if (failure?.code === 'AUTHENTICATION_REQUIRED' && current() && session.renewSession) {
        await session.renewSession(version, session.accessToken!)
      }
      throw failure ?? error
    } finally {
      active = undefined
    }
  }

  async function stop() {
    const turn = active
    if (!turn || turn.stopped) return
    turn.stopped = true
    // Disconnecting first can remove the run on the server before /cancel arrives.
    const timer = setTimeout(() => turn.agent.abortRun(), 900)
    try {
      if (current()) await rest('POST', turn.path + '/runs/' + turn.runId + '/cancel', undefined, 1800)
    } catch (cause) {
      if (!(cause instanceof Error && 'status' in cause && cause.status === 404)) throw cause
    } finally {
      clearTimeout(timer)
      turn.agent.abortRun()
    }
  }
  return { list, create, open, archive, run, stop, health, memories, saveProfile, saveMemory, forget }
}
