import {
  BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, IcosahedronGeometry, ExtrudeGeometry,
  Group, Mesh, MeshLambertMaterial, PlaneGeometry, Shape, SRGBColorSpace
} from 'three'
import { buildings, type Block } from './buildings'
import { distantCanopy } from './canopy'
import { drawGround, groundSize } from './grounds'
import { boundary, placeById } from './landmarks'
import { supportWings } from './footprints'
import { southGateDetails, eastGateDetails } from './gateDetails'
import { sportsHallRoof } from './gym'
import { facadeBatch } from './facades'
import { plantTrees, streetFurniture } from './landscape'
import { sportsEquipment } from './sports'
import { batch } from './instances'
import type { View } from './view'

function lowRiseBuildings(box: Block) {
  for (const [index, [x, z, width, depth, floors, angle]] of supportWings.entries()) {
    if (floors > 1) continue // 东侧配楼有单独的屋面和立面
    const roof = z > 0 || index === 1 || (x > 650 && z > -500) ? '#5883ac' : index < 6 ? '#d1d4ce' : '#9eb8c9'
    const height = 3.7 + index % 3 * .35
    box(x, z, width, depth, height, '#dfd6c4', 0, angle)
    box(x, z, width + .6, depth + .6, .5, roof, height, angle)
    if (angle || width <= 16) continue
    const columns = Math.floor(width / 4)
    for (let i = 0; i < columns; i++) {
      box(x + width * ((i + .5) / columns - .5), z + depth / 2, 2.1, .14, 1.6, '#6e808b', 1.2)
    }
  }
}

/** 基础贴图覆盖全校。仅在相机停稳且看得足够近时，重画视野中心的一块地面。
 * 两次取景共用一张画布和纹理，转动相机不触发重画，避免整校常驻超大纹理。 */
function groundDetail(resolution: number) {
  const size = resolution <= 2048 ? 1024 : 1536
  const canvas = document.createElement('canvas')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshLambertMaterial({
    map: texture, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  }))
  mesh.rotation.x = -Math.PI / 2
  mesh.receiveShadow = true
  mesh.visible = false
  let extent = 0
  function update(view: View, moving: boolean) {
    const span = Math.max(68, Math.max(view.width, view.height) * 1.28 / view.scale)
    if (size / span <= 1.35 * resolution / groundSize) {
      mesh.visible = false
      return
    }
    const [x, z] = view.center
    const offset = Math.max(Math.abs(mesh.position.x - x), Math.abs(mesh.position.z - z))
    if (offset > extent * .14 || span > extent * 1.2 || span < extent * .75) {
      if (moving) {
        mesh.visible = false
        return
      }
      drawGround(size, false, { canvas, center: view.center, span })
      texture.needsUpdate = true
      mesh.position.set(x, 0, z)
      mesh.scale.set(span, span, 1)
      extent = span
    }
    mesh.visible = true
  }
  return { mesh, update }
}

export function createModel(resolution: number) {
  const model = new Group()
  const outline = new Shape()
  boundary.forEach(([x, z], i) => i ? outline.lineTo(x, -z) : outline.moveTo(x, -z))
  outline.closePath()
  const base = new Mesh(new ExtrudeGeometry(outline, {
    depth: 12, bevelSize: 5, bevelThickness: 3, bevelSegments: 3
  }), new MeshLambertMaterial({ color: '#f4efdf' }))
  base.rotation.x = -Math.PI / 2
  base.position.y = -15.5
  base.castShadow = true
  model.add(base)

  const ground = drawGround(resolution)
  const texture = new CanvasTexture(ground)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  const lawn = new Mesh(new PlaneGeometry(groundSize, groundSize), new MeshLambertMaterial({ map: texture, alphaTest: .5 }))
  lawn.rotation.x = -Math.PI / 2
  lawn.receiveShadow = true
  const detail = groundDetail(resolution)
  model.add(lawn, detail.mesh)

  const blocks = batch()
  const facades = facadeBatch()
  buildings(blocks.put, facades.add)
  lowRiseBuildings(blocks.put)
  streetFurniture(blocks.put)
  sportsEquipment(blocks.put, facades.add)
  model.add(facades.build(), sportsHallRoof(),
    southGateDetails(...placeById.get('south')!.point), eastGateDetails(...placeById.get('east')!.point))

  const foliage = batch()
  const pines = batch()
  const trunks = batch()
  const canopy = distantCanopy()
  plantTrees(canopy.collect(foliage.put), canopy.collect(pines.put), trunks.put)
  const simplified = canopy.build()
  const structures = blocks.build(new BoxGeometry())
  const trees = [foliage.build(new IcosahedronGeometry(.57)),
    pines.build(new ConeGeometry(.5, 1, 7)), trunks.build(new CylinderGeometry(.31, .5, 1, 5, 1, true))]
  model.add(structures.mesh, simplified.points, ...trees.map(layer => layer.mesh))
  return Object.assign(model, {
    updateGround: detail.update,
    cull(view: View, moving: boolean, slow: boolean) {
      const distant = simplified.update(view, slow)
      structures.cull(view, moving, distant ? 1 : .54)
      for (const layer of trees) {
        layer.mesh.visible = !distant
        if (!distant) layer.cull(view, moving)
      }
    }
  })
}
