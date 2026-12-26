import type { Landmark, Point } from './landmarks'
import type { View } from './view'

export { previewView } from './view'

export type ReservedArea = [left: number, top: number, right: number, bottom: number]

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
