import type { Block } from './buildings'
import type { AddSurface } from './facades'
import type { Wing } from './footprints'
import { westernDining } from './westernDining'

const brick = '#ac543e'
const sand = '#d9b782'
const stone = '#e1d1b6'
const grey = '#ada698'
const slate = '#576069'
const lettering = '#9a3537'
const east = Math.PI / 2
const west = -east
const north = Math.PI

// 以立面的中点为原点，u 向右，v 向室外。窗和竖肋共用定位，转角处可连续排布。
function front(box: Block, surface: AddSurface, x: number, z: number, angle: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const block: Block = (u, v, w, d, h, color, y = 0) =>
    box(x + u * c + v * s, z - u * s + v * c, w, d, h, color, y, angle)
  function pane(u: number, width: number, base: number, height: number, columns: number, rows = 1, v = .08) {
    surface('glass', x + u * c + v * s, z - u * s + v * c, width, height, base, angle, columns, rows)
  }
  function fins(u: number, w: number, y: number, h: number, count: number, color: string, paired = false) {
    pane(u, w, y, h, count)
    const pitch = w / count
    for (let i = 0; i <= count; i++) {
      const a = u - w / 2 + i * pitch
      block(a, .36, pitch * (paired ? .21 : .26), .9, h, color, y)
      if (paired && i < count) block(a + pitch * .65, .28, pitch * .105, .78, h, color, y)
    }
  }
  function doors(u: number, w: number, v: number, color = slate, h = 2.68) {
    block(u, v, w, .23, .18, color, h + .45)
    for (const side of [-1, 1]) {
      block(u + side * (w / 2 - .09), v, .18, .23, h, color, .45)
      block(u + side * .19, v + .12, .075, .105, .76, '#c1b59e', 1.26)
    }
    block(u, v, .12, .21, h, color, .45)
  }
  function entry(u: number, width: number, depth: number, ramps: number[] = []) {
    block(u, depth / 2, width, depth, .45, '#cec7b8')
    for (let i = 0; i < 3; i++) block(u, depth + .2 + .4 * i, width + i * .35, .4, .45 - i * .15, grey)
    // 实景中的缓坡与门平行，沿外侧设栏杆。沿用方块批次，用小于 5cm 的高差拟合坡面。
    for (const side of ramps) {
      for (let i = 0; i < 10; i++) {
        const a = u + side * (width / 2 + .7 * (i + .5))
        const h = .45 - .044 * i
        block(a, depth - 1.05, .7, 2.1, h, stone)
        block(a, depth, .71, .09, .1, grey, h + .84)
        if (i % 2) block(a, depth, .09, .09, .85, grey, h)
      }
    }
  }
  return { block, pane, fins, doors, entry }
}

function shell(box: Block, surface: AddSurface, wing: Wing, height: number, tone: string, base = 0) {
  const [x, z, w, d] = wing
  box(x, z, w, d, height - base, tone, base)
  surface('roof', x, z, w - .7, d - .7, height + .06, 0, w / 7, d / 7)
  for (const side of [-1, 1]) {
    box(x, z + side * (d / 2 - .19), w, .4, .44, tone, height)
    box(x + side * (w / 2 - .19), z, .4, d - .8, .44, tone, height)
  }
}

function diningHall(box: Block, surface: AddSurface, wing: Wing) {
  const [x, z, w, d] = wing
  const left = x - w / 2
  const back = z - d / 2
  // 北面转角底层退入，室外楼梯通向二楼，牌字跨北、西两面。
  shell(box, surface, wing, 12.8, sand, 5.25)
  box(x + 1.1, z + 5, w - 2.2, d - 10, 5.25, sand)
  box(592, -236.9, 32, 7, 5.25, sand)
  box(600.5, -242.2, 15, 4.6, 5.25, sand)
  const n = front(box, surface, x, back, north)
  n.pane(-1.4, 23, 6.15, 5.15, 7)
  n.fins(14.65, 6.4, 6.15, 5.15, 4, sand)
  n.pane(3.8, 16.8, .46, 4.79, 4, 1, -4)
  for (const u of [.1, 7.83]) n.doors(u, 5.2, -3.88)
  front(box, surface, x, back + 4, north).entry(3.8, 17.4, 4.45)
  n.block(4, -1.55, .73, .73, 4.8, grey, .45)
  n.block(12.55, -4.8, 2.85, 9.6, 5.25, grey)
  n.block(20.88, -4.8, 1.8, 9.6, 5.25, grey)
  for (let i = 0; i < 27; i++) n.block(17, -.35 * i, 5.95, .35, (i + 1) * 5.25 / 27, '#a4a49d')
  for (let i = 0; i < 13; i++) n.block(19.75, -.7 * i, .16, .7, 1.07, '#758288', (i + 1) * .38)
  const name = { title: '第三餐厅', color: lettering }
  surface(name, left + 1.98, back - .1, 1.89, 6.1, 5.96, north)
  surface(name, left - .1, back + 2.2, 1.89, 6.1, 5.96, west)
  const side = front(box, surface, left, z, west)
  side.fins(1.4, 51, 6.05, 5.48, 24, sand)
  side.pane(4.35, 59.6, .44, 4.74, 14, 1, -2.08)
  for (let i = -3; i <= 4; i++) side.block(i * 8, -.44, 1, 1.24, 5.25, sand)
  // 东侧高出的楼梯间与窄通高窗，屋顶东侧集中布置设备。
  box(606.8, -238.8, 9, 12, 16.1, sand)
  surface('roof', 606.8, -238.8, 8.14, 11.14, 16.16, 0, 1, 2)
  surface('glass', 606.8, -244.9, 1.62, 13.7, 1, north, 1, 3)
  surface('glass', 602.2, -237.7, 3.8, 13.75, .72, west, 1, 3)
  surface('glass', 611.4, -238, 6.6, 10.5, .8, east, 2, 2)
  surface('stone', x + w / 2 + .1, z + 5, 57, 11.6, .55, east, 7, 2)
  for (let i = 0; i < 7; i++) {
    box(601, -227 + i * 7.4, 4.2, 3, 1.3, '#a6adae', 12.8)
    box(601, -227 + i * 7.4, 3, 1.8, .14, '#788791', 14.1)
  }
}

function diningCourt(box: Block, surface: AddSurface, wing: Wing, index: number) {
  const [x, z, w, d] = wing
  if (index === 1) {
    shell(box, surface, [x, z + 1.25, w, d - 2.5, 2], 13.05, sand)
    const court = front(box, surface, x, z + d / 2, 0)
    court.fins(-3, 29, 4.47, 7.33, 12, sand)
    court.pane(-20.8, 3.6, .42, 11.4, 1, 2)
    court.pane(-3.2, 28.7, .4, 3.67, 8)
    court.entry(-3.2, 27, 2.1)
    surface('glass', x - w / 2 - .08, z, 17.6, 10.65, .67, west, 4, 2)
    box(607.7, -171, 8.9, 8.9, 3.4, sand, 13.05)
    for (let i = 0; i < 6; i++) box(579 + i * 3.6, -165, 2.4, 3, 1.3, '#a8b3b6', 13.05)
  } else if (index === 2) {
    // 西面超市玻璃门退到二层挑檐之后。南立面的高窗带与西侧窄窗组相接。
    shell(box, surface, wing, 10.15, sand, 4.48)
    const left = x - w / 2
    box(x + 1.5, z, w - 3, d, 4.48, sand)
    box(left + 1.5, z - 8.55, 3, 15.9, 4.48, sand)
    const shop = front(box, surface, left, z, west)
    shop.fins(0, 29.4, 5.85, 3.35, 9, sand, true)
    shop.pane(8, 16.7, .45, 4, 4, 1, -2.89)
    for (const u of [1.8, 5.8]) shop.doors(u, 3.38, -2.77)
    for (let i = 0; i < 5; i++) shop.block(i * 4 - .2, -2.53, .57, 1, 4.48, slate)
    front(box, surface, left + 3, z, west).entry(8, 17, 4.1, [-1])
    surface({ title: '超市', color: lettering }, left - .09, z + 8, 3.48, 1.24, 4.55, west)
    const south = front(box, surface, x, z + d / 2, 0)
    south.fins(-9.6, 9.6, 5.45, 3.87, 8, sand)
    south.pane(-18, 1.5, .5, 8.9, 1, 2)
    south.pane(6.85, 21.4, 5.44, 3.88, 6)
    south.fins(1, 33, .5, 3.75, 15, sand)
    surface('glass', x, z - d / 2 - .1, w - 14, 7.94, .6, north, 8, 2)
  } else {
    // 沿田径场一侧绕过天井的低翼。
    shell(box, surface, wing, 9.48, sand)
    surface('stone', x + w / 2 + .1, z, d - 5, 8.7, .5, east, 9, 2)
    surface('glass', x - w / 2 - .1, -140.2, 18.8, 8.8, .5, west, 4, 2)
    surface('glass', x, z + d / 2 + .1, w - 4, 8.13, .55, 0, 2, 2)
  }
}

function logistics(box: Block, surface: AddSurface, wing: Wing, index: number) {
  const [x, z, w, d] = wing
  const left = x - w / 2
  if (index === 1) {
    shell(box, surface, wing, 17.4, brick)
    const end = front(box, surface, left, z, west)
    end.pane(-1.68, 4.4, .46, 16.36, 1, 4)
    surface('screen', left - .08, z - 6.46, 4.85, 11.4, 5.14, west, 2, 3)
    surface({ title: '第一后勤服务楼', number: 32 }, left - .1, z + 4.45, 1.35, 10.44, 5.82, west)
    for (let i = 1; i < 4; i++) end.block(-1.68, .22, 4.4, .5, 1.5, '#c3c4b8', 4.1 * i - .12)
    end.entry(-2.72, 9.7, 2, [1])
    for (const a of [-6.9, -2.2]) {
      end.pane(a, 2.8, .45, 3.05, 1)
      end.block(a, 1, 3.3, 2.5, .32, grey, 3.6)
    }
    const south = front(box, surface, x, z + d / 2, 0)
    south.fins(-9.9, 50, .62, 3.53, 12, brick, true)
    surface('college', x, z + d / 2 + .09, w - 1.6, 12.43, 4.29, 0, 9, 3)
    south.pane(15.55, 5.8, .44, 6.74, 2, 2)
    south.block(15.55, 1.8, 7.1, 3.7, .27, '#91a6ae', 3.8)
    surface('college', x, z - d / 2 - .08, w - 3, 16.2, .53, north, 9, 4)
    surface('end', x + w / 2 + .08, z, 11, 15.8, .65, east, 3, 4)
    box(left + 1.05, -398.5, 2.08, 11, .95, brick, 4.15)
    box(left + 1.05, -403.48, 2.08, 1.04, 4.15, brick)
  } else if (index === 2) {
    // 面向院内的低檐玻璃厅，背后是与主楼衔接的高跨。
    shell(box, surface, wing, 5.7, brick)
    shell(box, surface, [x + 3, z - 3, w - 6, d - 6, 2], 11.45, brick, 5.7)
    surface('glass', left - .1, z + 2.5, 10.8, 4.45, .47, west, 3)
    surface('end', left - .1, z - 6, 5.7, 4.35, .53, west, 3)
    surface('ribbon', x + w / 2 + .1, z - 3, d - 7, 10.6, .5, east, 3, 3)
  } else {
    shell(box, surface, wing, 8.48, brick)
    surface('ribbon', x, z + d / 2 + .09, w - 4, 7.76, .45, 0, 12, 2)
    surface('college', x, z - d / 2 - .09, w - 4, 7.76, .45, north, 9, 2)
    surface('end', left - .1, z, 8, 7.76, .45, west, 3, 2)
  }
}

function hospital(box: Block, surface: AddSurface, wing: Wing) {
  const [x, z, w, d] = wing
  shell(box, surface, wing, 9.16, brick)
  const south = z + d / 2
  const wall = front(box, surface, x, south, 0)
  wall.block(0, .3, 55, .78, 4.42, stone)
  for (const side of [-1, 1]) {
    const lower = front(box, surface, x + side * 16.2, south + .69, 0)
    lower.fins(0, 21.4, .83, 2.98, 6, stone, true)
    wall.fins(side * 18.17, 28.2, 4.48, 3.13, 8, brick, true)
    wall.block(side * 4.35, 4.16, .81, 1, 4.66, stone, .44)
    surface('end', x + side * (w / 2 + .08), z, 15, 7.95, .5, side * east, 5, 2)
    box(x + side * 19, z - 7.9, 6.5, 6.5, 2.55, brick, 9.16)
  }
  // 南面两侧对称坡道。门厅在浅色矩形雨棚内，中央为三级踏步。
  wall.pane(0, 7, .45, 3.85, 2, 1, .78)
  wall.doors(0, 3.24, .9, '#3d4b51', 2.48)
  wall.pane(0, 6.75, 4.56, 3.1, 2)
  wall.block(0, 2.33, 9.52, 4.66, .95, stone, 4.85)
  wall.block(0, 4.71, .67, .15, .66, lettering, 5)
  wall.block(0, 4.8, .49, .08, .14, '#faf6ed', 5.26)
  wall.block(0, 4.8, .14, .08, .49, '#faf6ed', 5.09)
  wall.entry(0, 11, 4.96, [-1, 1])
  surface('ribbon', x, z - d / 2 - .08, w - 3, 8.07, .52, north, 12, 2)
  box(x, south + .9, 1.77, .1, .69, '#a94c3e', 3.17)
  surface({ title: '入口' }, x, south + 1, 1.31, .52, 3.26, 0)
}

function international(box: Block, surface: AddSurface, wing: Wing, index: number) {
  const [x, z, w, d] = wing
  const h = 19.8 + .1 * index
  if (index !== 1) {
    shell(box, surface, wing, h, brick)
    // 南院两侧深灰窗裙连为水平带，顶层收成窄窗。
    const side = index === 0 ? 1 : -1
    const length = z + d / 2 - 668.5
    const inner = front(box, surface, x + side * w / 2, 668.5 + length / 2, side * east)
    inner.block(0, .11, length - .4, .4, 10.08, slate, 4.19)
    inner.block(0, .95, length, 1.93, .51, slate, 3.56)
    inner.pane(0, length - 1.4, 4.73, 5.2, 7, 1, .38)
    inner.pane(0, length - 1.4, 11.38, 2.53, 7, 1, .38)
    inner.block(0, .3, length - .2, .41, .71, brick, 10.13)
    inner.fins(0, length - 1.2, 14.47, 4.42, 12, brick)
    inner.pane(0, length - 1.4, .48, 3, 7)
    for (let i = -3; i <= 3; i++) inner.block(i * length / 7, .41, .59, .41, 5.6, slate, 4.45)
    surface('ribbon', x - side * (w / 2 + .09), z, d - 3, h - 1, .43, -side * east, 10, 4)
    for (const sign of [-1, 1]) {
      surface('fin', x, z + sign * (d / 2 + .09), w - 3, h - 1, .43, sign > 0 ? 0 : north, 5, 4)
    }
    return
  }

  // 内院正对的三跨通高门廊。上方为方格玻璃，两旁各四行横向窄窗。
  const mid = 637.75
  const south = z + d / 2
  const wall = front(box, surface, mid, south, 0)
  shell(box, surface, [mid, z, 53.5, d, 5], h, brick)
  surface('ribbon', mid, z - d / 2 - .09, 51.5, h - 1, .46, north, 11, 4)
  wall.pane(0, 26, .45, 10.83, 8, 2)
  wall.doors(0, 8.45, .33, brick, 3.35)
  wall.block(0, .32, 8.45, .66, .57, brick, 3.8)
  wall.block(0, 2.02, 28, 4.05, .76, brick, 11.18)
  wall.block(0, 1.83, 25.6, 3.66, 8.4, brick, 11.94)
  wall.pane(0, 8.15, 12.73, 6.89, 2, 2, 3.75)
  wall.entry(0, 28.6, 4.35)
  for (const side of [-1, 1]) {
    for (const u of [4.47, 13.48]) wall.block(u * side, 3.51, .97, 1.07, 10.87, brick, .45)
    wall.block(side * 9.09, .46, 1.85, .97, 10.83, brick, .45)
    wall.pane(side * 8.45, 7.06, 17.02, 2.6, 2, 1, 3.75)
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) wall.block(side * (5.6 + i * 1.9), 3.7, 1.51, .14, .46, slate, 12.86 + j * .99)
    }
    wall.fins(side * 20.16, 11.56, .61, 18.07, 4, brick)
    for (const y of [5.18, 10.74, 14.72]) wall.block(side * 20.16, .23, 11.84, .48, .81, brick, y)
  }
}

export function serviceWing(box: Block, surface: AddSurface, id: string, wing: Wing, index: number): boolean {
  if (westernDining(box, surface, id, wing, index)) return true
  if (id === 'dining-3') {
    if (index === 0) diningHall(box, surface, wing)
    else diningCourt(box, surface, wing, index)
  } else if (id === 'logistics') logistics(box, surface, wing, index)
  else if (id === 'hospital' && index === 0) hospital(box, surface, wing)
  else if (id === 'international' && index < 3) international(box, surface, wing, index)
  else return false
  return true
}
