import { findPlaces, insideCampus, insidePolygon, landmarks, type Landmark, type Point } from './landmarks'
import { placeFromKey, placeKey, requestedSection, sections } from './residences'
import { lakeOutline } from './sitePlan'

export interface RouteStop {
  name: string
  point: Point
  /** 设备与配送人只有内存中的投影点，永远没有可发布标记。 */
  key?: string
  source: 'place' | 'grid' | 'device' | 'courier'
}

export interface RouteFields {
  location?: string
  deliveryLocation?: string
  locationPin?: string
  deliveryPin?: string
}

export type StopField = 'pickup' | 'dropoff'
export const deliveryTask = (category?: string) => category === 'ERRAND' || category === 'AGENCY'

export const metres = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const formatMetres = (value: number) => value >= 1000
  ? (value / 1000).toFixed(2).replace(/0$/, '') + ' 公里' : Math.round(value) + ' 米'

// 在路上规划到楼前、门外或岸边。地标的拾取点可能位于屋顶或水面。
const approaches: Record<string, Point> = {
  library: [6, 432], lake: [14, 132], logistics: [594, -442], south: [4, 693],
  east: [747, 357], west: [-744, 131], central: [6, 220], plaza: [6, 490],
  'track-east': [633, -165], 'track-west': [-701, 180]
}

export function landmarkStop(place: Landmark): RouteStop {
  return { name: place.name, key: placeKey(place), point: approaches[placeKey(place)] ?? place.point, source: 'place' }
}

export function nearbyLandmarks(point: Point, count = 3) {
  return landmarks.map(place => ({ place, distance: metres(landmarkStop(place).point, point) }))
    .sort((a, b) => a.distance - b.distance).slice(0, count)
}

/** 手动选点才会产生公开网格，禁止把设备位置自动转换成发单位置。 */
export function pickedGrid(point: Point): RouteStop | undefined {
  const x = Math.round(point[0] / 10) * 10
  const z = Math.round(point[1] / 10) * 10
  const grid: Point = [x, z]
  if (!insideCampus(grid) || insidePolygon(grid, lakeOutline)) return
  const nearby = nearbyLandmarks(grid, 1)[0].place
  return { name: (nearby.label ?? nearby.name) + '附近', point: grid, key: 'grid:' + x + ':' + z, source: 'grid' }
}

export function stopFromKey(key?: string, label?: string): RouteStop | undefined {
  if (!key) return
  const place = placeFromKey(key)
  if (place) return landmarkStop(place)
  const match = /^grid:(-?\d{1,3}):(-?\d{1,3})$/.exec(key)
  if (!match) return
  const grid = pickedGrid([Number(match[1]), Number(match[2])])
  return grid?.key === key ? { ...grid, name: label?.trim() || grid.name } : undefined
}

export function matchSection(place: Landmark, query: string) {
  const letter = requestedSection(query)
  return (letter && sections(place.id).find(sub => sub.section === letter)) || place
}

function normal(value: string) {
  return value.normalize('NFKC').replace(/[\s·，,。]/g, '').replace(/^(?:河北工程大学)?(?:主校区)?/, '').toLowerCase()
}

const buildingNames: Record<string, string[]> = { mathematics: ['数理学院'] }
const names = landmarks.flatMap(place => [place.name, place.label, ...(place.aliases?.split(' ') ?? []),
  ...(buildingNames[place.id] ?? [])]
  .filter((word): word is string => !!word && word.length >= 2)
  .map(word => ({ text: normal(word), place }))).sort((a, b) => b.text.length - a.text.length)

function siteSuffix(place: Landmark, suffix: string) {
  if (/^(?:[东西南北正侧大前后]|门口|口|附近|楼下|楼门|车棚|取件|一楼|自习|服务台|入口|出口|[a-z]座)/i.test(suffix)) return true
  if (/^(?:外侧|外$|看台|打印区|讨论区|模型室|展厅|资料室|开放实验室|共享桌|自助还书)/.test(suffix)) return true
  if (place.category === '教学' && /^楼(?:$|一楼|讨论室|共享桌|开放|资料室)/.test(suffix)) return true
  if (/^dorm[1-4]$/.test(place.id) && /^(?:宿舍区|公寓区|快递柜)(?:门口|旁)?$/.test(suffix)) return true
  return place.category === '校门' && /^(?:图文店|文印店|裁缝店|公交站|自提点|停车棚)$/.test(suffix)
}

/** 旧任务只识别明确地标和楼号，避免将模糊的“食堂、宿舍”误定位。 */
export function resolveStop(label?: string, key?: string): RouteStop | undefined {
  if (key) return stopFromKey(key, label)
  if (!label?.trim()) return
  const name = normal(label)
  if (!name || /^(?:东楼|西楼|驿站|门口|餐厅|取件|上课|宿舍|食堂|包裹|大门|看病|自习)$/.test(name)) return
  // 到件通知与旧任务的常见写法，不能把所有“驿站”都视作同一处。
  if (/^(?:32号楼(?:后面?的?)?)?小蓝房(?:快递站|驿站|取件点|快递点)?$/.test(name)) return stopFromKey('logistics')
  const choices = findPlaces(name)
  if (choices.length === 1 && /^(?:j0[12][东西]?\d{3,4}|\d{1,2}(?:号楼?|栋|[-#]\d{3,4})|.*社区[a-z](?:座|楼|栋)?)$/i.test(name)) {
    const match = matchSection(choices[0], name)
    if (requestedSection(name) && !match.section) return
    return landmarkStop(match)
  }
  const hits = names.filter(item => name === item.text || name.startsWith(item.text) &&
    siteSuffix(item.place, name.slice(item.text.length)))
  const first = hits[0]
  if (!first || hits.some(hit => hit.text === first.text && hit.place.id !== first.place.id)) return
  const match = matchSection(first.place, name)
  if (requestedSection(name) && !match.section) return
  return landmarkStop(match)
}

export function taskStops(task: RouteFields) {
  return { pickup: resolveStop(task.location, task.locationPin), dropoff: resolveStop(task.deliveryLocation, task.deliveryPin) }
}

/** 地址不能唯一确定地标时，只展示候选供用户确认，不按第一个搜索结果导航。 */
export function suggestedPlaces(address?: string) {
  const label = normal(address ?? '')
  if (/公教楼|^[东西]楼/.test(label)) return findPlaces('教学楼')
  const group = ['校门', '教学楼', '篮球场', '操场', '运动场', '田径场', '食堂', '宿舍', '实验楼'].find(key => label.includes(key))
  return group ? findPlaces(group === '实验楼' ? '实验' : group) : []
}
