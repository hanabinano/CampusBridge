import type { Block } from './buildings'
import { atServiceEntrance, bayWidth, diningPlanters, drawGround, groundSize, groundWings, parkingRows, pathOf, seedRandom } from './grounds'
import { insideCampus, type Point } from './landmarks'
import { mainRoads, paths } from './sitePlan'

// 直接绘制小尺寸种植掩码，避免从高分辨率纹理回读。手机和电脑共用相同树位。
function plantingMask() {
  const mask = drawGround(800, true)
  const ctx = mask.getContext('2d')!
  const scale = mask.width / groundSize
  ctx.translate(mask.width / 2, mask.height / 2)
  ctx.scale(scale, scale)
  const reserve = (x: number, z: number, width: number, depth: number) =>
    ctx.clearRect(x - width / 2, z - depth / 2, width, depth)
  for (const [x, z, w, d, , angle = 0] of groundWings) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-angle)
    reserve(0, 0, w + 10, d + 10)
    ctx.restore()
  }
  for (const area of [
    [6, 346, 218, 153], [6, 220, 142, 134], [505, 648, 53, 48],
    [4, 687, 116, 133], [-158, 472, 126, 169], [-749, 131, 53, 53], [744, 357, 62, 54],
    [-711, 263, 109, 190], [687, -167, 107, 190], [-671, -292, 62, 95],
    [698, -324, 112, 119], [724, -46, 46, 75], [-511, -212, 116, 68],
    [-188, 255, 40, 32], [269.5, 204.5, 41, 25],
    [576, -62, 62, 38], [375, -535, 394, 169],
    [600, -438, 85, 18], [386, -315, 45, 24],
    // 两公教室外梯和入口廊向楼外延伸，保留梯下的通行空间。
    [-185.5, 244, 33, 18], [-180, 228, 11, 36], [-199, 185, 30, 13],
    [250.5, 192.5, 37, 13], [163, 183, 30, 14], [260, 204, 16, 30]
  ]) reserve(area[0], area[1], area[2], area[3])
  // 边缘经过缩放后可能混入草色，给每一条路再留一米净空。
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = 7
  for (const path of paths) ctx.stroke(pathOf(path))
  ctx.lineWidth = 12
  for (const road of mainRoads) ctx.stroke(pathOf(road))
  const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data
  return (x: number, z: number) => {
    const i = 4 * (Math.floor(mask.height / 2 + z * scale) * mask.width + Math.floor(mask.width / 2 + x * scale))
    const green = pixels[i + 1]
    return pixels[i + 3] > 246 && green - pixels[i] > 12 && green - pixels[i + 2] > 23 && green > 144
  }
}

export function plantTrees(tree: Block, pine: Block, trunk: Block) {
  const grass = plantingMask()
  const random = seedRandom(1978)
  const greens = ['#749c5b', '#8cb66b', '#528a65', '#89ad66', '#a7ba63', '#65905f', '#88a94e']
  const cherry = ['#f2b2bb', '#f8cbc3', '#f5cfde']
  const crabapple = ['#e8969f', '#f4a7aa', '#f3c2bc']
  const used = new Map<number, Point>()
  function plant(x: number, z: number, height: number, flower = false, evergreen = false) {
    if (!grass(x, z) || !insideCampus([x, z])) return
    // 道树优先。检查相邻网格以免随机树木和道树的树干紧挨着。
    const key = Math.floor(x / 6) + Math.floor(z / 6) * 512
    if (used.has(key)) return
    for (const row of [-512, 0, 512]) {
      for (let dx = -1; dx <= 1; dx++) {
        const other = used.get(key + row + dx)
        if (other && (other[0] - x) ** 2 + (other[1] - z) ** 2 < 25) return
      }
    }
    used.set(key, [x, z])
    const colors = flower ? (x < 0 ? cherry : crabapple) : greens
    const width = height * (.75 + random() * .3)
    // 在选定树形后再避开门前铺装，以免局部改动改变校内其他树位。
    const tint = random()
    const angle = evergreen ? 0 : random() * Math.PI
    if (atServiceEntrance(x, z)) return
    // 第一餐厅的半月形草岛正对玻璃门厅，保留视线。
    if (x > -602 && x < -590 && z > 55 && z < 79) return
    if (evergreen) {
      pine(x, z, width * .72, width * .72, height, tint > .5 ? '#628b5d' : '#4d825c', 1)
    } else {
      tree(x, z, width, width * .95, height * .76, colors[Math.floor(tint * colors.length)], height * .25, angle)
    }
    trunk(x, z, .66, .66, height * .54, '#856848')
  }

  for (const [x, z] of [[98, -18], [105, -5], [94, 8]]) plant(x, z, 8)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const z = -102 + i * 12
      plant(-330 + side * 12, z, 7 + random() * 3, i % 6 !== 2)
      plant(286 + side * 12, z, 7 + random() * 3, i % 4 !== 0)
    }
    for (const z of [474, 485, 506, 518, 540, 552]) {
      plant(6 + side * 50, z, 7 + random() * 2, z === 485 || z === 540)
      plant(6 + side * 66, z, 8 + random() * 2)
    }
    for (const x of [-9, 4, 17]) plant(x, 602 + side * 6, 7.5)
    // 南侧边界为宽林带，校门前留出视线。
    for (let x = -253; x < 705; x += 10.5) {
      if (x < -55 || x > 64) plant(x + side * 2, 735 + side * 6, 8 + random() * 4, false, side > 0)
    }
  }
  for (const x of diningPlanters) {
    for (const dx of [-2.6, 2.6]) plant(x + dx, -134, 7.4)
  }
  for (const x of [-398, -367]) plant(x, -146, 7.6)
  parkingRows((x, z, count, across, divider) => {
    if (!divider) return
    for (let j = 4; j < count * bayWidth; j += 11) {
      const v = j - count * bayWidth / 2
      plant(x + (across ? v : 10), z + (across ? 10 : v), 6 + random() * 2)
    }
  })
  for (const points of mainRoads) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1]
      const dx = points[i][0] - x
      const dz = points[i][1] - z
      const length = Math.hypot(dx, dz)
      for (let v = 14; v < length - 9; v += 13) {
        for (const side of [-1, 1]) {
          const px = x + (dx * v - dz * 11.5 * side) / length
          const pz = z + (dz * v + dx * 11.5 * side) / length
          plant(px, pz, 7 + random() * 4)
        }
      }
    }
  }
  for (let z = -742; z < 749; z += 12) {
    for (let x = -759; x < 763; x += 12) {
      const px = x + random() * 10
      const pz = z + random() * 10
      if (!grass(px, pz) || (px > -89 && px < 101 && pz > 405 && pz < 686)) continue
      const park = pz > 580 && px > 280 && px < 530
      const woods = (pz > 417 && px < -250) || (px > -561 && px < -505 && pz > 137 && pz < 316)
      const shore = (px / 186) ** 2 + ((pz + 48) / 196) ** 2 < 1.35
      const grove = woods || shore || pz > 715 || px > 734 || px < -735
      if (random() > (grove ? .83 : park ? .57 : pz < -445 ? .16 : .33)) continue
      const flower = random() < (park ? .18 : woods || shore ? .08 : .022)
      plant(px, pz, 6 + random() * (grove ? 9 : 7), flower, !flower && !shore && random() < .19)
    }
  }
}

export function streetFurniture(box: Block) {
  const random = seedRandom(571)
  const paint = ['#d9e1e6', '#69717e', '#426980', '#b86558', '#eae6d9', '#819294']
  parkingRows((x, z, count, across) => {
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        if (random() > .36) continue
        const along = (i - (count - 1) / 2) * bayWidth
        const u = x + (across ? along : side * 5.6)
        const v = z + (across ? side * 5.6 : along)
        const color = paint[Math.floor(random() * paint.length)]
        const angle = across ? Math.PI / 2 : 0
        box(u, v, 4.5, 1.86, .85, color, .2, angle)
        box(u, v, 2.9, 1.71, .54, '#455566', 1, angle)
        box(u, v, 2.35, 1.7, .12, color, 1.54, angle)
      }
    }
  })
  // 实景中太极图西侧有三段红褐色梯级，沿圆形广场转折。
  for (const angle of [-.44, 0, .44]) {
    for (let i = 0; i < 4; i++) {
      const r = 21.8 + i * .68
      box(507 - Math.cos(angle) * r, 648 + Math.sin(angle) * r,
        .425 * r, .68, .22 * (i + 1), '#af7252', 0, angle - Math.PI / 2)
    }
  }
  const lamps: Point[] = []
  for (const x of [-81, -38, 50, 96]) {
    for (let z = 431; z < 560; z += 23) lamps.push([x, z])
  }
  for (let x = -102; x < 127; x += 21) lamps.push([x, 278])
  for (const [x, z] of lamps) {
    box(x, z, .23, .23, 5.8, '#5b6461')
    box(x, z, 1.26, 1.26, .27, '#f3e2b7', 5.78)
    box(x, z, 1.4, 1.4, .21, '#455255', 6.05)
  }
  // 南广场上的升旗台及旗杆。
  box(6, 541, 9, 6, .45, '#d6caba')
  box(6, 541, 7, 4, .45, '#eae6dd', .44)
  box(6, 541, .4, .4, 20, '#b9bdb7')
  box(8.5, 541, 5, .1, 3.3, '#cc4433', 16.6)
}
