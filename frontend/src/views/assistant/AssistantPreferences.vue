<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createCampusAgent, type Memories, type Profile } from '@/api/webAgent'
import { request } from '@/api/http'
import { campusPresets } from '@/constants/campus'
import { taskCategories } from '@/constants/task'
import { useSessionStore } from '@/stores/session'

const emit = defineEmits<{ close: [] }>()
const agent = createCampusAgent(useSessionStore(), request)
const snapshot = shallowRef<Memories>()
const error = ref('')
const busy = ref(false)
const campuses = ref<string[]>([])
const categories = ref<string[]>([])
const times = ref('')
const reward = ref('')
const style = ref('')
const privacy = ref<boolean | undefined>()
const names = { PREFERENCE: '偏好', EXPERIENCE: '经验', CONSTRAINT: '限制' }
const page = computed(() => snapshot.value?.page ?? 1)

async function perform(operation: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try { await operation() } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '操作失败，请重试'
  } finally { busy.value = false }
}

function edit(profile: Profile) {
  campuses.value = [...(profile.preferredCampuses ?? [])]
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
      preferredCampuses: campuses.value.length ? campuses.value : null,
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
    await ElMessageBox.confirm('删除后助手将不再使用这条记忆。已保存的对话仍会保留。', '删除记忆？',
      { confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }
  void perform(async () => {
    await agent.forget(id)
    await fetchPage(snapshot.value?.items.length === 1 && page.value > 1 ? page.value - 1 : page.value)
  })
}
</script>

<template>
  <el-dialog :model-value="true" title="偏好与记忆" width="min(540px, 94vw)" align-center
    :close-on-click-modal="false" :show-close="!busy" :close-on-press-escape="!busy" @closed="emit('close')">
    <div v-if="snapshot" class="profile">
      <fieldset :disabled="busy">
        <legend>常用校区</legend>
        <label v-for="campus in campusPresets" :key="campus">
          <input v-model="campuses" type="checkbox" :value="campus"> {{ campus }}
        </label>
      </fieldset>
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
      <h3>长期记忆</h3>
      <span v-if="!snapshot.items.length">还没有保存的记忆</span>
      <div v-for="entry in snapshot.items" :key="entry.memoryId" class="memory">
        <span>{{ names[entry.category] }} · {{ entry.source === 'USER_DECLARED' ? '你提供的' : '助手推断的' }}<br>{{ entry.content }}</span>
        <el-button link type="danger" :disabled="busy" @click="forget(entry.memoryId)">删除</el-button>
      </div>
      <div v-if="page > 1 || snapshot.hasMore">
        <el-button :disabled="page === 1 || busy" @click="load(page - 1)">上一页</el-button>
        <el-button :disabled="!snapshot.hasMore || busy" @click="load(page + 1)">下一页</el-button>
      </div>
    </div>
    <p v-else-if="busy">正在读取偏好…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template #footer>
      <el-button :disabled="busy" @click="emit('close')">取消</el-button>
      <el-button v-if="snapshot" type="primary" :loading="busy" @click="save">保存偏好</el-button>
      <el-button v-else :disabled="busy" @click="load()">重试</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.profile { display: grid; gap: 14px; overflow-y: auto; max-height: 60dvh; padding: 4px; }
fieldset { border: none; margin: 0; padding: 0; }
legend, h3 { margin: 0 0 5px; font-weight: 600; font-size: 15px; }
label { display: inline-block; margin-right: 12px; line-height: 1.9; }
input { accent-color: var(--color-brand); }
.memory { display: flex; align-items: center; justify-content: space-between; gap: 16px; overflow-wrap: anywhere; }
[role="alert"] { color: var(--el-color-danger-dark-2); }
</style>
