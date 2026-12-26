<script setup lang="ts">
import { computed, ref, shallowReactive } from 'vue'
import { useRouter } from 'vue-router'
import type { Input, Pending } from '@/api/webAgent'
import SurfaceNode from './SurfaceNode.vue'
import { buttonInput, formValues, object, positive, resolve, type Node, type Surface } from './surface'

const props = defineProps<{ surface: Surface; pending?: Pending | null; disabled: boolean }>()
const emit = defineEmits<{ submit: [input: Input] }>()
// The stream client clones the payload. Keep selected arrays as plain JSON, not Vue proxies.
const edits = shallowReactive(new Map<string, unknown>())
const error = ref('')
const router = useRouter()
const question = computed(() => props.pending?.reason === 'ask_user' && props.pending.surfaceId === props.surface.id)
const disabled = computed(() => props.disabled || (!!props.pending && !question.value))
const submitForm = computed(() => question.value && Object.keys(formValues(props.surface, edits)).length > 0 &&
  !Array.from(props.surface.nodes.values()).some(n => n.name === 'Button' && object(n.props.action) && n.props.action.event))

function answer() {
  if (disabled.value || !props.pending || !question.value) return
  const payload = formValues(props.surface, edits)
  if (Object.values(payload).every(value => Array.isArray(value) ? !value.length : typeof value === 'string' && !value.trim())) {
    error.value = '请填写要补充的信息'
    return
  }
  emit('submit', { kind: 'answer', interruptId: props.pending.interruptId, payload })
}

function activate(node: Node) {
  if (disabled.value) return
  error.value = ''
  try {
    const action = node.props.action
    if (object(action) && object(action.functionCall)) {
      const { call, args } = action.functionCall
      if (object(args)) {
        if (call === 'toggle' && typeof args.path === 'string' && args.path) {
          const value = resolve({ path: args.path }, props.surface, edits)
          if (typeof value === 'boolean') {
            edits.set(args.path, !value)
            return
          }
        }
        if (call === 'navigateNative') {
          const taskId = resolve(args.taskId, props.surface, edits)
          switch (args.page) {
            case 'taskDetail': case 'fulfillmentDetail':
              if (positive(taskId)) return void router.push({ name: 'task-detail', params: { taskId } })
              break
            case 'verification': return void router.push({ name: 'account', query: { section: 'verification' } })
            case 'taskDrafts': return void router.push({ name: 'task-drafts' })
            case 'privateChat': return void router.push({ name: 'messages', query: { tab: 'private' } })
          }
        }
      }
      error.value = '请从任务详情或个人页面继续操作'
      return
    }
    emit('submit', buttonInput(props.surface, node, edits, props.pending))
  } catch {
    error.value = '卡片内容不完整，可以直接回复助手'
  }
}
</script>

<template>
  <div class="agent-surface">
    <SurfaceNode :surface="surface" node-id="root" :edits="edits" :disabled="disabled"
      @activate="activate" @edit="(key, value) => { edits.set(key, value); error = '' }" />
    <p v-if="error" role="alert">{{ error }}</p>
    <el-button v-if="submitForm" type="primary" :disabled="disabled" @click="answer">提交补充信息</el-button>
  </div>
</template>

<style scoped>
.agent-surface { display: grid; gap: 10px; }
.agent-surface > :deep(.el-button) { justify-self: start; }
</style>
