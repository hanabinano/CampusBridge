<script setup lang="ts">
import { computed, ref } from 'vue'
import AssistantMarkdown from './AssistantMarkdown'
import BusinessCard from './BusinessCard.vue'
import { binding, object, resolve, text, type Edits, type Node, type Surface } from './surface'

const props = defineProps<{
  surface: Surface; nodeId: string; edits: Edits; disabled: boolean
}>()
const emit = defineEmits<{ edit: [key: string, value: unknown]; activate: [node: Node] }>()
const tab = ref(0)
const node = computed(() => props.surface.nodes.get(props.nodeId)!)
const fields = computed(() => Object.fromEntries(
  Object.entries(node.value.props).map(([k, v]) => [k, resolve(v, props.surface, props.edits)])
))
const editKey = computed(() => binding(node.value.props.value) ?? node.value.id)
const value = computed(() => props.edits.has(editKey.value) ? props.edits.get(editKey.value) : fields.value.value)
const choices = computed(() => Array.isArray(fields.value.options) ? fields.value.options.map(option => {
  const key = object(option) ? option.value ?? option.id ?? option.label : option
  return { key, title: object(option) ? text(option.label ?? option.title) || text(key) : text(key) }
}) : [])
// The A2UI ChoicePicker stores a list, even when the select allows one choice.
const multiple = computed(() => fields.value.variant === 'multipleSelection' || fields.value.variant === 'multiple')
const selection = computed({
  get() {
    const selected = Array.isArray(value.value) ? value.value : []
    return multiple.value ? selected : selected[0] ?? ''
  },
  set(selected: unknown) {
    emit('edit', editKey.value, Array.isArray(selected) ? selected : selected === '' ? [] : [selected])
  }
})
function edit(event: Event) {
  const field = event.target as HTMLInputElement
  emit('edit', editKey.value, field.type === 'checkbox' ? field.checked : field.type === 'range' ? field.valueAsNumber : field.value)
}
function title(index: number) {
  const option = Array.isArray(fields.value.tabs) && fields.value.tabs[index]
  return text(object(option) ? option.title ?? option.label : option) || '第 ' + (index + 1) + ' 项'
}
const dateType = computed(() => fields.value.enableDate === false ? 'time' : fields.value.enableTime === false ? 'date' : 'datetime-local')
</script>

<template>
  <div v-if="['Row', 'Column', 'List', 'Tabs', 'Card'].includes(node.name)" class="group" :class="node.name">
    <div v-if="node.name === 'Tabs'" class="tab-strip">
      <button v-for="(id, index) in node.children" :key="id" type="button" :aria-pressed="tab === index" @click="tab = index">
        {{ title(index) }}
      </button>
    </div>
    <template v-for="(id, index) in node.children" :key="index">
      <SurfaceNode v-if="node.name !== 'Tabs' || index === tab" :surface="surface" :edits="edits" :node-id="id"
        :disabled="disabled" @edit="(k, v) => emit('edit', k, v)" @activate="emit('activate', $event)" />
    </template>
  </div>
  <span v-else-if="node.name === 'Text' || node.name === 'Badge'" :class="node.name">{{ text(fields.text) }}</span>
  <p v-else-if="node.name === 'AlertBanner'"><strong>{{ text(fields.title) }}</strong> {{ text(fields.text) }}</p>
  <hr v-else-if="node.name === 'Divider'">
  <span v-else-if="node.name === 'Image'">{{ text(fields.alt) || '请到业务详情页查看图片' }}</span>
  <span v-else-if="node.name === 'Icon'" aria-hidden="true" />
  <AssistantMarkdown v-else-if="node.name === 'Markdown'" :content="text(fields.text)" />
  <el-button v-else-if="node.name === 'Button'" :disabled="disabled" :type="fields.primary ? 'primary' : 'default'"
    @click="emit('activate', node)">
    {{ text(resolve(surface.nodes.get(node.children[0])?.props.text, surface, edits)) || '提交选项' }}
  </el-button>
  <label v-else-if="['TextField', 'CheckBox', 'ChoicePicker', 'DateTimeInput', 'Slider'].includes(node.name)">
    <span>{{ text(fields.label) || '补充信息' }}</span>
    <input v-if="node.name === 'CheckBox'" type="checkbox" :checked="value === true" :disabled="disabled" @change="edit">
    <select v-else-if="node.name === 'ChoicePicker'" v-model="selection" :multiple="multiple" :disabled="disabled">
      <option v-if="!multiple" value="">请选择</option>
      <option v-for="(option, index) in choices" :key="index" :value="option.key">{{ option.title }}</option>
    </select>
    <input v-else-if="node.name === 'Slider'" type="range" :min="text(fields.min)" :max="text(fields.max)" :step="text(fields.step)"
      :disabled="disabled" :value="text(value)" @input="edit">
    <input v-else :type="node.name === 'DateTimeInput' ? dateType : 'text'" :disabled="disabled" :value="text(value)"
      maxlength="2000" @input="edit">
  </label>
  <BusinessCard v-else-if="node.name !== 'ApprovalConfirmPanel'" :name="node.name" :fields="fields" />
</template>

<style scoped>
.group, label { display: flex; flex-direction: column; gap: 8px; }
.Row, .tab-strip { display: flex; flex-direction: row; flex-wrap: wrap; gap: 10px; }
.Card { border: var(--card-border); border-radius: var(--radius-control); padding: 12px; }
.Badge, button[aria-pressed="true"] { color: var(--color-brand); font-weight: 600; }
.Text { white-space: pre-wrap; }
input:not([type="checkbox"]), select {
  min-width: 0;
  width: 100%;
  border: 1px solid var(--color-border-ink);
  background: var(--color-surface);
  border-radius: var(--radius-control);
  padding: 9px 10px;
  font: inherit;
}
input[type="checkbox"] { align-self: flex-start; }
label { font-weight: 500; max-width: 100%; }
</style>
