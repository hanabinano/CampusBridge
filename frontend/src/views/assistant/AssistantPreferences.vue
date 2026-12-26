<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue'
import { BookOpen, Pencil, Plus, SlidersHorizontal, Trash2 } from '@lucide/vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createCampusAgent, type Memories, type Memory, type MemoryWrite, type Profile } from '@/api/webAgent'
import { request } from '@/api/http'
import { taskCategories } from '@/constants/task'
import { useSessionStore } from '@/stores/session'

const emit = defineEmits<{ close: [] }>()
const agent = createCampusAgent(useSessionStore(), request)
const snapshot = shallowRef<Memories>()
const error = ref('')
const busy = ref(false)
const categories = ref<string[]>([])
const times = ref('')
const reward = ref('')
const style = ref('')
const privacy = ref<boolean | undefined>()
const names = { PREFERENCE: '偏好', EXPERIENCE: '经验', CONSTRAINT: '限制' }
const page = computed(() => snapshot.value?.page ?? 1)

const section = ref<'memory' | 'profile'>('memory')
const draft = ref<(MemoryWrite & { memoryId?: string }) | null>(null)
const contentBox = ref<HTMLTextAreaElement>()
const count = computed(() => Array.from(draft.value?.content ?? '').length)
const tooLong = computed(() => count.value > 200)

function switchSection(value: 'memory' | 'profile') {
  if (busy.value || draft.value) return
  error.value = ''
  section.value = value
}

function beginEdit(entry?: Memory) {
  error.value = ''
  draft.value = {
    memoryId: entry?.memoryId, category: entry?.category ?? 'PREFERENCE', content: entry?.content ?? ''
  }
  void nextTick(() => contentBox.value?.focus())
}

function cancelEdit() {
  draft.value = null
  error.value = ''
}

function saveEntry() {
  const value = draft.value
  if (!value?.content.trim() || tooLong.value || busy.value) return
  void perform(async () => {
    await agent.saveMemory({ content: value.content.trim(), category: value.category }, value.memoryId)
    draft.value = null
    ElMessage.success(value.memoryId ? '已更新记忆' : '已添加记忆')
    await refreshMemories(1)
  })
}

async function refreshMemories(next: number) {
  try {
    await fetchPage(next)
  } catch {
    error.value = '变更已保存，但列表未能刷新。请重新加载查看。'
  }
}

async function perform(operation: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try { await operation() } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '操作失败，请重试'
  } finally { busy.value = false }
}

function edit(profile: Profile) {
  categories.value = [...(profile.preferredTaskCategories ?? [])]
  times.value = profile.typicalAvailableWindows?.join('\n') ?? ''
  reward.value = profile.rewardPreference ?? ''
  style.value = profile.communicationStyle ?? ''
  privacy.value = profile.privacyPreferences?.avoidPreciseDormInPublicText ?? undefined
}

async function fetchPage(next: number) {
  const data = await agent.memories(next)
  if (!snapshot.value) edit(data.profile)
  snapshot.value = data
}
function load(next = 1) { void perform(() => fetchPage(next)) }
load()

function save() {
  void perform(async () => {
    const windows = times.value.split('\n').map(s => s.trim()).filter(Boolean)
    if (windows.length > 10 || windows.some(value => value.length > 160)) throw new Error('可用时间最多 10 行，每行不超过 160 字')
    const fields: Profile = {
      preferredTaskCategories: categories.value.length ? categories.value : null,
      typicalAvailableWindows: windows.length ? windows : null,
      rewardPreference: reward.value.trim() || null,
      communicationStyle: style.value.trim() || null,
      privacyPreferences: privacy.value === undefined ? null : { avoidPreciseDormInPublicText: privacy.value }
    }
    const patch: Profile = {}
    for (const [name, value] of Object.entries(fields)) {
      const original = snapshot.value?.profile[name as keyof Profile]
      if (JSON.stringify(original ?? null) !== JSON.stringify(value)) Object.assign(patch, { [name]: value })
    }
    if (Object.keys(patch).length) await agent.saveProfile(patch)
    ElMessage.success('偏好已保存')
    emit('close')
  })
}

async function forget(id: string) {
  try {
    await ElMessageBox.confirm('删除后不会再从长期记忆中读取这条信息。已有对话中的原文会保留。', '删除记忆？',
      { confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }
  void perform(async () => {
    await agent.forget(id)
    await refreshMemories(snapshot.value?.items.length === 1 && page.value > 1 ? page.value - 1 : page.value)
  })
}
</script>

<template>
  <el-dialog :model-value="true" title="偏好与记忆" width="min(550px, 94vw)" align-center
    :close-on-click-modal="false" :show-close="!busy" :close-on-press-escape="!busy && !draft" @closed="emit('close')">
    <nav v-if="snapshot" class="sections" aria-label="设置分区">
      <button type="button" :aria-pressed="section === 'memory'" :disabled="!!draft || busy" @click="switchSection('memory')">
        <BookOpen :size="16" />长期记忆
      </button>
      <button type="button" :aria-pressed="section === 'profile'" :disabled="!!draft || busy" @click="switchSection('profile')">
        <SlidersHorizontal :size="16" />任务偏好
      </button>
    </nav>
    <template v-if="snapshot && section === 'memory'">
      <form v-if="draft" id="memory-form" class="editor" @submit.prevent="saveEntry" @keydown.esc.prevent.stop="!busy && cancelEdit()">
        <h3>{{ draft.memoryId ? '编辑记忆' : '添加记忆' }}</h3>
        <fieldset :disabled="busy">
          <legend>分类</legend>
          <label v-for="(label, key) in names" :key="key">
            <input v-model="draft.category" name="category" type="radio" :value="key"> {{ label }}
          </label>
        </fieldset>
        <label for="memory-content">记忆内容</label>
        <textarea id="memory-content" ref="contentBox" v-model="draft.content" rows="4"
          aria-describedby="memory-hint" :aria-invalid="tooLong" :disabled="busy" placeholder="例如，我周六上午有空，喜欢在图书馆附近接单" />
        <div class="note">
          <span id="memory-hint">只写长期有用的信息。请勿填写联系方式、取件码或门牌。</span>
          <span :class="{ invalid: tooLong }">{{ count }}/200</span>
        </div>
      </form>
      <template v-else>
        <div class="intro">
          <p>新对话也能用到这些信息。聊天时说“请记住”也能添加。</p>
          <el-button :icon="Plus" :disabled="busy" @click="beginEdit()">添加记忆</el-button>
        </div>
        <ul v-if="snapshot.items.length" class="memories" aria-label="已保存的记忆">
          <li v-for="entry in snapshot.items" :key="entry.memoryId" class="memory">
            <div>
              <small>{{ names[entry.category] }} · {{ entry.source === 'USER_DECLARED' ? '你提供的' : '助手推断的' }}</small>
              <p>{{ entry.content }}</p>
            </div>
            <div class="actions">
              <button type="button" :disabled="busy" aria-label="编辑记忆" title="编辑记忆" @click="beginEdit(entry)"><Pencil :size="16" /></button>
              <button type="button" :disabled="busy" aria-label="删除记忆" title="删除记忆" @click="forget(entry.memoryId)"><Trash2 :size="16" /></button>
            </div>
          </li>
        </ul>
        <p v-else class="empty">还没有保存的记忆</p>
        <div v-if="page > 1 || snapshot.hasMore" class="pagination">
          <el-button :disabled="page === 1 || busy" @click="load(page - 1)">上一页</el-button>
          <span>第 {{ page }} 页</span>
          <el-button :disabled="!snapshot.hasMore || busy" @click="load(page + 1)">下一页</el-button>
        </div>
      </template>
    </template>
    <div v-else-if="snapshot" class="profile">
      <fieldset :disabled="busy">
        <legend>偏好任务</legend>
        <label v-for="(label, key) in taskCategories" :key="key">
          <input v-model="categories" type="checkbox" :value="key"> {{ label }}
        </label>
      </fieldset>
      <label>常用时间段
        <el-input v-model="times" type="textarea" placeholder="每行一个时间段，例如周三下午" :disabled="busy" />
      </label>
      <label>报酬偏好<el-input v-model="reward" maxlength="160" :disabled="busy" /></label>
      <label>沟通偏好<el-input v-model="style" maxlength="160" :disabled="busy" /></label>
      <label><input v-model="privacy" type="checkbox" :disabled="busy"> 在公开内容中避免出现具体宿舍门牌</label>
    </div>
    <p v-else-if="busy">正在读取偏好与记忆…</p>
    <div v-if="error" role="alert">
      {{ error }}
      <el-button v-if="snapshot && !draft && section === 'memory'" link @click="load(page)">重新加载</el-button>
    </div>
    <template #footer>
      <template v-if="draft">
        <el-button :disabled="busy" @click="cancelEdit">取消</el-button>
        <el-button type="primary" native-type="submit" form="memory-form" :loading="busy"
          :disabled="!draft.content.trim() || tooLong">保存记忆</el-button>
      </template>
      <template v-else>
        <el-button :disabled="busy" @click="emit('close')">{{ section === 'memory' ? '关闭' : '取消' }}</el-button>
        <el-button v-if="!snapshot" :disabled="busy" @click="load()">重试</el-button>
        <el-button v-else-if="section === 'profile'" type="primary" :loading="busy" @click="save">保存偏好</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<style scoped>
p, h3, ul { margin: 0; }
button:not(.el-button), textarea { font: inherit; color: inherit; }
button:not(.el-button) {
  border: 0; background: transparent; cursor: pointer; display: inline-flex; gap: 6px;
  align-items: center; justify-content: center; min-height: 36px;
}
button:not(.el-button):disabled { cursor: default; }
.sections, .intro, .actions, .note, .pagination { display: flex; align-items: center; }
.sections { gap: 24px; border-bottom: 1px solid var(--color-divider); margin-bottom: 18px; }
.sections button { padding: 4px 0 12px; position: relative; }
.sections button[aria-pressed="true"] { color: var(--color-brand); font-weight: 600; }
.sections button[aria-pressed="true"]::after {
  content: ''; position: absolute; inset: auto 0 -1px; background: currentColor; height: 2px;
}
.intro, .note, .pagination { justify-content: space-between; gap: 12px; }
.intro p, .note, small, .empty { line-height: 1.65; color: var(--color-text-secondary); font-size: 13px; }
.intro { margin-bottom: 14px; }
.intro .el-button, .note span:last-child, .actions { flex-shrink: 0; }
.note { align-items: flex-start; }
.note span:last-child { white-space: nowrap; font-variant-numeric: tabular-nums; }
.profile, .editor, .memories { overflow-y: auto; overscroll-behavior: contain; padding: 3px; }
.profile, .editor { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; max-height: 52dvh; }
.memories { list-style: none; max-height: min(42dvh, 390px); }
.memory { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-block: 12px; overflow-wrap: anywhere; }
.memory + .memory { border-top: 1px solid var(--color-divider); }
.memory p { color: var(--color-text); line-height: 1.6; white-space: pre-line; margin-top: 3px; }
.actions button { color: var(--color-text-secondary); width: 36px; border-radius: 8px; }
.actions button:hover { color: var(--color-brand); background: var(--color-brand-soft); }
.actions button:last-child:hover { color: var(--color-danger-text); background: var(--color-danger-bg); }
.empty { text-align: center; padding: 36px 4px; background: var(--color-surface-subtle); border-radius: var(--radius-control); }
.pagination { margin-top: 10px; }
fieldset { border: none; margin: 0; padding: 0; min-width: 0; }
legend, h3 { margin: 0 0 5px; font-weight: 600; font-size: 15px; }
label { display: inline-block; margin-right: 12px; line-height: 1.9; }
input { accent-color: var(--color-brand); }
textarea {
  min-width: 0; box-sizing: border-box;
  border: 1px solid var(--color-border-ink); border-radius: 9px; width: 100%; padding: 10px 12px;
  line-height: 1.6; resize: vertical; background: var(--color-surface); margin-top: -8px;
}
textarea:focus-visible { outline: 2px solid var(--color-brand-border); border-color: var(--color-brand); }
[role="alert"], .invalid { color: var(--color-danger-text); }
[role="alert"] { margin-top: 10px; }
@media (max-width: 480px) {
  .intro { align-items: flex-start; gap: 10px; }
  .intro .el-button { padding-inline: 9px; }
  textarea { font-size: 16px; }
  .memory { gap: 6px; }
  .actions button { min-height: 40px; width: 38px; }
}
@media (max-height: 520px) {
  .profile, .editor, .memories { max-height: 34dvh; }
  .sections { margin-bottom: 8px; }
}
</style>
