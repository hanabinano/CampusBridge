import { Color, DynamicDrawUsage, InstancedMesh, MeshLambertMaterial, Object3D, type BufferGeometry } from 'three'
import type { Block } from './buildings'
import type { View } from './view'

/**
 * 相同几何体共用一次绘制。按每个构件的保守包围球裁剪，把可见的矩阵和颜色放在缓冲区前部。
 * 材质分组及 GPU 缓冲不随相机变化而重新创建，纯旋转且可见集合不变时无需上传。
 */
export function batch() {
  const transforms: number[] = []
  const colors: number[] = []
  const spheres: number[] = []
  const object = new Object3D()
  const shade = new Color()
  const put: Block = (x, z, w, d, h, color, base = 0, angle = 0) => {
    const y = base + h / 2
    object.position.set(x, y, z)
    object.rotation.y = angle
    object.scale.set(w, h, d)
    object.updateMatrix()
    transforms.push(...object.matrix.elements)
    shade.set(color)
    colors.push(shade.r, shade.g, shade.b)
    // 最大投影宽度的上界。交互时才简化不足一个像素的细杆和檐线。
    const thickness = Math.max(Math.min(w, d), Math.min(d, h), Math.min(w, h))
    spheres.push(x, y, z, .6 * Math.hypot(w, d, h), thickness)
  }

  function build(geometry: BufferGeometry) {
    const count = colors.length / 3
    const mesh = new InstancedMesh(geometry, new MeshLambertMaterial(), count)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.setColorAt(0, shade)
    const matrices = mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    const tints = mesh.instanceColor!.setUsage(DynamicDrawUsage)
    matrices.array.set(transforms)
    tints.array.set(colors)
    const order = Uint32Array.from({ length: count }, (_, i) => i)

    function cull(view: View, moving: boolean, threshold = .54) {
      const { bearing, tilt, center, width, height, scale } = view
      const c = Math.cos(bearing)
      const s = Math.sin(bearing)
      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      const right = width / (2 * scale)
      const bottom = height / (2 * scale)
      const limit = moving ? threshold / scale : 0
      let visible = 0
      let changed = false
      for (let i = 0; i < count; i++) {
        const j = 5 * i
        if (spheres[j + 4] < limit) continue
        const dx = spheres[j] - center[0]
        const dz = spheres[j + 2] - center[1]
        const r = spheres[j + 3]
        if (Math.abs(dx * c - dz * s) > right + r ||
          Math.abs((dx * s + dz * c) * ct - spheres[j + 1] * st) > bottom + r) continue
        if (order[visible] !== i) {
          order[visible] = i
          changed = true
          for (let k = 0; k < 16; k++) matrices.array[16 * visible + k] = transforms[16 * i + k]
          for (let k = 0; k < 3; k++) tints.array[3 * visible + k] = colors[3 * i + k]
        }
        visible++
      }
      mesh.count = visible
      if (!changed) return
      matrices.addUpdateRange(0, visible * 16)
      tints.addUpdateRange(0, visible * 3)
      matrices.needsUpdate = tints.needsUpdate = true
    }
    return { mesh, cull }
  }
  return { put, build }
}
