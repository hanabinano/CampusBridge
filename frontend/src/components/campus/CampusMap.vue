<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Eye, Focus, Hand, Layers, LocateFixed, MapPin, Maximize2, Minus, Navigation2, Package, PanelLeftOpen, Plus, X
} from '@lucide/vue'
import type { Schema } from '@/api/types'
import { usePageTitle } from '@/composables/usePageTitle'
import CampusLocator from './CampusLocator.vue'
import CampusPlaces from './CampusPlaces.vue'
import CampusRouteLayer from './CampusRouteLayer.vue'
import NearbyTasks from './NearbyTasks.vue'
import { layoutPins } from './nearbyTasks'
import RoutePlanner from './RoutePlanner.vue'
import { framePoints, type RoutePreview } from './directions'
import { landmarkStop, pickedGrid, type RouteFields, type StopField } from './routePlaces'
import { useCampusLocation } from './useCampusLocation'
import { createControls } from './controls'
import { outline } from './geometry'
import { findPlaces, landmarks, overview, type Category, type Landmark } from './landmarks'
import { placeMarkers, routeAreas, type ReservedArea } from './markers'
import { placeIcon } from './placeIcons'
import { placeFromKey, placeKey, requestedSection, sections } from './residences'
import type { createCampusScene } from './scene'
import { closeUps, flatMaximumZoom, maximumZoom, metricScale, minimumZoom, type View } from './view'

const props = defineProps<{
  task?: Schema<'TaskDetailView'>
  edit?: RouteFields & { category?: string }
  pickFor?: StopField
}>()
const emit = defineEmits<{ close: []; apply: [fields: RouteFields] }>()
const taskMap = !!(props.task || props.edit)
const planning = ref(taskMap)
const planner = useTemplateRef('planner')
const nearby = ref(false)
const nearbyTasks = useTemplateRef<InstanceType<typeof NearbyTasks>>('nearbyTasks')
const selectedTask = shallowRef<Schema<'TaskDetailView'>>()
const trip = shallowRef<RoutePreview>()
const target = shallowRef<Landmark>()
const route = useRoute()
const router = useRouter()
const dialog = useTemplateRef('dialog')
const map = useTemplateRef('map')
const canvas = useTemplateRef('canvas')
const preview = useTemplateRef('preview')
const markers = useTemplateRef<HTMLButtonElement[]>('markers')
const userDot = useTemplateRef('userDot')
const status = ref<'loading' | 'ready' | 'flat'>('loading')
const flat = computed(() => status.value === 'flat')
const active = shallowRef<Landmark>()
const hovered = shallowRef<Landmark>()
usePageTitle(() => taskMap ? undefined : planning.value ? '校园路线' : nearby.value ? '附近任务' :
  [active.value?.name, '主校区地图'].filter(Boolean).join(' · '))
const panelHidden = ref(false)
const query = ref('')
const category = ref<Category>()
const labels = ref(true)
const closeUp = ref(false)
const detail = computed(() => !planning.value && !nearby.value && status.value === 'ready' && active.value &&
  !active.value.section && !overhead.value && closeUps[active.value.id])
const panMode = ref(false)
const places = computed(() => findPlaces(query.value, category.value))
const current = shallowRef<View>()
const overhead = computed(() => !!current.value?.overhead)
const panning = computed(() => flat.value || overhead.value || panMode.value)
const scale = computed(() => current.value && metricScale(current.value.scale))
const showLocator = computed(() => current.value && current.value.zoom >= 1.8 && current.value.height > 395)
const highlight = computed(() => {
  const place = hovered.value && hovered.value !== active.value ? hovered.value
    : !planning.value && overhead.value && labels.value ? active.value : undefined
  return place && current.value ? outline(current.value, place) : ''
})
const notice = ref('')
const shared = ref('')
const gps = useCampusLocation(message, (point, first) => {
  if (first && !planning.value && !nearby.value) dismiss()
  controls?.locate(point)
})
const { locating, position, fix, tracking, following } = gps
const distance = computed(() => {
  if (!position.value || !active.value) return
  const [x, z] = position.value
  const metres = Math.hypot(x - active.value.point[0], z - active.value.point[1])
  return metres < 15 ? '已在标注点附近' : '距标注点直线约 ' + Math.round(metres / 10) * 10 + ' 米'
})
const buttons = new Map<string, HTMLButtonElement>()
const reserved = shallowRef<ReservedArea[]>([])
const taskPins = computed(() => {
  const pins = nearbyTasks.value?.pins
  if (!nearby.value || planning.value || !current.value || !pins?.length) return []
  const excluded = reserved.value.slice()
  if (position.value) {
    const [x, y] = current.value.project(position.value)
    excluded.push([x - 15, y - 15, x + 15, y + 15])
  }
  return layoutPins(pins, current.value, excluded)
})
let observer: ResizeObserver | undefined
let scene: ReturnType<typeof createCampusScene> | undefined
let controls: ReturnType<typeof createControls> | undefined
let alive = true
let messageTimer = 0

function message(text: string) {
  window.clearTimeout(messageTimer)
  notice.value = text
  messageTimer = window.setTimeout(() => { notice.value = '' }, 4700)
}

function pin(place: Landmark) {
  if (active.value?.id === place.id) return active.value
  return hovered.value?.id === place.id ? hovered.value : place
}

function drawLabels() {
  const view = current.value
  if (!alive || !view) return
  const candidates = planning.value || nearby.value ? landmarks : closeUp.value ? places.value.filter(place => place.id !== active.value?.id) : places.value
  const areas = reserved.value.slice()
  for (const leg of trip.value?.legs ?? []) areas.push(...routeAreas(view, leg.points))
  for (const { x, y } of taskPins.value) areas.push([x - 17, y - 35, x + 17, y + 3])
  for (const stop of [trip.value?.pickup, trip.value?.dropoff, trip.value?.courier]) {
    if (!stop) continue
    const [x, y] = view.project(stop.point)
    areas.push([x - 29, y - 40, x + 29, y + (stop.source === 'courier' ? 38 : 8)])
  }
  placeMarkers(view, labels.value ? candidates : [], buttons, {
    active: !planning.value && !nearby.value && labels.value && !closeUp.value ? active.value : undefined,
    hovered: labels.value && hovered.value?.id !== active.value?.id ? hovered.value : undefined, here: position.value,
    filtered: !planning.value && !!(category.value || query.value.trim()), reserved: areas
  })
  if (userDot.value) {
    userDot.value.hidden = !position.value
    if (position.value) {
      const [x, y] = view.project(position.value)
      userDot.value.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0) translate(-50%, -50%)'
    }
  }
}

function measureTools() {
  if (!map.value) return
  const { left, top } = map.value.getBoundingClientRect()
  const areas: ReservedArea[] = []
  for (const element of dialog.value!.querySelectorAll('[data-map-tool]')) {
    const box = element.getBoundingClientRect()
    if (box.width && box.height) areas.push([box.left - left, box.top - top, box.right - left, box.bottom - top])
  }
  reserved.value = areas
  drawLabels()
}

function display(view: View, moving: boolean) {
  if (!alive) return
  if (scene) {
    try {
      scene.render(view, moving)
    } catch (error) {
      if (import.meta.env.DEV) console.warn('校园地图渲染失败', error)
      void fallback()
      return
    }
    status.value = 'ready'
  } else if (preview.value) {
    const [x, y] = view.project(overview.center)
    const size = Math.min(view.width, view.height) * view.zoom
    const image = preview.value.style
    image.backgroundSize = size + 'px ' + size + 'px'
    image.backgroundPosition = (x - size / 2) + 'px ' + (y - size / 2) + 'px'
  }
  current.value = view
  drawLabels()
}

function start() {
  if (!map.value) return
  controls = createControls(map.value, {
    flat: flat.value, onView: display, panMode: () => panMode.value, onSelect: select,
    onHover: place => { hovered.value = place },
    onGround: point => {
      if (planning.value) return planner.value?.pickGround(point)
      if (nearby.value) {
        const stop = pickedGrid(point)
        if (stop) nearbyTasks.value?.orderBy(stop)
        else message('请在主校区陆地范围内选点。')
      }
    },
    onGesture: () => { following.value = false }
  })
  if (trip.value) controls.fit(framePoints(trip.value), false)
  else if (active.value) controls.focus(active.value, false)
  else if (position.value) controls.locate(position.value)
}

async function fallback() {
  if (!alive || flat.value) return
  closeUp.value = false
  status.value = 'flat'
  controls?.dispose()
  controls = undefined
  scene?.dispose()
  scene = undefined
  await nextTick()
  if (alive && preview.value) start()
}

function toggleDetail() {
  if (!active.value || !detail.value) return
  closeUp.value = !closeUp.value
  controls?.focus(active.value, true, closeUp.value)
}

function dismiss() {
  closeUp.value = false
  active.value = undefined
  hovered.value = undefined
  shared.value = ''
  notice.value = ''
}

function select(place: Landmark) {
  following.value = false
  if (planning.value) {
    panelHidden.value = false
    planner.value?.pickPlace(place)
    return
  }
  if (nearby.value) {
    panelHidden.value = false
    nearbyTasks.value?.orderBy(landmarkStop(place))
    return
  }
  dismiss()
  if (!places.value.some(item => item.id === place.id)) {
    category.value = undefined
    query.value = ''
  }
  active.value = place
  panelHidden.value = false
  labels.value = true
  controls?.focus(place)
}

function selectResult(place: Landmark) {
  const letter = requestedSection(query.value)
  const section = letter && sections(place.id).find(item => item.section === letter)
  select(section || place)
  if (letter && !section) message('暂未核实 ' + letter + ' 座的具体位置，已显示整个社区。')
}

function reset() {
  following.value = false
  if (planning.value || nearby.value) return controls?.reset()
  dismiss()
  category.value = undefined
  labels.value = true
  query.value = ''
  panMode.value = false
  controls?.reset()
}

function filter(value?: Category) {
  dismiss()
  category.value = value
  labels.value = true
  controls?.reset()
}

function search(value: string) {
  dismiss()
  query.value = value
  labels.value = true
  controls?.reset(false)
}

function locate() {
  if (locating.value) return
  if (tracking.value && position.value) {
    following.value = true
    controls?.locate(position.value)
  } else gps.request(false)
}

function toggleTasks() {
  panelHidden.value = false
  hovered.value = undefined
  trip.value = undefined
  closeUp.value = false
  nearby.value = !nearby.value
  following.value = false
  if (!nearby.value && active.value) controls?.focus(active.value)
  else controls?.reset()
}

function planTask(item: Schema<'TaskDetailView'>) {
  selectedTask.value = item
  startPlan()
}

function startPlan(place?: Landmark) {
  target.value = place
  closeUp.value = false
  hovered.value = undefined
  planning.value = true
  following.value = false
  void nextTick(() => controls?.fit(trip.value ? framePoints(trip.value) : []))
}

function leavePlan() {
  if (taskMap) return emit('close')
  if (tracking.value) gps.stop(true)
  planning.value = false
  selectedTask.value = undefined
  trip.value = undefined
  hovered.value = undefined
  if (nearby.value) {
    void nextTick(() => controls?.fit(trip.value ? framePoints(trip.value) : []))
    return
  }
  if (active.value) controls?.focus(active.value)
  else controls?.reset()
}

async function copyLink() {
  if (!active.value) return
  const place = active.value
  const href = router.resolve({ name: 'home', query: { map: 'campus', place: placeKey(place) } }).href
  const link = location.protocol === 'file:' ? href : new URL(href, location.origin).href
  try {
    await navigator.clipboard.writeText(link)
    if (alive && active.value === place) message(location.protocol === 'file:'
      ? '已复制地点片段，可替换本地文件地址中 # 及之后的内容。' : '已复制' + place.name + '的地图链接')
  } catch {
    if (active.value === place) shared.value = link
  }
}

function keyAction(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const pan = event.shiftKey || panning.value
  const actions: Record<string, () => void> = {
    ArrowLeft: () => pan ? controls?.pan(-86, 0) : controls?.rotate(-1),
    ArrowRight: () => pan ? controls?.pan(86, 0) : controls?.rotate(1),
    ArrowUp: () => pan ? controls?.pan(0, -86) : controls?.zoom(1.4),
    ArrowDown: () => pan ? controls?.pan(0, 86) : controls?.zoom(1 / 1.4),
    '+': () => controls?.zoom(1.4), '=': () => controls?.zoom(1.4), '-': () => controls?.zoom(1 / 1.4), Home: reset
  }
  if (Object.hasOwn(actions, event.key)) {
    event.preventDefault()
    following.value = false
    actions[event.key]()
  }
}

watch([places, active, hovered, labels, closeUp, position, trip], drawLabels, { flush: 'post' })
watch(() => nearbyTasks.value?.pins, drawLabels, { flush: 'post' })
watch([planning, nearby, panelHidden], measureTools, { flush: 'post' })
watch(active, place => {
  if (taskMap) return
  // 只替换当前地图记录，连续看楼后仍能一次后退回原动态列表。
  const id = place && placeKey(place)
  if (route.query.map === 'campus' && route.query.place !== id) {
    void router.replace({ query: { ...route.query, place: id } })
  }
})

watch(() => route.query.place, key => {
  if (taskMap || route.query.map !== 'campus' || key === (active.value && placeKey(active.value))) return
  const place = placeFromKey(String(key))
  if (place) return select(place)
  const wasSelected = !!active.value
  reset()
  if (key === undefined) return
  message('链接中的地点暂未收录，已显示全校。')
  if (!wasSelected) void router.replace({ query: { ...route.query, place: undefined } })
}, { immediate: true })

onMounted(async () => {
  dialog.value?.showModal()
  await nextTick()
  const element = canvas.value
  if (!element || !alive) return
  for (const marker of markers.value ?? []) buttons.set(marker.dataset.place!, marker)
  observer = new ResizeObserver(measureTools)
  observer.observe(map.value!)
  for (const item of dialog.value!.querySelectorAll('[data-map-tool]')) observer.observe(item)
  try {
    const gl = element.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!gl) return fallback()
    const { createCampusScene } = await import('./scene')
    if (!alive || flat.value) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return
    }
    if (gl.isContextLost()) return fallback()
    scene = createCampusScene(element, gl)
    start()
  } catch (error) {
    if (import.meta.env.DEV) console.warn('校园地图初始化失败', error)
    await fallback()
  }
})

onBeforeUnmount(() => {
  alive = false
  controls?.dispose()
  observer?.disconnect()
  scene?.dispose()
  window.clearTimeout(messageTimer)
  dialog.value?.close()
})
</script>

<template>
  <dialog ref="dialog" class="campus-map" :class="{ 'panel-hidden': panelHidden }" aria-label="3D 校园地图" @cancel.prevent="emit('close')">
    <button type="button" class="map-button close-map" aria-label="关闭地图" autofocus data-map-tool @click="emit('close')">
      <X :size="20" aria-hidden="true" />
    </button>
    <NearbyTasks v-if="nearby" v-show="!planning && !panelHidden" ref="nearbyTasks" :visible="!planning" :position="position"
      :locating="locating" @locate="locate" @close="toggleTasks" @focus="following = false; controls?.fit($event)"
      @plan="planTask" @preview="trip = $event" />
    <RoutePlanner v-if="planning" v-show="!panelHidden" ref="planner" :gps="gps" :task="task ?? selectedTask" :edit="edit" :pick-for="pickFor"
      :place="target" @preview="trip = $event" @apply="emit('apply', $event)" @close="leavePlan"
      @hide="panelHidden = true; hovered = undefined" @fit="controls?.fit($event)" @focus="controls?.locate($event)"
      @hover="hovered = $event" @notify="message" />
    <CampusPlaces v-else-if="!nearby" v-show="!panelHidden" @plan="startPlan" :active="active" :category="category" :query="query" :places="places" :shared="shared"
      :flat="flat" :distance="distance" @select="selectResult" @section="select" @hover="hovered = $event" @search="search" @filter="filter"
      @dismiss="dismiss" @hide="panelHidden = true; hovered = undefined" @share="copyLink" @reset="reset" />
    <div class="map-stage">
      <div ref="map" class="map-viewport" :data-ready="status !== 'loading'" :class="{ 'on-place': hovered }">
        <canvas v-show="!flat" ref="canvas" tabindex="0" role="img" aria-label="河北工程大学主校区三维模型"
          aria-describedby="map-hint" @keydown="keyAction" @webglcontextlost.prevent="fallback" />
        <div v-if="status !== 'ready'" ref="preview" class="map-preview" :class="{ 'flat-preview': flat }" role="img" aria-label="主校区全景示意图"
          :tabindex="flat ? 0 : -1" aria-describedby="map-hint" @keydown="keyAction" />
        <div v-if="status === 'loading'" class="map-loading" role="status">正在加载校园地图…</div>
        <svg v-if="highlight" class="map-highlight" aria-hidden="true">
          <path :d="highlight" />
        </svg>
        <button v-for="place in landmarks" :key="place.id" ref="markers" type="button"
          :data-place="place.id" :data-target="placeKey(pin(place))" :aria-label="'定位到' + pin(place).name"
          :aria-pressed="active?.id === place.id" :title="pin(place).name"
          :class="['place-marker', 'type-' + place.category, { hovered: hovered?.id === place.id }]"
          hidden @click="!$event.detail && select(pin(place))">
          <span><component :is="placeIcon(place)" :size="14" aria-hidden="true" />
            {{ active?.id === place.id || hovered?.id === place.id ? pin(place).name : place.label ?? place.name }}
          </span>
        </button>
        <CampusRouteLayer v-if="current && (trip || fix)" :view="current" :route="trip" :fix="fix" />
        <button v-for="mark in taskPins" :key="mark.id" class="task-pin" type="button" :aria-label="'查看任务 ' + mark.title"
          :style="{ left: mark.x + 'px', top: mark.y + 'px' }" @pointerdown.stop @pointermove.stop
          @click="panelHidden = false; nearbyTasks?.choose(mark.id)">{{ mark.number }}</button>
        <span ref="userDot" class="user-dot" role="img" aria-label="我的位置" hidden />
      </div>
      <div class="map-tools" data-map-tool>
        <button v-if="panelHidden" type="button" class="map-button restore-panel" aria-label="展开地点面板" title="展开地点面板" @click="panelHidden = false">
          <PanelLeftOpen :size="18" aria-hidden="true" />
        </button>
        <button v-if="!flat" type="button" class="map-button compass" aria-label="朝向正北" title="朝向正北" @click="controls?.north()">
          <Navigation2 :size="19" :style="{ transform: 'rotate(' + (current?.bearing ?? 0) + 'rad)' }" aria-hidden="true" />
        </button>
        <button v-if="!flat" type="button" class="map-button" @click="closeUp = false; controls?.toggleTilt()">
          <Layers :size="17" aria-hidden="true" />{{ overhead ? '3D' : '俯视' }}
        </button>
        <button v-if="!flat && !overhead" type="button" class="map-button pan-toggle" aria-label="平移模式" :aria-pressed="panMode"
          title="切换单指或鼠标左键平移" @click="panMode = !panMode">
          <Hand :size="17" aria-hidden="true" /><span>平移</span>
        </button>
        <button type="button" class="map-button" aria-label="显示地名" :aria-pressed="labels" @click="labels = !labels">
          <MapPin :size="17" aria-hidden="true" />地名
        </button>
        <button v-if="!planning" type="button" class="map-button task-toggle" aria-label="附近任务" :aria-pressed="nearby" @click="toggleTasks">
          <Package :size="17" aria-hidden="true" /><span>任务</span>
        </button>
      </div>
      <div class="map-controls" data-map-tool>
        <button v-if="!panelHidden" type="button" class="map-button expand-map" title="收起地点面板" aria-label="收起地点面板"
          @click="panelHidden = true; hovered = undefined"><Maximize2 :size="17" aria-hidden="true" /></button>
        <button type="button" class="map-button" aria-label="我的位置" title="我的位置" :aria-pressed="following" :disabled="locating" @click="locate">
          <LocateFixed :size="19" aria-hidden="true" />
        </button>
        <button type="button" class="map-button" aria-label="重置视角" title="重置视角" @click="reset">
          <Focus :size="19" aria-hidden="true" />
        </button>
        <div class="zoom-tools">
          <button type="button" class="map-button" aria-label="放大" title="放大" :disabled="!current || current.zoom >= (flat ? flatMaximumZoom : maximumZoom)" @click="controls?.zoom(1.5)">
            <Plus :size="20" aria-hidden="true" />
          </button>
          <button type="button" class="map-button" aria-label="缩小" title="缩小" :disabled="!current || current.zoom <= minimumZoom" @click="controls?.zoom(1 / 1.5)">
            <Minus :size="20" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div class="map-reference" data-map-tool>
        <CampusLocator v-if="showLocator && current" :view="current" @jump="controls?.jump($event)" />
        <span v-if="scale" class="metric-scale">{{ scale.metres }} 米<i :style="{ width: scale.pixels + 'px' }" /></span>
        <a v-if="panelHidden || planning || nearby" class="boundary-credit" href="https://www.openstreetmap.org/copyright"
          target="_blank" rel="noopener noreferrer" title="校界来自 OpenStreetMap">© OpenStreetMap</a>
      </div>
      <div id="map-hint" class="map-hint" data-map-tool>
        <button v-if="planner?.isSharing" class="map-button detail-toggle stop-share" type="button" @click="planner.stopSharing()">
          <span aria-hidden="true" />停止共享
        </button>
        <button v-else-if="tracking && (!planning || panelHidden) || (position && !planning)" type="button" class="map-button detail-toggle"
          @click="tracking ? gps.stop(true) : gps.request(true)">
          <LocateFixed :size="16" />{{ tracking ? '停止跟随' : '跟随定位' }}
        </button>
        <button v-else-if="tracking" type="button" class="map-button detail-toggle" @click="following ? following = false : locate()">
          <LocateFixed :size="16" />{{ following ? '暂停跟随' : '恢复跟随' }}
        </button>
        <button v-else-if="detail" class="map-button detail-toggle" type="button" @click="toggleDetail">
          <Focus v-if="closeUp" :size="16" aria-hidden="true" />
          <Eye v-else :size="16" aria-hidden="true" />
          {{ closeUp ? '返回全貌' : '近看' + detail[0] }}
        </button>
        <span v-else-if="flat">校园全图 · 可拖动和缩放</span>
        <template v-else>
          <span class="desk-hint">{{ panning ? '拖动平移' : '拖动旋转' }} · 滚轮缩放<span v-if="!overhead" class="mouse-mode"> · {{ panning ? '右键旋转' : '右键平移' }}</span></span>
          <span class="touch-hint">{{ panning ? '单指平移' : '单指旋转' }} · 双指缩放</span>
        </template>
      </div>
      <p v-if="notice || locating" class="map-toast" role="status">{{ locating ? '正在获取位置…' : notice }}</p>
    </div>
  </dialog>
</template>

<style scoped src="./campus-map.css"></style>
