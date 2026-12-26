import type { Landmark, Point } from './landmarks'
import type { View } from './view'

export { previewView } from './view'

export type ReservedArea = [left: number, top: number, right: number, bottom: number]

/** 为线条和白色描边留空。斜线分段取包围盒，避免隐藏整块地图的地名。 */
export function routeAreas(view: View, points: Point[]): ReservedArea[] {
  const areas: ReservedArea[] = []
  if (points.length < 2) return areas
  let [x, y] = view.project(points[0])
  for (let i = 1; i < points.length; i++) {
    const [endX, endY] = view.project(points[i])
    const dx = endX - x, dy = endY - y
    if (Math.max(x, endX) >= 0 && Math.min(x, endX) <= view.width &&
        Math.max(y, endY) >= 0 && Math.min(y, endY) <= view.height) {
      const count = Math.max(1, Math.ceil(Math.min(Math.abs(dx), Math.abs(dy)) / 24))
      for (let step = 0; step < count; step++) {
        const left = x + dx * step / count, top = y + dy * step / count
        const right = left + dx / count, bottom = top + dy / count
        areas.push([Math.min(left, right) - 4, Math.min(top, bottom) - 4,
          Math.max(left, right) + 4, Math.max(top, bottom) + 4])
      }
    }
    x = endX
    y = endY
  }
  return areas
}

type MarkerOptions = {
  active?: Landmark
  hovered?: Landmark
  here?: Point
  filtered: boolean
  reserved: ReservedArea[]
}

const important = new Set(['library', 'lake', 'study-west', 'study-east', 'west', 'east', 'south',
  'dorm1', 'dorm2', 'dorm3', 'dorm4', 'track-east', 'track-west'])

/** 先为控件、当前位置留空，再安放选中、悬停和普通地点。标记的脚尖始终对准真实投影点。 */
export function placeMarkers(view: View, places: Landmark[], buttons: Map<string, HTMLButtonElement>,
  { active, hovered, here, filtered, reserved }: MarkerOptions) {
  const { width, height, zoom } = view
  const occupied = [...reserved]
  const visible = new Set<string>()
  if (here) {
    const [x, y] = view.project(here)
    occupied.push([x - 15, y - 15, x + 15, y + 15])
  }
  const small = width < 620
  const gap = !filtered && zoom < 1.5 ? (small ? 9 : 15) : 5
  for (const place of [hovered, active, ...places]) {
    if (!place || visible.has(place.id)) continue
    const priority = hovered?.id === place.id || active?.id === place.id
    if (!priority && !filtered && zoom < 1.4 && !important.has(place.id)) continue
    const marker = buttons.get(place.id)
    if (!marker) continue
    const [x, y] = view.project(place.point, place.height)
    const name = priority ? place.name : place.label ?? place.name
    const half = (name.length * (small ? 12 : 13) + (small ? 19 : 38)) / 2
    const center = Math.max(half + 5, Math.min(x, width - half - 5))
    const left = center - half
    const right = center + half
    const top = y - (small ? 38 : 44)
    const bottom = y + 5
    if (Math.abs(center - x) > half - 6 || top < 4 || bottom > height - 5) continue
    if (occupied.some(([l, t, r, b]) => left < r + gap && right > l - gap && top < b + gap && bottom > t - gap)) continue
    occupied.push([left, top, right, bottom])
    visible.add(place.id)
    marker.style.setProperty('--pin-offset', (x - center) + 'px')
    marker.style.transform = 'translate3d(' + center + 'px, ' + y + 'px, 0) translate(-50%, -100%)'
  }
  for (const [id, marker] of buttons) {
    if (marker.hidden === visible.has(id)) marker.hidden = !marker.hidden
  }
}
