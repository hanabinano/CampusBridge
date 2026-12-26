import {
  buildingsByPlace, floorHeight, mountTaiZ, mottoStoneX, nameStoneZ, porchWidths, teachingStairs,
  type TeachingStair, type Wing
} from './footprints'
import type { Landmark } from './landmarks'

// 只描述可选中的建筑主体、门廊和台阶。高度用离地标高，架空件须同时给出下缘。
export type Volume = [x: number, z: number, width: number, depth: number, top: number, angle?: number, base?: number]

function stairs([x, z, angle, landing]: TeachingStair): Volume[] {
  const run = (u: number, length: number, top: number, base = 0): Volume =>
    [x + Math.cos(angle) * u, z - Math.sin(angle) * u, length, 4.5, top, angle, base]
  // 按梯段和平台划分，保留高架平台下的穿行空间。
  return [run(3.19, 6.38, 2.35), run(8.72, 4.68, 4.7),
    run(11.06 + landing / 2, landing, 4.7, 4.04), run(11 + landing * .82, landing * .34, 4.04)]
}

function gate({ id, point: [x, z] }: Landmark): Volume[] {
  if (id === 'south') {
    const parts: Volume[] = [[x, z, 16.5, .3, 1.42], [x, z + nameStoneZ, 19, 8, .23],
      [x, z + nameStoneZ, 10.4, 1.42, 1.87], [x, z + mountTaiZ, 17.2, 3, 7]]
    for (const sign of [-1, 1]) {
      parts.push([x + sign * 9.25, z, 2.1, 3.8, 2.67], [x + sign * 11.95, z, 3.4, .3, 1.42],
        [x + sign * 17.05, z, 10, 7.3, 5.52, 0, 3], [x + sign * 19, z, 10.8, 7.6, 3.17],
        [x + sign * 33, z, 17.6, 3, 3.05], [x + sign * 44, z, 4.4, .3, 1.42],
        [x + sign * 48.65, z, 6.1, 4.8, 3.85])
    }
    return parts
  }
  const parts: Volume[] = [[x, z - 8, 3, 2.51, 2.91], [x, z - 2.2, 9, 8.6, 1.4]]
  if (id === 'east') {
    parts.push([x + mottoStoneX, z, 3.4, 8.4, .76], [x + mottoStoneX, z, 1, 5.5, 3.25],
      [x, z + 7, 4.8, 8.4, 9.2, 0, 8], [x, z + 3.88, 4.6, 1.16, 8], [x, z + 9.1, 4.65, 4, 8],
      [x, z + 12.5, 4.42, 10.8, 3.62], [x, z + 19.55, 4.8, 10.9, 5.2, 0, 4],
      [x, z + 23.7, 4.65, 2.4, 4])
  } else {
    parts.push([x, z + 3.3, 4.4, 1, 5.18], [x, z + 8.15, 4.64, 11.25, 5.35, 0, 4.65],
      [x, z + 8.7, 4.42, 5.85, 4.69], [x, z + 13.3, 4.9, 4.15, 6.2])
  }
  return parts
}

function library(): Volume[] {
  // 南入口大台阶、北侧小台阶和两边的玻璃雨篷。侧翼首层的横向通道贯通内院。
  const parts: Volume[] = [[6, 309, 160, 26, 26], [6, 389.6, 160, 28.8, 35.2],
    [6, 370, 60, 11.2, 35.5], [6, 343, 26.2, 42.7, 22, 0, 4.88],
    [6, 400.5, 36.2, 9, 4.85], [6, 408.5, 36.2, 7.2, 4.85], [6, 415.6, 36.2, 7.2, 2.43],
    [6, 294.2, 19, 3.5, .45]]
  for (const sign of [-1, 1]) {
    const x = 6 + sign * 67
    parts.push([x, 327, 26, 10.2, 26], [x, 340.25, 26, 16.5, 26, 0, 9.9],
      [x, 357.2, 26, 17.5, 26], [x, 370.6, 26, 9.8, 35.2],
      [6 + sign * 47.5, 373, 25.6, 9, 39.3, 0, 20], [6 + sign * 58.6, 369.7, 9.5, 14.5, 39.5, 0, 25.7],
      [6 + sign * 98, 321, 9, 34, 4.83])
  }
  return parts
}

const details: Partial<Record<string, Volume[]>> = {
  library: library(),
  service: [[-55, 632.5, 18, 25, 5.4], [-135, 632.5, 14, 24, 6.94], [-83, 632.5, 8, 14, 21.9, 0, 14.3]],
  conference: [[68, 634, 19, 25, 5.4], [129.55, 634, 76.8, 32.6, 24.4, 0, 21.7]],
  'study-west': [
    [-188, 243, 24, 4.2, 10.5, 0, 8.4], [-198, 237.84, 4, 8.08, 10.12, 0, 8.4],
    ...stairs(teachingStairs.westEntrance), ...stairs(teachingStairs.westCourt)
  ],
  'study-east': [
    [259, 203.25, 4.2, 28.6, 10.5, 0, 8.4], [259.95, 194, 1.75, 1.18, 8.4], [259.95, 209.65, 1.75, 1.18, 8.4],
    [259.4, 217.22, 2.8, .93, 17.95], [259.4, 215.23, 2.82, 5.44, 17.95, 0, 14.6],
    [259.4, 213.05, 2.8, 1.33, 17.95], [195.3, 231, 8.6, 27.5, 23.53],
    [260.52, 185.8, 4.1, 14.3, .41], ...stairs(teachingStairs.eastEntrance), ...stairs(teachingStairs.eastCourt)
  ],
  mechanical: [[-404, 114, 11, 3.8, 4.52], [-397.5, 95, 3.94, 8, 4.51, 0, 4.04]],
  materials: [[-272.5, -41.15, 21.5, 8.17, 5.65, 0, 4.37], [-272.5, -42.4, 20.5, 5.6, .42]],
  mining: [[-247, 12.1, 12.8, 4.25, 4.83]],
  geology: [[-260.29, 57, 2.42, 22, 21.67], [-262.6, 54.6, 2.3, 5.86, 18.2, 0, 8.4]],
  landscape: [[334.25, 180.58, 10.5, .35, 21.46, 0, 8.52]],
  training: [[366.5, 507.54, 3.6, .5, 17.39], [391, 510.1, 28, 5.6, 5.71, 0, 4.29],
    [391, 510.5, 28.8, 6.45, .43], [378.2, 510.56, 1.7, 4.1, 4.29], [403.8, 510.56, 1.7, 4.1, 4.29]],
  research: [[122.67, 538, 16.04, 21.4, 21.4]],
  gym: [[-622, 297.35, 39.6, 7.2, .33], [-622, 296.58, 16.48, 6.04, 4.86]],
  'dining-1': [[-605.62, 70.25, 7.9, 16.4, 5, 0, 4.58], [-605, 70.25, 9, 18.75, .43],
    [-604.7, 62.82, 1.04, .91, 9.61], [-604.7, 77.68, 1.04, .91, 9.61], [-631.19, 34.94, 8.74, 6.41, 17.63]],
  'dining-2': [[-409, -158.88, 23.7, 4.1, 9.66, 0, 4.65], [-396, -159.1, 47, 1.3, .42],
    [-364.95, -161.6, 18.9, 6.2, 15.55], [-291.5, -161.78, 21, 4.82, .44],
    [-334, -195.7, 26.4, 11.6, 4.85, 0, 4.19], [-334, -187.5, 18.8, 5.6, 4.85],
    [-334, -181.02, 18.8, 7.36, 2.43]],
  'dining-3': [[606.8, -238.8, 9, 12, 16.16], [607.7, -171, 8.9, 8.9, 16.45],
    [584.2, -245.3, 18.1, 1.7, .45], [586.8, -148.35, 27.7, 3.3, .45], [560.35, -106, 2.3, 17.7, .45]],
  logistics: [[593, -435, 57, 10, 3.85], [560.4, -386.72, 3.2, 10.4, .45],
    [561, -379, 2.1, 7, .45], [561, -388.55, 2.5, 8, 3.92, 0, 3.6],
    [613.55, -373.2, 7.1, 3.7, 4.07, 0, 3.8], [563.05, -398.5, 2.08, 11, 5.1, 0, 4.15]],
  hospital: [[596, -320.42, 11.7, 6.16, .45], [596, -319.59, 25, 2.1, .45],
    [596, -321.1, 9.52, 4.82, 5.8, 0, 4.85], [596, -322.9, 55, 1.2, 4.42]],
  international: [[637.75, 671.28, 29.3, 5.55, .45], [637.75, 670.52, 28, 4.05, 20.34, 0, 11.18]]
}

for (const x of [-198.65, -177.86]) {
  for (const z of [241.53, 244.47]) details['study-west']!.push([x, z, .88, .95, 8.4])
}
for (const sign of [-1, 1]) {
  details.hospital!.push([596 + sign * 4.35, -319.34, .81, 1, 5.1], [596 + sign * 19, -342.9, 6.5, 6.5, 11.71])
  for (const u of [4.47, 13.48]) details.international!.push([637.75 + sign * u, 672.01, .97, 1.07, 11.32])
}

// 定制翼楼按真实的通道、层高划分，不用总图外包盒填满架空层或天井。
function wing(id: string, i: number, [x, z, w, d, floors, angle, open = 0]: Wing, pitch: number): Volume[] {
  if (id === 'study-west' && open) {
    return [[x, z, w, d, 21.97, 0, 20.65], [x, z, w, 3.8, 14.18, 0, 12.38]]
  }
  if (id === 'mechanical' && i === 3) return [[x, 61, 14, 13.5, 8.86], [x, 79.7, 5.4, 25, 9.82, 0, 8.18]]
  if (id === 'architecture' && i === 4) {
    return [[604.75, z, 30.8, 19.4, 17.95, 0, 8.4], [659.25, z, 78.5, 19, 22.5],
      [617, z, 6, 18, 8.4], [590, 546, 2, 13, 8.4]]
  }
  if (id === 'dining-1') {
    // 东侧落地玻璃凹进，上层墙面连续。东北、西南两个圆角各让出路面。
    return [[x - 3, z - 3, w - 6, d - 6, 15.3], [x, z + d / 2 - 3, w - 12, 6, 15.3],
      [x + w / 2 - 3, z + 3, 6, d - 6, 15.3, 0, 9.61], [-608, 43, 6, 20, 9.61],
      [-610, 69.5, 2, 33, 9.61], [-608, 98.5, 6, 25, 9.61],
      [-608.8, 30.8, 4.4, 4.4, 15.24], [-647.2, 107.2, 4.4, 4.4, 15.24]]
  }
  if (id === 'dining-2') {
    if (i === 2) return [[x, z, w, d, 13.86, 0, 4.85]]
    return [[x, z, w, d, i === 0 ? 15.31 : 11]]
  }
  if (id === 'dining-3') {
    const top = [13.24, 13.49, 10.59, 9.92][i]
    return [i === 1 ? [x, z + 1.25, w, d - 2.5, top] : [x, z, w, d, top]]
  }
  if (id === 'logistics') {
    if (i === 2) return [[x, z, w, d, 6.14], [x + 3, z - 3, w - 6, d - 6, 11.89, 0, 5.7]]
    return [[x, z, w, d, i === 1 ? 17.84 : 8.92]]
  }
  if (id === 'hospital' && i === 0) return [[x, z, w, d, 9.6]]
  if (id === 'gym') return [[x, z, w, d, [17, 11.7, 9.8][i]]]
  if (id === 'international' && i < 3) {
    return [i === 1 ? [637.75, z, 53.5, d, 20.34] : [x, z, w, d, 20.24 + .1 * i]]
  }
  return [[x, z, w, d, floors * pitch + 1.5, angle, open * pitch]]
}

export function pickVolumes(place: Landmark): Volume[] {
  const { id } = place
  if (place.category === '校门') return gate(place)
  const building = buildingsByPlace[id]
  const parts = [...(details[id] ?? [])]
  if (!building) return parts
  const pitch = floorHeight(building.style)
  building.wings.forEach((part, i) => parts.push(...wing(id, i, part, pitch)))
  const porch = porchWidths[id]
  if (porch) {
    const [x, z, w, d] = building.wings[0]
    const offset = Math.min(w, d) / 2 + 2.3
    parts.push(w < d ? [x + offset, z, 5, porch + 1, pitch + .84] : [x, z + offset, porch + 1, 5, pitch + .84])
  }
  if (id === 'dorm3') parts.push([386, -353, 15.9, 8.7, 7.21], [386, -348, 13.6, 3.37, 3.85])
  return parts
}
