<script setup lang="ts">
import { computed } from 'vue'
import { currentApproval, type Input, type Thread } from '@/api/webAgent'
import { display, fieldName } from './labels'
import { positive, resolve, text, type Surface } from './surface'

const props = defineProps<{ thread: Thread; surface?: Surface; disabled: boolean }>()
const emit = defineEmits<{ submit: [input: Input] }>()

// Only arm a decision when all three server records identify the same pending action.
const approval = computed(() => {
  const active = currentApproval(props.thread)
  const panel = props.surface
  const root = panel?.nodes.get('root')
  if (!active || !panel || !root || root.name !== 'ApprovalConfirmPanel') return
  const { pending, details } = active
  if (pending.surfaceId !== panel.id || resolve(root.props.interruptId, panel) !== pending.interruptId ||
      resolve(root.props.approvalId, panel) !== details.approvalId) return
  return { pending, details, title: text(resolve(root.props.actionTitle, panel)) }
})

function decide(decision: 'approve' | 'reject') {
  if (!approval.value || props.disabled) return
  const { pending, details } = approval.value
  emit('submit', { kind: 'decision', interruptId: pending.interruptId, approvalId: details.approvalId, decision })
}
</script>

<template>
  <section v-if="approval" class="approval" aria-label="待确认操作" data-card="ApprovalConfirmPanel">
    <h3>{{ approval.title || approval.pending.message }}</h3>
    <p v-if="approval.pending.reason !== 'tool_approval'">{{ approval.pending.message }}</p>
    <dl>
      <template v-for="(value, key) in approval.details.summary" :key="key">
        <dt>{{ fieldName(key) }}</dt>
        <dd>{{ display(value, key) }}</dd>
      </template>
    </dl>
    <p class="risk">{{ approval.details.riskSummary }}</p>
    <router-link v-if="positive(approval.details.summary.taskId)" class="action-link"
      :to="{ name: 'task-detail', params: { taskId: approval.details.summary.taskId } }">
      核对任务详情与凭证
    </router-link>
    <p>如需修改，请先拒绝本次操作，再告诉助手要改什么。</p>
    <div class="decisions">
      <el-button :disabled="disabled" @click="decide('reject')">拒绝</el-button>
      <el-button type="primary" :disabled="disabled" @click="decide('approve')">
        {{ approval.pending.reason === 'tool_approval' ? '确认执行' : '重新核对并确认' }}
      </el-button>
    </div>
  </section>
  <p v-else role="alert">待确认的内容不完整。请重新读取会话，核对后再操作。</p>
</template>

<style scoped>
.approval { background: var(--color-surface); border: 1px solid var(--color-brand-border); padding: 16px; border-radius: var(--radius-control); }
h3 { font-size: 16px; margin: 0; }
dl { display: grid; grid-template-columns: minmax(5em, 24%) 1fr; gap: 6px 12px; margin: 14px 0; }
dt, p { color: var(--color-text-secondary); }
p { margin: 8px 0; font-size: var(--font-size-sm); }
dd { margin: 0; white-space: pre-wrap; }
.risk { color: var(--color-brand-active); font-weight: 600; }
.decisions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.decisions :deep(.el-button) { margin: 0; }
</style>
