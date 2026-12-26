<script setup lang="ts">
import { computed } from 'vue'
import { footprints } from './geometry'
import { boundary, type Point } from './landmarks'
import { lakeOutline, mainRoads } from './sitePlan'
import type { View } from './view'

const props = defineProps<{ view: View }>()
const emit = defineEmits<{ jump: [point: Point] }>()
const polygon = (points: Point[]) => 'M' + points.join('L') + 'Z'
const campus = polygon(boundary)
const water = polygon(lakeOutline)
const roads = mainRoads.map(points => 'M' + points.join('L')).join('')
const roofs = footprints.filter(({ place }) => place.height > 10).flatMap(item => item.shapes.map(polygon)).join('')
const viewport = computed(() => {
  const { width, height, unproject } = props.view
  return polygon([unproject([0, 0]), unproject([width, 0]), unproject([width, height]), unproject([0, height])])
})

function jump(event: MouseEvent) {
  const box = (event.currentTarget as HTMLButtonElement).getBoundingClientRect()
  // 键盘激活缩略图时回到中心，保留当前缩放和朝向。
  emit('jump', event.detail === 0 ? [0, 0] :
    [((event.clientX - box.left) / box.width - .5) * 1680, ((event.clientY - box.top) / box.height - .5) * 1680])
}
</script>

<template>
  <button type="button" class="campus-locator" aria-label="校园缩略图，点击跳转到对应区域" title="点击缩略图跳转" @click="jump">
    <svg viewBox="-840 -840 1680 1680" aria-hidden="true">
      <path :d="campus" fill="#cfdfbe" stroke="#90ac8b" stroke-width="12" />
      <path :d="roads" fill="none" stroke="#fff" stroke-width="21" />
      <path :d="roofs" fill="#aa806a" />
      <path :d="water" fill="#67afc0" />
      <path :d="viewport" fill="#9650a331" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
      <circle :cx="view.center[0]" :cy="view.center[1]" r="42" fill="currentColor" stroke="white" stroke-width="14" />
    </svg>
    <span aria-hidden="true">北</span>
  </button>
</template>

<style scoped>
.campus-locator {
  position: relative;
  width: var(--locator-size);
  height: var(--locator-size);
  padding: 0;
  background: #fffffff2;
  border: 0;
  border-radius: 16px;
  overflow: hidden;
  color: var(--color-brand);
  box-shadow: var(--map-shadow);
  cursor: crosshair;
}
.campus-locator svg { width: 100%; height: 100%; display: block; }
.campus-locator span { position: absolute; left: 9px; top: 5px; font-size: 10px; color: #626471; font-weight: 600; }
.campus-locator:focus-visible { outline: 2px solid currentColor; }
</style>
