import {
  DirectionalLight, HemisphereLight, InstancedMesh, MathUtils, Mesh, OrthographicCamera, PCFShadowMap, Plane,
  Raycaster, Scene, ShadowMaterial, PlaneGeometry, Spherical, Vector2, Vector3, WebGLRenderer
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createModel } from './model'
import { landmarks, narrowOverview, overview, type Landmark, type Point } from './landmarks'

export interface View {
  bearing: number
  overhead: boolean
  zoom: number
  project: (point: Point, height?: number) => Point
}

const radius = 2900
const minimumZoom = .78
const maximumZoom = 10

/** 仅在打开地图时加载。静止时不运行帧循环，建筑物和光源不动，阴影只生成一次。 */
export function createCampusScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext,
  onView: (view: View) => void, onSelect: (place: Landmark) => void) {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 6000)
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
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
  sun.shadow.normalBias = 1.3
  sun.shadow.bias = -.00022
  sun.shadow.radius = 2.5
  const floor = new Mesh(new PlaneGeometry(4500, 4500), new ShadowMaterial({ opacity: .125, color: 0x334155 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -27
  floor.receiveShadow = true
  scene.add(new HemisphereLight(0xf1f7ff, 0xffefdc, 1.96), sun, floor, createModel())

  const orbit = new OrbitControls(camera, canvas)
  orbit.minPolarAngle = .001
  orbit.maxPolarAngle = Math.PI * .4
  orbit.minZoom = minimumZoom
  orbit.maxZoom = maximumZoom
  orbit.rotateSpeed = .52
  orbit.screenSpacePanning = false
  orbit.zoomToCursor = true
  const v = new Vector3()
  const spherical = new Spherical()
  let width = 1
  let height = 1
  let pending = 0
  let animation = 0
  let disposed = false

  function project([x, z]: Point, y = 0): Point {
    v.set(x, y, z).project(camera)
    return [(v.x + 1) * width / 2, (1 - v.y) * height / 2]
  }
  function draw() {
    pending = 0
    if (disposed) return
    const center = orbit.target
    const limit = Math.min(820, 230 + 500 * Math.max(0, camera.zoom - .8))
    v.copy(center)
    center.set(MathUtils.clamp(center.x, -limit, limit), 0, MathUtils.clamp(center.z, -limit, limit))
    camera.position.add(center).sub(v)
    renderer.render(scene, camera)
    onView({ project, bearing: orbit.getAzimuthalAngle(), overhead: orbit.getPolarAngle() < .08, zoom: camera.zoom })
  }
  function requestDraw() {
    if (!pending && !disposed) pending = requestAnimationFrame(draw)
  }
  function resize() {
    const previous = framing()
    width = Math.max(canvas.clientWidth, 1)
    height = Math.max(canvas.clientHeight, 1)
    const frame = framing()
    const scale = Math.min(width / frame.width, height / frame.height)
    camera.right = width / (2 * scale)
    camera.left = -camera.right
    camera.top = height / (2 * scale)
    camera.bottom = -camera.top
    renderer.setSize(width, height, false)
    camera.updateProjectionMatrix()
    if (frame !== previous && camera.zoom === 1 && !animation) reset(false)
    requestDraw()
  }
  function stop() {
    cancelAnimationFrame(animation)
    animation = 0
  }
  function move([x, z]: Point, zoom: number, theta: number, phi: number, animate = true) {
    stop()
    const from = orbit.target.clone()
    const azimuth = orbit.getAzimuthalAngle()
    const polar = orbit.getPolarAngle()
    const originalZoom = camera.zoom
    const targetZoom = MathUtils.clamp(zoom, minimumZoom, maximumZoom)
    const angle = MathUtils.euclideanModulo(theta - azimuth + Math.PI, Math.PI * 2) - Math.PI
    const duration = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 460 : 0
    const start = performance.now()
    function step(now: number) {
      if (disposed) return
      const progress = duration ? MathUtils.clamp((now - start) / duration, 0, 1) : 1
      const t = progress * progress * (3 - 2 * progress)
      orbit.target.set(MathUtils.lerp(from.x, x, t), 0, MathUtils.lerp(from.z, z, t))
      camera.zoom = MathUtils.lerp(originalZoom, targetZoom, t)
      camera.position.setFromSpherical(spherical.set(radius, MathUtils.lerp(polar, phi, t), azimuth + angle * t))
        .add(orbit.target)
      camera.updateProjectionMatrix()
      orbit.update()
      requestDraw()
      animation = progress < 1 ? requestAnimationFrame(step) : 0
    }
    step(start)
  }
  function turn(amount = 0, angle = orbit.getPolarAngle(), factor = 1) {
    move([orbit.target.x, orbit.target.z], camera.zoom * factor, orbit.getAzimuthalAngle() + amount, angle)
  }
  function framing() {
    return width / height < .9 ? narrowOverview : overview
  }
  function reset(animate = true) {
    const { center, angle, tilt } = framing()
    move(center, 1, angle, tilt, animate)
  }
  function focus(point: Point, animate = true) {
    const angle = orbit.getPolarAngle()
    move(point, width < 600 ? 4.1 : 3.35, orbit.getAzimuthalAngle(), angle < .08 ? angle : .96, animate)
  }

  // 地标采用有高度的局部点击平面。无需对每一棵树和每一扇窗做射线检测。
  let down: Point | undefined
  const pointer = new Vector2()
  const ray = new Raycaster()
  const plane = new Plane(new Vector3(0, 1, 0))
  function startPick(event: PointerEvent) {
    down = event.button === 0 && event.isPrimary ? [event.clientX, event.clientY] : undefined
  }
  function endPick(event: PointerEvent) {
    if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return
    const rect = canvas.getBoundingClientRect()
    pointer.set((event.clientX - rect.left) * 2 / width - 1, 1 - (event.clientY - rect.top) * 2 / height)
    ray.setFromCamera(pointer, camera)
    for (const place of landmarks) {
      const [x, z] = place.point
      plane.constant = -place.height / 2
      if (!ray.ray.intersectPlane(plane, v)) continue
      const reach = { 校门: 41, 地标: 97, 教学: 87, 生活: 112, 运动: 90 }[place.category]
      if (Math.hypot(x - v.x, z - v.z) <= reach) {
        onSelect(place)
        break
      }
    }
    down = undefined
  }
  canvas.addEventListener('pointerdown', startPick)
  canvas.addEventListener('pointerup', endPick)
  orbit.addEventListener('change', requestDraw)
  orbit.addEventListener('start', stop)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  reset(false)

  return {
    reset, focus, requestDraw,
    zoom: (factor: number) => turn(0, orbit.getPolarAngle(), factor),
    rotate: (direction: number) => turn(direction * Math.PI / 6),
    toggleTilt: () => turn(0, orbit.getPolarAngle() < .08 ? framing().tilt : .001),
    north: () => turn(-orbit.getAzimuthalAngle()),
    dispose() {
      disposed = true
      stop()
      cancelAnimationFrame(pending)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', startPick)
      canvas.removeEventListener('pointerup', endPick)
      orbit.removeEventListener('change', requestDraw)
      orbit.removeEventListener('start', stop)
      orbit.dispose()
      scene.traverse(node => {
        if (node instanceof InstancedMesh) node.dispose()
        if (!(node instanceof Mesh)) return
        node.geometry.dispose()
        node.material.map?.dispose()
        node.material.dispose()
      })
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
