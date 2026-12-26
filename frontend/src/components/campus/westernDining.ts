import type { Block } from './buildings'
import type { AddSurface } from './facades'
import type { Wing } from './footprints'

const cream = '#e9ddc3'
const stone = '#cac6bd'
const frame = '#566874'
const letters = '#963632'
const east = Math.PI / 2
const north = Math.PI

function roof(box: Block, surface: AddSurface, x: number, z: number, w: number, d: number, y: number) {
  surface('roof', x, z, w - .6, d - .6, y + .06, 0, w / 7, d / 7)
  for (const side of [-1, 1]) {
    box(x, z + side * (d / 2 - .18), w, .39, .46, cream, y)
    box(x + side * (w / 2 - .18), z, .39, d - .8, .46, cream, y)
  }
}

// 食堂的排风管在屋面汇成干线，深灰风口略高于浅色机座。
function vents(box: Block, x: number, z: number, y: number, count: number, alongZ = false) {
  const w = alongZ ? 1 : count * 4.4
  const d = alongZ ? count * 4.4 : 1
  box(x, z, w, d, .67, '#96a1a4', y)
  for (let i = 0; i < count; i++) {
    const a = (i - count / 2 + .5) * 4.4
    const u = x + (alongZ ? -1.5 : a)
    const v = z + (alongZ ? a : 1.5)
    box(u, v, 2.7, 2.8, 1.19, '#b0b8b9', y)
    box(u, v, 2, 2, .18, '#788892', y + 1.19)
  }
}

// 二餐与东边的超市都用一宽两窄成组开窗，底层玻璃退进上层墙面内。
function windows(surface: AddSurface, x: number, z: number, y: number, length: number, groups: number) {
  const pitch = length / groups
  for (let i = 0; i < groups; i++) {
    const u = x - length / 2 + pitch * i
    for (const [center, width] of [[.21, .31], [.6, .14], [.81, .14]]) {
      surface('glass', u + pitch * center, z + .08, pitch * width, 2.95, y, 0)
    }
  }
}

function secondHall(box: Block, surface: AddSurface, wing: Wing) {
  const [x, z, w, d] = wing
  const front = z + d / 2
  box(x, z - 1.8, w, d - 3.6, 4.65, stone)
  box(x, z, w, d, 10.2, cream, 4.65)
  roof(box, surface, x, z, w, d, 14.85)
  surface('stone', x - w / 2 - .08, z - 2, d - 9, 13.46, .6, -east, 6, 3)
  surface('stone', x, z - d / 2 - .08, w - 6, 13.46, .6, north, 10, 3)
  surface('stone', x + w / 2 + .08, z + 3.7, d - 17, 13.46, .6, east, 5, 3)
  windows(surface, -397, front, 10.54, 45, 8)
  windows(surface, -385.2, front, 5.99, 21.8, 4)
  windows(surface, -351.9, front, 5.99, 7.94, 2)
  surface('glass', -351.9, front + .09, 2.4, 2.1, 10.84, 0)
  surface('glass', x, front - 3.5, w - .7, 4.16, .45, 0, 17)
  box(x, front - 1.6, w, 4.82, .45, '#bdb5a6')
  for (let i = 0; i < 3; i++) box(-396, front + 1 + .41 * i, 47, .41, .42 - i * .14, stone)
  for (let i = 0; i < 7; i++) box(-418.6 + i * 7.16, front - 1.3, .6, .73, 4.2, '#887f70', .45)

  // 西端挑出的深色百叶罩，东端灰色楼梯间只有两道窄的采光缝。
  box(-409, front + 1.62, 23.7, 4.1, .45, frame, 9.21)
  box(-409, front + 1.62, 23.7, 4.1, .42, frame, 4.65)
  surface('glass', -409, front + .1, 23, 4.32, 5, 0, 6)
  for (let i = 0; i < 26; i++) box(-420.25 + i * .9, front + 3.37, .25, .7, 4.17, '#829298', 5.05)
  box(-364.95, front - 1.1, 18.9, 6.2, 15.55, '#9d9993')
  for (const u of [-368.13, -361.82]) {
    box(u, front + 2, .91, .23, 15.48, '#b6aa9a')
    surface('glass', u, front + 2.21, .88, 6.78, 1.37, 0, 1, 2)
  }
  surface({ title: '第二餐厅', color: letters }, -358, front + 2.12, 1.59, 6.65, 6.84, 0)
  vents(box, -385.7, -199.42, 14.85, 10)
  vents(box, -401.3, -208.1, 14.85, 7)
  box(-354.3, -187.5, 1.31, 38.2, .95, '#a4aeaf', 14.85)
  box(-361, -205.85, 13.1, 1.11, .89, '#a4aeaf', 14.85)
}

function market(box: Block, surface: AddSurface, wing: Wing) {
  const [x, z, w, d] = wing
  const front = z + d / 2
  box(x, z - 1.8, w, d - 3.6, 4.55, cream)
  box(x, z, w, d, 5.99, cream, 4.55)
  roof(box, surface, x, z, w, d, 10.54)
  box(x - 10.5, front - 1.8, 19, 3.6, 4.55, cream)
  windows(surface, x, front, 5.98, 34.8, 6)
  for (let i = 0; i < 7; i++) {
    for (const y of [.63, 2.71]) surface('glass', x - 16.7 + i * 2.2, front + .09, .66, 1.37, y, 0)
  }
  surface('glass', x + 8.8, front - 3.5, 19.6, 4.11, .44, 0, 5)
  surface({ title: '超市', color: letters }, x + 7, front + .1, 3.47, 1.21, 4.65, 0)
  box(x + 9.5, front - 1.28, 21, 4.82, .44, stone)
  for (let i = 0; i < 4; i++) box(x + 1 + i * 5.98, front - .56, .6, .85, 4.11, frame, .44)
  for (const side of [-1, 1]) {
    surface('stone', x + side * (w / 2 + .08), z - 1.7, d - 11, 9.47, .47, side * east, 7, 2)
  }
  surface('stone', x, z - d / 2 - .08, w - 3, 9.47, .47, north, 5, 2)
  // 校园西全景中屋面有成排的红色小顶，保留其排布，不标定用途。
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const u = x - 11 + i * 5.58
      const v = z - 4 + j * 5.4
      box(u, v, 2.4, 2.28, .78, '#c7c2b5', 10.54)
      box(u, v, 3.28, 2.73, .3, '#b7584f', 11.32)
    }
  }
}

function arcade(box: Block, surface: AddSurface, [x, z, w, d]: Wing) {
  // 二餐广庭北侧架空玻璃连廊，南面的两跑大台阶抵达二层平台。
  box(x, z, w, d, 8.55, frame, 4.85)
  roof(box, surface, x, z, w, d, 13.4)
  for (const side of [-1, 1]) {
    surface('glass', x, z + side * (d / 2 + .08), w - .6, 7.16, 5.42, side > 0 ? 0 : north, 8, 2)
    for (let i = -2; i <= 2; i++) {
      box(x + i * 6.65, z + side * (d / 2 - .28), .47, .98, 8.54, '#777f80', 4.85)
    }
    box(x + side * 13, z, .94, 2.56, 4.85, stone)
  }
  box(x, -195.9, 26.4, 11.2, .66, stone, 4.19)
  for (const side of [-1, 1]) box(x + side * 11.95, -191.36, .81, 1.16, 4.2, stone)
  for (let i = 0; i < 28; i++) {
    const v = -190.1 + .4 * i + (i >= 14 ? 1.76 : 0)
    const h = 4.85 * (28 - i) / 28
    box(x, v, 18.8, .4, h, stone)
    for (const side of [-1, 1]) box(x + side * 3.23, v, 1.55, .4, .07, '#8ba1ae', h)
  }
  box(x, -183.82, 18.8, 1.76, 2.43, '#bdb7aa')
}

// 一餐东北角是两层玻璃，西南角只有上部为连窗。用同一组弦段收两处圆角。
function corner(box: Block, surface: AddSurface, x: number, z: number, start: number, high: boolean) {
  const step = Math.PI / 12
  const width = 12 * Math.sin(step / 2)
  const radius = 6 * Math.cos(step / 2)
  for (let i = 0; i < 6; i++) {
    const angle = start - step * (i + .5)
    const s = Math.sin(angle)
    const c = Math.cos(angle)
    const u = x + s * radius / 2
    const v = z + c * radius / 2
    box(u, v, width + .03, radius, 15.24, cream, 0, angle)
    const a = x + s * (radius + .1)
    const b = z + c * (radius + .1)
    surface('glass', a, b, width + .01, high ? 3.96 : 9.13, high ? 10.07 : .48, angle, 1, high ? 1 : 2)
    if (!high) box(a, b, width + .13, .42, .44, frame, 4.76, angle)
  }
}

function firstHall(box: Block, surface: AddSurface, wing: Wing) {
  const [x, z, w, d] = wing
  const left = x - w / 2
  const right = x + w / 2
  const back = z - d / 2
  const front = z + d / 2
  box(x - 3, z - 3, w - 6, d - 6, 15.24, cream)
  box(x, front - 3, w - 12, 6, 15.24, cream)
  box(right - 3, z + 3, 6, d - 6, 5.63, cream, 9.61)
  box(right - 3, front - 10.5, 6, 21, 9.61, cream)
  corner(box, surface, right - 6, back + 6, north, false)
  corner(box, surface, left + 6, front - 6, 0, true)
  surface('roof', x - 3, z - 3, w - 7, d - 7, 15.3, 0, 6, 11)
  surface('roof', x + w / 2 - 3.45, z + 3, 5.9, d - 7, 15.3, 0, 1, 11)
  surface('roof', x, front - 3.47, w - 12.85, 5.93, 15.3, 0, 5)
  surface('glass', -627.59, front + .09, 34.81, 3.96, 10.07, 0, 8)
  surface('glass', left - .09, front - 13, 14, 3.96, 10.07, -east, 4)
  surface('glass', -622.09, back - .09, 22.16, 9.13, .48, north, 6, 2)
  surface('stone', left - .09, z - 11.5, 57, 13.69, .42, -east, 9, 3)
  surface('stone', -641.56, back - .09, 16.39, 13.7, .56, north, 3, 3)
  for (let i = 0; i < 9; i++) {
    surface('glass', -629.7 + i * 1.75, front + .09, .74, 6.73, 1.86, 0, 1, 2)
  }

  // 东面的玻璃厅在入口处向内凹，最上层的长墙和窄竖窗保持笔直。
  const bend = [33, 44, 50, 55, 60, 65, 71, 76, 81, 86, 90]
  const offset = (v: number) => right - 4.06 * Math.sin(Math.PI * Math.max(0, (v - 44) / 46)) ** 2
  for (let i = 1; i < bend.length; i++) {
    const a = bend[i - 1]
    const b = bend[i]
    const delta = offset(b) - offset(a)
    const u = (offset(a) + offset(b)) / 2
    const v = (a + b) / 2
    const length = Math.hypot(delta, b - a)
    const yaw = Math.atan2(b - a, -delta)
    surface('glass', u, v, length + .05, 9.13, .48, yaw, Math.round(length / 5), 2)
    box(u, v, length + .08, .64, .48, frame, 4.74, yaw)
    box(u, v, length + .08, .73, .48, stone, 0, yaw)
  }
  for (let i = 0; i < 29; i++) surface('glass', right + .08, 43.2 + i * 1.98, .66, 2.79, 10.96, east)
  for (let i = 0; i < 4; i++) surface('glass', right + .08, 92.7 + i * 1.98, .66, 2.77, 6.37, east)
  surface('glass', right + .08, 35.45, 2.21, 2.08, 11.63, east)
  for (let i = 0; i < 12; i++) box(right + .05, 106.67, .23, 7.3, .13, stone, 5.51 + .76 * i)
  surface({ title: '第一餐厅', color: letters }, right + .25, 106.58, 1.66, 6.54, 6.2, east)
  box(right + .08, 102.45, .33, 1.04, 10.35, frame, 4.55)
  surface('glass', right + .09, 100.17, 20.3, 4.15, .44, east, 5)
  box(-604.61, 96.65, 1.78, 28.7, .35, cream, 4.46)
  box(-604.9, 96.65, 2.8, 28.7, .44, stone)
  box(-605.62, 70.25, 7.9, 16.4, .42, '#9aa3a3', 4.58)
  box(-605.64, 70.25, 7.92, 18.3, .43, stone)
  for (const v of [62.82, 77.68]) box(-604.7, v, 1.04, .91, 9.17, cream, .44)
  for (let i = 0; i < 3; i++) box(-601.45 + i * .38, 70.25, .38, 18.75, .42 - .14 * i, stone)
  // 北侧小门位于弧形玻璃与直段交界，离主门约三十米。
  for (const [u, v, width] of [[-608.38, 68, 8.48], [-604.83, 40, 5.76]]) {
    box(u, v, .3, width, .23, frame, 3.31)
    for (const side of [-1, 0, 1]) box(u, v + side * (width / 2 - .1), .3, .2, 2.89, frame, .43)
  }
  box(-604.08, 40, 2.42, 7.75, .42, stone)

  // 西边是后厨设备带，东侧平屋顶有五处并列的浅色天窗。
  for (let i = 0; i < 5; i++) {
    box(-616.95, 54 + i * 7.76, 7.7, 3.71, .76, '#babcb7', 15.24)
    box(-616.95, 54 + i * 7.76, 7.45, 3.52, .21, '#d7e3e5', 16)
  }
  vents(box, -639.85, 60.3, 15.24, 7, true)
  vents(box, -631.9, 85, 15.24, 5, true)
  box(-643, 72, 7.72, 1.23, .71, '#a4aeaf', 15.25)
  box(-634.8, 48.2, 10.2, 1.23, .71, '#a4aeaf', 15.25)
  box(-631.19, 34.94, 8.74, 6.41, 2.39, '#b9b4a9', 15.24)
}

export function westernDining(box: Block, surface: AddSurface, id: string, wing: Wing, index: number): boolean {
  if (id === 'dining-1') firstHall(box, surface, wing)
  else if (id !== 'dining-2') return false
  else if (index === 0) secondHall(box, surface, wing)
  else if (index === 1) market(box, surface, wing)
  else arcade(box, surface, wing)
  return true
}
