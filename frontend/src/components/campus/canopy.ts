import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Points, PointsMaterial, SRGBColorSpace } from 'three'
import type { Block } from './buildings'
import type { View } from './view'

/** 低帧率设备远眺时，每棵树冠只有几像素。暂时用同色点代替多面体，树的位置和高度不变。 */
export function distantCanopy() {
  const positions: number[] = []
  const colors: number[] = []
  const color = new Color()
  function collect(draw: Block): Block {
    return (x, z, width, depth, height, tone, base = 0, rotation = 0) => {
      draw(x, z, width, depth, height, tone, base, rotation)
      positions.push(x, base + height / 2, z)
      color.set(tone)
      colors.push(color.r, color.g, color.b)
    }
  }
  function build() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')!
    const tint = ctx.createRadialGradient(11, 9, 2, 16, 16, 17)
    tint.addColorStop(0, '#ffffff')
    tint.addColorStop(.6, '#f0f0ec')
    tint.addColorStop(1, '#c6c9ce')
    ctx.fillStyle = tint
    ctx.fill(new Path2D('M2 9L13 1L26 4L32 17L24 30L9 31L0 21Z'))
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    const points = new Points(geometry, new PointsMaterial({
      map, alphaTest: .35, sizeAttenuation: false, vertexColors: true
    }))
    points.visible = false
    return {
      points,
      update(view: View, low: boolean) {
        points.visible = low && view.scale < 1
        points.material.size = 7.1 * view.scale
        return points.visible
      }
    }
  }
  return { collect, build }
}
