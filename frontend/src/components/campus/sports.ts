import type { Block } from './buildings'
import type { AddSurface } from './facades'
import { placeById } from './landmarks'

export const tracks = ['track-west', 'track-east'].map(id => placeById.get(id)!)

type Court = [x: number, z: number, type: 'tennis' | 'basketball' | 'volleyball']
export const courts: Court[] = []
for (let i = 0; i < 4; i++) {
  courts.push([678 + i * 18, -364, 'basketball'], [679 + i * 17, -327, 'tennis'], [679 + i * 17, -293, 'tennis'])
}
for (const x of [715, 733]) {
  for (const z of [-58.5, -29]) courts.push([x, z, 'basketball'])
}
for (let i = 0; i < 3; i++) {
  courts.push([561 + i * 14, -63, 'volleyball'])
  for (const z of [-224, -198]) courts.push([-554 + i * 14, z, 'volleyball'])
  for (const z of [-227, -197]) courts.push([-504 + i * 18, z, 'basketball'])
}

/** 两侧的球场有不同的面层颜色。跑道由两个半圆和 84.4 米长的直道组成。 */
export function sportsGround(ctx: CanvasRenderingContext2D) {
  function rect(x: number, z: number, w: number, d: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x - w / 2, z - d / 2, w, d)
  }
  function circle(x: number, z: number, r: number) {
    ctx.beginPath()
    ctx.arc(x, z, r, 0, 2 * Math.PI)
    ctx.stroke()
  }
  function oval(r: number) {
    const path = new Path2D()
    path.roundRect(-r, -r - 42.2, r * 2, 84.4 + r * 2, r)
    return path
  }
  ctx.save()
  ctx.strokeStyle = '#fffcf1'
  for (const { id, point } of tracks) {
    const west = id === 'track-west'
    ctx.save()
    ctx.translate(...point)
    rect(0, 0, 105, 187, '#efecde')
    rect(0, 0, 101, 183, west ? '#9dc1d1' : '#80b8a6')
    ctx.fillStyle = west ? '#739abb' : '#cc6852'
    ctx.fill(oval(46.8))
    ctx.lineWidth = .29
    for (let i = 0; i <= 8; i++) ctx.stroke(oval(36.6 + i * 1.22))
    for (const sign of [-1, 1]) {
      rect(sign * 41.5, sign * 41.5, 10, .61, 'white')
      rect(sign * 41.5, -sign * 39, 10, .45, 'white')
    }
    ctx.clip(oval(36.4))
    rect(0, 0, 74, 112, '#5b9b67')
    for (let i = -3; i <= 3; i++) rect(0, 16 * i, 74, 8, '#7ab564')
    ctx.lineWidth = .73
    ctx.strokeRect(-34, -52.5, 68, 105)
    rect(0, 0, 68, .75, 'white')
    circle(0, 0, 9.15)
    for (const sign of [-1, 1]) {
      ctx.strokeRect(-20, sign * 52.5, 40, -sign * 16.5)
      ctx.strokeRect(-9.1, sign * 52.5, 18.2, -sign * 5.5)
      ctx.beginPath()
      ctx.arc(0, sign * 41.5, 9.15, sign === 1 ? 3.79 : .65, sign === 1 ? 5.64 : 2.49)
      ctx.stroke()
      rect(0, sign * 41.5, 1, 1, 'white')
    }
    ctx.restore()
  }
  ctx.lineWidth = .52
  function court([x, z, type]: Court) {
    const basket = type === 'basketball'
    const tennis = type === 'tennis'
    const width = basket ? 15 : tennis ? 11 : 9
    const length = basket ? 28 : tennis ? 24 : 18
    rect(x, z, width + (basket ? 2.6 : 3.6), length + (basket ? 1.5 : 5.3), tennis ? '#619f90' : '#c6795d')
    rect(x, z, width, length, tennis ? '#527fa3' : basket ? '#88a678' : '#e18a64')
    ctx.strokeRect(x - width / 2, z - length / 2, width, length)
    rect(x, z, width, .5, '#fffbe8')
    if (basket) circle(x, z, 1.8)
    for (const sign of [-1, 1]) {
      if (basket) {
        rect(x, z + sign * 11, 5, 5.6, '#c97056')
        ctx.strokeRect(x - 2.5, z + sign * 14, 5, -sign * 5.7)
        circle(x, z + sign * 8.3, 1.8)
        ctx.beginPath()
        ctx.arc(x, z + sign * 12.5, 6.4, sign === 1 ? Math.PI : 0, sign === 1 ? Math.PI * 2 : Math.PI)
        ctx.stroke()
      } else {
        rect(x, z + sign * (tennis ? 6 : 3), tennis ? 8 : 9, .45, '#fffbe8')
        if (tennis) {
          rect(x + sign * 4, z, .5, 24, '#fffbe8')
          rect(x, z, .5, 12, '#fffbe8')
        }
      }
    }
  }
  rect(705, -326, 74, 110, '#eeeadc')
  rect(651, -305, 30, 63, '#eadaca')
  courts.forEach(court)
  rect(-671, -292, 54, 90, '#649c69')
  for (let i = -1; i <= 1; i++) {
    for (const sign of [-1, 1]) ctx.strokeRect(-694 + (sign + 1) * 12, -304 + i * 28, 22, 25)
  }
  ctx.restore()
}

/** 篮板、网柱与地面划线共用同一组中心点。网面共用一张透明网格贴图。 */
export function sportsEquipment(box: Block, surface: AddSurface) {
  const frame = '#387464'
  const white = '#f4f7ea'
  for (const [x, z, kind] of courts) {
    if (kind === 'basketball') {
      for (const end of [-1, 1]) {
        const post = z + end * 14.42
        const board = z + end * 12.8
        box(x, post, .69, .62, .76, frame)
        box(x, post, .23, .25, 3.33, frame)
        box(x, post - end * .82, .19, 1.76, .19, frame, 3.15)
        box(x, board, 1.83, .09, 1.17, '#dcebee', 2.9)
        box(x, board, 1.9, .13, .08, frame, 2.9)
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4
          box(x + .24 * Math.sin(angle), board - end * .32 + .24 * Math.cos(angle), .219, .05, .05, '#c24b2d', 3.05, angle)
        }
      }
    } else {
      const tennis = kind === 'tennis'
      const width = tennis ? 12.7 : 10
      const top = tennis ? 1.03 : 2.38
      for (const side of [-1, 1]) box(x + side * width / 2, z, .16, .16, top + .19, frame)
      surface('net', x, z, width, .96, top - .96, 0, width, 1)
      box(x, z, width, .07, .082, white, top - .04)
    }
  }
  for (const [x, z, width, depth] of [[705, -326, 74, 110], [724, -44, 36, 59], [-487, -212, 55, 60], [575, -63, 43, 24]]) {
    for (const side of [-1, 1]) {
      const u = x + width * side / 2
      const v = z + depth * side / 2
      surface('net', x, v, width, 3.48, .14, 0, width * .75, 2.6)
      surface('net', u, z, depth, 3.48, .14, Math.PI / 2, depth * .75, 2.6)
      for (let i = 0; i < Math.ceil(width / 6); i++) box(x - width / 2 + 6 * i, v, .16, .16, 3.72, frame)
      for (let i = 0; i < Math.ceil(depth / 6); i++) box(u, z - depth / 2 + 6 * i, .16, .16, 3.72, frame)
      box(x, v, width, .14, .11, frame, 3.61)
      box(u, z, .14, depth, .11, frame, 3.61)
    }
  }
  for (const { point: [x, z] } of tracks) {
    for (const sign of [-1, 1]) {
      const goal = z + sign * 52.5
      surface('net', x, goal + sign * 1.8, 7.4, 2.44, 0, 0, 6, 2)
      box(x, goal + sign * 1.8, 7.55, .15, .17, white, 2.35)
      box(x, goal, 7.7, .25, .26, '#fcfff5', 2.44)
      for (const side of [-1, 1]) {
        box(x + side * 3.7, goal, .24, .24, 2.5, '#fcfff5')
        box(x + side * 3.7, goal + sign * .9, .15, 1.8, .15, white, 2.34)
        surface('net', x + side * 3.7, goal + sign * .9, 1.8, 2.44, 0, Math.PI / 2, 1.5, 2)
        const u = x + side * 49
        const v = z + sign * 64
        box(u, v, .55, .55, 20, '#e9eae2')
        box(u, v, 5.6, 1, 2.2, '#7a8b92', 20)
        for (let i = -2; i <= 2; i++) box(u + i, v - sign * .65, .76, .35, 1.8, '#fffbdb', 20.2)
      }
    }
  }
  // 三餐东侧，蓝色桌面与球场之间留出通道。
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      const x = 641 + 6.3 * i
      const z = -331 + 8 * j
      box(x, z, 1.45, 2.3, .8, '#ab5c48')
      box(x, z, 1.85, 3.1, .2, '#3b80b4', .8)
      box(x, z, 2, .08, .28, '#efede3', 1)
    }
  }
}
