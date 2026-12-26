import {
  CanvasTexture, Color, DodecahedronGeometry, ExtrudeGeometry, Group, InstancedMesh, Mesh,
  MeshLambertMaterial, Object3D, PlaneGeometry, Shape, SRGBColorSpace
} from 'three'
import { mountTaiZ, mottoStoneX, nameStoneZ } from './footprints'

/** 仅使用设备字体排字，不加载外部照片、字库或校名字样。 */
function inscription(width: number, height: number, text: string, vertical = false) {
  const canvas = document.createElement('canvas')
  canvas.width = vertical ? 256 : 768
  canvas.height = vertical ? 512 : 128
  const ctx = canvas.getContext('2d')!
  ctx.font = 'bold 110px STKaiti, KaiTi, "Kaiti SC", "Noto Serif CJK SC", serif'
  ctx.fillStyle = '#a4211e'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  for (const [i, char] of Array.from(text).entries()) {
    const x = vertical ? (i < 4 ? 192 : 64) : 64 + i * 128
    ctx.fillText(char, x, vertical ? 64 + i % 4 * 128 : 64)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return new Mesh(new PlaneGeometry(width, height),
    new MeshLambertMaterial({ map: texture, transparent: true, depthWrite: false }))
}

export function southGateDetails(x: number, z: number) {
  const group = new Group()
  group.position.set(x, 0, z)
  const name = inscription(8.65, 1.38, '河北工程大学')
  name.position.set(0, 1.12, nameStoneZ + .514)
  group.add(name)

  // 景观石、草坡、迎客松、石球都以同一多面体绘制。坐标取物体中心。
  const parts: [u: number, y: number, v: number, width: number, height: number, depth: number,
    color: string, angle?: number][] = []
  parts.push([0, 0, mountTaiZ + 2, 43, 6, 29, '#90ae69'])
  // 泰山石位于校内，正面宽约 17.2 米。主要凸面向南，石后为松树。
  parts.push([0, 4.68, mountTaiZ, 17.2, 4.5, 2, '#c5b294'])
  for (const [dx, w, h, angle] of [
    [-6.7, 3.85, 3.1, .06], [-4.1, 4.85, 4.1, -.07], [-1.3, 3.55, 4.37, .08],
    [2.2, 4.44, 3.87, .09], [5.7, 5.9, 3.25, -.04]
  ]) {
    parts.push([dx, 2.46 + h / 2, mountTaiZ + .4, w, h, 1.5, dx < 0 ? '#d5c3a7' : '#cdbaa0', angle])
  }
  for (const s of [-1, 1]) {
    parts.push([s * 11, 2.62, mountTaiZ + 3, 2.9, 2.3, 2.3, '#c7b69a'])
    parts.push([s * 14.5, 1.28, mountTaiZ + 9, 1.8, 1.4, 1.6, '#cfbea3'])
    for (const dz of [16, 26]) {
      parts.push([s * 28.7, 4.3, dz, 4.4, 3.55, 4.2, dz < 20 ? '#91af51' : '#b2bc56'])
    }
    parts.push([s * 6.9, .91, nameStoneZ, 1.8, 1.55, 1.75, '#53845c'])
    for (let j = 0; j < 7; j++) parts.push([s * 28.7, .32, 1 + j * 1.58, .63, .64, .63, '#e4ded1'])
    for (let j = 0; j < 6; j++) parts.push([s * 9.95, .32, nameStoneZ - 3 + j * 1.8, .63, .64, .63, '#e4ded1'])
  }
  for (let j = -4; j <= 4; j++) parts.push([j * 2, .32, nameStoneZ + 6, .63, .64, .63, '#e4ded1'])
  for (const u of [-10, 0, 10]) {
    const y = u === 0 ? 8.9 : 6.3
    parts.push([u, y / 2 + .6, mountTaiZ - 2, .49, y - .5, .52, '#735647'])
    parts.push([u, y, mountTaiZ - 2, 5.9, 1.82, 3.75, '#407558'])
    parts.push([u - .96, y - 1.6, mountTaiZ - 2.3, 4.9, 1.47, 3.2, '#4d8056'])
    parts.push([u + 1.48, y - 2.7, mountTaiZ - 2.1, 4.3, 1.34, 2.9, '#437754'])
  }
  const mesh = new InstancedMesh(new DodecahedronGeometry(.535), new MeshLambertMaterial(), parts.length)
  const object = new Object3D()
  const color = new Color()
  parts.forEach(([u, y, v, w, h, d, tone, angle = 0], i) => {
    object.position.set(u, y, v)
    object.scale.set(w, h, d)
    object.rotation.y = angle
    object.updateMatrix()
    mesh.setMatrixAt(i, object.matrix)
    mesh.setColorAt(i, color.set(tone))
  })
  mesh.castShadow = mesh.receiveShadow = true
  group.add(mesh)
  return group
}

export function eastGateDetails(x: number, z: number) {
  const group = new Group()
  group.position.set(x + mottoStoneX, .24, z)
  // 面向校园，西面刻两行竖排校训，顶部沿自然坡面斜收。
  group.rotation.y = -Math.PI / 2
  const shape = new Shape()
  shape.moveTo(-2.7, .1)
  shape.lineTo(-2.58, 1.75)
  shape.lineTo(-1.35, 2.43)
  shape.lineTo(-.26, 2.98)
  shape.lineTo(.38, 2.95)
  shape.lineTo(2.49, 1.62)
  shape.lineTo(2.62, .1)
  shape.closePath()
  const stone = new Mesh(new ExtrudeGeometry(shape, {
    depth: .72, bevelSize: .1, bevelThickness: .1, bevelSegments: 1
  }), new MeshLambertMaterial({ color: '#b5b4ac' }))
  stone.position.z = -.36
  stone.castShadow = stone.receiveShadow = true
  const motto = inscription(1.1, 2.25, '崇德尚善精工铸新', true)
  motto.position.set(0, 1.49, .474)
  group.add(stone, motto)
  return group
}
