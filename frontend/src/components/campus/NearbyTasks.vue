<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { ArrowLeft, LocateFixed, RefreshCw, Route, X } from '@lucide/vue'
import { listContent } from '@/api/discovery'
import { taskCategories } from '@/constants/task'
import { formatDeadlineStatus } from '@/composables/presentation'
import { localTasks, type PublicTask, type TaskPin } from './nearbyTasks'
import { formatMetres, deliveryTask, type RouteStop, type RouteFields } from './routePlaces'
import { planTrip, framePoints, type RoutePreview } from './directions'
import type { Point } from './landmarks'

const props = defineProps<{ position?: Point; locating: boolean; visible: boolean }>()
const emit = defineEmits<{
  close: []
  locate: []
  focus: [points: Point[]]
  preview: [route?: RoutePreview]
  plan: [task: RouteFields & Pick<PublicTask, 'category'>]
}>()
const selected = ref<number>()
const list = useTemplateRef('list')
const category = ref<PublicTask['category']>()
const origin = shallowRef<RouteStop>()
const items = shallowRef<PublicTask[]>([])
const now = ref(Date.now())
const total = ref(0)
const error = ref(false)
const loading = ref(false)
let timer = 0
let page = 0
const records = computed(() => localTasks(items.value, origin.value?.point ?? props.position, now.value)
  .filter(record => !category.value || record.item.category === category.value))
const current = computed(() => records.value.find(record => record.id === selected.value))
const pins = computed<TaskPin[]>(() => current.value ? [] : records.value.flatMap(({ id, pickup, item }, index) =>
  pickup ? [{ id, number: index + 1, title: item.title ?? '互助任务', stop: pickup }] : []))
const route = computed(() => {
  if (!current.value) return
  const { pickup, dropoff, item } = current.value
  return planTrip({ pickup, dropoff, mode: 'walk', delivery: deliveryTask(item.category), pickedUp: false })
})

async function fetchTasks(reset = false) {
  if (loading.value) return
  loading.value = true
  error.value = false
  const next = reset ? 1 : page + 1
  try {
    const result = await listContent({ itemTypes: ['TASK'], sortBy: 'DEADLINE', page: next, size: 30 })
    const batch = result.items ?? []
    if (reset) selected.value = undefined
    items.value = reset ? batch : items.value.concat(batch)
    total.value = batch.length ? result.total ?? 0 : items.value.length
    now.value = Date.now()
    page = next
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

function choose(id?: number) {
  selected.value = id
  if (id) void nextTick(() => list.value?.querySelector('article.selected')?.scrollIntoView({ block: 'nearest' }))
  emit('focus', route.value ? framePoints(route.value) : [])
}
function orderBy(stop?: RouteStop) {
  origin.value = stop
  selected.value = undefined
  if (stop) emit('focus', [stop.point])
  else emit('locate')
  list.value?.scrollTo(0, 0)
}
function plan({ location, deliveryLocation, category, locationPin, deliveryPin }: PublicTask) {
  emit('plan', { location, deliveryLocation, category, locationPin, deliveryPin })
}
defineExpose({ pins, choose, orderBy })
watch([route, () => props.visible], () => { if (props.visible) emit('preview', route.value) }, { immediate: true })
onMounted(() => {
  void fetchTasks(true)
  timer = window.setInterval(() => { now.value = Date.now() }, 30000)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <aside aria-label="附近任务" class="nearby">
    <header>
      <button type="button" aria-label="返回地点浏览" @click="emit('close')"><ArrowLeft :size="18" /></button>
      <h2>附近任务</h2>
      <button type="button" aria-label="刷新公开任务" :disabled="loading" @click="fetchTasks(true)"><RefreshCw :size="16" /></button>
    </header>
    <div class="center">
      <button type="button" class="locate" :disabled="locating" @click="orderBy()">
        <LocateFixed :size="15" />{{ position && !origin ? '重新定位' : '定位排序' }}
      </button>
      <span v-if="origin || position">距{{ origin?.name ?? '我' }}的直线距离</span>
      <span v-else>也可点击地图选择参照点</span>
    </div>
    <nav aria-label="按任务品类筛选">
      <button type="button" :aria-pressed="!category" @click="category = undefined; choose()">全部</button>
      <button v-for="(label, key) in taskCategories" :key="key" type="button" :aria-pressed="category === key"
        @click="category = key; choose()">{{ label.slice(0, 2) }}</button>
    </nav>
    <div ref="list" class="nearby-list" role="group" aria-label="正在招募的任务">
      <article v-for="({ item, id, pickup, distance }, index) in records" :key="id" :class="{ selected: current?.id === id }">
        <button type="button" class="record" :aria-pressed="current?.id === id" @click="choose(current?.id === id ? undefined : id)">
          <span class="index">{{ index + 1 }}</span>
          <strong>{{ item.title }}</strong>
          <X v-if="current?.id === id" :size="14" />
          <span class="address">{{ [item.location, item.deliveryLocation].filter(Boolean).join(' → ') || '待确认地点' }}</span>
          <span class="meta">
            <b v-if="distance !== undefined">{{ formatMetres(distance) }}</b><b v-else-if="!pickup">地点待确认</b>
            <span v-if="item.rewardType === 'ONLINE'">{{ item.rewardAmount }} 积分</span>
            <span v-if="item.deadline">{{ formatDeadlineStatus(item.deadline, now, '招募').text }}</span>
          </span>
        </button>
        <div v-if="current?.id === id" class="links">
          <button type="button" @click="plan(item)"><Route :size="14" />规划路线</button>
          <router-link :to="{ name: 'task-detail', params: { taskId: id } }">查看任务</router-link>
        </div>
      </article>
      <p v-if="loading" role="status">正在加载公开任务…</p>
      <p v-else-if="error" role="alert">暂时无法加载，<button type="button" @click="fetchTasks(!items.length)">重试</button></p>
      <p v-else-if="!records.length">暂无匹配的招募任务</p>
      <button v-if="items.length < total && !loading && !error" class="more" type="button" @click="fetchTasks()">加载更多任务</button>
    </div>
    <p>只标出可识别的公开任务地点 · 已载入 {{ items.length }} 条</p>
  </aside>
</template>

<style scoped>
.nearby {
  position: absolute;
  z-index: 5;
  inset: var(--map-gap) auto var(--map-gap) var(--map-gap);
  background: white;
  width: var(--panel-size);
  display: flex;
  flex-direction: column;
  padding: 15px;
  box-shadow: var(--map-shadow);
  border-radius: 22px;
  overflow: hidden;
}
button {
  color: inherit;
  background: none;
  border: none;
  min-height: 34px;
  padding: 0 7px;
  cursor: pointer;
  border-radius: 10px;
}
button:hover { background: #f5f1f8; }
header, nav, .meta, .center, .links, .locate, .links button { display: flex; align-items: center; gap: 6px; }
h2 { margin: 0 auto 0 0; font-size: 18px; }
header button { display: grid; place-items: center; }
.center { margin-block: 10px; font-size: 12px; color: #71687b; line-height: 1.6; }
.locate { flex: none; background: #f7eefb; color: var(--color-brand); font-weight: 620; }
nav { padding-bottom: 9px; border-bottom: 1px solid #ede9f0; }
nav button { flex: 1; font-size: 13px; color: #61586c; }
nav button[aria-pressed=true] { background: var(--color-brand); color: white; font-weight: 570; }
.nearby-list { overflow-y: auto; overscroll-behavior: contain; min-height: 0; flex: 1; }
article { padding: 4px; margin-top: 6px; border: 1px solid transparent; border-radius: 13px; }
article.selected { border-color: #e7d8ee; background: #fbf8fc; }
.record { display: grid; width: 100%; padding: 8px 4px; grid-template-columns: 23px minmax(0, 1fr) auto; text-align: left; gap: 5px 9px; }
.index { grid-row: 1 / 4; display: grid; place-items: center; background: #f1e6f6; color: var(--color-brand); border-radius: 8px; height: 23px; font-size: 12px; font-weight: 660; }
strong { overflow-wrap: anywhere; font-size: 14px; line-height: 1.55; }
.address, .meta { grid-column: 2 / 4; font-size: 12px; line-height: 1.5; color: #6d6675; overflow-wrap: anywhere; }
.meta { flex-wrap: wrap; }
.meta b { color: #0a7668; font-weight: 600; }
.links { margin: 0 6px 6px 33px; justify-content: space-between; color: var(--color-brand); font-size: 13px; font-weight: 560; }
.links a { display: block; padding: 8px 12px; border-radius: 10px; color: white; background: var(--color-brand); }
p { font-size: 11px; color: #766f80; margin: 10px auto 0; text-align: center; }
.more { width: 100%; color: var(--color-brand); }
@media (max-width: 800px) and (orientation: portrait), (max-width: 600px) {
  .nearby { position: relative; inset: auto; width: 100%; height: min(52dvh, 500px); flex: none; border-radius: 20px 20px 0 0; padding: 8px 15px 13px; }
  .center { margin-block: 6px; }
  h2 { font-size: 16px; }
}
</style>
