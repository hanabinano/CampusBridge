<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import type { ActiveSearch } from '@/api/webAgent'

const props = defineProps<{ search: ActiveSearch; disabled: boolean }>()
const emit = defineEmits<{ ask: [text: string] }>()
const position = ref(1)
const sources = {
  search_open_tasks: '招募任务', list_my_tasks: '我的任务', search_community_posts: '校园帖子'
}
const source = computed(() => sources[props.search.tool])
const count = computed(() => Math.max(0, Math.min(10, props.search.count)))
watch(() => props.search, value => {
  position.value = value.selectedPosition ?? 1
}, { immediate: true })

function query(action: string) {
  if (!props.disabled) emit('ask', '沿用刚才的' + source.value + '列表，' + action + '。')
}
</script>

<template>
  <nav v-if="source && (count || (search.canPaginate && search.page > 1))" aria-label="接着查询">
    <span>{{ source }} · 第 {{ search.page }} 页</span>
    <div class="actions">
      <button v-if="search.canPaginate && search.page > 1" type="button" :disabled="disabled" @click="query('看上一页')">
        <ChevronLeft :size="14" />上一页
      </button>
      <button v-if="search.canPaginate && search.hasMore" type="button" :disabled="disabled" @click="query('看下一页')">
        下一页<ChevronRight :size="14" />
      </button>
      <template v-if="count">
        <select v-model.number="position" aria-label="选择列表序号" :disabled="disabled">
          <option v-for="i in count" :key="i" :value="i">第 {{ i }} 条</option>
        </select>
        <button type="button" :disabled="disabled" @click="query('查看本页第 ' + position + ' 条的详情')">看详情</button>
      </template>
    </div>
  </nav>
</template>

<style scoped>
nav, .actions, button { display: flex; align-items: center; }
nav { flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; margin-bottom: 8px; font-size: 13px; }
span { color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.actions { gap: 4px; flex-wrap: wrap; }
button, select {
  font: inherit; min-height: 32px; background: transparent; color: var(--color-brand);
  border-radius: 7px; cursor: pointer; padding: 4px 6px; border: 0;
}
select { border: 1px solid var(--color-border); color: var(--color-text); background: var(--color-surface); }
button:not(:disabled):hover, select:not(:disabled):hover { background: var(--color-brand-soft); }
:disabled { opacity: .55; cursor: not-allowed; }
@media (max-width: 480px) {
  nav { gap: 2px; }
  .actions { gap: 2px; }
  button, select { min-height: 36px; }
}
</style>
