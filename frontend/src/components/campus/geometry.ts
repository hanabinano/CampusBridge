import { insidePolygon, landmarks, type Landmark, type Point } from './landmarks'
import { pickVolumes, type Volume } from './pickVolumes'
import { sectionAt } from './residences'
import { lakeOutline } from './sitePlan'
import { supportWings } from './footprints'
import type { View } from './view'

function block([x, z, width, depth, top, angle = 0, base = 0]: Volume) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const w = width / 2
  const d = depth / 2
  const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]): Point =>
    [x + u * c + v * s, z - u * s + v * c])
  // 玻璃、门牌等立面贴在主墙外约 8–18 厘米，拾取包含面层，描边仍按原轮廓。
  return { x, z, w: w + .18, d: d + .18, c, s, base, top, corners }
}

const blocks = landmarks.flatMap(place => pickVolumes(place).map(volume => ({
  ...block(volume), place, section: sectionAt(place.id, volume[0], volume[1])
})))

// 路线不能从楼体、台阶或湖面横穿。保留架空连廊下可通行的地面。
export const groundObstacles = [
  lakeOutline,
  ...blocks.filter(item => item.base < 2 && item.top > .5).map(item => item.corners),
  ...supportWings.map(([x, z, w, d, , angle]) => block([x, z, w, d, 1, angle]).corners)
]

function rect(x: number, z: number, w: number, d: number) {
  return block([x, z, w, d, 0]).corners
}

const areas: Record<string, Point[][]> = {
  lake: [lakeOutline],
  'track-west': [rect(-711, 263, 105, 187)],
  'track-east': [rect(687, -167, 105, 187)],
  courts: [rect(705, -326, 74, 110)],
  'table-tennis': [rect(651, -305, 30, 63)],
  basketball: [rect(724, -44, 36, 59)],
  volleyball: [rect(575, -63, 43, 24)],
  'west-courts': [rect(-511, -212, 107, 60)],
  plaza: [rect(6, 488, 184, 158)],
  central: [rect(6, 221, 135, 125)],
  cherry: [rect(-330, 62, 23, 365)],
  crabapple: [rect(286, 116, 23, 273)],
  taiji: [Array.from({ length: 32 }, (_, i): Point =>
    [507 + 24 * Math.cos(i * Math.PI / 16), 648 + 24 * Math.sin(i * Math.PI / 16)])]
}

export const footprints = landmarks.map(place => ({
  place,
  shapes: areas[place.id] ?? blocks.filter(item => item.place === place).map(item => item.corners)
}))

export function shapesOf(place: Landmark) {
  if (place.section) return blocks.filter(item => item.section === place).map(item => item.corners)
  return footprints.find(item => item.place.id === place.id)!.shapes
}

/**
 * 将屏幕点击反投到地面，再沿视线升高，求与各有向长方体相交的高度区间。
 * 同一像素上最高的交点离相机最近，允许穿过架空层、天井，最后才试地面区域。
 */
export function pickPlace(view: View, pointer: Point): Landmark | undefined {
  const [x, z] = view.unproject(pointer)
  const dx = Math.sin(view.bearing) * Math.tan(view.tilt)
  const dz = Math.cos(view.bearing) * Math.tan(view.tilt)
  let nearest = -1
  let hit: Landmark | undefined
  for (const { x: a, z: b, w, d, c, s, base, top, place, section } of blocks) {
    if (top < nearest) continue
    const u = (x - a) * c - (z - b) * s
    const v = (x - a) * s + (z - b) * c
    const du = dx * c - dz * s
    const dv = dx * s + dz * c
    let lower = base
    let upper = top
    if (Math.abs(du) < 1e-8) {
      if (Math.abs(u) > w) continue
    } else {
      lower = Math.max(lower, -u / du - w / Math.abs(du))
      upper = Math.min(upper, -u / du + w / Math.abs(du))
    }
    if (Math.abs(dv) < 1e-8) {
      if (Math.abs(v) > d) continue
    } else {
      lower = Math.max(lower, -v / dv - d / Math.abs(dv))
      upper = Math.min(upper, -v / dv + d / Math.abs(dv))
    }
    if (upper >= lower && upper > nearest) {
      nearest = upper
      hit = section ?? place
    }
  }
  return hit ?? landmarks.find(place => areas[place.id]?.some(shape => insidePolygon([x, z], shape)))
}

// 只在悬停时描边。每段的顶面与底面合并为凸轮廓，院落保持镂空。
function hull(points: Point[]) {
  const ordered = points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function half(sequence: Point[]) {
    const result: Point[] = []
    for (const p of sequence) {
      while (result.length >= 2) {
        const a = result[result.length - 2]
        const b = result[result.length - 1]
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break
        result.pop()
      }
      result.push(p)
    }
    return result.slice(0, -1)
  }
  return [...half(ordered), ...half(ordered.reverse())]
}

export function outline(view: View, place: Landmark) {
  const path = (points: Point[]) => 'M' + points.map(([x, y]) => Math.round(x) + ' ' + Math.round(y)).join('L') + 'Z'
  if (areas[place.id]) return areas[place.id].map(area => path(area.map(point => view.project(point)))).join('')
  return blocks.filter(block => place.section ? block.section === place : block.place.id === place.id).map(({ corners, base, top }) =>
    path(hull(corners.flatMap(point => [view.project(point, top), view.project(point, base)])))).join('')
}
