import type { Block } from './buildings'
import type { AddSurface } from './facades'
import { floorHeight, teachingStairs, type Wing } from './footprints'

const clay = '#b96c51'
const limestone = '#e0d2bb'
const concrete = '#b9b1a1'
const rail = '#94aeb0'
const pitch = floorHeight('teaching')
const rightAngle = Math.PI / 2

/** 一公教南侧、二公教东侧及两处内院均有折成两跑的室外楼梯。角度指向上行方向。 */
function stairs(box: Block, x: number, z: number, angle: number, landing: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const put: Block = (u, v, w, d, h, color, base) =>
    box(x + c * u + s * v, z - s * u + c * v, w, d, h, color, base, angle)
  const step = 4.7 / 24
  for (let i = 0; i < 24; i++) {
    const u = (i + .5) * .39 + (i < 12 ? 0 : 1.7)
    put(u, 0, .39, 4.5, step * (i + 1), limestone)
    if (i % 2) {
      for (const side of [-1, 1]) put(u - .195, side * 2.21, .78, .1, 1.1, rail, i * step)
    }
  }
  put(5.53, 0, 1.7, 4.5, 2.35, limestone)
  put(11.06 + landing / 2, 0, landing, 4.5, .66, limestone, 4.04)
  put(11 + landing * .82, 0, landing * .34, 4.18, 4.04, limestone)
  put(11 + landing * .82, 0, landing * .28, 4.33, 3.67, '#445c68', .14)
  for (const side of [-1, 1]) {
    put(5.53, side * 2.21, 1.7, .1, .98, rail, 2.35)
    put(11.06 + landing / 2, side * 2.21, landing, .12, 1, rail, 4.7)
    for (const u of [11 + landing / 2, 10.5 + landing]) {
      put(u, side * 1.86, .55, .62, 4.04, limestone)
    }
  }
}

function westAtrium(box: Block) {
  // 从一公教南入口能直接望穿北翼。格架上方开敞，中央为实梁。
  for (const z of [157.7, 169, 180.3]) box(-180, z, 16, z === 169 ? 3.8 : .75, 1.32, clay, 20.65)
  for (let i = 1; i < 16; i++) box(-188 + i, 169, .15, 22.4, .42, '#7b8180', 21.23)
  box(-180, 169, 16, 3.55, .66, concrete, 12.38)
  for (const side of [-1, 1]) {
    box(-180, 169 + side * 1.7, 16, .22, 1.38, clay, 12.68)
    box(-180, 169 + side * 1.7, 16, .23, .12, rail, 14.06)
  }
  stairs(box, ...teachingStairs.westCourt)
}

function eastPassage(box: Block, surface: AddSurface, [x, z, w, d, floors]: Wing) {
  // 二公教南翼底部两层通透，无中间柱。内院一面可看到井字梁和凹进的灰色走廊。
  const y = pitch * 2 + .48
  const top = floors * pitch + .48
  box(x, z, w, d, top - y, clay, y)
  box(x, z, w, d, .45, '#a69f94', y - .45)
  for (let i = 1; i < 12; i++) box(x + (i / 12 - .5) * w, z, .28, d, .38, concrete, y - .83)
  for (let i = 1; i < 9; i++) box(x, z + (i / 9 - .5) * d, w, .28, .36, concrete, y - .81)
  const court = z - d / 2
  surface('classroom', x, z + d / 2 + .08, w, top - y, y, 0, 4, floors - 2)
  surface('court', x, court - .08, w, pitch, y, Math.PI, 4)
  box(x, court - .08, w, .2, pitch, '#42433f', y + pitch)
  box(x, court - .42, w, .3, 1.35, concrete, y + pitch)
  box(x, court - .42, w, .2, .12, limestone, y + pitch + 1.72)
  for (let i = 1; i < 32; i++) box(x + (i / 32 - .5) * w, court - .42, .09, .13, .44, limestone, y + pitch + 1.32)
  box(x, court - .36, w, .75, .6, clay, top - pitch - .48)
  surface('classroom', x, court - .1, w, pitch, top - pitch, Math.PI, 4)
  box(x, z, w, d, .47, concrete, top)
  surface('roof', x, z, w, d, top + .5, 0, w / 7, d / 7)
  for (const side of [-1, 1]) box(x, z + side * (d / 2 - .2), w, .45, .55, limestone, top + .45)
  // 贯通南翼东西两段的穿孔砖楼梯筒。
  box(195.3, 231, 8.6, 27.5, top + 1.85, clay)
  box(195.3, 231, 8.1, 27, .2, concrete, top + 1.85)
  for (const sign of [-1, 1]) {
    const turn = sign === 1 ? 0 : Math.PI
    surface('screen', 195.3, 231 + sign * 13.83, 5.85, 15.8, 4.45, turn, 2, 6)
    surface('glass', 195.3, 231 + sign * 13.85, 4.4, 3.35, .46, turn)
    box(195.3, 231 + sign * 14.4, 5.7, 1.5, .46, limestone)
  }
}

function westEntrance(box: Block, surface: AddSurface) {
  box(-188, 243, 24, 4.2, .53, concrete, 8.4)
  for (const side of [-1, 1]) {
    const gap = side < 0 ? 3.94 : 0
    box(-188 + gap / 2, 243 + side * 1.93, 24 - gap, .42, 1.86, clay, 8.4)
    box(-188 + gap / 2, 243 + side * 1.93, 24 - gap, .28, .24, rail, 10.26)
    for (const x of [-198.65, -177.86]) box(x, 243 + side * 1.47, .88, .95, 8.4, limestone)
  }
  surface({ title: '第一公共教学楼' }, -188, 245.21, 12.9, 1.65, 8.52, 0)
  // 随西南斜翼折转的走廊，连接南门廊与三楼平台。
  box(-198, 237.84, 4, 8.08, .52, concrete, 8.4)
  box(-199.86, 238.67, .2, 4.76, 1.2, rail, 8.92)
  box(-196.14, 237.54, .2, 7.02, 1.2, rail, 8.92)
  box(-199.9, 242.9, .24, 3.67, 1.86, clay, 8.4)
  stairs(box, ...teachingStairs.westEntrance)
  // 东翼西端的穿孔山墙和转角竖向玻璃带。
  surface('screen', -177.59, 228, 16.8, 7.53, 9, -rightAngle, 5, 3)
  surface('glass', -177.62, 238.45, 3.85, 15.91, .48, -rightAngle, 1, 4)
  box(-174.28, 244.62, 6.44, .22, 8.65, clay, 8.68)
  box(-170, 244.65, 4.4, .51, 16.85, concrete, .48)
  surface('glass', -170, 245, 3.95, 16.3, .5, 0, 1, 4)
  surface('glass', -174.52, 244.67, 4, 8.18, .48, 0, 1, 2)
  box(-174, 245.48, 8, 2.26, .45, limestone)
}

function eastEntrance(box: Block, surface: AddSurface) {
  box(259, 203.25, 4.2, 28.6, 2.1, clay, 8.4)
  for (const z of [194, 209.65]) box(259.95, z, 1.75, 1.18, 8.4, clay)
  surface({ title: '第二公共教学楼' }, 261.17, 203.25, 13.6, 1.73, 8.6, rightAngle)
  // 南侧高出的矩形红砖边框，顶部回接南翼。
  box(259.4, 217.22, 2.8, .93, 17.95, clay)
  box(259.4, 215.23, 2.82, 5.44, 3.35, clay, 14.6)
  box(259.4, 213.05, 2.8, 1.33, 17.95, clay)
  stairs(box, ...teachingStairs.eastEntrance)
  stairs(box, ...teachingStairs.eastCourt)
  box(258.69, 182.7, .49, 5.12, 3.66, concrete, .39)
  surface('glass', 259.03, 182.7, 4.7, 3.4, .45, rightAngle)
  surface('screen', 237.95, 189.12, 4.65, 10.1, 9.73, 0, 1.5, 4)
  surface('glass', 249.4, 189.15, 1.8, 2.55, 10.15, 0)
  surface('glass', 249.4, 189.15, 1.8, 2.55, 14.35, 0)
  box(259.6, 182.7, 2.25, 5.8, .17, '#829294', 3.88)
  box(260.52, 185.8, 4.1, 14.3, .41, limestone)
}

/** 内院浅灰拼板、外墙红砖开间。按总图中的翼楼顺序区分朝向。 */
export function teachingWing(box: Block, surface: AddSurface, id: string, part: Wing, index: number) {
  const west = id === 'study-west'
  const [x, z, width, depth, floors, angle = 0, open] = part
  if (open) {
    if (west) westAtrium(box)
    else eastPassage(box, surface, part)
    return
  }
  if (index === 0) {
    if (west) westEntrance(box, surface)
    else eastEntrance(box, surface)
  }
  const w = Math.max(width, depth)
  const d = Math.min(width, depth)
  const turn = angle + (width < depth ? rightAngle : 0)
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const top = pitch * floors + .48 + (index % 4) * .055
  const courtSide = (west ? [1, 1, 1, 1, -1, -1, -1] : [1, 1, -1, 1, 1, 0, -1])[index]
  const fullCourt = !west && index === 6
  const terrace = west && index === 4
  const local: Block = (u, v, a, b, h, color, base) => box(x + c * u + s * v, z - s * u + c * v, a, b, h, color, base, turn)
  if (terrace) {
    // 斜翼靠南门的一端留出双层开敞平台，连廊在此转折。
    local(-6, 0, w - 12, d, top, clay)
    local(w / 2 - 6, -4, 12, d - 8, top, clay)
    local(w / 2 - 6, d / 2 - 4, 12, 8, 1.64, clay, top - 1.64)
    local(w / 2 - .54, d / 2 - .59, 1.08, 1.18, top - 1.6, clay)
    for (const y of [4.15, 8.4]) {
      local(w / 2 - 6, d / 2 - 4, 12, 8, .53, concrete, y)
      local(w / 2 - .16, d / 2 - 4, .15, 7.25, 1, rail, y + .53)
      const span = y < 8 ? 10.94 : 7.12
      local(w / 2 - 12 + span / 2, d / 2 - .16, span, .15, 1, rail, y + .53)
    }
    const u = w / 2 - 6
    const v = d / 2 - 7.9
    surface('glass', x + c * u + s * v, z - s * u + c * v, 9.9, 11.05, 4.56, turn, 3, 3)
  } else {
    local(0, 0, w + .6, d + .6, .48, '#b1a99b')
    local(0, 0, w, d, top - .48, clay, .48)
  }
  for (const side of [-1, 1]) {
    const v = side * (d / 2 + .085)
    const a = turn + (side === 1 ? 0 : Math.PI)
    const offset = terrace && side === 1 ? -6 : 0
    const length = w + 2 * offset
    const bays = Math.max(2, Math.round((length - 3) / 9.5))
    const front = (type: Parameters<AddSurface>[0], count: number, base: number, span = length - 2.1, cols = bays) =>
      surface(type, x + c * offset + s * v, z - s * offset + c * v, span, pitch * count, base, a, cols, count)
    if (!fullCourt) {
      local(offset, side * d / 2, length + .04, .14, 8.4, limestone, .48)
      front('stone', 1, .48, length - 3)
      front('glass', 1, .48 + pitch, length - .65, bays * 2)
      local(offset, v, length + .15, .46, .45, limestone, pitch + .22)
      local(offset, v, length + .15, .45, .67, clay, pitch * 2 + .04)
    }
    const court = side === courtSide
    const plinth = fullCourt ? 0 : 2
    front(court ? 'court' : 'classroom', floors - plinth, .48 + pitch * plinth)
    if (court) {
      // 明暗相间的短竖肋从楼层交界处错开。
      for (let i = 1; i < bays; i++) {
        const start = .48 + plinth * pitch + (i % 2 ? .32 : pitch * .6)
        local((w - 2.1) * (i / bays - .5), v, .88, .52, top - start - (i % 2 ? 1.9 : .5), '#b3a89a', start)
      }
    }
    const u = side * (w / 2 + .1)
    const end = (type: Parameters<AddSurface>[0], length: number, h: number, base: number, rows: number) =>
      surface(type, x + c * u, z - s * u, length, h, base, turn + side * rightAngle, 2, rows)
    const entrance = west ? (index === 6 && side === -1) || (index === 4 && side === 1) : index === 2 && side === -1
    if (!fullCourt && !(west && index === 4 && side === 1)) {
      local(side * w / 2, 0, .14, d, 8.4, limestone, .48)
      end('glass', d * .58, pitch - .56, pitch + .52, 1)
    }
    if (!entrance) {
      const screen = west ? index === 0 && side === 1 : index === 3 && side === 1
      end(screen ? 'screen' : 'end', d * (screen ? .65 : .38), (floors - 2) * pitch - .67, .48 + 2 * pitch, floors - 2)
    }
  }
  const metal = !west && [0, 3, 5, 6].includes(index)
  local(0, 0, w + .32, d + .32, .42, '#beb4a9', top)
  surface(metal ? 'metal' : 'roof', x, z, w, d, top + .46, turn, w / 7, d / 7)
  for (const side of [-1, 1]) {
    local(0, side * (d / 2 - .16), w, .43, .56, limestone, top + .39)
    local(side * (w / 2 - .16), 0, .43, d - .6, .57, limestone, top + .39)
  }
  if (w > 57 && !fullCourt) {
    const stair = (w / 2 - 9) * (west && index === 1 ? -1 : 1)
    local(stair, -d * .22, 7.3, 6.6, 2.36, clay, top + .42)
    local(stair, -d * .22, 7.5, 6.8, .28, limestone, top + 2.78)
  }
}
