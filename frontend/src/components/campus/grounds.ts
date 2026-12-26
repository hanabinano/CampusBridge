import { buildingsByPlace, supportWings } from './footprints'
import { boundary, type Point } from './landmarks'
import { lakeOutline, mainRoads, paths } from './sitePlan'
import { sportsGround } from './sports'

export const groundSize = 1600
export const groundWings = Object.values(buildingsByPlace).flatMap(plan => plan.wings).concat(supportWings)
const paving = '#e7e2d8'
const turf = '#9bbb77'
const accent = '#768e5f'

export function pathOf(points: Point[], close = false) {
  const p = new Path2D()
  points.forEach(([x, z], i) => i ? p.lineTo(x, z) : p.moveTo(x, z))
  if (close) p.closePath()
  return p
}

function brushes(ctx: CanvasRenderingContext2D) {
  function fill(path: Path2D, color: string | CanvasGradient) {
    ctx.fillStyle = color
    ctx.fill(path)
  }
  function line(path: Path2D, width: number, color: string) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke(path)
  }
  function plot(x: number, z: number, w: number, d: number, color: string, radius = 0) {
    const path = new Path2D()
    path.roundRect(x - w / 2, z - d / 2, w, d, radius)
    fill(path, color)
    return path
  }
  function disk(x: number, z: number, radius: number, color: string) {
    const path = new Path2D()
    path.arc(x, z, radius, 0, Math.PI * 2)
    fill(path, color)
    return path
  }
  return { ctx, fill, line, plot, disk }
}

type Brushes = ReturnType<typeof brushes>

export function seedRandom(seed: number) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0
    return seed / 4294967296
  }
}

function lake({ ctx, line, fill, disk, plot }: Brushes, planting: boolean) {
  // 岸线的控制点来自总图。用各段中点作切点，保留北部两处湖湾。
  const water = new Path2D()
  const last = lakeOutline.length - 1
  lakeOutline.forEach(([x, z], i) => {
    const [u, v] = lakeOutline[i === last ? 0 : i + 1]
    if (!i) water.moveTo((x + lakeOutline[last][0]) / 2, (z + lakeOutline[last][1]) / 2)
    water.quadraticCurveTo(x, z, (x + u) / 2, (z + v) / 2)
  })
  water.closePath()
  line(water, 25, '#9cbb77')
  line(water, 12, '#89aa68')
  line(water, 4, '#b6c888')

  // 环湖路在北岸绕过湾口，东岸借用学院外侧步道。西岸向外弯入林地。
  const trail = new Path2D('M-149 -157 Q-142 -129 -144 -93 C-152 -42 -103 -62 -115 10 C-118 50 -149 78 -119 113 Q-100 147 -49 140 L91 140 Q127 142 148 107 C195 51 171 38 162 -30')
  line(trail, 4.3, '#e6d9b9')
  line(new Path2D('M-144 -93 Q-118 -143 -90 -154 Q-50 -180 -41 -208 C-14 -233 9 -215 36 -211 Q85 -236 123 -214'), 3.1, '#dacda9')
  line(new Path2D('M-146 -92 L-179 -76 M-134 80 Q-149 88 -164 69 M-95 132 L-111 145'), 3.5, '#e4d6b7')
  plot(14, 130, 10, 21, paving)
  plot(14, 120, 14, 6, '#cebea5', .8)
  for (let i = 0; i < 6; i++) plot(14, 118 + i * .8, 13, .26, '#b49a81')

  const island = new Path2D('M82 16 Q95 4 91 -17 C88 -34 106 -26 110 -18 C121 1 103 27 82 16 Z')
  if (planting) {
    // 水草不能被误判成陆地，岛岸也向内收两米。
    water.addPath(island)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fill(water, 'evenodd')
    ctx.lineWidth = 4
    ctx.stroke(water)
    return
  }
  const ripple = ctx.createLinearGradient(-105, -210, 100, 120)
  ripple.addColorStop(0, '#7bbfb3')
  ripple.addColorStop(.45, '#51a5aa')
  ripple.addColorStop(1, '#70bcc0')
  fill(water, ripple)
  ctx.save()
  ctx.clip(water)
  line(water, 33, '#a1d4ba38')
  line(water, 15, '#afdbbf68')
  line(water, 5, '#dcf0c180')
  const random = seedRandom(2019)
  for (let i = 0; i < 175; i++) {
    const x = -150 + random() * 319
    const z = -215 + random() * 337
    const d = 2 + random() * 8
    line(pathOf([[x, z], [x + d, z + .5]]), .62, i % 4 ? '#eaffff65' : '#268f984c')
    if (i % 3 === 0) line(pathOf([[x + 2, z + 1.6], [x + d + 4, z + 2]]), .36, '#f1fffa6b')
  }
  ctx.restore()

  line(island, 9, '#95cec0')
  line(island, 4.5, '#b5d7ac')
  line(island, 2, '#c8b78e')
  fill(island, '#89ab63')
  for (const [x, z] of [[101, -18], [98, 5], [97, -9], [105, -2]]) disk(x, z, 3.1, '#739453')
  // 近岸的浅滩与零星芦苇在贴图上绘制，无需增加树木或水面网格。
  for (const [x, z, rx, rz] of [
    [75, -187, 10, 13], [37, -158, 14, 6], [-119, -119, 13, 7], [-102, 64, 6, 15],
    [-24, 106, 23, 5], [94, 107, 15, 4], [133, -12, 5, 17], [106, 9, 6, 10], [96, -19, 7, 6]
  ]) {
    for (let i = 0; i < 22; i++) {
      const u = x + (random() * 2 - 1) * rx
      const v = z + (random() * 2 - 1) * rz
      disk(u, v, .8 + random() * 2, '#7faa6b79')
      disk(u + .6, v, .35 + random(), '#c0d381ba')
    }
  }
}

function squares({ line, plot, disk }: Brushes) {
  // 中央广场的台地、四块草坪及环绕的浅色铺装。
  plot(6, 218, 135, 131, '#ebe5da', 5)
  for (let i = -3; i <= 3; i++) {
    plot(6 + i * 18, 218, .75, 124, '#c8bfb6')
    plot(6, 218 + i * 17, 130, .75, '#c8bfb6')
  }
  line(plot(6, 218, 86, 100, '#e3dacb', 1), 1.4, '#d0c5b5')
  for (const side of [-1, 1]) {
    for (const sign of [-1, 1]) {
      plot(6 + side * 12, 218 + sign * 22, 21, 39, '#c6b098')
      plot(6 + side * 12, 218 + sign * 22, 18, 36, '#abbb7c')
      plot(6 + side * 55, 218 + sign * 54, 16, 12, '#d4ccbd')
    }
    line(disk(6, 218 + side * 48, 4, paving), .7, '#bbab92')
  }
  line(plot(6, 218, 9, 9, paving), .6, '#b8a589')
  plot(6, 351, 183, 118, '#d2cac0', 4)

  // 南广场大台阶前留白，南半部是三排草坪和带深色嵌线的十字铺装。
  plot(6, 488, 184, 158, '#e2e0dc', 2)
  for (let i = -15; i <= 15; i++) plot(6 + i * 6, 487, .43, 156, '#b9bcc24b')
  for (let j = -12; j <= 12; j++) plot(6, 488 + j * 6, 182, .43, '#a4a4a34d')
  for (const s of [-1, 1]) {
    for (const z of [479, 512, 546]) {
      const last = z === 546
      plot(6 + s * (last ? 22 : 18), z, last ? 17 : 27, 23, turf)
      plot(6 + s * 50, z, 10, 23, '#95b670')
      plot(6 + s * 76, z, 30, z === 479 ? 18 : 23, turf)
    }
    line(plot(6 + s * 38, 515, 11, 101, '#edece4'), .55, '#c1c0bc')
    plot(6 + s * 25, 527.9, 51, 1, '#c5c3bd')
  }
  line(plot(6, 496, 22, 35, '#d1ccc1'), 1, '#b7aa97')
  line(plot(6, 496, 13, 25, '#e7e4df'), 1, '#afaaa5')
  line(plot(6, 496, 6, 20, '#dad8d2'), .75, '#a8b0b4')
  disk(6, 541, 6, '#ede5cc')

  // 南门内的三段中轴分别是景观石草坡、棋盘式树池和北端草坪。
  line(plot(4, 635, 52, 104, '#b4c78c', 5), 1.1, paving)
  plot(4, 637, 51, 24, '#eae5d8', 1)
  for (let i = -3; i <= 3; i++) {
    for (const z of [630, 637, 644]) line(plot(4 + i * 6.5, z, 2.5, 2.5, '#839f60'), .35, '#b2ab91')
  }
  for (const [x, dir] of [[-111, 1], [125, -1]]) {
    plot(x, 633, 107, 75, '#b2c48b', 4)
    plot(x + dir * 55, 633, 38, 37, paving, 1)
    plot(x + dir * 68, 633, 21, 75, paving, 1)
    for (const sign of [-1, 1]) {
      plot(x, 633 + sign * 36, 106, 6, '#e2d2b4')
      plot(x, 633 + sign * 46, 5, 15, '#e2d2b4')
    }
  }
}

function teachingCourts({ ctx, plot, line }: Brushes) {
  // 一公教庭院的灰色十字路面接通南门廊和北天井，外梯两侧为浅黄铺砖。
  const tile = '#e7d5b1'
  const lane = '#afb3ae'
  ctx.save()
  ctx.lineCap = 'butt'
  plot(-395.5, 100, 10, 26, '#e5decd', 1)
  plot(-180, 167, 16, 29, tile)
  plot(-199, 184.5, 26, 9, tile)
  plot(-185.5, 244, 29, 14, tile)
  plot(-181.5, 228, 12, 32, tile)
  plot(-172, 251, 9, 14, tile)
  line(new Path2D('M-210 185 L-210 201 L-219 217 M-182 216 L-182 202 M-139 203 L-139 216 M-172 258 L-172 266'), 4, tile)
  const west = new Path2D('M-180 146 L-180 201 L-190 211 L-190 249 L-188 266 M-270 201 L-98 201 M-325 311 L-270 281 L-218 257 L-197 266 L-61 266')
  line(west, 8, tile)
  line(west, 5.5, lane)

  // 二公教东入口廊、内院楼梯及南翼两层架空通道。
  plot(250.5, 192.5, 33, 9, tile)
  plot(260, 204, 14, 26, tile)
  plot(163, 183, 26, 10, tile)
  plot(172, 226, 38, 46, tile)
  plot(174, 257, 14, 19, tile)
  line(new Path2D('M150 184 L150 203 M172 184 L185 184 M185 145 L185 124 M218 156 L235 156 M218 192 L235 192'), 5, tile)
  line(new Path2D('M72 266 L100 266 M174 285 L174 307'), 5, '#e5decd')
  line(new Path2D('M185 174 L218 174'), 2.5, '#e9ddbe')
  const east = new Path2D('M104 203 L281 203')
  line(east, 8, tile)
  line(east, 5.5, lane)
  for (let i = -2; i <= 2; i++) plot(174 + i * 6.4, 227, .42, 42, '#cdbb9b')
  for (let i = -3; i <= 3; i++) plot(172, 227 + i * 6, 37, .42, '#cdbb9b')
  ctx.restore()
}

export const diningPlanters = [-398, -367, -346, -329, -313, -298, -283]

function westCourts({ plot, fill, line }: Brushes) {
  // 一餐东入口带半月形草岛。二餐及超市面向同一片广场，入口之间有树池。
  plot(-598.5, 66.5, 15, 89, '#d2ccbc', 2)
  plot(-595, 27, 13, 17, '#d2ccbc', 3)
  plot(-595, 97, 13, 13, '#d2ccbc', 3)
  fill(new Path2D('M-593 50 Q-608 67 -593 84 Z'), '#8eaf70')
  plot(-349.5, -145.5, 149, 33, '#e6d9bf', 2)
  plot(-334.5, -177, 27, 48, '#d8c9b3', 2)
  for (let i = 0; i < 19; i++) plot(-421 + i * 8, -145.5, .38, 32, '#ccbda4')
  for (const x of diningPlanters) line(plot(x, -134, 9, 5.5, '#89af6d', .8), .5, '#dcd6c4')
  for (const x of [-398, -367]) line(plot(x, -146, 9, 5.5, '#89af6d', .8), .5, '#dcd6c4')

  // 西操场与体育馆间的步行带，南侧台阶及车行通道。
  plot(-650.5, 248, 9, 114, '#c3bfb2')
  plot(-620, 192.5, 62, 7, '#c3bfb2')
  plot(-623, 301, 56, 10, '#c3bfb2')
  plot(-596, 246, 8, 111, '#c3bfb2')
  line(new Path2D('M-595 301 L-580 291 M-595 192 L-586 192 M-604 336 L-566 319'), 7, '#b5b3a8')
}

// 生活区四组门前的硬地也是植被留空范围，坐标与 services.ts 的门廊、坡道相接。
const servicePaving: [number, number, number, number, string][] = [
  [582, -251, 73, 18, '#e6d2a8'], [557, -237, 22, 14, '#e6d2a8'],
  [562, -194, 11, 74, paving], [580, -141, 52, 21, '#dbcebd'],
  [556, -123, 20, 66, '#d8b8ab'], [590, -89, 88, 11, '#d8b8ab'],
  [555, -387, 17, 35, '#e5d3aa'], [583, -365, 73, 18, '#b1b4af'],
  [609, -313.5, 59, 15, '#e7d5b1'], [596, -291, 9, 47, '#a3a9a6'],
  [638, 681, 56, 27, '#ded8cd'], [638, 697, 30, 11, paving]
]

export function atServiceEntrance(x: number, z: number) {
  return x > 542 && x < 670 && servicePaving.some(([u, v, w, d]) =>
    Math.abs(x - u) < w / 2 + 2 && Math.abs(z - v) < d / 2 + 2)
}

function serviceCourts({ plot, fill }: Brushes) {
  for (const [x, z, w, d, color] of servicePaving) plot(x, z, w, d, color, 1)
  for (const x of [564, 574, 584, 594]) plot(x, -251, 2.6, 15, '#c2b7a6')
  plot(585, -140, 33, 9, '#bbb2a8', 1)
  plot(585, -140, 31, 7, '#aab5ba', 1)
  // 后勤楼南院的车位与人行道错开，校医院南门前的车行道在坡道下放宽。
  for (let i = 0; i < 16; i++) plot(566 + 2.8 * i, -359, .33, 5.2, '#ebe9db')
  fill(new Path2D('M591.5 -305 L586 -314 L590 -317.5 L602 -317.5 L606 -314 L600.5 -305 Z'), '#a3a9a6')
  for (const s of [-1, 1]) {
    plot(596 + s * 7.9, -288, 2.8, 30, '#96b573', 1.4)
    plot(638 + s * 22, 688, 5, 8, turf, 1)
  }
}

function taiji({ ctx, line, plot, disk }: Brushes) {
  // 东南角步道沿林带蜿蜒，在几处圆形铺装交汇，再向东接太极广场。
  for (const p of [
    'M307 574 Q305 604 331 622 Q360 648 413 623 C449 603 460 610 497 633',
    'M308 606 Q304 666 339 687 Q369 690 374 666 L386 660 Q394 645 396 630',
    'M385 660 C421 674 464 712 500 660 M426 574 Q423 614 413 623',
    'M339 687 Q374 679 418 703 M462 685 Q461 711 532 704'
  ]) line(new Path2D(p), 3.8, '#ecdfc4')
  for (const [x, z, r] of [[339, 687, 7], [374, 666, 9], [386, 660, 7], [418, 703, 8]]) {
    disk(x, z, r, paving)
    disk(x, z, r * .58, '#abbf81')
  }
  ctx.save()
  ctx.translate(507, 648)
  plot(10, 0, 21, 37, paving, 1)
  line(disk(0, 0, 21.5, '#dad7cc'), .9, '#beb39f')
  const ink = '#465151'
  const light = '#fff9ee'
  disk(0, 0, 16, light)
  ctx.beginPath()
  ctx.arc(0, 0, 9, Math.PI / 2, Math.PI * 1.5)
  ctx.fillStyle = ink
  ctx.fill()
  disk(0, -4.5, 4.5, ink)
  disk(0, 4.5, 4.5, light)
  disk(0, -4.5, 1.25, light)
  disk(0, 4.5, 1.25, ink)
  for (const gaps of [7, 6, 2, 4, 0, 1, 5, 3]) {
    for (let j = 0; j < 3; j++) {
      plot(0, 10.5 + j * 1.88, 8, 1.25, ink)
      if (gaps & (1 << j)) plot(0, 10.5 + j * 1.88, 1.5, 1.5, light)
    }
    ctx.rotate(Math.PI / 4)
  }
  ctx.restore()
}

// 北边有大片保留绿地。整块旱田、小块试验田集中在靠近环路的一带。
function fields({ ctx, line, plot, fill }: Brushes) {
  const bed = (x: number, z: number, w: number, d: number, color: string, eastWest = false) => {
    plot(x, z, w, d, color, 1)
    const length = eastWest ? d : w
    for (let i = 1.5; i < length - 1; i += 2.9) {
      const delta = i - length / 2
      if (eastWest) plot(x, z + delta, w - 1, .81, '#f4e69a38')
      else plot(x + delta, z, .81, d - 1, '#f4e69a38')
    }
  }
  const soil = '#ccc59a'
  plot(322, -501, 109, 86, soil)
  plot(476, -534, 137, 156, soil)
  for (const [i, tone] of ['#a7bc70', '#83a064', '#96ae66'].entries()) {
    bed(321, -469 - i * 21, 99, 19, tone, true)
    bed(429 + i * 20, -532, 19, 148, tone)
    bed(492 + i * 16, -594, 14, 44, tone)
    bed(218 + i * 18, -476, 16, 30, tone)
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      bed(280 + i * 15, -540 - j * 18, 13, 16, ['#a9be72', '#bdc572', '#89aa67', '#d1c18c'][(i + j * 3) % 4])
    }
  }
  bed(514, -551, 58, 34, '#acba67')
  bed(514, -501, 58, 62, '#7c9e64', true)
  line(new Path2D('M47 -417 Q63 -498 123 -548 T134 -613 M365 -443 L373 -577 M186 -450 L555 -450'), 3, '#d7c69f')

  // 南广场西侧的开阔草地只保留淡淡的田垄和斜向小径，不在这里随机造林。
  const west = new Path2D('M-214 551 L-214 466 Q-216 445 -238 414 L-203 390 Q-173 382 -102 388 L-98 555 Z')
  ctx.save()
  ctx.clip(west)
  fill(west, '#abc585')
  for (let i = 0; i < 24; i++) plot(-240 + i * 6, 467, 2.4, 177, '#88ac6540')
  line(new Path2D('M-239 425 Q-173 404 -93 419'), 2.8, '#d8cf9e')
  ctx.restore()
}

function greenbelts({ fill, line, plot }: Brushes) {
  // 按航拍中的林地和浅沟分片上色，草地保留空隙，不以均匀的单棵树填满。
  for (const outline of [
    'M-398 497 Q-309 456 -273 417 Q-225 447 -245 552 L-364 555 Q-386 546 -398 497Z',
    'M-561 150 L-514 150 Q-525 273 -467 337 Q-491 371 -546 292Z',
    'M-530 -32 L-468 -129 L-337 -114 L-337 -82 Q-459 -87 -501 15Z',
    'M-237 374 L-130 302 L-118 317 Q-159 377 -237 374Z',
    'M-191 88 Q-164 117 -136 128 L-141 143 L-308 138 Q-281 95 -191 88Z',
    'M35 -651 L687 -752 Q600 -626 502 -647 C424 -663 371 -605 310 -624 S180 -502 95 -535 Q54 -552 42 -531Z',
    'M308 591 Q408 664 475 587 L510 600 Q460 652 366 645Z',
    'M410 -229 L503 -252 L520 -208 L477 -133 L486 -36 L431 -34Z',
    'M331 316 Q369 283 421 305 L487 291 L491 326 Q388 358 331 316Z'
  ]) fill(new Path2D(outline), '#91b271bc')
  for (const [outline, width] of [
    ['M-406 485 Q-365 454 -346 451 C-300 439 -330 435 -258 399', 15],
    ['M-552 171 Q-545 222 -522 284 T-480 367', 16],
    ['M-284 736 L-64 734 M70 735 L338 735 L716 739 Q753 735 753 668 L755 394', 27],
    ['M756 328 L756 -678 M-755 -269 L-755 104', 12],
    ['M-238 371 L-131 306 M142 310 L237 371 L440 376', 11]
  ] as const) {
    line(new Path2D(outline), width * 1.85, '#a1bb7a')
    line(new Path2D(outline), width, '#7ea266')
    line(new Path2D(outline), width * .34, '#699460')
  }
  // 分散的园路接回宿舍小径、管理学院南侧斜路，以及北环路。
  for (const p of [
    'M-746 -176 Q-740 -219 -696 -218 C-643 -211 -661 -245 -619 -249 L-607 -262 M-640 -310 L-640 -180',
    'M-144 -417 Q-108 -394 -88 -378 Q-38 -324 -4 -267 M-34 -290 Q-65 -369 27 -358 T115 -316 L156 -267',
    'M-497 409 L-465 393 L-409 386 M-389 506 Q-329 474 -301 443 L-258 414',
    'M-447 468 Q-409 441 -381 426 L-293 368 M-279 392 L-363 451 Q-394 467 -429 480',
    'M-581 298 Q-532 286 -507 338 T-478 391',
    'M-330 131 L-219 131 Q-204 96 -161 97 M-111 144 L-72 144',
    'M313 258 Q328 317 389 308 T490 288 M355 308 L355 357',
    'M335 357 L335 397 M540 451 Q604 441 589 394 L541 394'
  ]) line(new Path2D(p), 3.4, '#e5d9ba')
  // 水利馆和东操场之间的折线步道。
  const walk = new Path2D('M417 -203 L458 -222 L479 -196 L483 -151 L441 -123 L457 -61 L453 -25')
  line(walk, 6, '#b29374')
  line(walk, 4.8, '#d5b899')
  plot(-633, -54, 58, 97, '#9ab978', 10)
  plot(383, -313, 85, 50, '#9ebf77', 9)
  line(plot(385, -315, 42, 21, turf, 10), 2, paving)
  plot(385, -315, 15, 18, '#dac593', 2)
}

function roads({ ctx, line, plot, disk }: Brushes) {
  for (const path of paths) line(pathOf(path), 5, '#e5decd')
  const main = mainRoads.map(p => pathOf(p))
  const street = '#919ca2'
  for (const road of main) line(road, 16, '#f3edded9')
  for (const road of main) line(road, 10.8, '#c1b8a9')
  for (const road of main) line(road, 9.5, street)
  plot(4, 719, 108, 69, street, 9)
  for (const sign of [-1, 1]) {
    plot(4 + sign * 45, 732, .58, 30, '#f5ebd6')
    for (let i = 0; i < 5; i++) plot(4 + sign * 19, 721 + i * 6, .55, 2.6, '#ede9db')
  }
  plot(-750, 131, 34, 41, street, 12)
  plot(746, 357, 44, 38, street, 13)
  ctx.setLineDash([4.6, 6.2])
  for (const road of main) line(road, .69, '#fff0b9')
  ctx.setLineDash([])
  line(disk(740, 357, 5.8, '#89ad72'), 1.2, '#ede4ce')
  for (const [x, z, vertical] of [
    [-704, 131], [-598, 131], [-565, 131], [-347, 131], [-330, 116, 1], [-330, -97, 1],
    [-300, -121], [-204, -121], [306, -267], [286, -248, 1], [286, 15, 1],
    [540, -247, 1], [553, -9], [540, 11, 1], [304, 357], [521, 357], [557, 357],
    [704, 357], [-16, 573], [25, 573], [-33, 596, 1], [39, 596, 1],
    [285, 548, 1], [301, 573], [517, 575], [-185, 570], [-33, 679, 1], [39, 679, 1]
  ]) {
    for (let i = -4; i <= 4; i++) {
      if (vertical) plot(x + i * 1.1, z, .62, 4.8, '#faf8ec')
      else plot(x, z + i * 1.1, 4.8, .62, '#faf8ec')
    }
  }
}

// 车道两侧各一排车位，南门两处停车场中间留出横穿通道和条状树池。
const lots: [x: number, z: number, lanes: number, count: number, across?: boolean, split?: boolean][] = [
  [-222, 637, 4, 12, false, true], [231, 634, 4, 11, false, true],
  [-369, 166, 1, 14], [-256, -96, 1, 9, true], [335, 226, 1, 16, true],
  [-508, -330, 1, 39], [687, -405, 2, 23, true], [517, -156, 1, 27], [516, 37, 1, 15], [519, 255, 1, 20],
  [-558, 67, 1, 17], [-625, 336, 2, 14, true]
]

export const bayWidth = 2.8
const pitch = 20
const aisle = 7

/** 贴图、行列树池、车辆使用相同的排布，横放的停车场交换长宽。 */
export function parkingRows(visit: (x: number, z: number, count: number, across: boolean, divider: boolean) => void) {
  for (const [x, z, lanes, count, across = false, split] of lots) {
    for (let i = 0; i < lanes; i++) {
      const u = (i - (lanes - 1) / 2) * pitch
      for (const half of split ? [-1, 1] : [0]) {
        const v = half * (count * bayWidth + aisle) / 2
        visit(x + (across ? v : u), z + (across ? u : v), count, across, i < lanes - 1)
      }
    }
  }
}

function parking({ ctx, line, plot }: Brushes) {
  for (const [x, z, lanes, count, across, split] of lots) {
    const w = lanes * pitch
    const d = (count * bayWidth + aisle) * (split ? 2 : 1)
    line(plot(x, z, across ? d : w, across ? w : d, '#a3a9a6', 3), 1, '#d9d1bc')
  }
  parkingRows((x, z, count, across, divider) => {
    ctx.save()
    ctx.translate(x, z)
    if (across) ctx.rotate(Math.PI / 2)
    const d = count * bayWidth
    for (const sign of [-1, 1]) {
      plot(sign * 5.6, 0, 5.5, d, '#959e9f')
      for (let j = 0; j <= count; j++) plot(sign * 5.6, j * bayWidth - d / 2, 5.4, .31, '#f6edd8')
    }
    if (divider) line(plot(pitch / 2, 0, 3, d + .5, '#83a965', 1.5), .5, '#dfdac9')
    ctx.restore()
  })
  for (const [x, z, w, d] of [
    [-222, 584, 7, 27], [-222, 685, 7, 17], [231, 584, 7, 27], [231, 682, 7, 23],
    [-369, 137, 6, 13], [-270, -109, 5, 26], [298, 226, 25, 6],
    [528, -196, 25, 6], [516, 2, 6, 23], [531, 285, 24, 6], [721, -433, 6, 18],
    [-573, 94, 23, 6], [-573, 40, 23, 6]
  ]) plot(x, z, w, d, '#a3a9a6')
}

/** 路网、湖泊、广场和运动场共用地面贴图，全景缩小时交给 mipmap 采样。 */
type Tile = { canvas: HTMLCanvasElement, center: Point, span: number }

export function drawGround(resolution: number, planting = false, tile?: Tile) {
  const canvas = tile?.canvas ?? document.createElement('canvas')
  if (canvas.width !== resolution || canvas.height !== resolution) canvas.width = canvas.height = resolution
  const ctx = canvas.getContext('2d', { willReadFrequently: planting })!
  ctx.clearRect(0, 0, resolution, resolution)
  ctx.save()
  const size = tile?.span ?? groundSize
  ctx.translate(resolution / 2, resolution / 2)
  ctx.scale(resolution / size, resolution / size)
  if (tile) ctx.translate(-tile.center[0], -tile.center[1])
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const paint = brushes(ctx)
  const { line, fill, plot } = paint
  const border = pathOf(boundary, true)
  ctx.clip(border)
  fill(border, '#b2cd90')
  greenbelts(paint)
  fields(paint)
  const random = seedRandom(2003)
  for (let i = 0; !planting && i < 3200; i++) {
    paint.disk(random() * 1550 - 775, random() * 1534 - 767, 3 + random() * 23, i % 2 ? '#eff0a110' : '#6395570b')
  }
  line(border, 13, accent)
  for (const [x, z, w, d, , angle = 0] of groundWings) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-angle)
    plot(0, 0, w + 8, d + 8, '#ded7ca', 2)
    plot(0, 0, w + 3, d + 3, '#b2ac9d', 1)
    ctx.restore()
  }
  squares(paint)
  taiji(paint)
  westCourts(paint)
  if (!planting) serviceCourts(paint)
  parking(paint)
  roads(paint)
  teachingCourts(paint)
  sportsGround(ctx)
  lake(paint, planting)
  ctx.restore()
  return canvas
}
