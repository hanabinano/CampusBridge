import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, ExtrudeGeometry,
  Group, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, Shape, SRGBColorSpace,
  type BufferGeometry
} from 'three'
import { buildings, type Block } from './buildings'
import { drawGround, groundSize } from './grounds'
import { boundary } from './landmarks'

interface Instance {
  x: number
  z: number
  width: number
  depth: number
  height: number
  color: string
  base: number
  angle: number
}

function batch() {
  const instances: Instance[] = []
  const put: Block = (x, z, width, depth, height, color, base = 0, angle = 0) => {
    instances.push({ x, z, width, depth, height, color, base, angle })
  }
  function mesh(geometry: BufferGeometry) {
    const group = new InstancedMesh(geometry, new MeshLambertMaterial(), instances.length)
    const object = new Object3D()
    const shade = new Color()
    instances.forEach(({ x, z, width, depth, height, color, base, angle }, index) => {
      object.position.set(x, base + height / 2, z)
      object.rotation.y = angle
      object.scale.set(width, height, depth)
      object.updateMatrix()
      group.setMatrixAt(index, object.matrix)
      group.setColorAt(index, shade.set(color))
    })
    group.castShadow = group.receiveShadow = true
    return group
  }
  return { put, mesh, instances }
}

function plantTrees(model: Group, ground: HTMLCanvasElement, blocks: Instance[]) {
  // 固定种子确保每次打开，预览图和可交互场景里的树木位置都一致。
  let seed = 1978
  const random = () => {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0
    return seed / 4294967296
  }
  const foliage = batch()
  const pines = batch()
  const trunks = batch()
  const greens = ['#78ab65', '#93bc70', '#58936d', '#82af67', '#a9c569', '#648f61', '#95ba54']
  const bloom = ['#eda5b0', '#ffc4cc', '#f6b4c3', '#fed7d0']

  // 从地面纹理提取可种植的草地，排除楼体、人行道和球场。
  const mask = document.createElement('canvas')
  mask.width = mask.height = 700
  const ctx = mask.getContext('2d')!
  ctx.drawImage(ground, 0, 0, mask.width, mask.height)
  ctx.translate(mask.width / 2, mask.height / 2)
  ctx.scale(mask.width / groundSize, mask.height / groundSize)
  const clear = (x: number, z: number, width: number, depth: number) =>
    ctx.clearRect(x - width / 2, z - depth / 2, width, depth)
  for (const block of blocks) {
    if (block.base < 2 && block.width > 6 && block.depth > 6) {
      clear(block.x, block.z, block.width + 10, block.depth + 10)
    }
  }
  clear(0, 241, 205, 161)
  clear(-657, 192, 160, 250)
  clear(635, -333, 160, 250)
  const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data
  const size = mask.width / groundSize
  for (let z = -742; z < 751; z += 15) {
    for (let x = -758; x < 764; x += 15) {
      const px = x + random() * 10
      const pz = z + random() * 10
      const index = 4 * (Math.floor(mask.height / 2 + pz * size) * mask.width + Math.floor(mask.width / 2 + px * size))
      const [red, green, blue, alpha] = pixels.subarray(index, index + 4)
      if (alpha < 244 || green - red < 10 || green - blue < 17 || green < 189) continue
      const lakeside = (px / 170) ** 2 + ((pz + 170) / 194) ** 2 < 1.5
      const garden = (pz > 536 && px > 260 && px < 526) || (pz > 325 && px < -239)
      const boulevard = Math.abs(px) < 110 && pz > 323
      if (random() > (garden || lakeside ? .84 : .56) || boulevard) continue
      const flowers = random() < (garden ? .68 : lakeside ? .28 : .07)
      const palette = flowers ? bloom : greens
      const height = 10 + random() * 10
      const width = height * (.65 + random() * .38)
      const color = palette[Math.floor(random() * palette.length)]
      if (random() > .73 && !flowers) {
        pines.put(px, pz, width * .75, width * .75, height * 1.27, color, 2)
      } else {
        foliage.put(px, pz, width, width, height * .79, color, height * .24, random() * 3)
      }
      trunks.put(px, pz, 1.8, 1.8, height * .47, '#8f745c')
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      for (const x of [43, 87]) {
        const z = 342 + i * 15
        pines.put(x * side, z, 11, 11, 20, i % 2 ? '#589369' : '#6a9f6c', 2)
        trunks.put(x * side, z, 2, 2, 5, '#856344')
      }
    }
    for (let i = 0; i < 7; i++) {
      foliage.put(side * 67, 349 + i * 23, 17, 17, 13, bloom[i % 4], 3)
    }
  }
  model.add(foliage.mesh(new DodecahedronGeometry(.54)), pines.mesh(new ConeGeometry(.5, 1, 7)),
    trunks.mesh(new CylinderGeometry(.4, .5, 1, 5)))
}

export function createModel() {
  const model = new Group()
  const outline = new Shape()
  boundary.forEach(([x, z], i) => i ? outline.lineTo(x, -z) : outline.moveTo(x, -z))
  outline.closePath()
  const base = new Mesh(new ExtrudeGeometry(outline, {
    depth: 16, bevelSize: 7, bevelThickness: 4, bevelSegments: 4
  }), new MeshLambertMaterial({ color: '#f4efdf' }))
  base.rotation.x = -Math.PI / 2
  base.position.y = -20.5
  base.castShadow = true
  model.add(base)

  const ground = drawGround()
  const texture = new CanvasTexture(ground)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  const lawn = new Mesh(new PlaneGeometry(groundSize, groundSize), new MeshLambertMaterial({ map: texture, alphaTest: .5 }))
  lawn.rotation.x = -Math.PI / 2
  lawn.receiveShadow = true
  model.add(lawn)

  const blocks = batch()
  buildings(blocks.put)
  model.add(blocks.mesh(new BoxGeometry()))
  plantTrees(model, ground, blocks.instances)
  return model
}
