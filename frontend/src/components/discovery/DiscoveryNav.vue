<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown, Hash, SlidersHorizontal } from '@lucide/vue'
import { getRecommendedTags } from '@/api/community'
import type { Query } from '@/api/types'
import { discoveryQuery, selectFilter, taskFilters } from '@/composables/discovery'
import { contentSorts } from '@/constants/community'
import { useDiscoverySearch } from '@/stores/discoverySearch'
import { useSessionStore } from '@/stores/session'

const props = defineProps<{ filters: Query<'listContent'> }>()
const emit = defineEmits<{ topic: [tag: string] }>()
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const search = useDiscoverySearch()
const following = computed(() => Boolean(props.filters.followingOnly))
const sort = computed({
  get: () => props.filters.sortBy,
  set: value => {
    void router.replace({ query: { ...route.query, sort: value === 'DEADLINE' ? undefined : value } })
  }
})
const topics = ref<string[]>([])
const expanded = ref(false)
const activeCount = computed(() => search.view === 'tasks'
  ? taskFilters.filter(filter => props.filters[filter.key]).length
  : Number(!!props.filters.tag))

onMounted(async () => {
  try {
    topics.value = (await getRecommendedTags()).slice(0, 8)
  } catch {
    topics.value = []
  }
})
watch(() => search.view, () => { expanded.value = false })

function scope(follow: boolean) {
  void router.push({ query: { ...discoveryQuery(route.query, search.view), scope: follow ? 'following' : undefined } })
}

function choose(key: typeof taskFilters[number]['key'], value?: string) {
  void router.replace({ query: selectFilter(route.query, key, value) })
}
</script>

<template>
  <nav class="discovery-nav" aria-label="发现页导航">
    <div class="discovery-nav__bar">
      <h2>校园动态</h2>
      <div class="discovery-nav__views">
        <button type="button" :aria-pressed="search.view === 'latest'" @click="search.chooseView('latest')">全部</button>
        <button type="button" :aria-pressed="search.view === 'tasks'" @click="search.chooseView('tasks')">找任务</button>
        <button type="button" :aria-pressed="search.view === 'posts'" @click="search.chooseView('posts')">看帖子</button>
      </div>
      <button v-if="session.identity || search.view === 'tasks' || topics.length" type="button" class="filter-toggle"
        :class="{ 'is-active': activeCount || following }" :aria-expanded="expanded" aria-controls="discovery-filters"
        aria-label="筛选" title="筛选" @click="expanded = !expanded">
        <SlidersHorizontal :size="17" aria-hidden="true" />
      </button>
    </div>
    <div v-show="expanded || search.view === 'tasks'" id="discovery-filters" class="discovery-nav__filters">
      <div v-if="search.view === 'tasks'" class="sort-row">
        <label>任务排序
          <select v-model="sort" aria-label="任务排序">
            <option v-for="(label, key) in contentSorts" :key="key" :value="key">{{ label }}</option>
          </select>
          <ChevronDown :size="13" aria-hidden="true" />
        </label>
      </div>
      <template v-if="expanded">
        <div v-if="session.identity" class="facet" role="group" aria-label="内容来自">
          <span>内容来自</span>
          <div class="options">
            <button type="button" :aria-pressed="!following" @click="scope(false)">全站</button>
            <button type="button" :aria-pressed="following" @click="scope(true)">关注的人</button>
          </div>
        </div>
        <template v-if="search.view === 'tasks'">
          <div v-for="filter in taskFilters" :key="filter.key" class="facet" role="group" :aria-label="filter.name">
            <span>{{ filter.name }}</span>
            <div class="options">
              <button type="button" :aria-pressed="!filters[filter.key]" @click="choose(filter.key)">不限</button>
              <button v-for="[value, label] in filter.choices" :key="value" type="button"
                :aria-pressed="filters[filter.key] === value" @click="choose(filter.key, value)">{{ label }}</button>
            </div>
          </div>
        </template>
        <div v-else-if="topics.length" class="facet" role="group" aria-label="热门话题">
          <span>热门话题</span>
          <div class="options">
            <button v-for="topic in topics" :key="topic" type="button"
              :aria-pressed="route.query.tag === topic" @click="emit('topic', topic)">
              <Hash :size="12" aria-hidden="true" />{{ topic }}
            </button>
          </div>
        </div>
      </template>
    </div>
  </nav>
</template>

<style scoped>
.discovery-nav { margin-bottom: 22px; }
.discovery-nav__bar { display: flex; align-items: center; gap: 10px; }
h2 { margin: 0 auto 0 0; font-size: 24px; line-height: 1.4; font-weight: 700; letter-spacing: -.02em; }
button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  border: none;
  background: transparent;
  border-radius: 30px;
  color: var(--color-text-secondary);
  font-size: 13px;
  padding: 6px 12px;
  line-height: 1.4;
  transition: color .18s, background .18s;
}
button:hover { color: var(--color-brand); background: #ece9ef; }
.discovery-nav__views {
  display: flex;
  padding: 3px;
  border-radius: 28px;
  background: #ececef;
}
.discovery-nav__views button[aria-pressed=true] {
  color: #222026;
  font-weight: 600;
  background: white;
  box-shadow: 0 1px 4px #25212d14;
}
.filter-toggle { position: relative; padding: 0; width: 34px; height: 34px; }
.filter-toggle[aria-expanded=true], .options button[aria-pressed=true] {
  color: var(--color-brand);
  background: var(--color-brand-soft);
}
.filter-toggle.is-active::after {
  content: '';
  position: absolute;
  right: 4px;
  top: 3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-brand);
}
.discovery-nav__filters { display: grid; gap: 10px; margin-top: 16px; font-size: 13px; color: var(--color-text-muted); }
.facet { display: grid; grid-template-columns: 4.5em 1fr; gap: 10px; }
.facet > span { line-height: 30px; }
.options { display: flex; flex-wrap: wrap; gap: 4px; }
.options button { padding: 6px 10px; gap: 2px; }
.sort-row label { position: relative; display: inline-flex; align-items: center; gap: 17px; }
.sort-row select {
  appearance: none;
  padding: 6px 28px 6px 10px;
  border: 0;
  border-radius: 30px;
  color: var(--color-text);
  background: #ebebef;
  font-size: inherit;
}
.sort-row svg { position: absolute; right: 9px; pointer-events: none; }
@media (max-width: 560px) {
  .discovery-nav { margin-bottom: 18px; }
  .discovery-nav__bar { gap: 5px; }
  h2 { font-size: 21px; }
  .discovery-nav__views button { padding-inline: 9px; }
}
@media (max-width: 370px) {
  h2 { font-size: 18px; }
  .discovery-nav__views button { padding-inline: 6px; font-size: 12px; }
  .filter-toggle { width: 28px; }
}
</style>
