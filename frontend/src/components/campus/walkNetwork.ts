import { groundObstacles } from './geometry'
import { boundary, insideCampus, insidePolygon, type Point } from './landmarks'
import { metres } from './routePlaces'
import { mainRoads, paths } from './sitePlan'

// 与 grounds.ts 的环湖道、广场铺装和院内支路对应的步行中心线。
// 只在已画出的道路交点换路。岸线、校外道路、建筑中心都不是可通行节点。
const walks: Point[][] = [
  [[-149, -166], [-144, -130], [-144, -93], [-144, -72], [-126, -47], [-116, -29],
    [-115, 10], [-122, 40], [-134, 80], [-130, 100], [-119, 113], [-95, 132],
    [-74, 138], [-49, 140], [91, 140], [125, 132], [148, 107], [172, 73], [175, 45], [162, -30]],
  [[-144, -93], [-128, -123], [-90, -154], [-59, -181], [-41, -208],
    [-17, -221], [7, -218], [36, -211], [75, -224], [104, -223], [125, -214]],
  [[-179, -76], [-144, -93]], [[-164, 69], [-151, 83], [-134, 80]],
  [[-95, 132], [-111, 145]], [[-330, 131], [-219, 131], [-204, 105], [-161, 97]],
  [[-330, 131], [-330, 145]], [[-80, 150], [6, 150], [6, 286]],
  [[-70, 140], [-70, 150]], [[89, 150], [91, 140]], [[-78, 201], [89, 201]],
  [[-85, 431], [6, 431], [102, 431]], [[-85, 490], [102, 490]], [[-85, 550], [102, 550]],
  [[6, 431], [6, 573]], [[-33, 693], [4, 693], [39, 693]],
  [[417, -203], [458, -222], [479, -196], [483, -151], [441, -123], [457, -61], [453, -25]],
  [[313, 258], [330, 292], [355, 306], [389, 308], [490, 288]], [[355, 306], [355, 357]],
  [[335, 357], [335, 397]], [[540, 451], [576, 436], [589, 394], [541, 394]],
  [[532, 648], [508, 648]], [[-293, 368], [-381, 426], [-441, 467]],
  [[-279, 392], [-363, 451], [-429, 480]]
]

type Bounds = { left: number; right: number; top: number; bottom: number }

function bounds(points: Point[]): Bounds {
  const xs = points.map(p => p[0])
  const zs = points.map(p => p[1])
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...zs), bottom: Math.max(...zs) }
}

const blocks = groundObstacles.map(shape => ({ shape, ...bounds(shape) }))
const cross = (x: number, z: number, u: number, v: number) => x * v - z * u
const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** 线段交点在第一条边上的比例。平行或重合的道路另外按端点并入。 */
function intersection(a: Point, b: Point, c: Point, d: Point) {
  const u = b[0] - a[0], v = b[1] - a[1], p = d[0] - c[0], q = d[1] - c[1]
  const det = cross(u, v, p, q)
  if (Math.abs(det) < 1e-8) return
  const x = c[0] - a[0], z = c[1] - a[1]
  const t = cross(x, z, p, q) / det
  const r = cross(x, z, u, v) / det
  return t >= 0 && t <= 1 && r >= 0 && r <= 1 ? t : undefined
}

function touches(a: Point, b: Point, shape: Point[]) {
  return shape.some((p, i) => intersection(a, b, p, shape[(i + 1) % shape.length]) !== undefined)
}

export function openSegment(a: Point, b: Point) {
  if (!insideCampus(a) || !insideCampus(b) || touches(a, b, boundary)) return false
  const { left, right, top, bottom } = bounds([a, b])
  return !blocks.some(block => block.left <= right && block.right >= left && block.top <= bottom &&
    block.bottom >= top && (insidePolygon(a, block.shape) || insidePolygon(b, block.shape) || touches(a, b, block.shape)))
}

function fraction(point: Point, a: Point, b: Point) {
  const x = b[0] - a[0], z = b[1] - a[1]
  return Math.max(0, Math.min(1, ((point[0] - a[0]) * x + (point[1] - a[1]) * z) / (x * x + z * z)))
}

interface Vertex { point: Point; edges: Link[] }
interface Link { to: Vertex; length: number; road: boolean }
interface Segment { a: Vertex; b: Vertex; road: boolean }
export interface RoadPoint { point: Point; gap: number; segment: Segment }

function network() {
  const lines = [...mainRoads, ...paths, ...walks].flatMap((line, i) => line.slice(1).map((b, j) =>
    ({ a: line[j], b, cuts: [0, 1], road: i < mainRoads.length })))
  const joints: [Point, Point][] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    for (let j = 0; j < lines.length; j++) {
      if (i === j) continue
      const other = lines[j]
      const t = intersection(line.a, line.b, other.a, other.b)
      if (t !== undefined) {
        line.cuts.push(t)
        continue
      }
      // 部分手绘步道止于路肩，衔接同一横断面，绝不跨越建筑。
      for (const end of [other.a, other.b]) {
        const ratio = fraction(end, line.a, line.b)
        const point = lerp(line.a, line.b, ratio)
        if (metres(point, end) > 8) continue
        line.cuts.push(ratio)
        if (i < j || ratio !== 0 && ratio !== 1) joints.push([point, end])
      }
    }
  }
  const vertices = new Map<string, Vertex>()
  const segments: Segment[] = []
  function vertex(point: Point) {
    const key = Math.round(point[0] * 100) + ',' + Math.round(point[1] * 100)
    if (!vertices.has(key)) vertices.set(key, { point, edges: [] })
    return vertices.get(key)!
  }
  function connect(start: Point, end: Point, road: boolean) {
    if (metres(start, end) < .01) return
    const a = vertex(start), b = vertex(end)
    if (a === b || a.edges.some(edge => edge.to === b)) return
    if (!openSegment(a.point, b.point)) {
      // 绘图中心线被门柱或台阶截断时，仍保留两侧可通行的路段。
      if (metres(start, end) > 8) {
        const middle = lerp(start, end, .5)
        connect(start, middle, road)
        connect(middle, end, road)
      }
      return
    }
    const length = metres(a.point, b.point)
    a.edges.push({ to: b, length, road })
    b.edges.push({ to: a, length, road })
    segments.push({ a, b, road })
  }
  for (const { a, b, cuts, road } of lines) {
    const sorted = [...new Set(cuts)].sort((x, y) => x - y)
    sorted.slice(1).forEach((end, i) => connect(lerp(a, b, sorted[i]), lerp(a, b, end), road))
  }
  joints.forEach(([a, b]) => connect(a, b, false))
  // 保留最大连通分量，不依赖特定道路坐标，独立景观小径不参与规划。
  let connected = new Set<Vertex>()
  const seen = new Set<Vertex>()
  for (const { a } of segments) {
    if (seen.has(a)) continue
    const group = new Set([a])
    for (const node of group) {
      seen.add(node)
      node.edges.forEach(edge => group.add(edge.to))
    }
    if (group.size > connected.size) connected = group
  }
  return segments.filter(edge => connected.has(edge.a))
}

let roads: Segment[] | undefined
export function roadSegments() {
  return roads ??= network()
}

export function nearestRoad(location: Point): RoadPoint | undefined {
  if (!insideCampus(location)) return
  let nearest: RoadPoint | undefined
  for (const segment of roadSegments()) {
    const { a, b } = segment
    const point = lerp(a.point, b.point, fraction(location, a.point, b.point))
    const gap = metres(point, location)
    if (!nearest || gap < nearest.gap) nearest = { point, gap, segment }
  }
  return nearest && nearest.gap <= 125 ? nearest : undefined
}

export type TravelMode = 'walk' | 'cycle'
export interface RouteEdge { a: Point; b: Point; road: boolean; length: number; seconds: number }

function edge(a: Point, b: Point, road: boolean, mode: TravelMode): RouteEdge {
  const length = metres(a, b)
  // 步行按 4.5 公里/小时；骑行仅在主干道按 12 公里/小时估算，步道计推行。
  const speed = mode === 'walk' ? 1.25 : road ? 12 / 3.6 : 1.1
  return { a, b, road, length, seconds: length / speed }
}

/** 沿路段投影接入端点，最短时间搜索。不把设备偏移量或楼内距离画成一段虚构的直线。 */
export function shortestPath(start: RoadPoint, end: RoadPoint, mode: TravelMode) {
  const from: Vertex = { point: start.point, edges: [] }
  const to: Vertex = { point: end.point, edges: [] }
  const weights = new Map<Vertex, number>([[from, 0]])
  const previous = new Map<Vertex, { node: Vertex; step: RouteEdge }>()
  const open = new Set([from])
  function visit(here: Vertex, next: Vertex, road: boolean) {
    const step = edge(here.point, next.point, road, mode)
    const nextWeight = weights.get(here)! + step.seconds
    if (nextWeight >= (weights.get(next) ?? Infinity)) return
    weights.set(next, nextWeight)
    previous.set(next, { node: here, step })
    open.add(next)
  }
  while (open.size) {
    let best = Infinity
    let here = from
    for (const current of open) {
      const weight = weights.get(current)!
      if (weight < best) { best = weight; here = current }
    }
    if (here === to) break
    open.delete(here)
    if (here === from) {
      visit(from, start.segment.a, start.segment.road)
      visit(from, start.segment.b, start.segment.road)
      if (start.segment === end.segment) visit(from, to, start.segment.road)
    }
    for (const link of here.edges) visit(here, link.to, link.road)
    if (here === end.segment.a || here === end.segment.b) visit(here, to, end.segment.road)
  }
  if (!previous.has(to)) return
  const steps: RouteEdge[] = []
  let next = to
  while (next !== from) {
    const { node, step } = previous.get(next)!
    if (step.length > .001) steps.push(step)
    next = node
  }
  return steps.reverse()
}
