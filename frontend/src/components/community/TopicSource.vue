<script setup lang="ts">
import { ExternalLink } from '@lucide/vue'

defineProps<{ url: string }>()
</script>

<template>
  <a class="topic-source" :href="url" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">
    河北工程大学吧 · 查看原帖
    <ExternalLink :size="13" aria-hidden="true" />
  </a>
</template>

<style scoped>
.topic-source {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  margin-block: 6px 2px;
  color: var(--color-brand);
  font-size: 13px;
  line-height: 1.6;
}
.topic-source:hover { text-decoration: underline; text-underline-offset: 3px; }
</style>
