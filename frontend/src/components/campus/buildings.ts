import { buildingsByPlace, floorHeight, porchWidths, type BuildingStyle, type Wing } from './footprints'
import type { AddSurface } from './facades'
import { entranceHalls } from './entranceHalls'
import { gate } from './gates'
import { sportsHall } from './gym'
import { placeById } from './landmarks'
import { library } from './library'
import { serviceWing } from './services'
import { teachingWing } from './teaching'

/** x、z 为平面中心，base 为离地高度。相同几何体由场景批量绘制。 */
export type Block = (x: number, z: number, width: number, depth: number, height: number,
  color: string, base?: number, rotation?: number) => void

const stone = '#e0d2bb'
const brick = '#ac5340'
const darkBrick = '#8f4536'
const glass = '#435e70'
const parapet = '#f2ecdd'
const capping = '#c8c2b8'
const rightAngle = Math.PI / 2

function mechanicalBridge(box: Block, surface: AddSurface) {
  // 机械学院两楼之间是带露台的窄桥，靠北一段下方有两层浅灰色配房。
  box(-408, 61, 14, 13.5, 8.86, '#b5ada3')
  surface('stone', -400.92, 61, 12.6, 8.1, .46, rightAngle, 3, 2)
  box(-408, 79.7, 5.4, 25, .66, '#afaea8', 8.18)
  for (const sign of [-1, 1]) {
    box(-408 + sign * 2.57, 79.7, .21, 25, .98, '#8f9fa6', 8.84)
    for (const z of [71, 86]) box(-408 + sign * 2.08, z, .74, 1, 8.18, brick)
  }
}

function architectureHall(box: Block, surface: AddSurface) {
  // 建艺学院西侧庭院南边是挑空的玻璃展厅，西端以竖向陶板收边。
  box(604.75, 543, 30.5, 19, 9.1, brick, 8.4)
  box(604.75, 543, 30.8, 19.4, .4, parapet, 17.5)
  surface('roof', 604.75, 543, 30.5, 19, 17.95, 0, 4, 3)
  for (const side of [-1, 1]) {
    surface('glass', 604.75, 543 + side * 9.59, 27.6, 6.8, 9.5, side === 1 ? 0 : Math.PI, 5, 2)
    box(604.75, 543 + side * 9.5, 30.6, 1.1, 1, brick, 8.4)
    box(604.75, 543 + side * 9.5, 30.6, 1.1, .92, brick, 16.62)
  }
  box(617, 543, 6, 18, 8.4, stone)
  for (const x of [590.7, 601.3, 611.9]) box(x, 535.1, 1.65, 2.2, 8.4, brick)
  for (let i = 0; i < 10; i++) box(589.54, 546 + i * .7, 1.15, .22, 15.16, darkBrick)
  for (let i = 0; i < 6; i++) box(590.4 + i * .76, 552.25, .25, .81, 8.4, darkBrick)
  for (const x of [616, 617, 618]) {
    for (let i = 1; i < 7; i++) box(x, 552, .25, .09, .42, '#897968', i + .5)
  }
  box(590.04, 542, 1.65, 4.1, 8.4, stone)
  box(590.04, 546.5, 1.65, 11.5, .8, stone, 7.7)
}

function wing(box: Block, surface: AddSurface, id: string, style: BuildingStyle, part: Wing, index: number) {
  if (serviceWing(box, surface, id, part, index)) return
  if (style === 'gym') return sportsHall(box, surface, part, index)
  if (style === 'teaching') return teachingWing(box, surface, id, part, index)
  if (id === 'mechanical' && index === 3) return mechanicalBridge(box, surface)
  if (id === 'architecture' && index === 4) {
    architectureHall(box, surface)
    // 余下的南翼仍按总图的东端收口，避免在架空厅下生成实墙。
    const east = part[0] + part[2] / 2
    part = [(620 + east) / 2, part[1], east - 620, part[3], part[4]]
  }
  const [x, z, width, depth, floors, rotation = 0, open = 0] = part
  const w = Math.max(width, depth)
  const d = Math.min(width, depth)
  const angle = rotation + (width < depth ? Math.PI / 2 : 0)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const local: Block = (u, v, a, b, h, color, base = 0, turn = 0) =>
    box(x + u * c + v * s, z - u * s + v * c, a, b, h, color, base, turn + angle)
  const dorm = style === 'dorm' && floors > 3
  const highBay = style === 'lab' && floors < 4 && d > 26
  const fins = id === 'energy' || id === 'hydraulics' || id === 'civil' || id === 'water-lab' || id === 'power-lab'
  const deepWindows = ['mechanical', 'electrical', 'materials', 'mining', 'geology'].includes(id) && floors === 5
  const solar = id === 'dorm4-hub' || (style === 'dorm' && !dorm && d > 28)
  const tone = solar ? '#ebe1cf' : dorm ? '#a85440' : brick
  const pitch = floorHeight(style)
  const y = .48 + open * pitch
  const h = (floors - open) * pitch
  // 翼楼在转角共用墙面，屋面微小错层避免同一深度闪烁。
  const top = y + h + .05 * (index % 5)
  if (open) {
    const posts = Math.max(2, Math.floor((w - 5) / 8))
    for (let i = 0; i <= posts; i++) {
      for (const sign of [-1, 1]) local((i / posts - .5) * (w - 5), sign * (d / 2 - 2), 1.2, 1.4, y, tone)
    }
    local(0, 0, w, d, .5, stone, y - .48)
  } else {
    local(0, 0, w + .7, d + .7, .5, '#b5ada1')
  }
  local(0, 0, w, d, top - y, tone, y)
  const bays = Math.max(2, Math.round((w - 4) / (style === 'college' ? 7.4 : 4.5)))
  for (const side of [-1, 1]) {
    const v = (d / 2 + .06) * side
    const turn = angle + (side === 1 ? 0 : Math.PI)
    const face = (type: Parameters<AddSurface>[0], length: number, start: number, count: number, cols = bays) => {
      surface(type, x + v * s, z + v * c, length, pitch * count, start, turn, cols, count)
    }
    if (dorm) {
      const margin = w > 38 ? 6.8 : 2
      const length = w - 2 * margin
      face('dorm', length, y, floors, Math.max(2, Math.round(length / 7.15)))
      if (w > 38) {
        for (const sign of [-1, 1]) {
          const u = sign * (w / 2 - 4.5)
          // 两端红砖楼梯间上开窄条窗，在转角内嵌空调机位。
          local(u, v, 5.25, .55, h + .75, tone, y)
          surface('stair', x + u * c + (v + side * .32) * s, z - u * s + (v + side * .32) * c,
            4.75, h, y, turn, 1, floors)
          local(sign * (w / 2 - 1.85), v, .32, 1.12, h + .75, tone, y)
        }
      }
    } else if (fins) {
      // 湖东能环、水利和土木楼群，浅色基座以上是通高红砖竖肋。
      const count = Math.floor((w - 6) / 2.85)
      face('glass', w - 3, y, 1, Math.round(w / 4))
      face('fin', w - 6, y + pitch, floors - 1, count)
      for (let i = 0; i <= count; i++) {
        const u = (w - 6) * (i / count - .5)
        local(u, v, .88, 1, h - pitch, brick, y + pitch)
        if (i % 2 === 0) local(u, v, 1.1, 1.4, pitch, stone, y)
      }
      local(0, v, w + .15, 1.2, .85, stone, y + pitch - .35)
      local(0, v, w + .15, 1.12, .74, stone, top - .57)
    } else if (deepWindows) {
      face('college', w - 5.8, y + pitch, floors - 2)
      face('classroom', w - 5.8, y + (floors - 1) * pitch, 1)
      face('glass', w - 5.8, y, 1, bays)
      for (let i = 0; i <= bays; i++) local((w - 5.8) * (i / bays - .5), v, 1.06, .57, pitch, brick, y)
    } else if (id === 'architecture' && index === 0) {
      if (side === 1) face('glass', w * .43, y + .35, 2.56, 5)
      else face('fin', w * .41, y + 2 * pitch, .8, 13)
      local(-w * .32, v, .86, 1.4, h + .5, stone, y)
    } else if (highBay) {
      face('fin', w - 6, y, floors, Math.floor(w / 2.9))
      local(0, v, w - 4, .8, .6, stone, y + pitch)
    } else if (solar || id === 'international') {
      face('glass', w - 6, y, floors)
      const n = Math.round(w / (solar ? 3.2 : 6.4))
      for (let i = 0; i <= n; i++) {
        local((w - 6) * (i / n - .5), v, .85, 1.1, h, tone, y)
      }
      local(0, v, w, 1.1, 1.1, tone, top - 1)
      local(0, v, w, 1.1, .75, tone, y + pitch)
    } else if (id === 'research') {
      const plinth = open ? 0 : 1
      if (plinth) face('fin', w - 2, y, plinth, Math.round(w / 2))
      face('ribbon', w - 4, y + pitch * plinth, floors - open - plinth)
      if (plinth) local(0, v, w + .4, 1.1, .6, stone, y + pitch * plinth - .6)
      for (let i = 1; i < bays; i += 2) {
        local((w - 4) * (i / bays - .5), v, 1.15, .7, h - plinth * pitch, tone, y + plinth * pitch)
      }
    } else {
      const pale = !open && (style === 'clinic' || style === 'lab' || index === 0)
      const stoneFloors = id === 'landscape' || (id === 'training' && index === 2) ? 2 : pale ? 1 : 0
      if (stoneFloors) face('stone', w - 4, y, stoneFloors, Math.round(w / 8))
      const pattern = style === 'clinic' || (id === 'architecture' && index === 2) ? 'fin' : 'college'
      face(pattern, w - 4, y + pitch * stoneFloors, floors - open - stoneFloors)
      if (w > 55 && id !== 'landscape' && id !== 'training') {
        local(-w * .32, v, 4, .16, h, glass, y)
        local(-w * .32 + 2.4, v, 1.25, .88, h, tone, y)
        local(-w * .32 - 2.4, v, 1.25, .88, h, tone, y)
        for (let i = 1; i < floors; i++) local(-w * .32, v, 4, .3, .6, '#8d9c9c', i * pitch + .6)
      }
    }
    // 山墙只有狭长的楼梯间采光窗。宿舍在两端抬高楼梯间。
    const u = (w / 2 + .06) * side
    const signWall = index === 0 && side === 1 && (id === 'mathematics' || id === 'medicine')
    if (signWall) {
      surface('glass', x + u, z - 2, 2.4, h - .5, y, rightAngle, 1, floors)
      for (let i = 1; i < floors; i++) local(u, -2, .37, 2.46, .84, capping, y + i * pitch - .55)
      local(u, -2, 2.85, 4.5, .29, stone, y + 3.4)
      local(u + 1.25, -2, 3.4, 5.4, .46, stone)
    } else if (fins) {
      local(u, 0, .58, d, pitch + .32, stone, y)
      local(u, 0, .4, d, .78, stone, top - .62)
      surface('fin', x + (u + side * .12) * c, z - (u + side * .12) * s, d * (highBay ? .65 : .17),
        h - pitch - .86, y + pitch + .26, angle + side * rightAngle, highBay ? 7 : 2, floors - 1)
      if (highBay) {
        surface('glass', x + (u + side * .36) * c, z - (u + side * .36) * s, d - 3,
          pitch - .62, y + .12, angle + side * rightAngle, 5)
        for (let i = -2; i <= 2; i++) local(u, d * i / 5, 1.05, 1.26, pitch - .4, stone, y)
      }
    } else if (!(id === 'architecture' && index === 0)) {
      if (dorm) {
        const shaft = d * .15
        surface('aircon', x + u * c + shaft * s, z - u * s + shaft * c,
          1.72, h, y, angle + side * rightAngle, 1, floors)
      } else {
        surface(deepWindows ? 'college' : 'end', x + u * c, z - u * s, d * .62,
          h - 1.2, y + .4, angle + side * rightAngle, deepWindows ? 2 : 3, floors - open)
      }
    }
    const recent = id === 'dorm4' && z > 255
    if (dorm && w > 38 && (!recent || side === (z > 300 ? -1 : 1))) {
      const stair = (w / 2 - (recent ? 7.8 : 4.28)) * side
      local(stair, -d * .22, 6.6, d * .42, 2.6, tone, top)
      local(stair, -d * .22, 6.7, d * .43, .26, capping, top + 2.6)
    }
  }

  // 细边女儿墙围合平屋面，实训厂房改用肋板屋面。
  local(0, 0, w + .55, d + .55, .42, highBay ? '#a0a7aa' : capping, top)
  surface(highBay ? 'metal' : 'roof', x, z, w, d, top + .46, angle, w / 7, d / 7)
  for (const side of [-1, 1]) {
    local(0, side * (d / 2 - .15), w, .52, .66, parapet, top + .38)
    local(side * (w / 2 - .15), 0, .52, d - .85, .66, parapet, top + .38)
  }
  if (dorm && w > 38) {
    // 公寓屋顶的浅色分缝与窄条设备带，避免在每片连廊上生成楼梯塔。
    for (let u = -w / 2 + 10; u < w / 2 - 6; u += 7.15) {
      local(u, 0, .22, d - 1.1, .16, '#c3bcae', top + .44)
    }
    local(0, -d * .17, w - 12, .68, .25, '#c0bbae', top + .45)
  }
  if (solar) {
    for (let i = -1; i <= 1; i++) {
      local(0, i * 6, w - 9, 4.5, .5, '#536d80', top + .7)
      for (let j = -2; j <= 2; j++) local(j * 4, i * 6, .14, 4.6, .1, capping, top + 1.2)
    }
  } else if (id === 'training' && highBay) {
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < (j === 2 ? 1 : 6); i++) {
        local(27 - i * 9, -14 + 14.5 * j, 5.8, 12.7, 1, '#90999b', top + .45)
        local(27 - i * 9, -14 + 14.5 * j, 5.3, 12.1, .3, '#82a3ae', top + 1.45)
      }
    }
  } else if (!dorm && !highBay && w > 39) {
    local(w * .21, -d * .19, 9, 5, 2.6, tone, top + .4)
    local(w * .21, -d * .19, 9.6, 5.6, .35, parapet, top + 3)
    for (let i = 0; i < 3; i++) local(-w * .22 + i * 2.2, d * .20, 1.6, 2.3, 1.25, '#acb2b0', top + .42)
  }
  const porch = index === 0 && porchWidths[id]
  if (porch) {
    local(0, d / 2 + .22, porch - 2, .85, pitch, glass, .32)
    local(0, d / 2 + 1.8, porch, 4, .58, stone, pitch + .26)
    for (const side of [-1, 1]) {
      local(side * (porch / 2 - .5), d / 2 + 3.25, .7, .8, pitch, stone, .3)
      local(side * 1.3, d / 2 + .7, 2.3, .25, 2.95, '#7795a2', .3)
    }
    local(0, d / 2 + 2.3, porch + 1, 5, .33, stone)
  }
}

/** 与学校全景、航拍能对上位置和朝向的楼名。号牌和文字只占一个合批。 */
function collegeSigns(surface: AddSurface) {
  function title(id: string, x: number, z: number, angle: number, top = 20.4, size = 1.35, horizontal = false) {
    const place = placeById.get(id)!
    const name = id === 'hydraulics' ? '水利水电学院' : place.name
    const length = (name.length + 1) * size
    const h = horizontal ? size : length
    surface({ title: name, number: place.number }, x, z, horizontal ? length : size, h, top - h, angle)
  }
  title('mechanical', -398.85, 110.66, rightAngle, 20.74, 1.15)
  title('mechanical', -491.14, 110.46, -rightAngle)
  title('materials', -300.64, -47.3, -rightAngle)
  title('mining', -262.06, 10.68, 0)
  title('geology', -261.61, 48.96, -rightAngle)
  title('energy', 213.14, -226, rightAngle)
  title('hydraulics', 405.64, -63.6, rightAngle)
  title('water-lab', 308.24, -138.35, 0, 12.03, 1.4)
  title('mathematics', 407.65, 42.96, rightAngle)
  title('medicine', 410.66, 112, rightAngle)
  title('landscape', 334.25, 180.88, 0, 20.42, 1.13)
  title('research', 117.2, 548.88, 0, 19.26, 1.72)
  title('training', 366.5, 507.93, 0, 16.93, 1.25)
  title('architecture', 589.34, 539.5, -rightAngle, 16.95, 1.34, true)
}

function collegeDetails(box: Block, surface: AddSurface) {
  // 机械学院东南角绕过转角的门廊，二层窗沿两个方向连续。
  box(-404, 102, 10.6, 21.8, 4.38, stone)
  box(-404, 102, 10.7, 21.86, 4.34, glass, 4.38)
  surface('glass', -398.52, 102, 20.88, 4.17, 4.45, rightAngle, 5)
  surface('glass', -404, 113.01, 10.58, 4.17, 4.45, 0, 3)
  surface('glass', -398.47, 102, 17, 3.68, .51, rightAngle, 5)
  for (let i = 0; i < 6; i++) box(-398.45, 94 + i * 3.24, .54, .34, 3.85, stone, .45)
  box(-404, 113.85, 11, 3.4, .48, stone, 4.04)
  box(-397.5, 95, 3.94, 8, .47, stone, 4.04)
  surface('glass', -404, 113.03, 7, 3.58, .48, 0, 2)
  box(-404, 114, 10.8, 3.8, .46, stone)
  // 材料学院主入口内凹玻璃带、大挑棚，矿测学院的窄雨棚。
  box(-272.5, -44.63, 21, .82, 16.87, '#968a7b', .48)
  surface('court', -272.5, -44.12, 20.4, 12, 4.97, 0, 2, 3)
  surface('glass', -272.5, -44.1, 17.6, 3.96, .48, 0, 4)
  box(-272.5, -41.15, 21.5, 8.17, 1.28, '#b2aa9d', 4.37)
  box(-272.5, -42.4, 20.5, 5.6, .42, stone)
  box(-247, 11.96, 11.4, 3.8, .44, stone, 4.39)
  box(-247, 12.1, 12.8, 4.25, .42, stone)
  surface('glass', -247, 10.92, 10.6, 3.84, .5, 0, 3)
  // 地学院西端深色竖窗、挑台和局部架空格架。
  box(-259.18, 57, .62, 21.78, 21.55, brick)
  surface('glass', -259.58, 54.4, 5.4, 18.57, .5, -rightAngle, 1, 5)
  box(-260.29, 48.96, 2.42, 5.88, 21.67, brick)
  box(-260.29, 62.79, 2.42, 10.84, 21.67, brick)
  box(-260.64, 54.6, 3.06, 5.8, 1.3, brick, 20.37)
  for (const y of [8.4, 12.6, 16.8]) {
    box(-261.4, 54.6, 4.62, 5.86, .48, capping, y)
    box(-263.55, 54.6, .17, 5.84, .89, '#8e9ea4', y + .48)
  }
  // 园林学院立面的整片无窗山墙、工程实训中心浅色框架入口。
  box(334.25, 180.58, 10.5, .35, 12.94, brick, 8.52)
  box(366.5, 507.54, 3.6, .5, 17.39, brick)
  box(391, 510.1, 28, 5.6, 1.42, stone, 4.29)
  box(391, 510.5, 28.8, 6.45, .43, stone)
  surface('glass', 391, 507.67, 23, 3.84, .46, 0, 6)
  for (const x of [378.2, 403.8]) box(x, 510.56, 1.7, 4.1, 3.86, stone, .43)
  // 科研楼西南端楼梯塔，西面朝图书馆前广场。
  box(122.67, 538, 16.04, 21.4, 21.24, brick)
  box(122.67, 538, 15.48, 20.9, .16, capping, 21.24)
  surface('glass', 124.7, 548.78, 10.3, 17.06, .8, 0, 3, 4)
  for (const x of [122.8, 125.3, 127.8]) box(x, 548.94, 1.13, 1.28, 18.14, brick)
  for (let i = 0; i < 3; i++) box(114.62, 541 + i * 2.25, .23, .62, 18, darkBrick)
  collegeSigns(surface)
}

function campusDetails(box: Block) {
  // 三社区 B 座中间的双层门斗面向院子。
  box(386, -353, 15.4, 8.2, 6.75, brick)
  box(386, -353, 15.9, 8.7, .46, capping, 6.75)
  box(386, -348.78, 12, .34, 2.15, glass, 3.98)
  box(386, -348.78, 8.2, .34, 3.17, glass, .34)
  box(386, -348, 13.2, 3.14, .4, stone, 3.45)
  box(386, -347.8, 13.6, 3.37, .35, stone)
  // 四社区配套楼（浅色光伏屋顶）、运动区西侧的低层配房。
  box(607, 139, 7, 8, 17, stone)
  box(607, 139, 6, 7, .3, capping, 17)
  box(518, -57, 19, 49, 9, '#e4dece')
  box(518, -57, 20, 50, .6, parapet, 9)
  box(518, -57, 10, 39, .7, '#9ca9ac', 9.6)
  // 32 号后方蓝色低棚，只标注至公共服务区，不标示各承运商柜台。
  for (let i = 0; i < 3; i++) {
    box(574 + i * 19, -435, 18, 9, 3.4, '#9db4bf')
    box(574 + i * 19, -435, 18.5, 10, .45, '#588bb6', 3.4)
  }
}

export function buildings(box: Block, surface: AddSurface) {
  library(box, ...placeById.get('library')!.point)
  entranceHalls(box)
  for (const id of ['south', 'west', 'east'] as const) gate(box, id, ...placeById.get(id)!.point)
  for (const [id, { style, wings }] of Object.entries(buildingsByPlace)) {
    if (id === 'conference' || id === 'service') continue
    wings.forEach((part, index) => wing(box, surface, id, style, part, index))
  }
  collegeDetails(box, surface)
  campusDetails(box)
}
