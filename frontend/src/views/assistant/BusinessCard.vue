<script setup lang="ts">
import { computed } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { display, fieldName } from './labels'
import { object, positive, records, text, type Fields } from './surface'

const props = defineProps<{ name: string; fields: Fields }>()
const tasks = computed(() => props.name === 'TaskCard' ? [props.fields] : records(props.fields.items))
const applicants = computed(() => props.name === 'UserCreditBadge' ? [props.fields] : records(props.fields.applicants))
const userId = (item: Fields) => positive(item.userId) ? item.userId : positive(item.applicantId) ? item.applicantId : undefined
const taskId = (item: Fields) => positive(item.taskId) ? item.taskId : positive(item.id) ? item.id : undefined
const draft = computed(() => object(props.fields.fields) ? props.fields.fields : {})
const missing = computed(() => Array.isArray(props.fields.missingRequiredFields)
  ? props.fields.missingRequiredFields.map(text).map(fieldName).join('、') : '')
const trackerFields = ['status', 'deliveryDeadline', 'reminderAt', 'autoConfirmAt', 'proofId', 'latestProof', 'rejectReason']
const creditFields = ['averageRating', 'providerCompletedCount', 'providerReviewCount', 'providerPositiveRate', 'providerBreachCount',
  'requesterCompletedCount', 'requesterReviewCount', 'requesterPositiveRate', 'requesterBreachCount', 'completedCount', 'positiveRate', 'reviewCount', 'message']

function reward(item: Fields) {
  if (item.rewardType === 'ONLINE' && typeof item.rewardAmount === 'number') return '¥' + item.rewardAmount + ' · ' + item.rewardAmount + ' 积分'
  return item.rewardType ? display(item.rewardType, 'rewardType') : text(item.rewardDescription)
}

function describe(item: Fields) {
  const route = [text(item.location), text(item.deliveryLocation)].filter(Boolean).join(' → ')
  return [text(item.campus), route, item.matchingMode && display(item.matchingMode, 'matchingMode')].filter(Boolean).join(' · ')
}
</script>

<template>
  <div class="record" :data-card="name">
    <template v-if="name === 'TaskCard' || name === 'TaskList'">
      <p v-if="!tasks.length">没有找到符合条件的任务，可以试试更换关键词或任务类型。</p>
      <div v-for="(item, index) in tasks" :key="index" class="record__item">
        <div class="record__heading">
          <span v-if="name === 'TaskList'" class="position" aria-hidden="true">{{ index + 1 }}</span>
          <router-link v-if="taskId(item)" :to="{ name: 'task-detail', params: { taskId: taskId(item) } }">
            {{ text(item.title) || '任务 #' + taskId(item) }}<ChevronRight :size="16" />
          </router-link>
          <strong v-else>{{ text(item.title) || '任务信息不完整' }}</strong>
          <strong class="reward">{{ reward(item) }}</strong>
        </div>
        <p v-if="describe(item)">{{ describe(item) }}</p>
        <p v-if="item.status || item.deadline">
          {{ item.status ? display(item.status, 'status') : '' }}
          <span v-if="item.deadline"> 招募截止 {{ display(item.deadline, 'deadline') }}</span>
        </p>
        <p v-if="item.deliveryDeadline">送达截止 {{ display(item.deliveryDeadline, 'deliveryDeadline') }}</p>
        <p v-if="Array.isArray(fields.matchReasons) && fields.matchReasons[index]">{{ text(fields.matchReasons[index]) }}</p>
      </div>
      <p v-if="fields.hasMore">还有其他结果，可以告诉助手“看下一页”。</p>
    </template>

    <template v-else-if="name === 'TaskDraftEditor'">
      <strong>{{ text(draft.title) || '任务草稿' }}</strong>
      <p>草稿 #{{ text(fields.draftId) }} <span v-if="fields.draftVersion">· 版本 {{ text(fields.draftVersion) }}</span></p>
      <p v-if="describe(draft)">{{ describe(draft) }}</p>
      <p v-if="reward(draft)">{{ reward(draft) }}</p>
      <p v-if="missing">待补充 {{ missing }}</p>
      <router-link v-if="positive(fields.draftId)" :to="{ name: 'task-draft-edit', params: { draftId: fields.draftId } }">
        查看或编辑草稿<ChevronRight :size="16" />
      </router-link>
    </template>

    <template v-else-if="name === 'ApplicantComparison' || name === 'UserCreditBadge'">
      <strong v-if="name === 'ApplicantComparison'">申请人对比</strong>
      <p v-if="!applicants.length">暂时没有可显示的申请人。</p>
      <div v-for="(item, index) in applicants" :key="index" class="record__item">
        <router-link v-if="userId(item)" :to="{ name: 'user-profile', params: { userId: userId(item) } }">
          {{ text(item.nickname || item.applicantName) || '查看用户' }}
        </router-link>
        <strong v-else>{{ text(item.nickname || item.applicantName || item.providerName) || '申请人 ' + (index + 1) }}</strong>
        <span v-if="item.verified === true"> · 已实名</span>
        <template v-for="key in creditFields" :key="key">
          <p v-if="item[key] != null">{{ fieldName(key) }} {{ display(item[key], key) }}</p>
        </template>
      </div>
      <router-link v-if="positive(fields.taskId)" :to="{ name: 'task-candidates', params: { taskId: fields.taskId } }">
        查看任务申请<ChevronRight :size="16" />
      </router-link>
    </template>

    <template v-else-if="name === 'FulfillmentTracker'">
      <strong>履约进度 · 任务 #{{ text(fields.taskId) }}</strong>
      <template v-for="key in trackerFields" :key="key">
        <p v-if="fields[key] != null">{{ fieldName(key) }} {{ display(fields[key], key) }}</p>
      </template>
      <router-link v-if="positive(fields.taskId)" :to="{ name: 'task-detail', params: { taskId: fields.taskId } }">
        核对履约详情与凭证<ChevronRight :size="16" />
      </router-link>
    </template>
  </div>
</template>

<style scoped>
.record {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  padding: 14px 16px;
  background: var(--color-surface);
  display: grid;
  gap: 6px;
}
.record__item + .record__item { padding-top: 10px; border-top: 1px solid var(--color-divider); }
.record__heading { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; }
.record__heading a { flex: 1; }
.position { font-size: 13px; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.reward { color: var(--color-brand); white-space: nowrap; }
a { display: inline-flex; align-items: center; font-weight: 600; color: var(--color-brand); }
a:hover { text-decoration: underline; }
p { font-size: var(--font-size-sm); color: var(--color-text-secondary); white-space: pre-wrap; margin: 2px 0; }
</style>
