<script setup lang="ts">
import { computed } from 'vue'
import { Expand, MapPin } from '@lucide/vue'
import { campusName } from '@/constants/campus'
import type { Query, Schema } from '@/api/types'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { useDiscoverySearch } from '@/stores/discoverySearch'
import TaskSuggestions from './TaskSuggestions.vue'
import RecommendationsPanel from './RecommendationsPanel.vue'

const props = defineProps<{ filters: Query<'listContent'>; items: Schema<'ContentItemView'>[]; recommend: boolean }>()
defineEmits<{ map: [] }>()
const search = useDiscoverySearch()
const wide = useMediaQuery('(min-width: 1181px)')
const topItems = computed(() => props.items.slice(0, 3))
const excludeTasks = computed(() => topItems.value.flatMap(item => item.itemType === 'TASK' && item.sourceId ? [item.sourceId] : []))
const excludePosts = computed(() => topItems.value.flatMap(item => item.itemType === 'POST' && item.sourceId ? [item.sourceId] : []))
</script>

<template>
  <aside class="discovery-rail" aria-label="相关内容">
    <button class="map-link" type="button" aria-label="展开 3D 校园地图" aria-haspopup="dialog" @click="$emit('map')">
      <span class="map-link__title"><MapPin :size="17" aria-hidden="true" />{{ campusName }}</span>
      <span class="map-link__preview">
        <MapPin class="map-link__pin" :size="32" :stroke-width="1.6" aria-hidden="true" />
        <span class="map-link__expand"><Expand :size="16" aria-hidden="true" /></span>
        <span class="map-link__tag">3D 校园地图</span>
      </span>
    </button>
    <template v-if="wide && recommend">
      <TaskSuggestions v-if="search.view !== 'posts'" :filters="filters"
        :mixed="search.view === 'latest'" :exclude="excludeTasks" />
      <RecommendationsPanel v-if="search.view !== 'tasks'" :exclude="excludePosts"
        :tag="filters.tag" :following="filters.followingOnly" :limit="search.view === 'latest' ? 3 : 6" />
    </template>
  </aside>
</template>

<style scoped>
.discovery-rail {
  position: sticky;
  top: 24px;
  display: grid;
  gap: 20px;
  min-width: 0;
}
.map-link { padding: 0; border: 0; background: none; color: inherit; text-align: left; }
.map-link__title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 16px;
  font-weight: 650;
  line-height: 34px;
  margin-bottom: 16px;
}
.map-link__title svg { color: var(--color-text-muted); }
.map-link__preview {
  display: block;
  aspect-ratio: 1.16;
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  background: #e3eee9;
  isolation: isolate;
}
.map-link__preview::before {
  content: '';
  position: absolute;
  inset: 0;
  background: url('@/assets/campus/map-preview.webp') center / cover;
  transition: transform .32s ease-out;
}
.map-link__pin {
  position: absolute;
  left: 50%;
  top: 47%;
  translate: -50% -100%;
  color: white;
  fill: var(--color-brand);
  filter: drop-shadow(0 3px 5px #3313465c);
}
@media (prefers-reduced-motion: no-preference) {
  .map-link:hover .map-link__preview::before { transform: scale(1.06); }
}
.map-link__expand, .map-link__tag {
  position: absolute;
  display: grid;
  place-content: center;
  border-radius: 20px;
  background: #fffffff5;
  box-shadow: 0 1px 5px #1f173424;
}
.map-link__expand { right: 12px; top: 12px; width: 32px; height: 32px; }
.map-link__tag { bottom: 12px; left: 12px; padding: 6px 12px; font-size: 12px; font-weight: 650; }
.map-link:hover .map-link__expand { color: var(--color-brand); }
.discovery-rail :deep(.paper-surface) {
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 2px 0;
}
.discovery-rail :deep(li a) { color: var(--color-text-secondary); }
.discovery-rail :deep(li a:hover) { color: var(--color-brand); }
@media (max-width: 960px) {
  .discovery-rail { display: none; }
}
</style>
