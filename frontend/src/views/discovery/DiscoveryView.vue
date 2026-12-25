<script setup lang="ts">
import { computed, provide, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import banner from '@/assets/illustrations/hebeu-library.jpg'
import { campusName } from '@/constants/campus'
import { contentFilters, discoveryQuery } from '@/composables/discovery'
import { discoveryFollowsKey, useDiscoveryFollows } from '@/composables/useDiscoveryFollows'
import { useDiscoverySearch } from '@/stores/discoverySearch'
import { useSessionStore } from '@/stores/session'
import ContentFeed from '@/components/discovery/ContentFeed.vue'
import DiscoveryNav from '@/components/discovery/DiscoveryNav.vue'
import DiscoveryRail from '@/components/discovery/DiscoveryRail.vue'
import SearchResults from '@/components/discovery/SearchResults.vue'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const search = useDiscoverySearch()
const feed = useTemplateRef('feed')
const filters = computed(() => contentFilters(route.query))
const mixed = computed(() => search.view === 'latest' && !filters.value.followingOnly)
provide(discoveryFollowsKey, useDiscoveryFollows())

function toggleTopic(topic: string) {
  const tag = topic === route.query.tag ? undefined : topic
  void router.push({ name: 'home', query: { ...discoveryQuery(route.query, 'posts'), tag } })
}
</script>

<template>
  <SearchResults v-if="search.keyword" :filters="filters" @topic="toggleTopic" />
  <section v-else class="discovery-page focus-shell">
    <DiscoveryNav :filters="filters" @topic="toggleTopic" />
    <div class="focus-main">
      <header v-if="mixed" class="discovery-hero">
        <img :src="banner" alt="" width="2172" height="724" fetchpriority="high" />
        <div class="campus-heading">
          <p>{{ campusName }}</p>
          <h1>校园动态</h1>
        </div>
      </header>
      <ContentFeed ref="feed" :filters="filters" @topic="toggleTopic" />
    </div>
    <DiscoveryRail v-if="!filters.followingOnly || session.identity" :filters="filters" :items="feed?.items ?? []" />
  </section>
</template>

<style scoped>
.discovery-page { --feed-inset: 20px; }
.focus-main { overflow-wrap: anywhere; }
.discovery-hero {
  position: relative;
  margin: 0 var(--feed-inset) 10px;
  border-radius: var(--radius-card);
  overflow: hidden;
  container-type: inline-size;
}
.discovery-hero img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 3.7;
  object-fit: cover;
  object-position: 50% 51%;
}
.campus-heading {
  position: absolute;
  left: 5.8%;
  top: 42%;
  translate: 0 -50%;
  color: #472652;
}
.campus-heading p {
  margin: 0 0 0.55cqw;
  font-size: clamp(11px, 2.2cqw, 15px);
  font-weight: 550;
  letter-spacing: .04em;
}
.campus-heading h1 {
  margin: 0;
  font-size: clamp(18px, 4.55cqw, 32px);
  line-height: 1.25;
  letter-spacing: .045em;
}
@media (max-width: 700px) {
  .discovery-page { --feed-inset: 4px; }
}
</style>
