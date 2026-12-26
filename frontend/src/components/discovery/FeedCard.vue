<script setup lang="ts">
import TopicSource from '@/components/community/TopicSource.vue'
import { topicSource } from '@/composables/topicSource'
import { useBrowsing } from '@/stores/browsing'
import FeedPostActions from './FeedPostActions.vue'
import BrowseLink from '@/components/shared/BrowseLink.vue'
import { computed, defineAsyncComponent, inject, ref } from 'vue'
import { Clock, MapPin, Plus, Route } from '@lucide/vue'
import type { Schema } from '@/api/types'
import { formatDateTime, formatDeadlineStatus, formatRelativeTime } from '@/composables/presentation'
import type { ProfileItem } from '@/composables/profile'
import { postStatuses } from '@/constants/community'
import { searchExcerpt } from '@/composables/discovery'
import { discoveryFollowsKey } from '@/composables/useDiscoveryFollows'
import { taskCategories, matchingModes, taskStatuses } from '@/constants/task'
import { useSessionStore } from '@/stores/session'
import PostGallery from '@/components/community/PostGallery.vue'
import UserAvatar from '@/components/shared/UserAvatar.vue'
import SearchText from './SearchText.vue'
import TaskReward from '@/components/task/TaskReward.vue'

const props = defineProps<{
  item: Schema<'ContentItemView'> | ProfileItem
  activeTag?: string
  keyword?: string
  hideAuthor?: boolean
  stamp?: { value?: string; time: string; deadline: boolean }
}>()
const emit = defineEmits<{ topic: [tag: string]; unmarked: [] }>()

const session = useSessionStore()
const follows = inject(discoveryFollowsKey, null)
const browsing = useBrowsing()

const isTask = computed(() => props.item.itemType === 'TASK')
const CampusMap = defineAsyncComponent(() => import('@/components/campus/CampusMap.vue'))
const showingRoute = ref(false)
const publicStops = computed(() => {
  const { location, deliveryLocation, locationPin, deliveryPin, category } = props.item
  return { location, deliveryLocation, locationPin, deliveryPin, category }
})
const showHeader = computed(() => !props.hideAuthor || isTask.value)
const taskStatus = computed(() => {
  const { itemType, status } = props.item
  return props.hideAuthor && itemType === 'TASK' && status !== 'PUBLISHED' ? status : undefined
})
const postStatus = computed(() => props.item.itemType === 'POST' && props.item.status !== 'OPEN' ? props.item.status : undefined)
const canInteract = computed(() => postStatus.value === 'PUBLISHED' || postStatus.value === 'CLOSED')
const destination = computed(() => props.item.sourceId
  ? isTask.value
    ? { name: 'task-detail', params: { taskId: props.item.sourceId } }
    : { name: 'post-detail', params: { postId: props.item.sourceId } }
  : undefined)
const title = computed(() => props.item.title?.trim() || (isTask.value ? '查看这条求助' : '无标题帖子'))
const source = computed(() => topicSource(props.item.summary, isTask.value ? undefined : props.item.tags))
const body = computed(() => source.value.text.replace(/\s+/g, ' ').trim())
const excerpt = computed(() => props.keyword ? searchExcerpt(body.value, props.keyword) : body.value)
const intro = computed(() => {
  if (body.value === excerpt.value || !body.value.endsWith(excerpt.value)) return ''
  const length = body.value.length - excerpt.value.length
  return length < 54 ? body.value.slice(0, length) : ''
})
const images = computed(() => (props.item.images ?? []).slice(0, 9))
// 3 × 3 的原创封面图，按摘编帖的来源匹配。普通帖子始终使用作者配图。
const covers = ['8575480674', '6936156197', '6285469777', '8638367807', '9012014046', '5110456293', '3815152406', '2348313510']
const cover = computed(() => {
  if (!props.stamp || images.value.length) return undefined
  const index = isTask.value && props.item.category === 'ERRAND' ? 8 : covers.indexOf(source.value.url?.split('/').pop() ?? '')
  return index >= 0 ? (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%' : undefined
})
const share = computed(() => images.value.length === 1 ? 'single' : images.value.length === 2 ? 'pair' : 'grid')
const categoryLabel = computed(() => {
  const value = props.item.category
  return value ? taskCategories[value] : '互助任务'
})
const deadline = computed(() => formatDeadlineStatus(props.item.deadline, Date.now(), !taskStatus.value ? '招募' : ''))
const place = computed(() => [props.item.campus, props.item.location].filter(Boolean).join(' · '))
</script>

<template>
  <article class="feed-card" :class="{ 'feed-card--timeline': stamp, 'has-cover': cover || images.length }">
    <div v-if="stamp && (stamp.time || isTask)" class="feed-card__event">
      <time v-if="stamp.time" class="feed-card__time tabular" :datetime="stamp.value" :data-tip="formatDateTime(stamp.value)">
        {{ stamp.time }}{{ stamp.deadline ? ' 截止' : '' }}
      </time>
      <div v-if="isTask" class="feed-card__reward">
        <TaskReward :type="item.rewardType" :amount="item.rewardAmount" :description="item.rewardDescription" />
      </div>
    </div>
    <header v-if="showHeader" class="feed-card__head">
      <BrowseLink
        v-if="!hideAuthor && item.authorId"
        class="feed-card__avatar"
        :to="{ name: 'user-profile', params: { userId: item.authorId } }"
        :aria-label="`查看 ${item.authorName || '同学'} 的个人主页`"
      >
        <UserAvatar :src="item.authorAvatarUrl" :name="item.authorName" :size="stamp ? 'xs' : 'md'" />
      </BrowseLink>
      <UserAvatar v-else-if="!hideAuthor" :src="item.authorAvatarUrl" :name="item.authorName" :size="stamp ? 'xs' : 'md'" />

      <div class="feed-card__byline" :class="{ 'feed-card__byline--inline': hideAuthor }">
        <div class="feed-card__name-row">
          <BrowseLink
            v-if="!hideAuthor && item.authorId"
            class="feed-card__name"
            :data-tip="item.authorName"
            :to="{ name: 'user-profile', params: { userId: item.authorId } }"
          >
            {{ item.authorName || '同学' }}
          </BrowseLink>
          <strong v-else-if="!hideAuthor" class="feed-card__name">{{ item.authorName || '同学' }}</strong>
          <span v-if="isTask && !stamp" class="feed-card__kind">{{ categoryLabel }}</span>
          <button
            v-if="follows && item.authorId && item.authorId !== session.identity?.id &&
              follows.following(item.authorId, item.viewerFollowsAuthor) === false"
            type="button"
            class="feed-card__follow"
            :aria-label="`关注${item.authorName || '这位同学'}`"
            :disabled="follows.pending.has(item.authorId)"
            @click="browsing.requireLogin() && follows.setFollowing(item.authorId, true)"
          >
            <Plus :size="14" aria-hidden="true" />关注
          </button>
          <span v-if="taskStatus" class="feed-card__status" :class="{ 'is-open': taskStatus === 'OPEN' }">
            {{ taskStatuses[taskStatus] }}
          </span>
        </div>
        <time v-if="!stamp && item.createdAt" :datetime="item.createdAt" :data-tip="formatDateTime(item.createdAt)">
          {{ formatRelativeTime(item.createdAt) }}
        </time>
      </div>

      <div v-if="isTask && !stamp" class="feed-card__reward">
        <TaskReward :type="item.rewardType" :amount="item.rewardAmount" :description="item.rewardDescription" />
      </div>
    </header>

    <h3 class="feed-card__title" :class="{ 'feed-card__title--dated': !showHeader }">
      <BrowseLink v-if="destination" :to="destination"><SearchText :text="title" :keyword="keyword" /></BrowseLink>
      <template v-else>{{ title }}</template>
      <time v-if="!showHeader && item.createdAt" :datetime="item.createdAt" :data-tip="formatDateTime(item.createdAt)">
        {{ formatRelativeTime(item.createdAt) }}
      </time>
    </h3>

    <BrowseLink v-if="body && destination" class="feed-card__body" :to="destination">
      <span v-if="intro" class="feed-card__intro">{{ intro }}</span><SearchText :text="excerpt" :keyword="keyword" />
    </BrowseLink>
    <p v-else-if="body" class="feed-card__body">{{ body }}</p>
    <TopicSource v-if="source.url" :url="source.url" />

    <div v-if="images.length" class="feed-card__media" :class="`feed-card__media--${share}`">
      <PostGallery :images="images" :title="title" />
      <span v-if="stamp && images.length > 1" class="feed-card__count">{{ images.length }} 张</span>
    </div>
    <BrowseLink v-else-if="cover && destination" class="feed-card__cover" :to="destination"
      :style="{ backgroundPosition: cover }" tabindex="-1" aria-hidden="true" />

    <p v-if="isTask" class="feed-card__task-meta">
      <span v-if="stamp" class="feed-card__kind">{{ categoryLabel }}</span>
      <span v-if="item.deadline" class="feed-card__meta-item feed-card__deadline">
        <Clock :size="13" aria-hidden="true" />
        {{ deadline.text }}
      </span>
      <span v-if="place" class="feed-card__meta-item">
        <MapPin :size="13" aria-hidden="true" />
        <SearchText :text="place + (item.deliveryLocation ? ' → ' + item.deliveryLocation : '')" :keyword="keyword" />
      </span>
      <button v-if="item.location || item.deliveryLocation" type="button" class="feed-route" @click.stop="showingRoute = true">
        <Route :size="14" aria-hidden="true" />看路线
      </button>
      <span v-if="item.matchingMode">{{ matchingModes[item.matchingMode] }}</span>
      <span v-if="item.rewardDescription" class="feed-card__meta-note">{{ item.rewardDescription }}</span>
    </p>

    <Teleport to="body">
      <CampusMap v-if="showingRoute" :task="publicStops" @close="showingRoute = false" />
    </Teleport>
    <footer v-if="!isTask" class="feed-card__foot">
      <FeedPostActions
        v-if="canInteract" :item="item" :active-tag="activeTag"
        @topic="emit('topic', $event)" @unmarked="emit('unmarked')"
      />
      <span v-if="postStatus && postStatus !== 'PUBLISHED'" class="cb-badge cb-badge--neutral">
        {{ postStatuses[postStatus] }}
      </span>
    </footer>
  </article>
</template>

<style scoped>
.feed-card {
  position: relative;
  display: grid;
  gap: 9px;
  padding: 22px 20px 18px;
  border-top: 1px solid var(--color-border-soft);
  min-width: 0;
}

.feed-card:first-child {
  border-top: 0;
  padding-top: 12px;
}

.feed-card:hover {
  background: color-mix(in srgb, var(--color-surface-hover) 55%, transparent);
}

.feed-card__head {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.feed-card__avatar {
  flex-shrink: 0;
  border-radius: var(--radius-avatar);
  transition: opacity var(--transition-fast);
}

.feed-card__avatar:hover {
  opacity: 0.85;
}

.feed-card__byline {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.feed-card__byline--inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}

.feed-card__status {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.feed-card__status.is-open {
  color: var(--color-success-text);
  font-weight: 600;
}

.feed-card__name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.feed-card__name {
  font-size: var(--font-size-base);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--transition-fast);
}

a.feed-card__name:hover {
  color: var(--color-brand);
}

.feed-card__follow {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 2px;
  margin-block: -3px;
  padding: 3px 5px;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-brand);
  font-size: var(--font-size-sm);
  font-weight: 600;
  line-height: 20px;
  transition: background-color var(--transition-fast);
}

.feed-card__follow:hover:not(:disabled) {
  background: var(--color-brand-soft);
}

.feed-card__follow:disabled { opacity: 0.6; }

.feed-card__kind {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  background: var(--color-brand-soft);
  color: var(--color-brand);
  font-size: 0.7rem;
  font-weight: 650;
  line-height: 1.6;
}

.feed-card__byline time {
  justify-self: start;
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.feed-card__reward {
  margin-left: auto;
  flex-shrink: 0;
}

.feed-card__reward :deep(.reward-text--paid strong) {
  font-size: 1.1rem;
}

.feed-card__title--dated {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.feed-card__title time {
  flex: none;
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 400;
}

.feed-card__title {
  margin: 0;
  font-size: 1.14rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: -0.012em;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.feed-card__title a {
  transition: color var(--transition-fast);
}

.feed-card__title a:hover {
  color: var(--color-brand);
}

.feed-card__body {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.78;
  color: var(--color-text-secondary);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  user-select: text;
}

.feed-card__body:hover { color: var(--color-text); }

.feed-card__media {
  display: grid;
  gap: 6px;
  margin-top: 4px;
}

.feed-card__media--single {
  grid-template-columns: minmax(0, 440px);
}

.feed-card__media--pair {
  grid-template-columns: repeat(2, minmax(0, 214px));
}

.feed-card__media--grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  max-width: 560px;
}

.feed-card__media :deep(.gallery-image) {
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 10px;
  border: 1px solid var(--color-border-soft);
  background: var(--color-surface-subtle);
}

.feed-card__media--single :deep(.gallery-image) {
  width: fit-content;
  max-width: 100%;
  aspect-ratio: auto;
}

.feed-card__media--single :deep(.gallery-image img) {
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 338px;
}

.feed-card__media--single :deep(.gallery-image:has(.el-image__wrapper)) {
  width: 100%;
  aspect-ratio: 12 / 7;
}

.feed-route {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  padding: 2px 0;
  color: var(--color-brand);
  font-size: inherit;
  background: transparent;
  font-weight: 600;
  cursor: pointer;
  position: relative;
  z-index: 1;
}
.feed-route:hover { text-decoration: underline; }
.feed-card__task-meta {
  grid-row: 3;
  overflow-wrap: anywhere;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin: 2px 0 0;
  font-size: 0.84rem;
  color: var(--color-text-muted);
}

.feed-card__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.feed-card__meta-note {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-muted);
}

.feed-card__deadline {
  color: var(--color-warning-text);
  font-weight: 500;
}

.feed-card__meta-item svg { flex-shrink: 0; }

.feed-card__foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin-top: 2px;
  padding-top: 6px;
}

@media (max-width: 700px) {
  .feed-card__intro { display: none; }
  .feed-card {
    padding: 18px 4px 14px;
    gap: 8px;
  }

  .feed-card__title {
    font-size: 1.06rem;
  }

  .feed-card__body {
    font-size: var(--font-size-sm);
  }

  .feed-card__media--pair,
  .feed-card__media--grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .feed-card__reward :deep(.reward-text--paid strong) {
    font-size: 1rem;
  }
}

@media (max-width: 360px) {
  .feed-card__head { gap: 8px; }
  .feed-card__name-row { gap: 5px; }
  .feed-card__follow { padding-inline: 2px; }
}
.feed-card--timeline {
  --cover-size: 134px;
  --card-padding: 17px;
  --cover-gap: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  border-radius: 16px;
  background: #fff;
  border: none;
  box-shadow: 0 1px 3px #1d17240a, 0 0 0 1px #23133305;
  padding: var(--card-padding);
  transition: box-shadow .2s;
}
.feed-card--timeline:hover {
  background: #fff;
  box-shadow: 0 4px 16px #20182a0d, 0 0 0 1px #2313330d;
}
.feed-card--timeline.has-cover {
  padding-right: calc(var(--cover-size) + var(--card-padding) + var(--cover-gap));
  min-height: calc(2 * var(--card-padding) + var(--cover-size));
}
.feed-card__event {
  order: -3;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.feed-card__time {
  font-size: 14px;
  line-height: 1.35;
  color: var(--color-text-muted);
  width: fit-content;
}
.feed-card--timeline .feed-card__title { order: -2; font-size: 19px; line-height: 1.38; }
.feed-card--timeline .feed-card__head { gap: 7px; margin-top: 1px; }
.feed-card--timeline .feed-card__byline { flex: 1; }
.feed-card--timeline .feed-card__name-row { gap: 5px; }
.feed-card--timeline .feed-card__name { color: var(--color-text-secondary); font-weight: 480; font-size: 13px; }
.feed-card--timeline .feed-card__name:hover { color: var(--color-brand); }
.feed-card--timeline .feed-card__body { font-size: 14px; line-height: 1.6; -webkit-line-clamp: 2; }
.feed-card--timeline:has(.topic-source) .feed-card__body { -webkit-line-clamp: 1; }
.feed-card--timeline :deep(.topic-source) { margin: 0; color: var(--color-text-muted); }
.feed-card--timeline :deep(.topic-source:hover) { color: var(--color-brand); }
.feed-card--timeline .feed-card__foot { gap: 3px 14px; padding: 0; margin-top: 1px; }
.feed-card--timeline .feed-card__media,
.feed-card__cover {
  display: block;
  position: absolute;
  inset: var(--card-padding) var(--card-padding) auto auto;
  width: var(--cover-size);
  height: var(--cover-size);
  margin: 0;
  border-radius: 12px;
  overflow: hidden;
}
.feed-card__cover {
  background-image: url('@/assets/campus/campus-topics.webp');
  background-size: 300% 300%;
}
.feed-card--timeline .feed-card__media :deep(.gallery-image:first-child),
.feed-card--timeline .feed-card__media :deep(.gallery-image img) {
  width: 100%;
  height: 100%;
  object-fit: cover !important;
}
.feed-card--timeline .feed-card__media :deep(.gallery-image:not(:first-child)) { display: none; }
.feed-card__count {
  position: absolute;
  inset: auto 6px 6px auto;
  color: white;
  background: #23153691;
  border-radius: 18px;
  font-size: 12px;
  padding: 2px 7px;
  pointer-events: none;
}
@media (max-width: 600px) {
  .feed-card--timeline { --cover-size: clamp(84px, 25vw, 116px); --card-padding: 14px; --cover-gap: 12px; }
  .feed-card--timeline .feed-card__title { font-size: 17px; }
  .feed-card--timeline .feed-card__body { font-size: 13px; }
  .feed-card--timeline:has(.topic-source) .feed-card__body { -webkit-line-clamp: 2; }
  .feed-card--timeline.has-cover :is(.feed-card__body, .feed-card__foot, .feed-card__task-meta, .topic-source) {
    margin-right: calc(-1 * (var(--cover-size) + var(--cover-gap)));
  }
  .feed-card--timeline.has-cover .feed-card__head { min-height: calc(var(--cover-size) - 60px); align-items: start; }
  .feed-card--timeline .feed-card__foot { gap: 2px 10px; }
  .feed-card--timeline .feed-card__name-row { gap: 4px; min-height: 22px; }
  .feed-card--timeline .feed-card__task-meta { gap: 6px 10px; font-size: 12px; }
  .feed-card__time { font-size: 13px; }
}
</style>
