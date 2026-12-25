/** x、z 为平面中心，base 为离地高度。相同几何体由场景批量绘制。 */
export type Block = (x: number, z: number, width: number, depth: number, height: number,
  color: string, base?: number, rotation?: number) => void

const brick = '#bc634b'
const edge = '#da8767'
const glass = '#517184'
const sill = '#91aebb'
const stone = '#eee4d9'

function library(box: Block) {
  // 中庭四面围合。前后立面的玻璃带与横向悬挑层错开，底层留空做门廊。
  const z = 241
  box(0, z, 195, 138, 2, '#cbbdaf')
  box(0, z, 189, 132, 1, stone, 2)
  box(0, z, 91, 54, 1, '#b1c3a1', 3)
  box(-64, z, 36, 116, 36, brick, 3)
  box(64, z, 36, 116, 32, brick, 3)
  box(0, z - 43, 139, 30, 31, glass, 3)
  box(-38, z + 42, 75, 28, 40, brick, 3)
  box(36, z + 33, 56, 14, 25, glass, 3)
  box(74, z + 39, 12, 44, 31, brick, 3)
  box(7, z + 52, 26, 18, 9, glass, 3)
  box(66, z + 53, 50, 17, 22, glass, 12)
  box(19, z + 46, 56, 28, 20, brick, 14)
  box(-32, z + 44, 117, 37, 17, glass, 33)
  box(-32, z + 44, 119, 39, 2, edge, 50)
  box(-30, z + 43, 112, 34, 1, '#e4c7b1', 52)
  box(56, z + 47, 70, 29, 1.6, stone, 34)
  box(0, z - 44, 167, 36, 2, stone, 34)
  for (const side of [-1, 1]) {
    const x = side * 83
    box(x, z, 11, 125, 25, glass, 13)
    box(side * 70, z - 4, 39, 116, 2, stone, 38)
    box(side * 70, z - 2, 31, 100, 1, '#cec1b9', 40)
    for (let i = -2; i <= 2; i++) {
      box(side * 77, z + i * 24, 5, 4, 13, brick, 3)
      box(side * 60, z - 14 + i * 12, 11, 6, 3, '#f0e9df', 40)
    }
    for (let h = 14; h < 38; h += 4) {
      box(side * 89, z, 1.5, 125, h === 26 ? 2.4 : .8, h === 26 ? brick : sill, h)
    }
    for (let i = -12; i <= 12; i++) box(side * 89, z + i * 5, 1, .5, 25, '#355267', 13)
    box(side * 89, z, 2.5, 127, 2, brick, 37)
    box(side * 89, z, 2.5, 127, 2, brick, 12)
    for (let i = 0; i < 9; i++) {
      box(side * 5 + (i - 4) * 19, z - 61, 1.2, 3, 30, edge, 4)
    }
  }
  // 朝南两段连续的窗格、竖向陶板和错层屋面。
  function curtain(x: number, front: number, width: number, base: number, height: number) {
    box(x, front, width, 2, height, glass, base)
    for (let i = 1; i < width; i += 4) box(x - width / 2 + i, front + 1, .46, 1, height, '#394f61', base)
    for (let i = 0; i < height; i += 3.8) box(x, front + 1.2, width, .8, .65, sill, base + i)
    for (let i = 0; i <= 2; i++) box(x, front + 1.5, width + 1, 1.6, 1.4, brick, base + i * height / 2)
  }
  curtain(-32, z + 63, 118, 33, 16)
  curtain(55, z + 62, 72, 13, 20)
  curtain(-41, z + 58, 88, 3, 12)
  for (let i = 0; i <= 14; i++) box(-82 + i * 6.8, z + 60, 3, 9, 18, edge, 15)
  for (const x of [-90, 25]) box(x, z + 63, 3, 4, 37, brick, 13)
  box(3, z + 64, 50, 12, 1.5, edge, 12)
  for (const x of [-17, -5, 9, 21]) box(x, z + 65, 1.5, 2, 9, '#9e644c', 3)
  for (let i = 0; i < 6; i++) box(3, z + 76 - i * 1.5, 46, 2, .5 * (i + 1), stone)
}

export function buildings(box: Block) {
  library(box)

  // 不同楼群共用窗带、入口、屋顶围边和设备房。
  function wing(x: number, z: number, w: number, d: number, floors: number, tone: string, angle = 0) {
    const h = floors * 4.4 + 2
    const local: Block = (dx, dz, width, depth, height, color, base) =>
      box(x + dx * Math.cos(angle) + dz * Math.sin(angle), z + dz * Math.cos(angle) - dx * Math.sin(angle),
        width, depth, height, color, base, angle)
    local(0, 0, w + 7, d + 7, .9, '#d5cbb9')
    local(0, 0, w, d, h, tone, .9)
    local(0, 0, w + 1.6, d + 1.6, 1.3, '#fff1db', h + .8)
    local(0, 0, w - 3, d - 3, .6, '#cdc6bf', h + 2)
    const wide = w >= d
    const length = wide ? w : d
    for (let i = 0; i < floors; i++) {
      local(0, 0, wide ? w - 4 : w + .7, wide ? d + .7 : d - 4, 2.45, i % 2 ? '#638394' : '#537482', 3 + i * 4.4)
    }
    for (let i = 0; i <= length - 4; i += 8) {
      const offset = i - length / 2 + 2
      local(wide ? offset : 0, wide ? 0 : offset, wide ? 2 : w + 1, wide ? d + 1 : 2, h, tone, 1)
    }
    local(wide ? 0 : w / 2, wide ? d / 2 : 0, wide ? 10 : 5, wide ? 5 : 10, h, '#d5a78e', 1)
    local(wide ? 0 : w / 2 + 3, wide ? d / 2 + 3 : 0, wide ? 12 : 7, wide ? 7 : 12, 1, stone, 5.5)
    local(0, 0, Math.min(w * .35, 16), Math.min(d * .4, 12), 3, '#f0e9df', h + 2)
    local(w * .29, -d * .23, 5, 6, 2, '#a7a8a5', h + 2)
  }

  const dorm = (x: number, z: number, width = 78) => wing(x, z, width, 23, 6, '#e2ae8a')
  for (const z of [-251, -172, -97, -20]) dorm(-647, z, 70)
  for (const z of [-249, -172, -97]) dorm(-534, z, 65)
  wing(-534, -22, 65, 43, 3, '#d8815e')
  for (const x of [-407, -303, -201]) {
    dorm(x, -347, 82)
    dorm(x, -304, 82)
    if (x !== -201) dorm(x, -257, 82)
  }
  wing(-207, -246, 81, 32, 4, '#d08a67', -.36)
  for (const x of [151, 268, 392]) {
    for (const z of [-559, -511, -460]) dorm(x, z, 90)
  }
  wing(287, -588, 160, 22, 3, '#d58865')
  for (const x of [552, 671]) {
    for (const z of [-116, -67, 7, 80]) dorm(x, z, 69)
  }
  wing(600, 122, 100, 33, 3, '#cb7758')
  // 图书馆两侧的围合式院楼。
  const sandstone = '#e7b28e'
  const red = '#cf7957'
  for (const s of [-1, 1]) {
    wing(s * 190, 13, 137, 24, 5, sandstone)
    wing(s * 211, 112, 120, 25, 6, red)
    wing(s * 128, 63, 25, 85, 6, sandstone)
    wing(s * 246, 59, 23, 67, 4, red)
    wing(s * 199, 67, 57, 24, 3, '#ddb28f', s * .49)
    wing(s * 114, 625, 106, 44, 4, red)
    wing(s * 114, 564, 106, 29, 4, sandstone)
    for (const i of [-1, 1]) wing(s * 114 + i * 41, 592, 24, 30, 4, red)
    for (let i = -4; i <= 4; i++) box(s * 114 + i * 8, 649, 2, 4, 14, '#f1d1ad')
  }

  for (const x of [-414, -231]) {
    wing(x, -120, 116, 28, 5, red)
    wing(x, -66, 86, 24, 5, sandstone)
    wing(x, -18, 93, 26, 4, red)
  }
  for (const x of [206, 383]) {
    wing(x, -347, 128, 33, 5, red)
    wing(x - 43, -293, 24, 80, 5, sandstone)
    wing(x + 35, -290, 25, 65, 5, red)
    wing(x, -218, 126, 35, 6, sandstone)
  }
  for (const z of [-94, -26, 47]) {
    wing(387, z, 123, 29, 5, z > 0 ? red : sandstone)
    wing(331, z + 21, 22, 44, 4, red)
  }
  wing(405, 110, 108, 24, 4, sandstone)
  wing(150, 437, 38, 75, 4, sandstone)
  wing(199, 468, 96, 33, 5, red)
  wing(216, 407, 57, 29, 3, sandstone)
  wing(206, 301, 90, 33, 5, red)
  wing(363, 311, 76, 30, 5, sandstone)
  wing(443, 350, 31, 118, 4, red)
  wing(376, 443, 102, 36, 4, red)
  wing(623, 307, 97, 35, 4, sandstone)
  wing(578, 397, 69, 41, 4, red)
  wing(699, 434, 64, 90, 6, '#db9e82')
  wing(649, 622, 142, 48, 6, red)
  wing(587, 643, 55, 54, 3, sandstone)

  for (let i = 0; i < 3; i++) wing(-418 + i * 21, 67 + i * 59, 90, 25, 4, red, .32)
  wing(-365, 236, 58, 19, 3, sandstone, .57)
  // 看台、体育馆及校门。
  wing(-551, 167, 46, 106, 3, '#d09377')
  wing(534, -343, 42, 95, 4, '#d28965')
  for (const [x, z, s] of [[-657, 192, 1], [635, -333, -1]]) {
    for (let i = 0; i < 6; i++) box(x + s * (67 + i * 3), z, 3, 106, 2 + i * 1.9, i % 2 ? stone : '#e29c70')
    box(x + s * 78, z, 25, 110, 2, stone, 16)
    for (let i = -2; i <= 2; i++) box(x + s * 83, z + i * 23, 2, 2, 16, '#af8577')
  }
  for (const [x, z, side] of [[0, 727, 0], [-752, 20, 1], [749, 235, 1]]) {
    box(x, z, side ? 50 : 102, side ? 86 : 47, .6, '#d3c9bf')
    for (const sign of [-1, 1]) {
      box(x + (side ? 0 : sign * 30), z + (side ? sign * 26 : 0), 11, 10, 11, brick)
      box(x + (side ? 0 : sign * 30), z + (side ? sign * 26 : 0), 14, 13, 1.4, stone, 11)
    }
    box(x, z, side ? 14 : 82, side ? 69 : 14, 2, edge, 12)
  }
  box(0, 431, 17, 20, 3, stone)
  box(0, 431, 8, 12, 8, brick, 3)
}
