import type { Schema } from '@/api/types'
import { campusTimestamp } from '@/composables/presentation'
import type { Point } from './landmarks'
import { metres, taskStops, type RouteStop } from './routePlaces'
import type { View } from './view'

export type PublicTask = Schema<'ContentItemView'>
export interface TaskPin {
  id: number
  number: number
  title: string
  stop: RouteStop
}

export function localTasks(items: PublicTask[], point?: Point, now = Date.now()) {
  const seen = new Set<number>()
  return items.flatMap(item => {
    const id = item.sourceId
    if (item.itemType !== 'TASK' || item.status !== 'OPEN' || !id || seen.has(id) ||
        campusTimestamp(item.deadline) <= now) return []
    seen.add(id)
    const { pickup, dropoff } = taskStops(item)
    const distance = point && pickup ? metres(point, pickup.point) : undefined
    return [{ id, item, pickup, dropoff, distance }]
  }).sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
}

// 缩小时重叠地点由列表完整展示，放大后再摆放可点击的序号。
export function layoutPins(pins: TaskPin[], view: View, reserved: number[][]) {
  const used = [...reserved]
  const placed = []
  for (const pin of pins) {
    const [x, y] = view.project(pin.stop.point)
    if (x < 18 || x > view.width - 18 || y < 36 || y > view.height - 6 ||
        used.some(([l,t,r,b]) => x + 17 > l && x - 17 < r && y - 35 < b && y + 3 > t)) continue
    used.push([x - 18, y - 36, x + 18, y + 4])
    placed.push({ ...pin, x, y })
  }
  return placed
}
