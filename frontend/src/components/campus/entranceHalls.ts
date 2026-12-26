import type { Block } from './buildings'
import { buildingsByPlace } from './footprints'

const brick = '#b55f47'
const reveal = '#8b4436'
const glass = '#486475'
const frame = '#304453'
const paving = '#e3dfd5'
const roof = '#d6d3ce'
const trim = '#bcb5a9'

// 从广场上至二层的三跑宽台阶。两道休息平台下设立柱，梯段下方架空。
function steps(box: Block) {
  box(42.5, 0, 9, 25, 5.1, reveal)
  box(42.5, 0, 9, 25.2, .3, paving, 5.1)
  for (const side of [-1, 1]) box(43.4, side * 12.3, 7.2, .16, 1.1, '#92a7aa', 5.4)
  let edge = 65
  for (let i = 0; i < 36; i++) {
    const landing = i === 11 || i === 23
    const tread = landing ? 2.2 : .4
    const y = (i + 1) * .15
    const base = Math.max(0, y - .84)
    const x = edge - tread / 2
    box(x, 0, tread, 24, y - base, i % 2 ? paving : '#d3cfc6', base)
    for (const side of [-1, 1]) {
      box(x, side * 12.3, tread, .6, y - base + .35, '#c5c4bb', base)
      if (landing) box(x, side * 11, .8, .8, base, trim)
      if (i % 2 === 1) box(x + .2, side * 12.3, tread + .4, .16, .9, '#92a7aa', y + .2)
    }
    edge -= tread
  }
}

function portal(box: Block) {
  box(34.5, 0, 7, 24, 21.5, reveal)
  box(38, 0, .4, 35.6, 18.5, glass)
  for (let i = -8; i <= 8; i++) box(38.24, i * 2.1, .18, .13, 18.5, frame)
  for (let i = 1; i < 8; i++) box(38.22, 0, .18, 35.5, .15, frame, i * 2.3)
  box(39, 0, 1.8, 22.8, 10.5, brick, 5.4)
  box(39.96, 0, .25, 10.8, 4.1, glass, 5.4)
  for (let i = -5; i <= 5; i++) {
    box(40.1, i * 1.04, .18, .12, 4.05, frame, 5.4)
    box(39.94, i * 1.04, .18, .46, 2.9, frame, 11.1)
  }
  box(40.09, 0, .18, 10.7, .2, frame, 8.4)
  for (const side of [-1, 1]) {
    box(39.96, side * 8.1, .25, 2.7, 8.6, glass, 5.4)
    box(40.1, side * 8.1, .18, .15, 8.55, frame, 5.4)
    for (const z of [13.5, 14.95]) box(45.9, side * z, 2.2, .83, 18.5, brick)
    box(41.5, side * 20.25, 7, 4.5, 18.5, brick)
    box(44.8, side * 20.25, .7, .52, 4, frame, .4)
    box(47, side * 26, .18, .48, 4, frame, .4)
  }
  box(42.5, 0, 9, 45, 3, brick, 18.5)
  box(41.8, 0, 7.6, 44, .7, trim, 17.8)
  for (let i = -12; i <= 12; i++) box(42, i * 1.7, 7.6, .66, .93, paving, 17.57)
  steps(box)
}

// 南北长立面都有成对的红砖柱和檐下窄缝。西楼柱后是连续办公窗，东楼为会场外墙。
function colonnade(box: Block, service: boolean) {
  box(-27.5, 19.5, 7, 15, 21.5, brick)
  box(5.5, 17.5, 59, 11, 21.5, brick)
  box(36.5, 17.25, 3, 10.5, 21.5, brick)
  box(41, 24.75, 12, 4.5, 21.5, brick)
  box(5.5, 25, 59, 4, 3, brick, 18.5)
  box(5.5, 25, 59, 4, .37, paving)
  box(5.5, 23.04, 56, .25, service ? 17.7 : 12.2, glass, .4)
  for (let i = 0; i < (service ? 4 : 3); i++) {
    box(5.5, 23.21, 56.2, .38, service ? 1.52 : .84, service ? trim : brick, .4 + i * 4.44)
  }
  for (let i = -3; i <= 3; i++) {
    const x = 5.5 + i * 7.4
    box(x, 23.22, 2.7, .58, 17.95, reveal, .4)
    box(x + 3.7, 23.22, .2, .25, service ? 17.8 : 12.1, frame, .4)
    for (const dx of [-.78, .78]) {
      box(x + dx, 25.6, 1.16, 2.8, 14.48, brick, .37)
      box(x + dx, 25.6, 1, 2.3, 3.65, trim, 14.85)
    }
  }
  box(5.5, 24.8, 56.6, 3.8, .88, reveal, 17.65)
  for (let i = -14; i <= 14; i++) box(5.5 + i * 1.88, 27, .5, .2, 1.87, frame, 19.48)
  for (let i = -4; i <= 4; i++) box(-35.5 + i * 1.92, 27, .5, .2, 1.87, frame, 19.48)
  for (const x of [-41.8, -35.5, -29.2]) {
    box(x, 27, 3.76, .2, 7.48, glass, 10.1)
    box(x, 27.14, .32, .28, 7.41, brick, 10.14)
    box(x, 27.11, 3.8, .31, .8, brick, 13.32)
    box(x, 27, 4.5, .21, 6.9, frame, .52)
    box(x, 27.14, .18, .24, 6.82, trim, .56)
  }
  for (const y of [5.8, 10.1]) box(40, 27, 1.1, .21, 3.7, glass, y)
}

// 6 号楼环绕露天庭院，屋面东端的门厅有一条蓝玻璃天窗。
function courtyard(box: Block) {
  box(0, 0, 62, 24, .28, paving)
  box(5.5, 0, 44, 21, .34, '#99b47a')
  box(-24, 0, 14, 24, 6.7, brick)
  box(-24, 0, 13.5, 23.5, .24, roof, 6.7)
  for (let i = -4; i <= 4; i++) box(-17, i * 2, .25, .95, 4.1, glass, 1.4)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      box(0, 12 * sign, 60, .23, 2.8, glass, 1.12 + 4.15 * i)
      box(31 * sign, 0, .23, 22, 2.8, glass, 1.12 + 4.15 * i)
    }
    for (let i = -7; i <= 7; i++) box(i * 4, sign * 11.9, .93, .58, 21.5, brick)
    for (let i = -2; i <= 2; i++) box(sign * 30.9, i * 4.4, .58, .93, 21.37, brick)
    box(0, 19.5 * sign, 93.5, 14.5, .2, roof, 21.5)
    box(39 * sign, 0, 15.5, 24.5, .2, roof, 21.5)
    box(0, 19.5 * sign, 92, .14, .1, trim, 21.7)
    for (let i = -7; i <= 7; i++) box(i * 6, sign * 19.5, .14, 14.5, .1, trim, 21.7)
    box(40, 18.9 * sign, 8, 6.4, 2.6, brick, 21.6)
    box(40, 18.9 * sign, 7.4, 5.8, .2, roof, 24.2)
    for (const x of [-26, -11, 16]) {
      box(x, 16.5 * sign, 3.8, 2, 1.2, '#b5aca1', 21.7)
      box(x + 1.8, 17.2 * sign, 1, 3.2, 1.49, trim, 21.7)
    }
  }
  box(28, 0, 8, 14, 7.4, brick, 14.3)
  box(28, 0, 7.4, 13.4, .2, roof, 21.7)
  box(40, 0, 5.9, 29.4, .42, frame, 21.7)
  box(40, 0, 5.55, 29, .2, '#668f9e', 22.12)
  for (let i = -7; i <= 7; i++) box(40, i * 1.87, 5.7, .16, .15, frame, 22.3)
  box(40, 0, .16, 29, .15, frame, 22.3)
}

// 5 号楼中部是凸起的长跨会场屋面，风管分别通往两侧设备带。
function auditorium(box: Block) {
  box(0, 0, 62, 24, 21.5, brick)
  box(0, 0, 93.5, 53.5, .2, roof, 21.5)
  box(-4.5, 0, 76, 32, 2.36, brick, 21.7)
  box(-33, 0, 18.2, 31, .2, '#e0d5c2', 24.06)
  box(-13.5, 0, 20.8, 31, .2, '#e1e3e3', 24.06)
  box(15, 0, 36.2, 31, .2, '#c7cbca', 24.06)
  for (let i = -9; i <= 9; i++) box(4.6, i * 1.58, 56.8, .2, .14, '#d4dada', 24.26)
  for (const sign of [-1, 1]) {
    box(-35, 21 * sign, 7.6, 5, 2.3, brick, 21.7)
    box(-35, 21 * sign, 7, 4.4, .2, roof, 24)
    for (const x of [-15, -10, 1, 20]) {
      box(x, 19 * sign, 1.3, 6.2, .88, '#a4b0b5', 21.71)
      box(x - 1, 22 * sign, 3.5, 1.7, 1.24, '#abb7bd', 21.7)
      box(x - 2.5, 22 * sign, 1.52, 2.3, 1.58, reveal, 21.7)
    }
  }
}

/** 两楼的台阶相向。局部 +x 朝向中轴，+z 朝南，外轮廓与总图匹配。 */
export function entranceHalls(box: Block) {
  for (const id of ['service', 'conference']) {
    const { wings } = buildingsByPlace[id]
    const left = Math.min(...wings.map(([x, , w]) => x - w / 2))
    const right = Math.max(...wings.map(([x, , w]) => x + w / 2))
    const north = Math.min(...wings.map(([, z, , d]) => z - d / 2))
    const south = Math.max(...wings.map(([, z, , d]) => z + d / 2))
    const service = id === 'service'
    const sx = (right - left) / 94
    const sz = (south - north) / 54
    const local: Block = (x, z, w, d, h, color, base) =>
      box((right + left) / 2 + (service ? x : -x) * sx, (south + north) / 2 + z * sz, w * sx, d * sz, h, color, base)
    local(0, 0, 95, 55, .22, '#c6bdb0')
    local(-39, 0, 16, 54, 21.5, brick)
    for (let i = 0; i < 4; i++) local(-47, 0, .25, 47, 2.9, glass, 1.4 + 4.35 * i)
    for (let i = -5; i <= 5; i++) local(-47, i * 4, .6, 1.35, 17.75, brick)
    portal(local)
    for (const sign of [-1, 1]) {
      colonnade((x, z, w, d, h, color, y) => local(x, z * sign, w, d, h, color, y), service)
      local(0, sign * 26.85, 94, .3, 1, brick, 21.5)
      local(46.85 * sign, 0, .3, 53.4, 1, brick, 21.5)
    }
    if (service) courtyard(local)
    else auditorium(local)
  }
}
