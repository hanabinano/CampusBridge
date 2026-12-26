<script setup lang="ts">
import { ArrowLeft, ArrowRight, ArrowUp, CornerDownLeft, Flag, Footprints, Navigation } from '@lucide/vue'
import type { Point } from './landmarks'
import { describeLeg, type RouteLeg } from './directions'
import { formatMetres } from './routePlaces'

defineProps<{ legs: RouteLeg[] }>()
const emit = defineEmits<{ focus: [point: Point] }>()
const icons = { depart: Navigation, left: ArrowLeft, right: ArrowRight, straight: ArrowUp, back: CornerDownLeft }
</script>

<template>
  <div class="route-guide" aria-label="分段指引">
    <details v-for="(leg, index) in legs" :key="index">
      <summary>
        <span class="leg-title">{{ leg.from.name }} → {{ leg.to.name }}</span>
        <span class="leg-detail">{{ describeLeg(leg) }} · {{ leg.directions.length }} 步指引</span>
      </summary>
      <ol>
        <li v-if="leg.entryGap > 12">
          <button type="button" @click="emit('focus', leg.points[0])">
            <Footprints :size="16" />先到附近道路，距起点约 {{ formatMetres(leg.entryGap) }}
          </button>
        </li>
        <li v-for="(direction, step) in leg.directions" :key="step">
          <button type="button" @click="emit('focus', direction.point)">
            <component :is="icons[direction.turn]" :size="16" />{{ direction.instruction }}
          </button>
        </li>
        <li>
          <button type="button" @click="emit('focus', leg.to.point)">
            <Flag :size="16" />到达{{ leg.to.name }}附近{{ leg.exitGap > 12 ? '，距标记约 ' + formatMetres(leg.exitGap) : '' }}
          </button>
        </li>
      </ol>
    </details>
  </div>
</template>

<style scoped>
.route-guide { font-size: 13px; line-height: 1.6; }
details { border-top: 1px solid #eeeaf1; }
details:last-child { border-bottom: 1px solid #eeeaf1; }
summary { cursor: pointer; padding: 10px 2px; color: var(--color-brand); }
.leg-title { color: #393442; font-weight: 600; overflow-wrap: anywhere; }
.leg-detail { display: block; margin-left: 15px; font-size: 12px; color: #71677b; }
ol { list-style: none; margin: 0 0 8px; padding: 0; }
button {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 9px 4px;
  background: transparent;
  border: none;
  color: #47404f;
  border-radius: 9px;
  overflow-wrap: anywhere;
}
button:hover { background: #f7f4f9; }
button svg { flex: none; color: var(--color-brand); }
</style>
