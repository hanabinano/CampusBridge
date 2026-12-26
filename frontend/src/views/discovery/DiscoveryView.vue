<script setup lang="ts">
import { computed, defineAsyncComponent, onUnmounted, provide, ref, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CampusHero from '@/components/discovery/CampusHero.vue'
import { contentFilters, discoveryQuery } from '@/composables/discovery'
import { discoveryFollowsKey, useDiscoveryFollows } from '@/composables/useDiscoveryFollows'
import { useDiscoverySearch } from '@/stores/discoverySearch'
import { useSessionStore } from '@/stores/session'
import ContentFeed from '@/components/discovery/ContentFeed.vue'
import DiscoveryNav from '@/components/discovery/DiscoveryNav.vue'
import DiscoveryRail from '@/components/discovery/DiscoveryRail.vue'
import SearchResults from '@/components/discovery/SearchResults.vue'

const CampusMap = defineAsyncComponent(() => import('@/components/campus/CampusMap.vue'))
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const search = useDiscoverySearch()
const feed = useTemplateRef('feed')
const filters = computed(() => contentFilters(route.query))
const now = ref(Date.now())
const clock = window.setInterval(() => { now.value = Date.now() }, 15_000)
onUnmounted(() => window.clearInterval(clock))

const showMap = computed(() => route.query.map === 'campus')

function openMap() {
  void router.push({ query: { ...route.query, map: 'campus' }, state: { campusMapEntry: true } })
}

function closeMap() {
  if (router.options.history.state.campusMapEntry) router.back()
  else void router.replace({ query: { ...route.query, map: undefined, place: undefined } })
}

provide(discoveryFollowsKey, useDiscoveryFollows())

function toggleTopic(topic: string) {
  const tag = topic === route.query.tag ? undefined : topic
  void router.push({ name: 'home', query: { ...discoveryQuery(route.query, 'posts'), tag } })
}
</script>

<template>
  <SearchResults v-if="search.keyword" :filters="filters" @topic="toggleTopic" />
  <div v-else class="discovery-page">
    <CampusHero :now="now" @map="openMap" />
    <div class="campus-content">
      <section id="campus-feed" aria-label="校园动态">
        <DiscoveryNav :filters="filters" @topic="toggleTopic" />
        <ContentFeed ref="feed" :filters="filters" :timeline-at="now" @topic="toggleTopic" />
      </section>
      <DiscoveryRail :filters="filters" :items="feed?.items ?? []"
        :recommend="!filters.followingOnly || !!session.identity" @map="openMap" />
    </div>
    <CampusMap v-if="showMap" @close="closeMap" />
  </div>
</template>

<style scoped>
.discovery-page {
  --campus-width: min(960px, 100% - 64px);
  --feed-inset: 0px;
}
.campus-content {
  display: grid;
  min-height: 100svh;
  align-items: start;
  grid-template-columns: minmax(0, 1fr) 270px;
  gap: clamp(32px, 4vw, 54px);
  width: var(--campus-width);
  margin: 0 auto;
  padding: 40px 0 80px;
}
#campus-feed { min-width: 0; overflow-wrap: anywhere; }
@media (max-width: 960px) {
  .discovery-page { --campus-width: min(720px, 100% - 48px); }
  .campus-content { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 680px) {
  .discovery-page { --campus-width: calc(100% - 32px); }
  .campus-content { padding: 26px 0 44px; }
}
</style>
