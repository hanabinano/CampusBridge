<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BookOpen, Building2, Check, ChevronRight, CircleDot, DoorOpen, Focus, Landmark as LandmarkIcon,
  Layers, Link2, LocateFixed, MapPin, Minus, Navigation2, Plus, Search, Trees, X
} from '@lucide/vue'
import { mainCampus, schoolName } from '@/constants/campus'
import { usePageTitle } from '@/composables/usePageTitle'
import { campusPosition, categories, findPlaces, landmarks, type Category, type Landmark, type Point } from './landmarks'
import { placeMarkers, previewView } from './markers'
import type { createCampusScene, View } from './scene'

const emit = defineEmits<{ close: [] }>()
const route = useRoute()
const router = useRouter()
const dialog = useTemplateRef('dialog')
const map = useTemplateRef('map')
const canvas = useTemplateRef('canvas')
const input = useTemplateRef('input')
const markers = useTemplateRef<HTMLButtonElement[]>('markers')
const userDot = useTemplateRef('userDot')
const status = ref<'loading' | 'ready' | 'flat'>('loading')
const active = ref(landmarks.find(place => place.id === route.query.place))
usePageTitle(() => [active.value?.name, '主校区地图'].filter(Boolean).join(' · '))
const icons = { 地标: LandmarkIcon, 教学: BookOpen, 生活: Building2, 运动: CircleDot, 校门: DoorOpen }
const query = ref('')
const category = ref<Category>()
const labels = ref(true)
const places = computed(() => findPlaces(query.value, category.value))
const bearing = ref(0)
const overhead = ref(false)
const zoom = ref(1)
const locating = ref(false)
const notice = ref('')
const shared = ref('')
let position: Point | undefined
let scene: ReturnType<typeof createCampusScene> | undefined
let fallbackObserver: ResizeObserver | undefined
let alive = true
let messageTimer = 0

function message(text: string) {
  window.clearTimeout(messageTimer)
  notice.value = text
  messageTimer = window.setTimeout(() => { notice.value = '' }, 4700)
}

function display(view: View) {
  const stage = map.value
  if (!alive || !stage) return
  if (status.value === 'loading') status.value = 'ready'
  bearing.value = view.bearing
  overhead.value = view.overhead
  zoom.value = view.zoom
  const visible = !labels.value ? [] : view.zoom < 1.25 && !query.value && !category.value
    ? places.value.filter(place => place.category !== '教学' && place.id !== 'plaza')
    : places.value
  placeMarkers(view, stage.clientWidth, stage.clientHeight, visible, markers.value ?? [], labels.value ? active.value : undefined, position)
  if (position && userDot.value) {
    const [x, y] = view.project(position)
    userDot.value.hidden = false
    userDot.value.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0) translate(-50%, -50%)'
  }
}

function flatView() {
  if (map.value) display(previewView(map.value.clientWidth, map.value.clientHeight))
}
function fallback() {
  if (!alive || !map.value || status.value === 'flat') return
  status.value = 'flat'
  scene?.dispose()
  scene = undefined
  fallbackObserver = new ResizeObserver(flatView)
  fallbackObserver.observe(map.value)
  flatView()
}

function select(place: Landmark) {
  input.value?.blur()
  active.value = place
  labels.value = true
  shared.value = ''
  notice.value = ''
  scene?.focus(place.point)
}
function reset() {
  category.value = undefined
  labels.value = true
  query.value = ''
  active.value = undefined
  shared.value = ''
  notice.value = ''
  scene?.reset()
}

function filter(value?: Category) {
  category.value = value
  labels.value = true
  active.value = undefined
  if (query.value && !places.value.length) query.value = ''
  scene?.reset()
}

function locate() {
  if (locating.value) return
  if (!navigator.geolocation) return message('当前环境不支持定位，可按地名搜索。')
  locating.value = true
  position = undefined
  if (userDot.value) userDot.value.hidden = true
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (!alive) return
    locating.value = false
    position = campusPosition(coords.longitude, coords.latitude)
    if (!position) {
      message('当前位置在主校区范围外，已保留校园视图。')
      return
    }
    active.value = undefined
    scene?.focus(position)
    if (!scene) flatView()
    message('已标出大致位置，设备定位精度约 ' + Math.ceil(coords.accuracy) + ' 米。')
  }, error => {
    if (!alive) return
    locating.value = false
    message(error.code === 1 ? '未获定位权限，仍可按地名浏览。' : '暂时无法获取位置，请稍后再试。')
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 })
}

async function copyLink() {
  if (!active.value) return
  const place = active.value
  const href = router.resolve({ name: 'home', query: { map: 'campus', place: place.id } }).href
  const link = new URL(href, location.origin).href
  try {
    await navigator.clipboard.writeText(link)
    if (alive && active.value === place) message('已复制' + place.name + '的地图链接')
  } catch {
    if (active.value === place) shared.value = link
  }
}

function keyAction(event: KeyboardEvent) {
  const actions: Record<string, () => void> = {
    ArrowLeft: () => scene?.rotate(-1), ArrowRight: () => scene?.rotate(1),
    ArrowUp: () => scene?.zoom(1.4), ArrowDown: () => scene?.zoom(1 / 1.4),
    '+': () => scene?.zoom(1.4), '-': () => scene?.zoom(1 / 1.4), Home: reset
  }
  if (Object.hasOwn(actions, event.key)) {
    event.preventDefault()
    actions[event.key]()
  }
}

watch([places, active, labels], () => {
  if (status.value === 'flat') flatView()
  else scene?.requestDraw()
}, { flush: 'post' })

onMounted(async () => {
  dialog.value?.showModal()
  await nextTick()
  const element = canvas.value
  if (!element || !alive) return
  try {
    const gl = element.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!gl) return fallback()
    const { createCampusScene } = await import('./scene')
    if (!alive) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return
    }
    if (gl.isContextLost()) return fallback()
    scene = createCampusScene(element, gl, display, select)
    if (active.value) scene.focus(active.value.point, false)
  } catch {
    fallback()
  }
})

onBeforeUnmount(() => {
  alive = false
  scene?.dispose()
  fallbackObserver?.disconnect()
  window.clearTimeout(messageTimer)
  dialog.value?.close()
})
</script>

<template>
  <dialog ref="dialog" class="campus-map" aria-label="3D 校园地图" @cancel.prevent="emit('close')">
    <button type="button" class="map-button close-map" aria-label="关闭地图" autofocus @click="emit('close')">
      <X :size="20" aria-hidden="true" />
    </button>
    <aside class="places-panel" :class="{ 'has-place': active }">
      <header>
        <span class="panel-icon"><LandmarkIcon :size="23" aria-hidden="true" /></span>
        <div>
          <h2>{{ schoolName }}</h2>
          <p>{{ mainCampus }} · {{ status === 'flat' ? '校园全图' : '3D 校园地图' }}</p>
        </div>
      </header>
      <div class="place-search">
        <Search :size="17" aria-hidden="true" />
        <input ref="input" v-model="query" type="search" maxlength="48" placeholder="搜索地标、社区、校门" aria-label="搜索校园地点"
          @input="active = undefined; labels = true" @keydown.enter="!$event.isComposing && places[0] && select(places[0])" />
        <button v-if="query" type="button" aria-label="清空地点搜索" @click="query = ''; input?.focus()"><X :size="15" /></button>
      </div>
      <nav class="place-categories" aria-label="地点分类">
        <button type="button" :aria-pressed="!category" @click="filter()">全部</button>
        <button v-for="item in categories" :key="item" type="button" :aria-pressed="category === item"
          @click="filter(item)">{{ item }}</button>
      </nav>
      <div class="place-list" aria-label="校园地点" role="group">
        <button v-for="place in places" :key="place.id" type="button" :aria-pressed="active?.id === place.id"
          :aria-label="place.name" @click="select(place)">
          <span :class="'place-icon place-icon--' + place.category">
            <Trees v-if="place.id === 'lake'" :size="17" aria-hidden="true" />
            <component :is="icons[place.category]" v-else :size="17" aria-hidden="true" />
          </span>
          {{ place.name }}
          <Check v-if="active?.id === place.id" :size="15" aria-hidden="true" />
          <ChevronRight v-else :size="15" aria-hidden="true" />
        </button>
        <div v-if="!places.length" class="place-empty" role="status">
          没找到这个地点
          <button type="button" @click="reset">显示全部</button>
        </div>
      </div>
      <section v-if="active" class="place-info" aria-label="地点信息">
        <div class="place-info__title">
          <MapPin :size="17" aria-hidden="true" />
          <h3>{{ active.name }}</h3>
          <button type="button" aria-label="关闭地点信息" @click="reset"><X :size="16" /></button>
        </div>
        <p>{{ active.description }}</p>
        <button type="button" class="share-place" @click="copyLink"><Link2 :size="15" />复制地点链接</button>
        <input v-if="shared" class="place-link" readonly :value="shared" aria-label="地点链接" @focus="($event.target as HTMLInputElement).select()" />
      </section>
      <p class="map-credit">
        校园示意，楼位与高度仅供参考 · 校界
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      </p>
    </aside>
    <div class="map-stage">
      <div ref="map" class="map-viewport" :data-ready="status !== 'loading'">
        <canvas v-show="status !== 'flat'" ref="canvas" tabindex="0" role="img" aria-label="河北工程大学主校区三维模型"
          aria-describedby="map-hint" @keydown="keyAction" @webglcontextlost.prevent="fallback" />
        <div v-if="status === 'flat'" class="map-preview" role="img" aria-label="主校区全景示意图" />
        <div v-if="status === 'loading'" class="map-loading" role="status">正在加载校园地图…</div>
        <button v-for="place in landmarks" :key="place.id" ref="markers" type="button"
          :data-place="place.id" :aria-label="'定位到' + place.name" :aria-pressed="active?.id === place.id"
          class="place-marker" hidden @click="select(place)">
          <span><MapPin :size="13" aria-hidden="true" />{{ place.name }}</span>
        </button>
        <span ref="userDot" class="user-dot" role="img" aria-label="我的位置" hidden />
      </div>
      <div class="map-tools">
        <button v-if="status !== 'flat'" type="button" class="map-button compass" aria-label="朝向正北" title="朝向正北" @click="scene?.north()">
          <Navigation2 :size="19" :style="{ transform: 'rotate(' + bearing + 'rad)' }" aria-hidden="true" />
        </button>
        <button v-if="status !== 'flat'" type="button" class="map-button" @click="scene?.toggleTilt()">
          <Layers :size="17" aria-hidden="true" />{{ overhead ? '3D' : '俯视' }}
        </button>
        <button type="button" class="map-button" aria-label="显示地名" :aria-pressed="labels" @click="labels = !labels">
          <MapPin :size="17" aria-hidden="true" />地名
        </button>
      </div>
      <div class="map-controls">
        <button type="button" class="map-button" aria-label="我的位置" title="我的位置" :disabled="locating" @click="locate">
          <LocateFixed :size="19" aria-hidden="true" />
        </button>
        <button type="button" class="map-button" aria-label="重置视角" title="重置视角" @click="reset">
          <Focus :size="19" aria-hidden="true" />
        </button>
        <div v-if="status !== 'flat'" class="zoom-tools">
          <button type="button" class="map-button" aria-label="放大" title="放大" :disabled="zoom >= 9.99" @click="scene?.zoom(1.5)">
            <Plus :size="20" aria-hidden="true" />
          </button>
          <button type="button" class="map-button" aria-label="缩小" title="缩小" :disabled="zoom <= .781" @click="scene?.zoom(1 / 1.5)">
            <Minus :size="20" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div id="map-hint" class="map-hint">
        <span v-if="status === 'flat'">设备暂不支持 3D，当前显示校园全图</span>
        <template v-else>
          <span class="desk-hint">拖动旋转 · 滚轮缩放 · 右键平移</span>
          <span class="touch-hint">单指旋转 · 双指缩放或平移</span>
        </template>
      </div>
      <p v-if="notice || locating" class="map-toast" role="status">{{ locating ? '正在获取位置…' : notice }}</p>
    </div>
  </dialog>
</template>

<style scoped src="./campus-map.css"></style>
