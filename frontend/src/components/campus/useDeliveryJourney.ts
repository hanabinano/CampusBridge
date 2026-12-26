import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { deliveryApi, type DeliveryStage, type Journey } from '@/api/delivery'
import { ApiError } from '@/api/http'
import type { Schema } from '@/api/types'
import { insideCampus } from './landmarks'
import { deliveryTask, type RouteStop } from './routePlaces'
import { sharingGrid, type CampusLocation } from './useCampusLocation'

const stageNames = { TO_PICKUP: '前往取件', DELIVERING: '配送中', ARRIVED: '已到达' }
const nextAction = {
  TO_PICKUP: '出发取件',
  DELIVERING: '已取件，开始配送',
  ARRIVED: '标记已到达'
}

export function useDeliveryJourney(task: Schema<'TaskDetailView'> | undefined, gps: CampusLocation) {
  const enabled = !!(task?.id && task.myRole && task.providerId && task.termsVersion &&
    deliveryTask(task.category) && task.status === 'IN_PROGRESS')
  const provider = enabled && task?.myRole === 'PROVIDER'
  const api = enabled ? deliveryApi(task!.id!) : undefined
  const termsVersion = task?.termsVersion
  const stage = ref<DeliveryStage>()
  const ready = ref(false)
  const paused = ref(false)
  const busy = ref(false)
  const courier = shallowRef<RouteStop>()
  const accuracy = ref<number>()
  const updated = ref('')
  const error = ref('')
  const sharing = ref<'off' | 'waiting' | 'active'>('off')
  const shareNotice = ref('')
  const stageName = computed(() => stage.value ? stageNames[stage.value] : '待出发')
  const next = computed<DeliveryStage | undefined>(() => {
    if (!provider || !ready.value || paused.value || stage.value === 'ARRIVED') return
    return !stage.value ? 'TO_PICKUP' : stage.value === 'TO_PICKUP' ? 'DELIVERING' : 'ARRIVED'
  })
  const action = computed(() => next.value ? nextAction[next.value] : '')
  let reading = false
  let readVersion = 0
  let watching = false
  let poll = 0
  let expiry = 0
  let generation = 0
  let lease: string | undefined
  let leaseTimer = 0
  let reportTimer = 0
  let sending = false
  let lastReport = 0
  let sequence = 0
  let trackingForShare = false

  function clearPosition() {
    window.clearTimeout(expiry)
    courier.value = undefined
    accuracy.value = undefined
    updated.value = ''
  }

  function revoke(id: string) {
    void api?.stop({ leaseId: id }).catch(() => {
      if (watching && sharing.value === 'off') shareNotice.value = '已停止上报，网络异常时最后的位置最多保留 60 秒。'
    })
  }

  function stopSharing(note = '') {
    generation++
    window.clearTimeout(leaseTimer)
    window.clearTimeout(reportTimer)
    sending = false
    lastReport = sequence = 0
    sharing.value = 'off'
    shareNotice.value = note
    if (lease) revoke(lease)
    lease = undefined
    // 若是为本次共享启动的定位，撤销时一起关闭。此前主动开始的导航可继续。
    const stopTracking = trackingForShare && gps.tracking.value
    trackingForShare = false
    if (stopTracking) gps.stop(true)
  }

  function display(data: Journey, elapsed: number) {
    error.value = ''
    ready.value = true
    stage.value = data.stage
    clearPosition()
    if (data.stage === 'ARRIVED') {
      stopSharing()
      return
    }
    const point = data.position
    if (provider || !point || point.x == null || point.z == null || !point.updatedAt ||
        !point.expiresAt || !data.serverTime || !insideCampus([point.x, point.z])) return
    // 以服务端时钟扣除往返延迟，哪怕轮询失败或设备时钟偏慢也不能展示过期位置。
    const ttl = Date.parse(point.expiresAt) - Date.parse(data.serverTime) - elapsed
    if (!Number.isFinite(ttl) || ttl <= 0 || ttl > 60000) return
    courier.value = { point: [point.x, point.z], name: '接单人', source: 'courier' }
    accuracy.value = point.accuracy
    updated.value = new Date(point.updatedAt).toLocaleTimeString('zh-CN', { hour12: false })
    expiry = window.setTimeout(clearPosition, ttl)
  }

  function problem(cause: unknown) {
    const finished = cause instanceof ApiError && [400, 401, 403, 404, 409].includes(cause.status ?? 0)
    error.value = finished ? '任务或登录状态已变化，请刷新任务详情。' : '配送进度暂时无法更新，请稍后重试。'
    if (finished) {
      paused.value = true
      clearPosition()
      stopSharing()
    }
  }

  async function refresh() {
    if (!api || !watching || paused.value || reading || busy.value || stage.value === 'ARRIVED') return
    const version = ++readVersion
    const start = performance.now()
    reading = true
    try {
      const journey = await api.read()
      if (version === readVersion) display(journey, performance.now() - start)
    } catch (cause) {
      if (version === readVersion) problem(cause)
    } finally {
      reading = false
    }
  }

  async function advance() {
    if (!api || !termsVersion || !next.value || busy.value || !watching) return
    const version = ++readVersion
    busy.value = true
    try {
      const journey = await api.advance({ stage: next.value, termsVersion })
      if (version === readVersion) display(journey, 0)
    } catch (cause) {
      if (version === readVersion) problem(cause)
    } finally {
      busy.value = false
    }
  }

  async function send() {
    const fix = gps.fix.value
    if (!api || !termsVersion || !fix || sending || !watching || document.hidden ||
        sharing.value === 'off' || !gps.tracking.value || !next.value) return
    const grid = sharingGrid(fix)
    if (!grid) return stopSharing('当前位置无法安全取整到校园网格，已停止共享。')
    if (Date.now() - fix.time > 30000) return stopSharing('定位已过期，已停止共享。')
    window.clearTimeout(reportTimer)
    const delay = lastReport + 5000 - Date.now()
    if (delay > 0) {
      reportTimer = window.setTimeout(send, delay)
      return
    }
    const token = generation
    sending = true
    try {
      if (!lease) {
        const result = await api.start({ termsVersion })
        if (token !== generation) {
          if (result.leaseId) revoke(result.leaseId)
          return
        }
        if (!result.leaseId) return stopSharing('暂时无法开启共享，请重试。')
        lease = result.leaseId
        leaseTimer = window.setTimeout(() => stopSharing('本次共享已满 30 分钟。'), 1800000)
      }
      if (document.hidden || !watching || Date.now() - fix.time > 30000) return stopSharing()
      lastReport = Date.now()
      await api.report({ ...grid, leaseId: lease, sequence: ++sequence })
      if (token === generation) sharing.value = 'active'
    } catch {
      if (token === generation) stopSharing('位置未能更新，已停止共享。请检查网络和任务状态。')
    } finally {
      if (token === generation) {
        sending = false
        if (fix !== gps.fix.value) void send()
      }
    }
  }

  function startSharing() {
    if (!next.value || !watching || sharing.value !== 'off' || document.hidden) return
    generation++
    shareNotice.value = ''
    sharing.value = 'waiting'
    trackingForShare = !gps.tracking.value
    if (trackingForShare) gps.request(true)
    if (!gps.tracking.value) return stopSharing('未获取定位，未开启共享。')
    void send()
  }

  watch(gps.fix, (current, previous) => {
    if (!current && previous && gps.tracking.value && sharing.value !== 'off') stopSharing('定位中断，已停止共享。')
    else void send()
  }, { flush: 'sync' })
  watch(gps.tracking, active => {
    if (!active && sharing.value !== 'off') stopSharing('定位已关闭，已停止共享。')
  }, { flush: 'sync' })

  function suspend() {
    watching = false
    readVersion++
    window.clearInterval(poll)
    clearPosition()
    stopSharing()
  }
  function visibility() {
    if (document.hidden) return suspend()
    if (!api || watching) return
    watching = true
    void refresh()
    poll = window.setInterval(refresh, 10000)
  }
  onMounted(() => {
    if (!api) return
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', suspend)
    window.addEventListener('pageshow', visibility)
    visibility()
  })
  onBeforeUnmount(() => {
    suspend()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', suspend)
    window.removeEventListener('pageshow', visibility)
  })
  return { enabled, provider, stage, stageName, ready, busy, action, sharing, shareNotice,
    courier, accuracy, updated, error, refresh, advance, startSharing, stopSharing }
}
