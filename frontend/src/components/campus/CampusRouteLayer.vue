<script setup lang="ts">
import { computed } from 'vue'
import type { RoutePreview } from './directions'
import type { Point } from './landmarks'
import type { CampusFix } from './useCampusLocation'
import type { View } from './view'

const props = defineProps<{ view: View; route?: RoutePreview; fix?: CampusFix }>()
const project = (p: Point) => props.view.project(p)
const translate = (p: Point) => 'translate(' + project(p).join(' ') + ')'
const accuracy = computed(() => (props.fix?.accuracy ?? 0) * props.view.scale)
const heading = computed(() => {
  const angle = (props.fix?.heading ?? 0) * Math.PI / 180 + props.view.bearing
  return Math.atan2(Math.sin(angle), Math.cos(angle) * Math.cos(props.view.tilt)) * 180 / Math.PI
})
const legs = computed(() => props.route?.legs.map(leg => ({
  line: leg.points.map(p => project(p).join(',')).join(' '),
  pickup: leg.to === props.route?.pickup,
  start: leg.entryGap > 3 && leg.points[0],
  end: leg.exitGap > 3 && leg.points.at(-1)
})) ?? [])
const stops = computed(() => {
  if (!props.route) return []
  const { pickup, dropoff, delivery } = props.route
  return [pickup, dropoff].flatMap((stop, index) => {
    if (!stop?.key) return []
    return [{ stop, index, label: index ? delivery ? '送' : '终' : delivery ? '取' : '起' }]
  })
})
</script>

<template>
  <svg class="route-layer" aria-hidden="true">
    <g v-if="fix" :transform="translate(fix.point)">
      <ellipse :rx="accuracy" :ry="accuracy * Math.cos(view.tilt)" fill="#2d78e51a" stroke="#286add85" />
      <path v-if="fix.heading !== undefined" :transform="'rotate(' + heading + ')'" fill="#2168e7"
        stroke="white" stroke-width="1.5" d="M 0 -26 L 8 -9 Q 0 -14 -8 -9 Z" />
    </g>
    <g v-for="(leg, index) of legs" :key="index" class="track" :class="{ pickup: leg.pickup }">
      <polyline :points="leg.line" stroke="white" stroke-width="8" />
      <polyline :points="leg.line" stroke="currentColor" stroke-width="4.5" />
      <circle v-if="leg.start" :transform="translate(leg.start)" r="4" />
      <circle v-if="leg.end" :transform="translate(leg.end)" r="4" />
    </g>
    <g v-for="pin in stops" :key="pin.index" class="stop" :class="{ pickup: !pin.index }" :transform="translate(pin.stop.point)">
      <path d="M 0 0 C -4 -5 -15 -13 -15 -22 A 15 15 0 1 1 15 -22 C 15 -13 4 -5 0 0 Z"
        stroke="white" stroke-width="2" fill="currentColor" />
      <text y="-17" text-anchor="middle" fill="white">{{ pin.label }}</text>
    </g>
    <g v-if="route?.courier" :transform="translate(route.courier.point)" class="courier">
      <circle r="17" fill="#e4772840" />
      <circle r="8" fill="#db6621" stroke="white" stroke-width="3" />
      <rect x="-28" y="13" width="56" height="23" rx="9" fill="#a94212" />
      <text y="29" text-anchor="middle" fill="white">接单人</text>
    </g>
  </svg>
</template>

<style scoped>
.route-layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; color: #8033ab; }
.route-layer .pickup { color: #087c6b; }
.track { stroke-linecap: round; stroke-linejoin: round; fill: none; }
.track circle { fill: white; stroke: currentColor; stroke-width: 2.5; }
.stop, .courier { filter: drop-shadow(0 2px 2px #26193436); font-size: 13px; font-weight: 680; }
.courier { font-size: 12px; }
</style>
