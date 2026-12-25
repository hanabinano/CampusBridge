import { overview, type Landmark, type Point } from './landmarks'
import type { View } from './scene'

/** 优先保留当前地标，其余标签按地标顺序放置。使用固定字宽估算，旋转时不反复触发布局测量。 */
export function placeMarkers(view: View, width: number, height: number, places: Landmark[],
  elements: HTMLButtonElement[], active?: Landmark, here?: Point) {
  const occupied: number[][] = []
  const visible = new Set<string>()
  if (here) {
    const [x, y] = view.project(here)
    occupied.push([x - 13, y - 13, x + 13, y + 13])
  }
  const small = width < 620
  for (const place of active ? [active, ...places] : places) {
    if (visible.has(place.id)) continue
    const marker = elements.find(element => element.dataset.place === place.id)
    if (!marker) continue
    const [x, y] = view.project(place.point, place.height)
    const half = (place.name.length * (small ? 12 : 13) + (small ? 21 : 34)) / 2
    const center = Math.max(half + 5, Math.min(x, width - half - 5))
    const left = center - half
    const top = y - (small ? 38 : 44)
    const bottom = y - 7
    if (Math.abs(center - x) > half - 6 || top < 4 || bottom > height - 5) continue
    if (active !== place && occupied.some(([l, t, r, b]) => left < r + 5 && center + half > l - 5 && top < b + 4 && bottom > t - 4)) continue
    occupied.push([left, top, center + half, bottom])
    visible.add(place.id)
    marker.style.setProperty('--pin-offset', (x - center) + 'px')
    marker.style.transform = 'translate3d(' + center + 'px, ' + y + 'px, 0) translate(-50%, -100%)'
  }
  for (const marker of elements) marker.hidden = !visible.has(marker.dataset.place ?? '')
}

/** 兼容图使用同一相机按正方形导出，与三维场景共用地标坐标。 */
export function previewView(width: number, height: number): View {
  const scale = Math.min(width, height) / overview.width
  const { angle, tilt, center } = overview
  return {
    zoom: 1, bearing: angle, overhead: false,
    project([x, z], y = 0) {
      const dx = x - center[0]
      const dz = z - center[1]
      return [
        width / 2 + scale * (dx * Math.cos(angle) - dz * Math.sin(angle)),
        height / 2 + scale * ((dx * Math.sin(angle) + dz * Math.cos(angle)) * Math.cos(tilt) - y * Math.sin(tilt))
      ]
    }
  }
}
