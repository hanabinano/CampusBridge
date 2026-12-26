import type { Point } from './landmarks'
import { formatMetres, metres, type RouteStop } from './routePlaces'
import { nearestRoad, shortestPath, type RouteEdge, type TravelMode } from './walkNetwork'

export type { TravelMode }
export type Turn = 'depart' | 'left' | 'right' | 'straight' | 'back'
export interface Direction {
  point: Point
  turn: Turn
  instruction: string
  length: number
  walking: boolean
}
export interface RouteLeg {
  from: RouteStop
  to: RouteStop
  points: Point[]
  length: number
  seconds: number
  entryGap: number
  exitGap: number
  directions: Direction[]
}

export interface RoutePreview {
  legs: RouteLeg[]
  pickup?: RouteStop
  dropoff?: RouteStop
  courier?: RouteStop
  live: boolean
  delivery: boolean
  missingRoad?: boolean
}

interface TripOptions {
  pickup?: RouteStop
  dropoff?: RouteStop
  traveller?: RouteStop
  delivery: boolean
  pickedUp: boolean
  mode: TravelMode
}

/** 未取件时保留两段。只有配送进度明确改变，才跳过取件点。 */
export function planTrip({ pickup, dropoff, traveller, delivery, pickedUp, mode }: TripOptions): RoutePreview {
  const stops = [traveller, traveller && pickedUp && dropoff ? undefined : pickup, dropoff]
    .filter((s): s is RouteStop => !!s)
  const legs: RouteLeg[] = []
  for (let i = 1; i < stops.length; i++) {
    const leg = planLeg(stops[i - 1], stops[i], mode)
    if (leg) legs.push(leg)
    else return { legs: [], live: !!traveller, delivery, pickup, dropoff, missingRoad: true,
      courier: traveller?.source === 'courier' ? traveller : undefined }
  }
  return { legs, pickup, dropoff, delivery, live: !!traveller,
    courier: traveller?.source === 'courier' ? traveller : undefined }
}

export const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60))
export const modeName = (mode: TravelMode) => mode === 'cycle' ? '骑行' : '步行'

const compass = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
const heading = (a: Point, b: Point) => Math.atan2(b[0] - a[0], a[1] - b[1])
const angleBetween = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const turnLabel = { depart: '出发', left: '左转', right: '右转', straight: '直行', back: '折返' }

function turnType(change: number): Turn {
  if (Math.abs(change) > 2.64) return 'back'
  if (Math.abs(change) < .55) return 'straight'
  return change > 0 ? 'right' : 'left'
}

function street([x, z]: Point, [x2]: Point) {
  if (Math.abs(x + 330) < 5 && Math.abs(x2 + 330) < 5 && z > -145 && z < 210) return '沿樱花大道'
  if (Math.abs(x - 286) < 5 && Math.abs(x2 - 286) < 5 && z > -35 && z < 310) return '沿海棠大道'
  if (x < 101 && x > -80 && z > 411 && z < 570) return '沿图书馆南广场'
  if (x > -155 && x < 173 && z < 140 && z > -222) return '沿环湖步道'
  return ''
}

function steps(edges: RouteEdge[], mode: TravelMode): Direction[] {
  const runs: Array<{ a: Point; b: Point; heading: number; walking: boolean; length: number }> = []
  for (const edge of edges) {
    const prev = runs.at(-1)
    const angle = heading(edge.a, edge.b)
    const walking = mode === 'cycle' && !edge.road
    if (prev && (edge.length < 5 || prev.length < 5 ||
        walking === prev.walking && Math.abs(angleBetween(prev.heading, angle)) < .55)) {
      if (prev.length < 5 && edge.length > prev.length) prev.walking = walking
      prev.b = edge.b
      prev.length += edge.length
      prev.heading = heading(prev.a, prev.b)
    } else runs.push({ a: edge.a, b: edge.b, heading: angle, length: edge.length, walking })
  }
  return runs.map((run, index) => {
    const direction = compass[(Math.round(run.heading / (Math.PI / 4)) + 8) % 8]
    const turn = index === 0 ? 'depart' : turnType(angleBetween(runs[index - 1].heading, run.heading))
    const prefix = turn === 'depart' ? '' : turnLabel[turn] + '，'
    const action = run.walking ? '推行' : '行进'
    return { point: run.a, turn, walking: run.walking, length: run.length,
      instruction: prefix + street(run.a, run.b) + '向' + direction + action + '约 ' + formatMetres(run.length) }
  })
}

export function planLeg(from: RouteStop, to: RouteStop, mode: TravelMode): RouteLeg | undefined {
  const start = nearestRoad(from.point)
  const end = nearestRoad(to.point)
  if (!start || !end) return
  const edges = shortestPath(start, end, mode)
  if (!edges) return
  const length = edges.reduce((total, edge) => total + edge.length, 0)
  const seconds = edges.reduce((total, edge) => total + edge.seconds, 0)
  return {
    from, to, length, seconds, points: [start.point, ...edges.map(edge => edge.b)],
    entryGap: start.gap, exitGap: end.gap, directions: steps(edges, mode)
  }
}

export function describeLeg(leg: RouteLeg) {
  if (leg.length < 5) return '同一接驳点附近'
  return formatMetres(leg.length) + ' · 约 ' + minutes(leg.seconds) + ' 分钟'
}

export function closeToStop(point: Point, stop: RouteStop, accuracy: number) {
  if (accuracy > 45) return false
  const approach = nearestRoad(stop.point)
  return metres(point, stop.point) < 24 || !!approach && metres(point, approach.point) < 24 && approach.gap < 55
}

export function framePoints(route: RoutePreview) {
  const points = route.legs.flatMap(leg => leg.points)
  for (const stop of [route.pickup, route.dropoff, route.courier]) if (stop) points.push(stop.point)
  return points
}
