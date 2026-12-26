<script setup lang="ts">
import { ref, watch } from 'vue'
import { Check, LocateFixed, Radio, RefreshCw, ShieldCheck } from '@lucide/vue'
import type { useDeliveryJourney } from './useDeliveryJourney'

const { journey } = defineProps<{ journey: ReturnType<typeof useDeliveryJourney> }>()
const { provider, busy, stage, stageName, ready, action, courier, accuracy, updated,
  error, sharing, shareNotice, refresh, advance, startSharing, stopSharing } = journey
const confirm = ref(false)
const consenting = ref(false)
watch(action, () => { confirm.value = consenting.value = false })
</script>

<template>
  <section class="progress-block" aria-label="配送进度">
    <header>
      <h3>配送进度</h3>
      <span role="status">{{ ready ? stageName : error ? '未连接' : '同步中' }}</span>
      <button v-if="stage !== 'ARRIVED'" type="button" aria-label="刷新配送进度" @click="refresh">
        <RefreshCw :size="14" aria-hidden="true" />
      </button>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <ol v-if="ready" class="steps">
      <li v-for="(name, index) in ['前往取件', '配送中', '已到达']" :key="name"
        :class="{ reached: index <= ['TO_PICKUP', 'DELIVERING', 'ARRIVED'].indexOf(stage ?? '') }">{{ name }}</li>
    </ol>
    <template v-if="stage === 'ARRIVED'">
      <p>接单人已标记到达。请在任务详情中完成交付和验收。</p>
    </template>
    <template v-else-if="provider && action">
      <div v-if="confirm" class="choices">
        <p>{{ stage === 'DELIVERING' ? '到达后停止共享，仍需另行提交交付。' : '发单人将看到新进度，确认后无法回退。' }}</p>
        <button type="button" @click="confirm = false">取消</button>
        <button type="button" class="primary" :disabled="busy" @click="advance"><Check :size="15" />确认{{ action }}</button>
      </div>
      <button v-else type="button" class="advance" :disabled="busy" @click="confirm = true">{{ action }}</button>
      <div class="sharing" :class="{ active: sharing === 'active' }">
        <template v-if="sharing !== 'off'">
          <p role="status"><Radio :size="15" />{{ sharing === 'active' ? '正在向发单人共享大致位置' : '正在获取校内定位…' }}</p>
          <button type="button" @click="stopSharing()">关闭位置共享</button>
        </template>
        <template v-else-if="consenting">
          <p>只向本单发单人显示最新的 25 米网格，不留轨迹。最多共享 30 分钟，关闭地图或转到后台即停止上报，断网后最多保留 60 秒。</p>
          <div class="choices">
            <button type="button" @click="consenting = false">暂不开启</button>
            <button type="button" class="primary" @click="consenting = false; startSharing()"><Radio :size="16" />同意并开启共享</button>
          </div>
        </template>
        <template v-else>
          <p><ShieldCheck :size="15" />导航默认仅自己可见</p>
          <button type="button" @click="consenting = true">共享位置</button>
        </template>
      </div>
      <p v-if="shareNotice" role="status">{{ shareNotice }}</p>
    </template>
    <template v-else-if="!provider && ready">
      <p v-if="courier" class="received">
        <LocateFixed :size="16" />接单人约在橙色标记处 · {{ updated }} 更新{{ accuracy ? ' · 精度约 ' + accuracy + ' 米' : '' }}
      </p>
      <p v-else>暂无共享位置。接单人开启后，地图会自动更新。</p>
    </template>
  </section>
</template>

<style scoped>
.progress-block { border-radius: 15px; background: #f7f5fa; padding: 10px 12px 12px; }
header, .choices, .sharing { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
h3 { margin: 0 auto 0 0; font-size: 14px; }
header span { font-size: 13px; color: var(--color-brand); font-weight: 600; }
button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 5px;
  color: var(--color-brand);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  min-height: 34px;
  padding: 0 4px;
  border: 0;
  border-radius: 10px;
}
button:disabled { opacity: .6; }
button:hover { text-decoration: underline; }
button.primary { color: white; background: var(--color-brand); padding: 0 10px; margin-left: auto; }
button.advance { border: 1px solid #e3d5eb; background: white; width: 100%; min-height: 38px; }
p { font-size: 12px; color: #685f71; line-height: 1.65; margin: 0; }
p svg { vertical-align: middle; margin-right: 4px; }
.choices > p { width: 100%; }
.steps { display: grid; grid-template-columns: repeat(3,1fr); gap: 4px; list-style: none; margin: 8px 0 12px; padding: 0; }
.steps li { font-size: 12px; color: #746e7e; padding-top: 6px; border-top: 4px solid #dfdae5; }
.steps li:nth-child(2) { text-align: center; }
.steps li:last-child { text-align: right; }
.steps li.reached { color: #0c7163; border-color: #279888; }
.sharing { margin: 9px 0 -3px; justify-content: space-between; }
.sharing .choices { width: 100%; }
.received { color: #9b4418; }
.sharing.active :is(p,button) { color: #087163; }
.sharing.active button { text-decoration: underline; text-underline-offset: 3px; }
</style>
