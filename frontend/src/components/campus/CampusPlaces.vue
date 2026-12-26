<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import {
  ArrowUpRight, Check, ChevronDown, ChevronRight, ChevronUp, Landmark as LandmarkIcon,
  Link2, MapPin, Navigation, PanelLeftClose, Route, Search, X
} from '@lucide/vue'
import { mainCampus, schoolName } from '@/constants/campus'
import { categories, findPlaces, placeById, type Category, type Landmark } from './landmarks'
import { placeIcon } from './placeIcons'
import { sections } from './residences'

const props = defineProps<{
  active?: Landmark
  category?: Category
  places: Landmark[]
  query: string
  shared: string
  flat: boolean
  distance?: string
}>()
const emit = defineEmits<{
  select: [place: Landmark]
  section: [place: Landmark]
  hover: [place?: Landmark]
  search: [text: string]
  filter: [category?: Category]
  dismiss: []
  hide: []
  share: []
  plan: [place?: Landmark]
  reset: []
}>()
const choices = computed(() => props.active ? sections(props.active.id) : [])
const otherMatches = computed(() => props.category && !props.places.length && findPlaces(props.query).length > 0)
const expanded = ref(false)
const input = useTemplateRef('input')
const list = useTemplateRef('list')
const current = ref(-1)

function showItem(index: number) {
  const item = list.value?.querySelectorAll('button')[index]
  if (item?.offsetWidth) item.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function navigate(event: KeyboardEvent) {
  if (event.isComposing || !props.places.length) return
  if (event.key === 'Enter') {
    emit('select', props.places[Math.max(current.value, 0)])
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const size = props.places.length
  const next = event.key === 'ArrowDown' ? current.value + 1 : (current.value < 0 ? size : current.value) - 1
  current.value = (next + size) % size
  expanded.value = true
  emit('hover', props.places[current.value])
  void nextTick(() => showItem(current.value))
}

watch(() => props.places, () => {
  current.value = -1
  if (list.value) list.value.scrollTo(0, 0)
}, { flush: 'post' })

watch(() => props.active, place => {
  current.value = -1
  if (!place) return
  expanded.value = false
  input.value?.blur()
  void nextTick(() => showItem(props.places.findIndex(item => item.id === place.id)))
}, { immediate: true })
</script>

<template>
  <aside class="places-panel" :class="{ 'has-place': active, 'is-expanded': expanded }" aria-label="校园地点浏览">
    <header>
      <span class="panel-icon"><LandmarkIcon :size="23" aria-hidden="true" /></span>
      <div>
        <h2>{{ schoolName }}</h2>
        <p>{{ mainCampus }} · {{ flat ? '校园全图' : '3D 校园地图' }}</p>
      </div>
      <button type="button" class="hide-panel" aria-label="收起地点面板" title="收起地点面板" @click="emit('hide')">
        <PanelLeftClose :size="18" aria-hidden="true" />
      </button>
      <button type="button" class="expand-panel" aria-label="展开地点列表" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ places.length }} 个地点
        <ChevronDown v-if="expanded" :size="15" aria-hidden="true" />
        <ChevronUp v-else :size="15" aria-hidden="true" />
      </button>
    </header>
    <div class="place-search">
      <Search :size="17" aria-hidden="true" />
      <input ref="input" :value="query" type="search" maxlength="48" placeholder="搜索地点、楼号或简称" aria-label="搜索校园地点"
        autocomplete="off" enterkeyhint="search" @input="emit('search', ($event.target as HTMLInputElement).value)"
        @keydown="navigate" @blur="current = -1; emit('hover')" />
      <button v-if="query" type="button" aria-label="清空地点搜索" @click="emit('search', ''); input?.focus()">
        <X :size="15" aria-hidden="true" />
      </button>
      <button v-else type="button" class="plan-button" aria-label="规划路线" @click="emit('plan')">
        <Route :size="16" aria-hidden="true" />路线
      </button>
    </div>
    <nav class="place-categories" aria-label="地点分类">
      <button type="button" :aria-pressed="!category" @click="emit('filter')">全部</button>
      <button v-for="item in categories" :key="item" type="button" :aria-pressed="category === item"
        @click="emit('filter', item)">{{ item }}</button>
    </nav>
    <div ref="list" class="place-list" aria-label="校园地点" role="group" @mouseleave="emit('hover')">
      <button v-for="(place, index) in places" :key="place.id" type="button" :aria-pressed="active?.id === place.id"
        :class="{ suggested: index === current }" :aria-label="place.name"
        @mouseenter="emit('hover', place)" @focus="emit('hover', place)" @blur="emit('hover')" @click="emit('select', place)">
        <span :class="['place-icon', 'type-' + place.category]">
          <component :is="placeIcon(place)" :size="17" aria-hidden="true" />
        </span>
        <span class="place-name">{{ place.name }}</span>
        <small v-if="place.number">{{ place.number }} 号</small>
        <Check v-if="active?.id === place.id" :size="15" aria-hidden="true" />
        <ChevronRight v-else :size="15" aria-hidden="true" />
      </button>
      <div v-if="!places.length" class="place-empty" role="status">
        {{ category ? '该分类里没有匹配的地点' : '没找到这个地点' }}
        <button v-if="otherMatches" type="button" @click="emit('filter')">搜索所有分类</button>
        <button v-else type="button" @click="emit('reset')">显示全部</button>
      </div>
    </div>
    <section v-if="active" class="place-info" aria-label="地点信息">
      <div class="place-info__title">
        <MapPin :size="17" aria-hidden="true" />
        <h3>{{ active.name }}</h3>
        <small v-if="active.number">{{ active.number }} 号</small>
        <button type="button" aria-label="关闭地点信息" @click="emit('dismiss')"><X :size="17" /></button>
      </div>
      <div v-if="choices.length" class="residence-sections" role="group" aria-label="已核实的公寓楼座">
        <button type="button" :aria-pressed="!active.section" @click="emit('section', placeById.get(active.id)!)">整个社区</button>
        <button v-for="item in choices" :key="item.section" type="button" :aria-pressed="active.section === item.section"
          @click="emit('section', item)">{{ item.section }} 座</button>
      </div>
      <p>{{ active.description }}</p>
      <p v-if="distance" class="place-distance">{{ distance }}</p>
      <div class="place-actions">
        <button type="button" class="plan-button" @click="emit('plan', active)"><Navigation :size="14" aria-hidden="true" />去这里</button>
        <button type="button" class="share-place" @click="emit('share')"><Link2 :size="15" />复制地点链接</button>
        <a v-if="active.panorama" href="https://www.720yun.com/t/2avktm1qs2m" target="_blank" rel="noopener noreferrer"
          :title="'在学校全景菜单里选择「' + active.panorama + '」'">
          全景 · {{ active.panorama }}<ArrowUpRight :size="14" aria-hidden="true" />
        </a>
      </div>
      <input v-if="shared" class="place-link" readonly :value="shared" aria-label="地点链接" @focus="($event.target as HTMLInputElement).select()" />
    </section>
    <p class="map-credit">
      楼位与高度仅供参考 · 校界
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
    </p>
  </aside>
</template>

<style scoped src="./campus-places.css"></style>
