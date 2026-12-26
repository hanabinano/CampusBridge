<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { ArrowLeft, ArrowUpDown, Bike, Check, ChevronRight, Footprints, LocateFixed,
  MapPinned, Maximize, Navigation, PanelLeftClose, Search, X } from '@lucide/vue'
import type { Schema } from '@/api/types'
import { campusClock, campusTimestamp } from '@/composables/presentation'
import DeliveryProgress from './DeliveryProgress.vue'
import RouteGuide from './RouteGuide.vue'
import { closeToStop, framePoints, minutes, modeName, planTrip, type RoutePreview, type TravelMode } from './directions'
import { findPlaces, type Landmark, type Point } from './landmarks'
import { placeKey, sections } from './residences'
import { deliveryTask, formatMetres, landmarkStop, matchSection, nearbyLandmarks, pickedGrid,
  suggestedPlaces, taskStops, type RouteFields, type RouteStop, type StopField } from './routePlaces'
import type { CampusLocation } from './useCampusLocation'
import { useDeliveryJourney } from './useDeliveryJourney'

const props = defineProps<{
  gps: CampusLocation
  task?: Schema<'TaskDetailView'>
  edit?: RouteFields & { category?: string }
  pickFor?: StopField
  place?: Landmark
}>()
const emit = defineEmits<{
  preview: [route: RoutePreview]
  apply: [fields: RouteFields]
  close: []
  hide: []
  fit: [points: Point[]]
  focus: [point: Point]
  notify: [message: string]
  hover: [place?: Landmark]
}>()
const { gps, task, edit } = props
const { fix, position, tracking, locating, following } = gps
const journey = useDeliveryJourney(task, gps)
const isSharing = computed(() => journey.sharing.value !== 'off')
const isTask = !!(task || edit)
const delivery = deliveryTask((task ?? edit)?.category)
const original = task ?? edit ?? {}
const initial = taskStops(original)
const pickup = shallowRef(initial.pickup)
const dropoff = shallowRef(props.place ? landmarkStop(props.place) : initial.dropoff)
const dirty = ref(new Set<StopField>())
const usingDevice = ref(!isTask && !!props.place && !!position.value)
const picker = ref<StopField | undefined>(props.pickFor ??
  (!isTask && !usingDevice.value ? 'pickup' : undefined))
const query = ref('')
const nearby = ref(false)
const body = useTemplateRef('body')
const search = useTemplateRef('search')
const mode = ref<TravelMode>('walk')
const startLabel = delivery ? '取件点' : isTask ? '任务地点' : '起点'
const endLabel = delivery ? '交付点' : '终点'
const title = edit ? '地图选点' : delivery ? '配送路线' : isTask ? '任务路线' : '校园路线'
const device = computed<RouteStop | undefined>(() => position.value
  ? { name: '我的位置', point: position.value, source: 'device' } : undefined)
const fromMine = computed(() => usingDevice.value && !!device.value)
const pickedUp = computed(() => journey.stage.value === 'DELIVERING' || journey.stage.value === 'ARRIVED')
const traveller = computed(() => {
  if (edit) return
  // 旧任务的取件地址未识别时，不能把接单人直接带到收件地点。
  if (task && (pickedUp.value ? !dropoff.value : !pickup.value && task.location)) return
  if (fromMine.value || task && tracking.value && !journey.courier.value) return device.value
  return journey.courier.value
})
const plan = computed(() => planTrip({
  pickup: isTask || !fromMine.value ? pickup.value : undefined,
  dropoff: dropoff.value, mode: mode.value, delivery, traveller: traveller.value,
  pickedUp: pickedUp.value, courier: journey.courier.value
}))
const viewingCourier = computed(() => traveller.value?.source === 'courier')
const metres = computed(() => plan.value.legs.reduce((sum, leg) => sum + leg.length, 0))
const seconds = computed(() => plan.value.legs.reduce((sum, leg) => sum + leg.seconds, 0))
const now = ref(Date.now())
const clock = window.setInterval(() => { now.value = Date.now() }, 15000)
onBeforeUnmount(() => window.clearInterval(clock))
const arrival = computed(() => now.value + seconds.value * 1000)
const late = computed(() => arrival.value > campusTimestamp(task?.deliveryDeadline))
const showArrival = computed(() => task && journey.enabled && journey.stage.value !== 'ARRIVED' &&
  plan.value.live && dropoff.value && metres.value >= 5)
const first = computed(() => plan.value.legs[0])
const near = computed(() => first.value && traveller.value?.source === 'device' && fix.value &&
  closeToStop(fix.value.point, first.value.to, fix.value.accuracy))
const canNavigate = computed(() => !edit && (!isTask || pickedUp.value || !task?.location ? dropoff.value : pickup.value))
const choices = computed(() => {
  if (nearby.value && position.value && !query.value) {
    return nearbyLandmarks(position.value, 6).map(item => ({ place: item.place, tag: formatMetres(item.distance) }))
  }
  const candidates = !query.value ? suggestedPlaces(picker.value === 'pickup' ? original.location : original.deliveryLocation) : []
  const matches = findPlaces(query.value)
  return [...candidates, ...matches.filter(entry => !candidates.includes(entry))].flatMap(place => {
    const match = matchSection(place, query.value)
    const results = query.value && !match.section ? [place, ...sections(place.id)] : [match]
    return results.map(item => ({ place: item, tag: candidates.includes(item) ? '候选地标' : item.category }))
  })
})
const startName = computed(() => !isTask && fromMine.value ? '我的位置' : pickup.value?.name || original.location)
const endName = computed(() => dropoff.value?.name || original.deliveryLocation)
const fields = computed(() => [
  { id: 'pickup' as const, title: startLabel, name: startName.value },
  { id: 'dropoff' as const, title: endLabel, name: endName.value }
])
const manual = computed(() => isTask && (!!original.location && !pickup.value ||
  !!original.deliveryLocation && !dropoff.value))
const inferred = computed(() => {
  if (!isTask) return []
  const labels = []
  if (!dirty.value.has('pickup') && !original.locationPin && original.location && pickup.value &&
      pickup.value.name !== original.location) labels.push(original.location)
  if (!dirty.value.has('dropoff') && !original.deliveryPin && original.deliveryLocation && dropoff.value &&
      dropoff.value.name !== original.deliveryLocation) labels.push(original.deliveryLocation)
  return labels
})
const firstStep = computed(() => {
  if (!first.value) return
  if (near.value) return '已在' + first.value.to.name + '附近，请核对现场位置'
  if (first.value.entryGap > 20) return '先到附近道路，约 ' + formatMetres(first.value.entryGap)
  return first.value.directions[0]?.instruction
})

function frame() {
  following.value = false
  emit('fit', framePoints(plan.value))
}
function scrollTop() { body.value?.scrollTo(0, 0) }
function endPick() {
  query.value = ''
  nearby.value = false
  picker.value = undefined
  emit('hover')
  scrollTop()
}
function choose(field: StopField) {
  endPick()
  picker.value = field
  void nextTick(() => search.value?.focus({ preventScroll: true }))
}

function pick(stop: RouteStop) {
  const field = picker.value
  if (!field) return emit('notify', '先选择要调整的' + startLabel + '或' + endLabel + '。')
  if (field === 'pickup') {
    pickup.value = stop
    usingDevice.value = false
  } else dropoff.value = stop
  dirty.value.add(field)
  endPick()
  if (!isTask && field === 'pickup' && !dropoff.value) picker.value = 'dropoff'
  void nextTick(frame)
}

function pickGround(point: Point) {
  if (!picker.value) return
  const stop = pickedGrid(point)
  if (stop) pick(stop)
  else emit('notify', '请在主校区陆地范围内选点。')
}

function pickPlace(place: Landmark) { pick(landmarkStop(place)) }
defineExpose({ pickGround, pickPlace, isSharing, stopSharing: journey.stopSharing })

function useDevice() {
  if (isTask || picker.value !== 'pickup') return
  usingDevice.value = true
  if (!position.value) gps.request(false)
  if (position.value) deviceReady()
}
function deviceReady() {
  pickup.value = undefined
  endPick()
  if (!dropoff.value) picker.value = 'dropoff'
  else void nextTick(frame)
}
function showNearby() {
  nearby.value = true
  query.value = ''
  if (!position.value && !locating.value) gps.request(false)
}
function swap() {
  if (isTask || fromMine.value) return
  const old = pickup.value
  pickup.value = dropoff.value
  dropoff.value = old
  endPick()
  frame()
}
function navigate() {
  if (tracking.value) {
    gps.stop(true)
    usingDevice.value = false
    void nextTick(frame)
    return
  }
  if (!canNavigate.value) return
  endPick()
  usingDevice.value = true
  gps.request(true)
}
function apply() {
  const fields: RouteFields = {}
  if (dirty.value.has('pickup') && pickup.value?.key) {
    fields.location = pickup.value.name
    fields.locationPin = pickup.value.key
  }
  if (dirty.value.has('dropoff') && dropoff.value?.key) {
    fields.deliveryLocation = dropoff.value.name
    fields.deliveryPin = dropoff.value.key
  }
  if (fields.locationPin || fields.deliveryPin) emit('apply', fields)
}

watch(position, point => {
  if (point && !isTask && usingDevice.value && picker.value === 'pickup') deviceReady()
  if (!point && !locating.value) usingDevice.value = false
})
watch(locating, pending => {
  if (!pending && !position.value) {
    usingDevice.value = false
    nearby.value = false
  }
})
watch(plan, route => emit('preview', route), { immediate: true })
watch(() => !!journey.courier.value, () => { if (!following.value) frame() })
watch(() => journey.stage.value, () => { if (!following.value) frame() })
watch(mode, () => { if (!following.value) frame() })
</script>

<template>
  <aside class="planner" :aria-label="title">
    <header>
      <button type="button" class="square" :aria-label="isTask ? '返回任务' : '返回地点浏览'" @click="emit('close')">
        <ArrowLeft :size="18" />
      </button>
      <h2>{{ title }}</h2>
      <button type="button" class="square" aria-label="收起路线面板" @click="emit('hide')"><PanelLeftClose :size="17" /></button>
    </header>
    <div class="endpoints">
      <button v-for="field in fields" :key="field.id" type="button" class="endpoint"
        :aria-label="'选择' + field.title" :aria-expanded="picker === field.id" @click="picker === field.id ? endPick() : choose(field.id)">
        <i :class="field.id" aria-hidden="true" />
        <span>{{ field.title }}</span><strong :class="{ placeholder: !field.name }">{{ field.name || '搜索或在地图选点' }}</strong>
        <ChevronRight :size="14" aria-hidden="true" />
      </button>
      <button v-if="!isTask && !fromMine && pickup && dropoff" type="button" class="swap" aria-label="交换起终点" @click="swap">
        <ArrowUpDown :size="16" />
      </button>
    </div>
    <div ref="body" class="planner-body">
      <template v-if="picker">
        <div class="picker-bar">
          <Search :size="16" />
          <input ref="search" v-model="query" type="search" maxlength="48" autocomplete="off" placeholder="搜地名、楼号，或轻点地图"
            :aria-label="'搜索' + (picker === 'pickup' ? startLabel : endLabel)" @keydown.enter.prevent="!$event.isComposing && choices[0] && pickPlace(choices[0].place)" />
          <button type="button" aria-label="取消选点" @click="endPick"><X :size="16" /></button>
        </div>
        <button v-if="picker === 'pickup' && !isTask" type="button" class="device" :disabled="locating" @click="useDevice">
          <LocateFixed :size="16" />用我的位置出发
        </button>
        <button v-else type="button" class="device" :disabled="locating" @click="showNearby">
          <LocateFixed :size="16" />{{ nearby && position ? '附近的地标 · 直线距离' : '查找我附近的地标' }}
        </button>
        <p v-if="edit" class="note">确认的标记将随任务公开，请选校门、楼下等公共地点。</p>
        <p v-if="task" class="note">仅调整本次路线，任务约定不变。</p>
        <div class="results" role="group" aria-label="路线地点" @mouseleave="emit('hover')">
          <button v-for="choice in choices" :key="placeKey(choice.place)" type="button"
            :aria-label="choice.place.name" @mouseenter="emit('hover', choice.place)" @focus="emit('hover', choice.place)"
            @blur="emit('hover')" @click="pickPlace(choice.place)">
            <MapPinned :size="15" />{{ choice.place.name }}<small>{{ choice.tag }}</small>
          </button>
          <p v-if="!choices.length" class="note">没有匹配地点。试试简称，或直接在地图上选点。</p>
        </div>
      </template>
      <template v-else>
        <div class="mode-row">
          <div role="group" aria-label="出行方式" class="modes">
            <button v-for="option in (['walk', 'cycle'] as const)" :key="option" type="button" :aria-pressed="mode === option" @click="mode = option">
              <Footprints v-if="option === 'walk'" :size="16" /><Bike v-else :size="17" />{{ modeName(option) }}
            </button>
          </div>
          <button type="button" class="full" @click="frame"><Maximize :size="14" />全程</button>
        </div>
        <div v-if="first" class="estimate" aria-live="polite">
          <div><strong>{{ metres < 5 ? '同一路口' : formatMetres(metres) }}</strong>
            <span v-if="metres >= 5">约 {{ minutes(seconds) }} 分钟</span>
          </div>
          <p v-if="showArrival" class="note" :class="{ late }">
            {{ viewingCourier ? '接单人' : '我' }}预计 {{ campusClock(arrival) }} 到达 · {{ late ? '可能超过交付截止时间' : '未计等待时间' }}
          </p>
          <p v-if="viewingCourier" class="next-step"><Navigation :size="14" />接单人下一站 · {{ first.to.name }}</p>
          <p v-else-if="firstStep && plan.live" class="next-step"><Navigation :size="14" />{{ firstStep }}</p>
          <p v-else class="note">{{ plan.live ? '剩余路程' : '校内路程' }} · {{ mode === 'cycle' ? '步道按推行估算' : '按步行速度估算' }}</p>
        </div>
        <p v-if="plan.missingRoad" class="note">该位置离已知道路较远，请换到附近的主路或楼前。</p>
        <p v-else-if="pickedUp && !dropoff && journey.stage.value !== 'ARRIVED'" class="note">请选择约定交付点，继续规划配送路线。</p>
        <p v-else-if="manual" class="note">有地点无法准确匹配，请点击上方地点在地图确认。</p>
        <p v-else-if="!first" class="note">
          {{ !startName && !endName ? '选择两个地点即可规划校内路线。' :
            edit ? '可继续选另一个地点，也可先确认当前标记。' : '可补选另一个地点，或从我的位置开始导航。' }}
        </p>
        <p v-if="task && dirty.size" class="note">已临时调整路线，不改变任务约定。</p>
        <p v-if="inferred.length" class="note">“{{ inferred.join('”、“') }}”按附近地标估算，请确认具体交接点。</p>
        <button v-if="!edit && (canNavigate || tracking)" type="button" class="cta" @click="navigate">
          <Navigation :size="16" />{{ tracking ? '停止导航' : '从我的位置导航' }}
        </button>
        <DeliveryProgress v-if="journey.enabled" :journey="journey" />
        <RouteGuide v-if="first" :legs="plan.legs" @focus="following = false; emit('focus', $event)" />
        <p class="note">路线参考主校区示意路网，仅计算校内道路，出入口与通行限制以现场为准。</p>
      </template>
    </div>
    <footer v-if="edit && !picker">
      <p class="note">标记将随任务公开。门牌、电话和取件码请私下沟通。</p>
      <button class="cta" type="button" :disabled="!dirty.size" @click="apply"><Check :size="17" />确认选点</button>
    </footer>
  </aside>
</template>

<style scoped src="./route-planner.css"></style>
