import type { Block } from './buildings'
import { mottoStoneX, nameStoneZ } from './footprints'

const brick = '#ae5842'
const groove = '#773e31'
const glass = '#496778'
const metal = '#344955'
const cap = '#d9d4c9'
const granite = '#e0cbbb'

/** 红砖墙体三道水平凹缝，上缘压顶及内收屋面。 */
function brickwork(box: Block, x: number, w: number, d: number, height: number, y = 0) {
  box(x, 0, w, d, height, brick, y)
  for (let i = -1; i <= 1; i++) {
    box(x, 0, w + .04, d + .04, .1, groove, y + height * .54 + i * .27)
  }
  box(x, 0, w + .07, d + .07, .11, '#ce9378', y + height)
  box(x, 0, w - .52, d - .52, .06, cap, y + height + .11)
}

function booth(box: Block, x: number, width: number, depth: number, h: number) {
  box(x, 0, width, depth, h, glass)
  box(x, 0, width + .15, depth + .15, .16, metal, h * .63)
  const bays = Math.round(width / 1.15)
  for (let i = 0; i <= bays; i++) {
    box(x + (i / bays - .5) * width, 0, .12, depth + .18, h, metal)
  }
  for (const side of [-1, 0, 1]) box(x, side * depth * .28, width + .14, .13, h, metal)
}

function fence(box: Block, x: number, width: number) {
  for (const y of [.25, 1.3]) box(x, 0, width, .15, .1, '#c0c9cb', y)
  const bars = Math.round(width / .5)
  for (let i = 0; i <= bars; i++) box(x + width * (i / bars - .5), 0, .09, .12, 1.42, '#90a0a6')
}

function plazaLamp(box: Block, x: number, z: number) {
  const gold = '#c89442'
  box(x, z, .74, .74, 1.02, gold)
  box(x, z, .25, .25, 8.35, '#f7f2e6', 1)
  box(x, z, .49, .49, 1.45, gold, 8.75)
  box(x, z, .54, .54, .67, '#ffeabd', 10.19)
  for (const turn of [0, 1]) {
    box(x, z, turn ? .18 : 2.31, turn ? 2.31 : .18, .17, gold, 9.24)
    for (const sign of [-1, 1]) {
      box(x + (turn ? 0 : sign), z + (turn ? sign : 0), .5, .5, .59, '#ffeabd', 9.41)
    }
  }
}

function southEntrance(box: Block) {
  // 中门的两片悬挑檐口相向而立，中央是一段可伸缩的矮栅栏。
  fence(box, 0, 16.5)
  for (const side of [-1, 1]) {
    const wall: Block = (x, z, w, d, h, color, y) => box(side * x, z, w, d, h, color, y)
    brickwork(wall, 9.25, 2.1, 3.8, 2.5)
    fence(wall, 11.95, 3.4)
    wall(17.3, 0, 10.6, 7.5, .18, cap)
    booth(wall, 16, 4.8, 5.2, 3)
    brickwork(wall, 21.37, 6, 7.6, 3)
    brickwork(wall, 17.05, 10, 7.3, 2.35, 3)

    // 两边各有三段竖向凹槽墙，接独立的人行侧门。
    for (let i = 0; i < 3; i++) {
      const x = 26 + 5.8 * i
      wall(x, 0, 3.6, 1, 2.23, brick)
      wall(x, 0, 3.6, 1.2, .16, '#c4886b', 2.23)
      for (let j = -2; j <= 2; j++) wall(x + .59 * j, 0, .12, 1.05, 1.75, groove, .45)
      brickwork(wall, x + 3, 2.5, 3, 2.88)
    }
    fence(wall, 44, 4.4)
    booth(wall, 48, 3.6, 3.7, 2.76)
    brickwork(wall, 50.75, 1.9, 4.8, 2.8)
    brickwork(wall, 48.45, 5.6, 4.75, .92, 2.76)

    wall(28.7, 21, 9, 18.6, .12, cap)
    wall(28.7, 21, 8.55, 18.15, .1, '#91af66', .12)
    for (const z of [16, 26]) wall(28.7, z, .39, .39, 3.8, '#79604a', .22)
    for (const z of [-42, -62]) plazaLamp(wall, 25.4, z)
  }
  box(0, nameStoneZ, 19, 8, .12, cap)
  box(0, nameStoneZ, 18.5, 7.5, .11, '#97b465', .12)
  box(0, nameStoneZ, 10.4, 1.42, .14, '#c0ada0', .23)
  box(0, nameStoneZ, 10, 1, 1.5, granite, .37)
}

function sideEntrance(box: Block, east: boolean) {
  // 两门都在车道南侧设门房。局部 x 朝南，z 指向校外。
  box(-8, 0, 2.3, 2.8, 2.71, brick)
  box(-8, 0, 2.51, 3, .2, cap, 2.71)
  for (const x of [-6.4, -2.3, 2]) {
    box(x, 0, .5, 1, 1.4, metal)
    box(x, 0, .13, 9, .15, '#e9ebdf', .91)
    for (let i = -4; i <= 4; i++) box(x, i * 1.1, .09, .09, .96, '#939fa5')
  }
  if (!east) {
    // 西门横向金属百叶横跨玻璃值班室，左侧留人行口。
    box(3.3, 0, 1, 4.4, 5.18, brick)
    booth(box, 8.7, 5.1, 4, 4.69)
    box(8.15, 0, 11.25, 4.64, .7, brick, 4.65)
    for (let i = 0; i < 12; i++) box(8.7, 0, 5.85, 4.42, .113, '#adb9c2', .41 + .34 * i)
    box(13.3, 0, 4.15, 4.9, 6.2, brick)
    for (const x of [12.6, 13.75]) box(x, 0, .15, 5.05, 6.16, groove)
    return
  }

  // 东门灰色门卫室两端的红砖门架一高一低，高框内部有并列的浅灰竖肋。
  box(13.9, 0, 22.8, 5.5, .15, cap)
  box(12.7, 0, 9.9, 4, 3.2, '#9b9a90')
  box(12.7, 0, 10.4, 4.42, .42, '#bebbb1', 3.2)
  booth(box, 9, 4, 4.17, 3.17)
  for (const [start, width, height] of [[3.3, 7.8, 9.2], [14.6, 10.3, 5.2]]) {
    box(start + .58, 0, 1.16, 4.6, height - 1.19, brick)
    box(start + width - 1.2, 0, 2.4, 4.65, height - 1.19, brick)
    box(start + width * .5 - .2, 0, width + .6, 4.8, 1.19, brick, height - 1.19)
    for (const x of [start + width - .68, start + width - 1.4]) box(x, 0, .12, 4.91, height - .04, groove)
  }
  for (let i = 0; i < 3; i++) box(7.2 + .52 * i, 0, .33, 4.36, 7.99, '#b8afa1')
  for (const s of [-1, 1]) plazaLamp(box, s * 16.5, -27.5)
  box(0, mottoStoneX, 5.92, 1.52, .24, '#a9a9a1')
  for (const s of [-1, 1]) {
    box(0, mottoStoneX + s * 1.22, 6.5, .95, .52, '#598447')
    box(s * 3.63, mottoStoneX, 1.14, 2.74, .76, '#4f794b')
  }
}

export function gate(box: Block, id: 'south' | 'east' | 'west', x: number, z: number) {
  if (id === 'south') {
    southEntrance((u, v, w, d, h, color, y) => box(x + u, z + v, w, d, h, color, y))
  } else {
    const sign = id === 'east' ? 1 : -1
    sideEntrance((u, v, w, d, h, color, y) => box(x + sign * v, z + u, d, w, h, color, y), id === 'east')
  }
}
