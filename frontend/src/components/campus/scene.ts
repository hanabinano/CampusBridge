import {
  DirectionalLight, HemisphereLight, InstancedMesh, Mesh, OrthographicCamera, PCFShadowMap, Scene,
  ShadowMaterial, PlaneGeometry, Points, WebGLRenderer, type BufferGeometry, type Material, type Texture
} from 'three'
import { createModel } from './model'
import { gateApproaches } from './approaches'
import type { View } from './view'

/** 仅在打开地图时加载。静止时不运行帧循环，建筑物和光源不动，阴影只生成一次。 */
export function createCampusScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 6000)
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const sun = new DirectionalLight(0xfff4dc, 2.18)
  sun.position.set(-720, 1200, 660)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -1140, right: 1140, top: 1120, bottom: -1120, near: 10, far: 3200 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .8
  sun.shadow.bias = -.00022
  sun.shadow.radius = 2.5
  const floor = new Mesh(new PlaneGeometry(4500, 4500), new ShadowMaterial({ opacity: .125, color: 0x334155 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -20
  floor.receiveShadow = true
  const mapSize = Math.min(renderer.capabilities.maxTextureSize, canvas.clientWidth < 640 ? 2048 : 3200)
  const model = createModel(mapSize)
  const entrances = gateApproaches()
  scene.add(entrances.root)
  scene.add(new HemisphereLight(0xf1f7ff, 0xffefdc, 1.85), sun, floor, model)

  let width = 0
  let height = 0
  let previousFrame = 0
  let slowFrames = 0
  const radius = 2900

  function render(view: View, moving = false) {
    const now = performance.now()
    if (!moving) slowFrames = 0
    if (moving && previousFrame && now - previousFrame > 48) slowFrames++
    previousFrame = moving ? now : 0
    // 连续帧耗时较高时临时降低绘制分辨率。标签保持清晰，操作结束立即恢复。
    const slow = moving && slowFrames >= 2
    const budget = moving ? (slow ? 430_000 : 1_750_000) : 4_200_000
    const ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(budget / (view.width * view.height)))
    if (width !== view.width || height !== view.height || renderer.getPixelRatio() !== ratio) {
      width = view.width
      height = view.height
      renderer.setDrawingBufferSize(width, height, ratio)
    }
    const { center: [x, z], tilt, bearing, scale } = view
    camera.right = width / (2 * scale)
    camera.left = -camera.right
    camera.top = height / (2 * scale)
    camera.bottom = -camera.top
    const sin = Math.sin(bearing)
    const cos = Math.cos(bearing)
    const distance = Math.sin(tilt) * radius
    camera.position.set(x + distance * sin, radius * Math.cos(tilt), z + distance * cos)
    // 俯视时视线与世界 Y 轴平行，显式给出画面向上方向，避免相机翻转。
    camera.up.set(-sin * Math.cos(tilt), Math.sin(tilt), -cos * Math.cos(tilt))
    camera.lookAt(x, 0, z)
    camera.updateProjectionMatrix()
    // 第一次必须把完整校园提交给阴影相机，即使用户从某栋楼的近景链接进入。
    if (!renderer.shadowMap.needsUpdate) model.cull(view, moving, slow)
    model.updateGround(view, moving)
    entrances.setZoom(view.zoom)
    renderer.render(scene, camera)
  }

  return {
    render,
    dispose() {
      const geometries = new Set<BufferGeometry>()
      const materials = new Set<Material & { map?: Texture | null }>()
      scene.traverse(node => {
        if (node instanceof InstancedMesh) node.dispose()
        if (!(node instanceof Mesh || node instanceof Points)) return
        geometries.add(node.geometry)
        materials.add(node.material)
      })
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) {
        material.map?.dispose()
        material.dispose()
      }
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
