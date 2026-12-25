import { boundary, type Point } from './landmarks'

export const groundSize = 1750
export const lake = 'M-95 -104 C-106 -152 -81 -180 -80 -223 Q-78 -256 -52 -279 C-18 -299 -18 -331 30 -319 C79 -302 59 -258 84 -220 S96 -151 126 -123 Q164 -84 147 -55 Q131 -30 76 -48 C20 -69 2 -90 -34 -65 C-104 -16 -143 -56 -95 -104Z'
export const westCanal = 'M-457 -251 Q-515 -160 -511 -11 Q-545 38 -526 146 Q-492 238 -445 283 Q-437 308 -401 287 Q-216 148 -78 147'
export const eastCanal = 'M83 150 Q178 140 243 170 T416 210 L621 210 Q718 235 715 127'
export const mainRoads: Point[][] = [
  [[-764, 20], [-335, 20], [-335, -237]],
  [[-705, 20], [-705, -287], [-464, -287], [-464, -382], [-138, -382], [-138, -207], [-335, -207]],
  [[-492, 20], [-492, -162], [-138, -162]],
  [[-335, 20], [-335, 200], [-233, 354], [-233, 518], [743, 518]],
  [[-493, 20], [-489, 170], [-363, 358], [-306, 384], [-233, 384]],
  [[-233, 409], [-109, 409], [-109, 323], [115, 323], [115, 511]],
  [[-109, 409], [-109, 518]],
  [[-40, 518], [-40, 700], [-244, 700]],
  [[40, 518], [40, 700], [731, 700]],
  [[0, 692], [0, 749]],
  [[115, 355], [292, 355]],
  [[289, -612], [292, -180], [292, 518]],
  [[91, -395], [490, -395], [490, -609], [88, -609], [88, -407]],
  [[292, -161], [492, -161], [492, 518]],
  [[492, -395], [492, -161], [733, -161]],
  [[292, 235], [759, 235]],
  [[492, 162], [729, 162], [729, -160]]
]
const paths: Point[][] = [
  [[-316, 20], [-119, 20], [-67, 20], [-67, 183]],
  [[-69, 20], [66, 20], [66, 183]],
  [[-66, 117], [66, 117]],
  [[-69, 66], [67, 66]],
  [[0, -43], [0, 131]], [[290, -11], [70, -11], [70, 60]],
  [[-126, -292], [-126, -40], [-158, 23]],
  [[130, -224], [130, -146], [175, -75]],
  [[-724, -210], [-480, -210]], [[-581, -209], [-581, 19]],
  [[-734, -55], [-481, -55]], [[-426, -289], [-147, -289]],
  [[-301, -391], [-301, -198]], [[218, -612], [218, -399]],
  [[102, -502], [489, -502]], [[390, -607], [390, -405]],
  [[581, -158], [581, 168]], [[640, -158], [640, 134]],
  [[530, -51], [725, -51]], [[501, 65], [724, 65]],
  [[-141, -74], [-489, -74]], [[142, -274], [499, -274]],
  [[-111, 313], [-336, 319], [-347, 282], [-184, 188], [-87, 182]],
  [[-117, 400], [107, 400]], [[-117, 483], [107, 483]],
  [[118, 304], [293, 303]], [[309, 372], [735, 372]],
  [[409, 235], [409, 519]], [[614, 232], [614, 510]],
  [[312, 105], [489, 105]], [[336, 104], [336, 232]],
  [[448, -148], [448, 232]], [[-408, 74], [-330, 74]]
]

function pathOf(points: Point[]) {
  const p = new Path2D()
  for (const [x, z] of points) p.lineTo(x, z)
  return p
}

/** 将地面的矢量细节合并到一张贴图，减少材质切换和移动端绘制次数。 */
export function drawGround() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 3072
  const ctx = canvas.getContext('2d')!
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(canvas.width / groundSize, canvas.height / groundSize)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const fill = (path: Path2D, color: string) => {
    ctx.fillStyle = color
    ctx.fill(path)
  }
  const line = (path: Path2D, width: number, color: string) => {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke(path)
  }
  const plot = (x: number, z: number, w: number, d: number, color: string, radius = 3) => {
    const p = new Path2D()
    p.roundRect(x - w / 2, z - d / 2, w, d, radius)
    fill(p, color)
    return p
  }
  const border = pathOf(boundary)
  border.closePath()
  ctx.clip(border)
  fill(border, '#c5ddad')
  line(border, 30, '#e5e6d1')
  line(border, 13, '#f4f0db')

  // 入口广场、南部林荫车位及中轴绿地。
  plot(0, 252, 228, 171, '#e7d9cb')
  plot(0, 417, 218, 188, '#edebdb')
  plot(0, 625, 112, 265, '#e5dacc')
  for (const side of [-1, 1]) {
    plot(65 * side, 416, 62, 150, '#91be84')
    plot(65 * side, 416, 55, 138, '#b7d785')
    for (let i = -2; i <= 2; i++) plot(side * 64 + i * 10, 418, 4, 140, '#a0c675')
    plot(64 * side, 430, 88, 9, '#f6f2e7')
    const x = side === -1 ? -220 : 225
    plot(x, 608, 58, 138, '#a7b8b6')
    for (let i = 0; i < 15; i++) {
      plot(x - 18, 549 + i * 8, 16, 6, '#e3e6dd')
      plot(x + 18, 549 + i * 8, 16, 6, '#e3e6dd')
    }
    plot(122 * side, 611, 131, 136, '#efe5d4')
    plot(36 * side, 70, 41, 75, '#aed079')
  }
  plot(0, 610, 42, 154, '#a1c476')
  for (let i = 0; i < 6; i++) plot(0, 551 + i * 23, 34, 14, i % 2 ? '#d8b7d2' : '#e9dc89')
  for (const [x, z, w, d] of [
    [-592, -141, 202, 298], [-303, -292, 322, 161], [292, -502, 368, 183],
    [611, -13, 213, 298], [192, 67, 172, 154], [-206, 80, 195, 119],
    [377, 46, 143, 218], [626, 372, 191, 215], [399, 367, 142, 207],
    [-441, 150, 114, 202], [-235, -76, 171, 133], [296, -268, 309, 139]
  ]) {
    plot(x, z, w, d, '#dae0bd', 13)
    line(plot(x, z, w - 16, d - 16, '#b9d59c', 9), 8, '#ece7d8')
  }

  for (const points of paths) line(pathOf(points), 8, '#faf3e2')
  for (const path of [
    'M-155 -270 C-68 -344 -23 -393 113 -345 C184 -319 67 -186 190 -100 Q207 -40 131 -19 Q58 1 8 -32 Q-119 15 -136 -60 C-148 -100 -93 -163 -129 -194Z',
    'M-18 -425 C-102 -382 -64 -325 -163 -312',
    'M333 698 Q234 620 312 577 Q420 513 503 579 T539 671 Q413 756 360 545',
    'M-387 382 Q-243 351 -270 497 Q-319 577 -385 493 T-277 439',
    'M-370 288 Q-184 120 -109 188 L-91 294'
  ]) line(new Path2D(path), 8, '#f5e9ce')
  const water = new Path2D(lake)
  line(water, 28, '#a1c781')
  line(water, 14, '#f2e6cb')
  line(water, 6, '#8ec6bf')
  fill(water, '#7fcbd3')
  ctx.save()
  ctx.clip(water)
  line(water, 36, '#97dacf')
  line(water, 15, '#b4e5d4')
  for (let i = 0; i < 115; i++) {
    plot(-122 + i * 73 % 258, -313 + i * 31 % 269, 4 + i % 14, 1.3, '#e2fffa99')
  }
  ctx.restore()
  for (const canal of [westCanal, eastCanal]) {
    const stream = new Path2D(canal)
    line(stream, 39, '#ebead5')
    line(stream, 23, '#9fc4ab')
    line(stream, 18, '#81c8cf')
  }

  const roads = mainRoads.map(pathOf)
  for (const road of roads) line(road, 27, '#f9f6eb')
  for (const road of roads) line(road, 18, '#aab5bc')
  for (const road of roads) line(road, 15, '#bbc5c8')
  ctx.setLineDash([5, 6])
  for (const road of roads) line(road, 1.1, '#fdfcf0')
  ctx.setLineDash([])
  for (const [x, z] of [[-685, 20], [-357, 20], [-314, 20], [318, 235], [520, 235], [29, 517], [-30, 517], [660, 235]]) {
    for (let i = -3; i <= 3; i++) plot(x, z + i * 2.15, 6, 1.15, '#fffdf0')
  }
  for (const [x, z] of [[-657, 192], [635, -333]]) {
    ctx.save()
    ctx.translate(x, z)
    plot(0, 0, 147, 242, '#f6e9d9', 24)
    plot(0, 0, 132, 221, '#dd856a', 66)
    for (let lane = 0; lane < 6; lane++) {
      const r = 63 - lane * 2.8
      const oval = new Path2D()
      oval.roundRect(-r, -r - 44, r * 2, r * 2 + 88, r)
      line(oval, .8, '#fae0d5')
    }
    plot(0, 0, 92, 180, '#74b582', 46)
    for (let i = -3; i <= 3; i++) plot(0, i * 18, 76, 9, '#88c78d', 0)
    ctx.strokeStyle = '#fff9df'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.rect(-38, -60, 76, 120)
    ctx.moveTo(-38, 0)
    ctx.lineTo(38, 0)
    for (const side of [-1, 1]) {
      ctx.rect(-21, 60 * side, 42, -16 * side)
      ctx.rect(-10, 60 * side, 20, -6 * side)
    }
    ctx.moveTo(10, 0)
    ctx.arc(0, 0, 10, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  for (const z of [-524, -187]) {
    for (let i = 0; i < 6; i++) {
      const x = 550 + i * 31
      plot(x, z, 29, 44, '#f7e4c9')
      line(plot(x, z, 23, 38, z < -300 ? '#75b3bb' : '#d99677'), 1, 'white')
      plot(x, z, 23, 1, '#fbf7e8')
      for (const side of [-1, 1]) plot(x, z + side * 13, 8, 9, '#f7e7c6')
    }
  }
  return canvas
}
