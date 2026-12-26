import { shapesOf } from './geometry'
import { boundary, insideCampus, narrowOverview, overview, type Landmark, type Point } from './landmarks'

export interface Pose {
  center: Point
  bearing: number
  tilt: number
  zoom: number
}
export interface View extends Pose {
  width: number
  height: number
  scale: number
  overhead: boolean
  project: (point: Point, height?: number) => Point
  unproject: (pixel: Point, height?: number) => Point
}

export const minimumZoom = .78
export const maximumZoom = 54
export const flatMaximumZoom = 5
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function framing(width: number, height: number, flat: boolean) {
  return !flat && width / height < .9 ? narrowOverview : overview
}

function baseScale(width: number, height: number, flat: boolean) {
  const frame = framing(width, height, flat)
  // 兼容图由初始相机按正方形导出，始终按 contain 缩放。
  return flat ? Math.min(width, height) / overview.width : Math.min(width / frame.width, height / frame.height)
}

export function initialPose(width: number, height: number, flat = false, overhead = false): Pose {
  if (overhead && !flat) {
    const zoom = Math.min(width, height) / (1710 * baseScale(width, height, false))
    return { center: [0, 0], bearing: 0, tilt: 0, zoom }
  }
  const { center, angle, tilt } = framing(width, height, flat)
  return { center, bearing: angle, tilt, zoom: 1 }
}

/** 与 WebGL 正交相机共用一套投影。静态图、标注、定位、拾取与手势锚点都以 CSS 像素计算。 */
export function makeView(width: number, height: number, pose: Pose, flat = false): View {
  const { center, bearing, tilt, zoom } = pose
  const c = Math.cos(bearing)
  const s = Math.sin(bearing)
  const cosTilt = Math.cos(tilt)
  const sinTilt = Math.sin(tilt)
  const scale = baseScale(width, height, flat) * zoom
  return {
    ...pose, width, height, scale, overhead: tilt === 0,
    project([x, z], y = 0) {
      const dx = x - center[0]
      const dz = z - center[1]
      return [
        width / 2 + scale * (dx * c - dz * s),
        height / 2 + scale * ((dx * s + dz * c) * cosTilt - y * sinTilt)
      ]
    },
    unproject([x, y], level = 0) {
      const u = (x - width / 2) / scale
      const v = ((y - height / 2) / scale + level * sinTilt) / cosTilt
      return [center[0] + u * c + v * s, center[1] - u * s + v * c]
    }
  }
}

/** 缩近时允许视野越过校门一小段，拖到不规则校界外仍能看到校园。 */
export function boundPose(pose: Pose, width: number, height: number, flat = false): Pose {
  const limit = Math.min(813, 260 + 530 * Math.max(0, pose.zoom - .8))
  const [x, z] = pose.center
  const center: Point = [clamp(x, -limit, limit), clamp(z, -limit, limit)]
  if (!insideCampus(center)) {
    let distance = Infinity
    let nearest: Point = center
    let [a, b] = boundary[boundary.length - 1]
    for (const [u, v] of boundary) {
      const dx = u - a
      const dz = v - b
      const fraction = clamp(((center[0] - a) * dx + (center[1] - b) * dz) / (dx * dx + dz * dz), 0, 1)
      const point: Point = [a + fraction * dx, b + fraction * dz]
      const length = Math.hypot(center[0] - point[0], center[1] - point[1])
      if (length < distance) {
        nearest = point
        distance = length
      }
      a = u
      b = v
    }
    const margin = .24 * Math.min(width, height) / (baseScale(width, height, flat) * pose.zoom)
    if (distance > margin) {
      center[0] = nearest[0] + (center[0] - nearest[0]) * margin / distance
      center[1] = nearest[1] + (center[1] - nearest[1]) * margin / distance
    }
  }
  return x === center[0] && z === center[1] ? pose : { ...pose, center }
}

export function previewView(width: number, height: number) {
  return makeView(width, height, initialPose(width, height, true), true)
}

function angles(place: Landmark): [bearing: number, tilt: number] {
  // 从正门外看校名石，从东门内看校训石，服务楼的主入口朝向中轴线。
  if (place.section) return [place.id === 'dorm2' ? .08 : .32, .88]
  switch (place.id) {
    case 'south': return [.09, 1.23]
    case 'west': return [-1.20, 1.16]
    case 'east': return [-1.34, 1.18]
    case 'service': return [1.15, .93]
    case 'conference': return [-1.04, .94]
    case 'library': return [.28, 1.06]
    case 'gym': return [1.99, .9]
    case 'dining-1': return [1.18, 1]
    case 'dining-2': return [.08, .97]
    case 'dining-3': return [-2.4, .96]
    case 'hospital': case 'international': return [.12, .99]
    case 'logistics': case 'architecture': return [-.67, .94]
    case 'mechanical': case 'geology': case 'materials': return [-.91, 1]
    case 'mathematics': case 'medicine': case 'energy': case 'hydraulics': return [1.1, .98]
    case 'lake': case 'taiji': case 'plaza': case 'central': return [.12, .58]
    case 'cherry': case 'crabapple': return [.16, 1.10]
    default: return [.24, place.category === '运动' ? .59 : place.id.startsWith('dorm') ? .79 : .95]
  }
}

/** 依照整组楼翼的投影取景，纵向楼群和狭窄屏幕也能放下，不把宿舍区的标注点当几何中心。 */
export function focusPose(place: Landmark, width: number, height: number, flat = false, overhead = false): Pose {
  const [bearing, tilt] = flat ? [overview.angle, overview.tilt] : overhead ? [0, 0] : angles(place)
  const origin = makeView(width, height, { center: place.point, bearing, tilt, zoom: 1 }, flat)
  const shapes = shapesOf(place)
  const projected = shapes.flat().map(point => origin.project(point))
  const xs = projected.map(([x]) => x)
  const ys = projected.map(([, y]) => y)
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys) - Math.sin(tilt) * place.height * origin.scale
  const bottom = Math.max(...ys)
  const center = origin.unproject([(left + right) / 2, (top + bottom) / 2])
  const margin = width < 620 ? 1.18 : 1.38
  const horizontal = Math.max(place.span * origin.scale * (width < 620 ? .86 : 1), (right - left) * margin)
  const vertical = Math.max(place.span * origin.scale * .55, (bottom - top) * 1.28)
  const zoom = Math.min(width / horizontal, Math.max(height * .64, height - 146) / vertical)
  return { center, bearing, tilt, zoom: clamp(zoom, 1, flat ? flatMaximumZoom : maximumZoom) }
}

export function metricScale(pixelsPerMetre: number) {
  const max = 96 / pixelsPerMetre
  const unit = 10 ** Math.floor(Math.log10(max))
  const metres = Number(((max >= unit * 5 ? 5 : max >= unit * 2 ? 2 : 1) * unit).toPrecision(1))
  return { metres, pixels: metres * pixelsPerMetre }
}

// 近景瞄准实景可辨的门廊、台阶或景物。point 是主体所在的地面点，level 是瞄准高度。
type CloseUp = [label: string, point: Point, level: number, span: number, bearing: number, tilt: number]
export const closeUps: Partial<Record<string, CloseUp>> = {
  library: ['南入口', [6, 395], 17, 172, .07, 1.27],
  'study-west': ['南门廊', [-188, 243], 8.5, 81, .22, 1.22],
  'study-east': ['东门廊', [259, 203], 8.5, 85, 1.76, 1.18],
  south: ['校名石', [4, 738], 1.48, 47, .035, 1.38],
  east: ['校训石', [740, 357], 3.1, 44, -1.42, 1.31],
  west: ['门楼', [-759, 135], 3, 53, -1.72, 1.21],
  service: ['东入口', [-70, 633], 10, 106, 1.32, 1.21],
  conference: ['西入口', [84, 634], 10, 106, -1.3, 1.21],
  lake: ['湖中小岛', [97, -6], 3, 146, -.31, .91],
  architecture: ['悬挑门厅', [589, 540], 11, 73, -1.28, 1.08],
  mechanical: ['转角门廊', [-405, 108], 9.6, 71, 1.19, 1.18],
  geology: ['西端挑台', [-259, 55], 10.7, 57, -1.24, 1.25],
  materials: ['南侧雨棚', [-273, -45], 9.8, 88, -.62, 1.1],
  energy: ['东侧竖窗', [212, -218], 9.8, 87, 1.05, 1.19],
  hydraulics: ['东侧楼牌', [405, -61], 10.8, 88, 1.01, 1.2],
  landscape: ['南侧楼牌', [342, 179], 11, 86, -.27, 1.2],
  international: ['南庭院', [639, 668], 8.5, 85, -.13, 1.17],
  taiji: ['太极图', [507, 648], 0, 78, .12, .48],
  training: ['实训厂房', [453, 470], 10, 153, .64, .87],
  research: ['南楼', [144, 548], 10, 106, -.24, 1.12],
  gym: ['主馆西侧', [-639, 270], 9.4, 104, -.97, 1.27],
  'dining-1': ['东侧玻璃厅', [-609, 72], 7.4, 105, 1.76, 1.26],
  'dining-2': ['餐厅连廊', [-334, -184], 2.5, 92, .17, 1.03],
  'dining-3': ['西北入口', [576, -241], 6.6, 63, -2.49, 1.24],
  hospital: ['南门厅', [596, -323.5], 4.8, 51, .17, 1.27],
  logistics: ['小蓝房', [593, -435], 3, 105, 2.92, .93],
  dorm4: ['新公寓', [654, 306], 10, 228, .19, .96]
}

export function closeUpPose([, point, level, span, bearing, tilt]: CloseUp, width: number, height: number): Pose {
  const origin = makeView(width, height, { center: point, bearing, tilt, zoom: 1 })
  const center = origin.unproject(origin.project(point, level))
  const zoom = Math.min(width, Math.max(height * 1.25, (height - 118) * 1.95)) / (span * origin.scale)
  return { center, bearing, tilt, zoom: clamp(zoom, 1, maximumZoom) }
}
