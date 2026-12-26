import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial } from 'three'
import type { Block } from './buildings'
import type { AddSurface } from './facades'
import { buildingsByPlace, type Wing } from './footprints'

const white = '#ece7d9'
const brick = '#be7457'
const grey = '#aaa9a2'
const ledge = 4.35
const eaves = 16.8

/** 西操场东侧主馆的浅色四坡屋面。沿南北方向留一小段屋脊。 */
export function sportsHallRoof() {
  const [x, z, width, depth] = buildingsByPlace.gym.wings[0]
  const a = width / 2 + .74
  const b = depth / 2 + .74
  const corners = [[-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], [0, 2.2, b - a], [0, 2.2, a - b]]
  const triangles = [0, 1, 4, 1, 2, 5, 1, 5, 4, 2, 3, 5, 3, 0, 4, 3, 4, 5]
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(triangles.flatMap(i => corners[i]), 3))
  geometry.computeVertexNormals()
  const roof = new Mesh(geometry, new MeshLambertMaterial({ color: '#efeee9' }))
  roof.position.set(x, eaves, z)
  roof.receiveShadow = roof.castShadow = true
  return roof
}

/** 南馆高、北馆低。浅色檐板下是大跨度红色遮阳格栅，底部的玻璃墙缩进一圈。 */
export function sportsHall(box: Block, surface: AddSurface, [x, z, w, d]: Wing, index: number) {
  if (index === 2) {
    box(x, z, w, d, 9.14, grey)
    surface('roof', x, z, w, d, 9.22, 0, 6, 2)
    for (const side of [-1, 1]) {
      surface('stone', x + side * (w / 2 + .08), z, d - 1, 8.45, .44, side * Math.PI / 2, 2, 2)
      box(x + side * (w / 2 - .2), z, .43, d, .64, '#d0ccc0', 9.14)
    }
    // 连接两馆的灰色矮楼上方留出设备庭院。
    box(x + 1, z - 1, 11, 12, .23, '#5c6566', 9.18)
    for (const side of [-1, 1]) {
      box(x + 1 + side * 5.5, z - 1, .44, 12.4, .78, grey, 9.16)
      box(x + 1, z - 1 + side * 6, 11, .48, .78, grey, 9.16)
      box(x - 11.6 + side * 3.5, z + 3, 2.9, 8, 1.57, '#d4d4cd', 9.18)
    }
    return
  }
  const main = index === 0
  const top = main ? eaves : 11.35
  const height = top - ledge - .96
  box(x, z, w - 1.8, d - 1.8, ledge, '#525e62')
  box(x, z, w - 1.2, d - 1.2, top - ledge - .55, '#69514b', ledge)
  box(x, z, w + .34, d + .34, .54, white, ledge)
  box(x, z, w + 1.5, d + 1.5, .72, white, top - .72)
  for (let wall = 0; wall < 4; wall++) {
    const angle = wall * Math.PI / 2
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const length = wall % 2 ? d : w
    const edge = (wall % 2 ? w : d) / 2
    const place: Block = (u, v, width, depth, h, color, base = 0) =>
      box(x + u * c + (edge + v) * s, z - u * s + (edge + v) * c, width, depth, h, color, base, angle)
    surface('glass', x + (edge - .83) * s, z + (edge - .83) * c, length - 1.7, ledge - .45, .44,
      angle, Math.round(length / 4))
    surface('glass', x + (edge - .54) * s, z + (edge - .54) * c, length - 1.24, height,
      ledge + .48, angle, Math.round(length / 3), main ? 3 : 2)
    const patterned = main && (wall === 0 || wall === 3)
    if (patterned) {
      surface('weave', x + (edge - .45) * s, z + (edge - .45) * c, length - 1.32, height * .67,
        ledge + .46 + height * .165, angle, Math.round(length / 2.9), 5)
    }
    const run = main ? (wall === 0 ? 0 : wall === 2 ? 15 : length - 26) : length - 5
    const count = Math.round(run / (main ? 1.52 : 1.21))
    for (let i = 0; count > 0 && i <= count; i++) {
      place((i / count - .5) * run, -.07, .48, 1.2, height, brick, ledge + .44)
    }
    for (const side of [-1, 1]) {
      const end = main && (wall === 0 || wall === 3 && side === 1)
      place(side * (length / 2 - .82), -.35, 1.74, 1.59, height, end ? brick : white, ledge + .44)
    }
    for (let u = 3; u < length - 1; u += 7.2) place(u - length / 2, -.75, .58, .72, ledge, grey)
  }
  if (main) {
    // 西南角通高陶板墙，南侧门斗，西北角是通透的金属百叶。
    for (const side of [-1, 1]) {
      box(x + side * (w / 2 - 2.7), z + d / 2 - 3.1, 6.38, 7.36, top - .52, brick)
      surface('terracotta', x + side * (w / 2 + .57), z + d / 2 - 3.1, 7.35, top - .58, .05,
        side * Math.PI / 2, 5, 16)
      surface('terracotta', x + side * (w / 2 - 2.7), z + d / 2 + .66, 6.4, top - .58, .05, 0, 4, 16)
      const edge = x + side * w / 2
      for (let i = 0; i <= 7; i++) box(edge, z - 30 + i * .91, .85, .26, height, white, ledge + .5)
      for (let j = 0; j < 20; j++) box(edge + side * .46, z - 26.81, .34, 6.65, .15, '#a8aca7', ledge + .8 + j * .54)
    }
    box(x, z + d / 2 + 2.35, 39.6, 7.2, .33, white)
    box(x, z + d / 2 + 1.36, 16.2, 5.3, 4.42, '#cdc6b4')
    box(x, z + d / 2 + 1.58, 16.48, 6.04, .3, white, 4.56)
    surface('glass', x, z + d / 2 + 4.08, 12.8, 3.69, .4, 0, 4)
    for (const u of [-4, -2, 0, 2, 4]) box(x + u, z + d / 2 + 4.19, .11, .15, 3, grey, .39)
  } else {
    surface('roof', x, z, w, d, top + .04, 0, 7, 3)
    for (let i = -7; i <= 7; i++) {
      box(x + i * 2.69, z - 5, 2.36, 4.6, .65, '#a8aaa5', top)
      box(x + i * 2.69, z - 5, 1.94, 4.2, .08, '#737f84', top + .65)
    }
  }
}
