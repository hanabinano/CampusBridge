<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { ChevronRight, MapPinned, Route } from '@lucide/vue'
import type { Schema } from '@/api/types'
import { describeLeg, planLeg } from '@/components/campus/directions'
import { deliveryTask, taskStops, type RouteFields, type StopField } from '@/components/campus/routePlaces'
import { lakeOutline, mainRoads, paths } from '@/components/campus/sitePlan'
import type { Point } from '@/components/campus/landmarks'

const props = defineProps<{ task?: Schema<'TaskDetailView'>; edit?: RouteFields & { category?: string } }>()
const emit = defineEmits<{ choose: [stop: StopField] }>()
const CampusMap = defineAsyncComponent(() => import('@/components/campus/CampusMap.vue'))
const open = ref(false)
const source = computed(() => props.task ?? props.edit ?? {})
const stops = computed(() => taskStops(source.value))
const delivery = computed(() => deliveryTask(source.value.category))
const working = computed(() => delivery.value && !!props.task?.myRole && props.task?.status === 'IN_PROGRESS')
const route = computed(() => {
  const { pickup, dropoff } = stops.value
  return pickup && dropoff ? planLeg(pickup, dropoff, 'walk') : undefined
})
const headline = computed(() => {
  if (route.value) return '步行 ' + describeLeg(route.value)
  if (stops.value.pickup && stops.value.dropoff) return '查看校内标记'
  return stops.value.pickup?.name ?? stops.value.dropoff?.name ?? '在地图上确认地点'
})
const subline = computed(() => {
  if (working.value) return '配送进度与导航'
  if (props.edit) return '调整公开标记'
  return delivery.value ? '查看配送路线' : '查看任务路线'
})
const view = computed(() => {
  const points = route.value?.points
  if (!points?.length) return
  const x = points.map(p => p[0]), z = points.map(p => p[1])
  const left = Math.min(...x), right = Math.max(...x), top = Math.min(...z), bottom = Math.max(...z)
  const height = Math.max(225, (right - left) / 1.45, bottom - top) * 1.42
  return { box: [(left + right) / 2 - height * .78, (top + bottom) / 2 - height / 2, height * 1.56, height].join(' '),
    radius: height * .063, start: points[0], end: points[points.length - 1] }
})
const line = (points: Point[]) => points.map(p => p.join(',')).join(' ')
const streets = [...mainRoads, ...paths].map(road => 'M' + line(road)).join('')
const lake = line(lakeOutline)

function showRoute() {
  if (props.edit) emit('choose', stops.value.pickup && !stops.value.dropoff ? 'dropoff' : 'pickup')
  else open.value = true
}
watch(() => [props.task?.id, props.task?.status, props.task?.termsVersion, props.task?.myRole], (next, previous) => {
  if (next.some((value, i) => value !== previous[i])) open.value = false
})
</script>

<template>
  <button v-if="!edit || stops.pickup || stops.dropoff" type="button" class="task-route" :aria-label="subline" @click="showRoute">
    <svg v-if="view && route" :viewBox="view.box" class="strip" aria-hidden="true">
      <polygon :points="lake" fill="#b3dee4" />
      <path :d="streets" stroke="white" stroke-width="2" vector-effect="non-scaling-stroke" fill="none" />
      <polyline :points="line(route.points)" stroke="currentColor" fill="none" stroke-width="2.7"
        stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
      <circle v-for="(point, index) in [view.start, view.end]" :key="index" :cx="point[0]" :cy="point[1]"
        :r="view.radius" :fill="index ? 'currentColor' : '#118675'" stroke="white" stroke-width="1.5" vector-effect="non-scaling-stroke" />
    </svg>
    <span v-else class="strip"><MapPinned :size="22" aria-hidden="true" /></span>
    <span class="route-text">
      <strong>{{ headline }}</strong>
      <span><Route :size="13" aria-hidden="true" />{{ subline }}</span>
    </span>
    <ChevronRight :size="18" aria-hidden="true" />
  </button>
  <Teleport to="body">
    <CampusMap v-if="open && task" :task="task" @close="open = false" />
  </Teleport>
</template>

<style scoped>
.task-route {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 13px 9px 9px;
  width: 100%;
  min-width: 0;
  border-radius: 15px;
  border: 1px solid #e9dfef;
  background: #fbf9fc;
  color: var(--color-brand);
  cursor: pointer;
  text-align: left;
}
.task-route:hover { border-color: #cba8d7; background: #faf5fc; }
.strip { width: 82px; height: 52px; border-radius: 9px; background: #e5efe9; flex: none; }
span.strip { width: 52px; background: #f1e8f6; display: grid; place-items: center; }
.route-text { display: grid; gap: 4px; flex: 1; min-width: 0; }
.route-text strong { color: #352d3d; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.route-text > span { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 550; }
@media (max-width: 450px) {
  .task-route { gap: 9px; padding: 7px; }
  .strip { width: 68px; height: 44px; }
  .route-text strong { font-size: 13px; }
}
</style>
