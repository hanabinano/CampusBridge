import type { Block } from './buildings'

const clay = '#ac5642'
const terraCotta = '#bf7459'
const darkClay = '#853d30'
const glass = '#496577'
const mullion = '#2c424d'
const roof = '#d8d8d6'
const paving = '#e5ded2'

function inward(box: Block): Block {
  return (u, v, w, d, h, color, base) => box(-v, u, d, w, h, color, base)
}

// 立面在局部坐标里朝 +z，沿 x 展开。相邻窗格共用玻璃面和通长的水平遮阳条。
function ribbon(box: Block, x: number, z: number, width: number, base: number, floors: number, pitch = 4.8) {
  const bays = Math.round(width / 2.8)
  const height = floors * pitch
  box(x, z, width, .32, height, glass, base)
  for (let i = 1; i < bays; i++) {
    box(x + width * (i / bays - .5), z + .18, .15, .16, height - .15, mullion, base + .07)
  }
  for (let floor = 0; floor < floors; floor++) {
    const y = base + floor * pitch
    box(x, z + .15, width - .12, .14, pitch * .28, '#698897', y + pitch * .51)
    box(x, z + .25, width + .12, .65, .48, terraCotta, y)
    box(x, z + .2, width - .16, .4, .16, '#ad7961', y + pitch * .48)
    box(x, z + .25, width + .12, .65, .41, clay, y + pitch - .87)
  }
}

// 陶板竖墙斜置，窗位退进。旋转后从两个方向看到的开窗面积不同。
function fins(box: Block, x: number, z: number, count: number, base: number, height: number) {
  box(x, z, count * 2.7, .35, height, '#3a4f5e', base)
  box(x, z + .18, count * 2.7 - .12, .15, .23, mullion, base + height / 2)
  for (let i = 0; i < count; i++) {
    box(x + (i - (count - 1) / 2) * 2.7 + .3, z + .57, 1.72, 1.1, height, clay, base, -.28)
  }
}

function tiledRoof(box: Block, x: number, z: number, width: number, depth: number, y: number) {
  box(x, z, width, depth, .22, roof, y)
  for (let dx = 6; dx < width - 1; dx += 6) {
    box(x + dx - width / 2, z, .18, depth, .08, '#bbb9b5', y + .21)
  }
  for (let dz = 6; dz < depth - 1; dz += 6) {
    box(x, z + dz - depth / 2, width, .18, .08, '#bbb9b5', y + .21)
  }
}

function entrance(box: Block) {
  // 南立面的通高玻璃门厅夹在两片悬挑书库之间，二层主入口接两跑大台阶。
  box(0, 30.3, 60, 31.8, 33.6, clay)
  box(0, 46.2, 38, .6, 28, '#5b8399', 4.8)
  for (let x = -18; x <= 18; x += 2) box(x, 46.55, .16, .2, 27.9, mullion, 4.85)
  for (let floor = 1; floor <= 5; floor++) {
    box(0, 46.54, 37.8, .18, .65, '#425d71', 4.85 + 4.8 * floor)
  }
  box(0, 50.1, 36, 8.4, 4.5, darkClay)
  box(0, 50.45, 36.2, 8.9, .35, paving, 4.5)
  for (const x of [-8, 8]) {
    box(x, 46.88, 4.6, 1.9, 3.65, mullion, 4.85)
    box(x, 47.87, 4.1, .14, 3.25, '#8eabb2', 4.85)
    for (let i = -1; i <= 1; i++) box(x + i, 47.97, .12, .15, 3.25, mullion, 4.85)
    box(x, 48, 5.1, 2.9, .22, '#414e58', 8.4)
  }
  for (const x of [-17.8, 17.8]) {
    box(x, 50.55, .76, 8.7, .38, '#f4ede2', 4.85)
    box(x, 50.55, .12, 8.7, .12, '#b8bdb9', 5.88)
    for (let i = 0; i <= 4; i++) box(x, 46.5 + 2.05 * i, .1, .1, .67, '#abb0b1', 5.23)
  }
  for (let i = 0; i < 32; i++) {
    const z = 69 - i * .4 - (i === 15 ? .75 : i > 15 ? 1.5 : 0)
    const y = (i + 1) * 4.85 / 32
    const depth = i === 15 ? 1.94 : .44
    box(0, z, 34.84, depth, y, i % 2 ? paving : '#d8d3ca')
    for (const x of [-17.8, 17.8]) box(x, z, .76, depth, y + .38, '#f4ede2')
  }
}

function frontWing(box: Block, end: Block) {
  // 南楼下部两段竖窗之间为凹进的玻璃门廊。中间三层伸至台阶上方。
  box(55, 37, 50, 23, 10.4, clay)
  box(33, 49.3, 27, 4.7, 9.98, clay)
  box(72, 50.6, 16, 5.2, 9.98, clay)
  fins(box, 33.1, 51.64, 9, .38, 9.55)
  fins(box, 73.7, 53.2, 4, .38, 9.55)
  ribbon(box, 55.2, 48.55, 17.5, .35, 2)
  box(45.35, 39.75, 66.7, 28.5, 16.4, clay, 9.9)
  box(79.35, 53.45, 1.3, 1.1, 23.7, clay, 9.9)
  ribbon(box, 45.8, 54, 67.3, 11.45, 3)
  ribbon(inward(box), 50.2, -12, 7.45, 11.45, 3)
  box(42, 37.4, 24, 24, 7.5, clay, 26.2)
  box(44.35, 50.5, 19.3, 2.4, 7.45, '#914531', 26.2)
  fins(box, 57, 51.86, 16, 26.3, 7.1)
  box(31.7, 49.35, 7.5, 6.5, 7.4, darkClay, 26.2)
  box(32, 52.65, 2.8, .25, 7.1, glass, 26.3)
  box(25.1, 49.75, 6.8, 8.3, 7.4, clay, 26.2)
  box(20.6, 49.6, .84, 9.6, 7.4, clay, 26.2, .41)

  // 东西端的竖窗夹在上下两段横窗之间，横额跨过露台连续至北楼。
  box(77.6, 29.4, 4.5, 48.9, 9.95, clay)
  ribbon(end, 26, 79.93, 55, .37, 2)
  box(62.57, 20.85, 16.86, 10.1, 14.6, darkClay, 9.95)
  ribbon(end, 20.7, 71, 9.7, 10.3, 3)
  fins(end, 39.65, 78.85, 10, 10, 14.45)
  box(75.7, 11.6, 8.6, 84.4, 1.42, clay, 24.35)
  box(66.9, 33.75, 26.2, 35.9, 8.1, clay, 25.7)
  ribbon(end, 34.9, 80, 36.4, 25.9, 2, 3.82)
  box(80.7, 33.6, 1.8, 5.8, .28, darkClay, 4.18)
  box(80.7, 33.6, 2.8, 5.6, .37, paving)
  box(80.45, 33.6, .34, 4.7, 3.8, '#93aab2', .37)
  for (const dz of [-2, 0, 2]) box(80.68, 33.6 + dz, .2, .2, 3.8, mullion, .37)
  // 34.4 米檐口上还有一圈低女儿墙，南侧屋面随庭院轮廓向内折转。
  box(55, 39.6, 50, 28.8, 1.5, clay, 33.55)
  box(67, 20.5, 26, 9.6, 1.5, clay, 33.55)
  tiledRoof(box, 54.8, 39.6, 49.3, 27.8, 34.93)
  tiledRoof(box, 67, 20.8, 24.9, 9.55, 34.93)
  // 南楼两端的楼梯间及设备平台。
  box(47.5, 23, 25.6, 9, 19, clay, 20)
  box(47.5, 23, 24.8, 8.2, .3, roof, 39)
  box(58.6, 19.7, 9.5, 14.5, 13.55, darkClay, 25.7)
  box(58.6, 19.7, 8.8, 13.8, .22, '#b8afa6', 39.25)
  for (let i = 0; i < 3; i++) {
    box(37.6 + i * 5.3, 27.56, 1.1, .24, 2.7, glass, 35.64)
    box(58 + i * 1.6, 16, 1, 4.8, 1.15, '#9a9894', 39.45)
  }
}

function cloister(box: Block, end: Block, rear: Block) {
  // 侧翼首层架空，用两排柱子留出横穿庭院的通道。
  box(65.1, -35.9, 22.3, 35.7, 10, clay)
  box(66.9, 12.3, 25.8, 27.6, 10, clay)
  for (const z of [-12, -4]) {
    for (const x of [54.5, 63, 74]) box(x, z, 1.1, 1.1, 10, darkClay)
  }
  box(67, -18.75, 26, 70, 10.9, clay, 9.9)
  ribbon(end, -18.75, 80, 68.8, 10.46, 2)
  box(68.35, -10.1, 12.5, 52, 4.8, '#703d36', 20.55)
  box(74.69, -7.25, .25, 45.7, 3.5, '#384c56', 20.79)
  box(71.15, -14.9, 17.6, 61.5, .92, clay, 24.85)
  tiledRoof(box, 70.9, -10.5, 16.8, 52.2, 25.72)
  // 北楼及其低一层的内廊。庭院两侧均有伸出的窗带。
  box(40, -40.75, 80, 25.9, 10.85, clay, 9.98)
  box(40, -45.15, 80, 17.6, 5, clay, 20.78)
  ribbon(end, -41.5, 79.96, 23.6, 20.57, 1)
  ribbon(rear, 24, 53.94, 48, 10.47, 3)
  fins(rear, 65.5, 53.95, 10, 10.3, 14)
  box(44.95, -43.7, 61.9, 20.5, 10.08, clay)
  box(77.7, -44.1, 2.85, 19.7, 10.08, clay, 0, -.14)
  box(7, -41, 14, 15.2, 10, clay)
  box(12.5, -51.2, 1.3, 6.7, 9.95, terraCotta, 0, -.53)
  ribbon(rear, 59.2, 54.05, 40.5, .36, 2)
  fins(rear, 26.1, 53.97, 8, .38, 9.55)
  tiledRoof(box, 39.7, -45, 79.4, 16.6, 25.73)
  tiledRoof(box, 31.2, -32, 62.4, 7.6, 20.75)
  tiledRoof(box, 58.05, -6, 7.5, 43.4, 20.75)
  for (let i = 0; i < 18; i++) box(1.65 + i * 3.4, -36.29, 1.36, .27, 2.5, glass, 21.47)
  for (let i = 0; i < 12; i++) box(62.12, -33 + i * 4, .32, 1.65, 2.5, glass, 21.47)
  for (let i = 0; i < 3; i++) {
    const x = 23 + i * 22
    box(x, -45, 3.5, 2.6, 1.2, '#aea7a0', 25.95)
    box(x + 1.4, -44.9, 1.4, 2.3, 1.1, darkClay, 26.65)
  }

  // 庭院的三组内立面与地面。
  box(34, -7, 40, 41.5, .2, paving)
  box(34, -7, 36, 37.5, .23, '#a3b786')
  box(33.9, -7.4, 40.5, 4.6, .25, paving)
  ribbon(inward(box), -6, -54, 42, 5.35, 3)
  ribbon(box, 33.9, -27.8, 40, .55, 4)
  ribbon(rear, 42, -25.45, 23.6, 5.45, 3)
  fins(rear, 44.2, -18.45, 7, 20.4, 12.8)
}

/**
 * 根据天津大学设计总院的平立面、建成照片和学校公布的檐高 34.4 米建模。
 * 主体平面约 160 × 108 米，南楼七层，中央阅读连廊将东西庭院分开。
 */
export function library(box: Block, x: number, z: number) {
  const local: Block = (dx, dz, w, d, h, color, y, rotation) => box(x + dx, z + dz, w, d, h, color, y, rotation)
  local(0, 0, 164, 111, .15, '#d7ccbb')
  entrance(local)
  // 南楼中部的灰色金属屋面与两侧浅色分格屋面分开。
  local(0, 34.2, 60.1, 39.6, 1.55, clay, 33.55)
  local(0, 34.2, 60, 39.3, .28, '#b4b1aa', 35.1)
  for (let i = -13; i <= 13; i++) local(i * 2.15, 34.2, .22, 39, .1, '#c8c8bf', 35.38)

  // 阅读连廊架在南北楼之间，屋顶有一条窄长的玻璃天窗。
  local(0, -6.8, 26.2, 42.7, 15.85, clay, 4.88)
  tiledRoof(local, 0, -6.8, 25.4, 42.2, 20.73)
  local(0, -5.72, 10, 32.8, .55, '#7c7068', 20.96)
  local(0, -5.72, 9.5, 32.3, .26, '#77a7ad', 21.5)
  for (let i = -6; i <= 6; i++) local(0, i * 2.44 - 5.72, 9.5, .19, .14, '#c1ced1', 21.75)
  for (const dx of [-2.4, 0, 2.4]) local(dx, -5.72, .15, 32.3, .14, '#c1ced1', 21.75)

  local(0, -48.67, 22, .35, 9.6, glass, .39)
  for (let i = -5; i <= 5; i++) local(i * 2, -48.89, .16, .22, 9.5, mullion, .44)
  local(0, -51, 17, 5.5, .48, darkClay, 4.82)
  local(0, -49.5, 6.3, 1.3, 4.1, mullion, .4)
  for (const dx of [-2, 0, 2]) local(dx, -50.18, 1.65, .16, 3.7, '#8eabb2', .43)
  local(0, -51.6, 21, 6, .43, paving)
  for (let i = 0; i < 3; i++) local(0, -57 + i, 19, 1.1, .15 * (i + 1), paving)

  for (const sign of [-1, 1]) {
    const half: Block = (u, v, w, d, h, color, y, a = 0) => local(sign * u, v, w, d, h, color, y, sign * a)
    const end: Block = (u, v, w, d, h, color, y, a = 0) => half(v, u, d, w, h, color, y, -a)
    const rear: Block = (u, v, w, d, h, color, y, a = 0) => half(u, -v, w, d, h, color, y, -a)
    frontWing(half, end)
    cloister(half, end, rear)
    ribbon(end, -6.8, 13.1, 41.8, 5.4, 3)
    fins(rear, 20.9, -14.36, 5, 5, 27)
    // 两侧绿色玻璃雨篷的纵向立柱与屋顶分缝对齐。
    half(98, -29, 9, 34, .5, paving)
    half(98, -29, 7.4, 32.6, 3.8, '#59767a', .5)
    half(98, -29, 8.1, 33.1, .42, '#81b6ab', 4.3)
    for (let i = -4; i <= 4; i++) {
      half(98, -29 + i * 3.8, 7.7, .18, 3.8, mullion, .5)
      half(98, -29 + i * 3.8, 8, .12, .13, '#6f998e', 4.7)
    }
  }
}
