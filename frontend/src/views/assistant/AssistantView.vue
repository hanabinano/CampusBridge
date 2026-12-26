<script setup lang="ts">
import { computed, ref } from 'vue'
import { History, Plus, RotateCw, Send, Settings2, Square } from '@lucide/vue'
import { ElMessageBox } from 'element-plus'
import { formatShortDateTime } from '@/composables/presentation'
import { useAssistant } from './useAssistant'
import AssistantMarkdown from './AssistantMarkdown'
import AgentSurface from './AgentSurface.vue'
import ApprovalPanel from './ApprovalPanel.vue'
import AssistantPreferences from './AssistantPreferences.vue'
import ActiveSearchBar from './ActiveSearchBar.vue'

const {
  thread, rows, history, page, more, loadingHistory, historyError, text, error, status, running,
  stopping, loading, blocked, folded, busy, pending, approval, reference,
  modelMissing, checkingModel, checkModel,
  threadLink, loadHistory, load, start, archive, submit, send, stop
} = useAssistant()
const preferences = ref(false)
const input = ref<HTMLTextAreaElement>()
const taskId = computed(() => thread.value?.activeTaskContext?.taskId ?? reference.value.taskId)
const taskLabel = computed(() => {
  const list = thread.value?.activeSearch
  return list && (list.tool === 'search_community_posts' || !list.selectedPosition) ? '上次查看的任务' : '任务'
})
const draftId = computed(() => thread.value?.activeDraftId ?? reference.value.draftId)
const verifying = computed(() => !!thread.value?.pendingApproval || (!!pending.value && pending.value.reason !== 'ask_user'))
const examples = computed(() => {
  if (draftId.value) return ['检查这份草稿还缺什么，先不要修改或发布。']
  if (taskId.value) return ['帮我看看这个任务的要求和截止时间。', '查一下这个任务的履约进度。']
  return ['帮我找两条主校区的跑腿任务', '图书馆附近有哪些学习辅导任务？', '我想找人从小蓝房取快递送到三社区', '请记住，我周六上午有空，喜欢接跑腿任务']
})
function fill(value: string) {
  text.value = value
  input.value?.focus()
}
function handleKey(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault()
    send()
  }
}
async function confirmArchive() {
  const id = thread.value?.threadId
  if (!id) return
  try {
    await ElMessageBox.confirm('归档后会话将从列表中移除，已保存的任务和草稿会保留。', '归档当前会话？',
      { confirmButtonText: '归档', cancelButtonText: '取消' })
  } catch { return }
  if (thread.value?.threadId === id) await archive(id)
}
</script>

<template>
  <section class="assistant-page" aria-label="校园 AI 助手">
    <aside id="history" class="history" :class="{ folded }" aria-label="历史会话">
      <el-button type="primary" :icon="Plus" :disabled="busy" @click="start">新对话</el-button>
      <h2>历史会话</h2>
      <div class="threads">
        <router-link v-for="item in history" :key="item.threadId"
          :to="threadLink(item.threadId)" :aria-disabled="busy" :class="{ selected: thread?.threadId === item.threadId }"
          @click="busy ? $event.preventDefault() : folded = true">
          <span>{{ item.title || item.lastMessagePreview || '新对话' }}</span>
          <small v-if="item.updatedAt">{{ formatShortDateTime(item.updatedAt) }}</small>
        </router-link>
        <p v-if="historyError" role="alert">{{ historyError }}
          <button type="button" class="link" @click="loadHistory()">重试</button>
        </p>
        <p v-else-if="!history.length && !loadingHistory">还没有历史会话</p>
        <button v-if="more" class="link" :disabled="loadingHistory" @click="loadHistory(page + 1)">更多会话</button>
      </div>
    </aside>
    <div class="conversation">
      <header>
        <button class="mobile" aria-label="切换历史会话" aria-controls="history" :aria-expanded="!folded" @click="folded = !folded">
          <History :size="18" />
        </button>
        <h1>{{ thread?.title || thread?.lastMessagePreview || 'AI 助手' }}</h1>
        <button v-if="thread" class="link" :disabled="busy" @click="confirmArchive">归档</button>
        <button v-if="thread || blocked" title="重新读取会话" aria-label="重新读取会话" :disabled="busy" @click="load()">
          <RotateCw :size="16" />
        </button>
        <button aria-label="偏好与记忆" :disabled="busy" @click="preferences = true"><Settings2 :size="17" />偏好与记忆</button>
        <button class="mobile" aria-label="新对话" :disabled="busy" @click="start"><Plus :size="19" /></button>
      </header>
      <nav v-if="taskId || draftId" class="context" aria-label="关联记录">
        <router-link v-if="taskId" :to="{ name: 'task-detail', params: { taskId } }">{{ taskLabel }} #{{ taskId }}</router-link>
        <router-link v-if="draftId" :to="{ name: 'task-draft-edit', params: { draftId } }">草稿 #{{ draftId }}</router-link>
      </nav>
      <div ref="timeline" class="timeline" aria-label="对话内容" role="region" tabindex="0">
        <button v-if="thread?.hasMore && thread.nextBefore" class="earlier link" :disabled="busy" @click="load(thread.nextBefore)">
          加载更早的消息
        </button>
        <div v-if="!rows.length && !pending && !loading && !error && !running && !modelMissing" class="welcome">
          <h2>{{ draftId ? '一起完善这份草稿' : taskId ? '想了解这个任务的哪一部分？' : '今天需要什么帮助？' }}</h2>
          <p>找任务后可以追问“第二条呢”。说“请记住”能把偏好带到新对话。</p>
          <button v-for="example in examples" :key="example" @click="fill(example)">{{ example }}</button>
        </div>
        <article v-for="item in rows" :key="item.id" class="row" :class="item.role"
          :aria-label="item.role === 'user' ? '我' : '助手'">
          <AgentSurface v-if="item.surface" :key="pending?.surfaceId === item.surface.id ? pending.interruptId : item.surface.id"
            :surface="item.surface" :pending="pending" :disabled="busy || blocked || verifying || modelMissing"
            @submit="submit" />
          <AssistantMarkdown v-else-if="item.content && item.role === 'assistant'" :content="item.content" />
          <div v-else class="plain">{{ item.content }}</div>
        </article>
        <ApprovalPanel v-if="thread && verifying" :thread="thread" :surface="approval" :disabled="busy || blocked || modelMissing" @submit="submit" />
        <p v-if="loading || running" class="working" role="status">{{ status || '正在读取会话' }}…</p>
      </div>
      <div class="bottom">
        <div v-if="modelMissing" class="model-notice" role="status">
          <span>管理员尚未配置主模型，暂时无法聊天。你仍可查看历史和管理记忆。</span>
          <button class="link" :disabled="checkingModel" @click="checkModel">{{ checkingModel ? '检查中…' : '重新检查' }}</button>
        </div>
        <ActiveSearchBar v-else-if="thread?.activeSearch && !pending && !verifying && !blocked"
          :search="thread.activeSearch" :disabled="busy || !!text.trim()" @ask="submit({ kind: 'message', text: $event })" />
        <div v-if="error" class="notice" role="alert">
          <span>{{ error }}</span>
          <button v-if="thread || blocked" class="link" :disabled="busy" @click="load()">刷新会话</button>
          <router-link class="link" :to="{ name: 'my-tasks' }">核对我的任务</router-link>
        </div>
        <div v-if="pending?.reason === 'ask_user' && !running" class="question">
          <span>{{ pending.message }}</span>
          <button class="link" :disabled="busy || blocked || modelMissing" @click="submit({ kind: 'skip', interruptId: pending.interruptId })">跳过</button>
        </div>
        <form v-if="!verifying || running" class="composer" @submit.prevent="send">
          <textarea ref="input" v-model="text" aria-label="给助手发消息" :disabled="busy || blocked || modelMissing" rows="2" maxlength="8000"
            :placeholder="pending?.reason === 'ask_user' ? '也可以直接在这里回复' : '输入消息，Shift + Enter 换行'" @keydown="handleKey" />
          <el-button v-if="running" :icon="Square" :disabled="stopping" @click="stop">停止</el-button>
          <el-button v-else type="primary" native-type="submit" :icon="Send" :disabled="busy || blocked || modelMissing || !text.trim()">发送</el-button>
        </form>
        <p class="hint">{{ verifying ? '请在上方核对内容并确认或拒绝。' : '对话及相关记录会交给模型处理。请勿发送密码、取件码或宿舍门牌。' }}</p>
      </div>
    </div>
    <AssistantPreferences v-if="preferences" @close="preferences = false" />
  </section>
</template>

<style scoped src="./assistant.css"></style>
