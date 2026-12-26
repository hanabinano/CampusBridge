import { pickPlace } from './geometry'
import type { Landmark, Point } from './landmarks'
import { placeFromKey } from './residences'
import {
  boundPose, clamp, closeUpPose, closeUps, flatMaximumZoom, focusPose, initialPose, makeView, maximumZoom, minimumZoom, type Pose, type View
} from './view'

type Options = {
  flat: boolean
  panMode: () => boolean
  onView: (view: View, moving: boolean) => void
  onSelect: (place: Landmark) => void
  onGround?: (point: Point) => void
  onGesture?: () => void
  onHover: (place?: Landmark) => void
}

const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const lerp = (from: number, to: number, t: number) => from + (to - from) * t

/** 3D 与静态图共用控制器。只有相机发生变化时才请求下一帧。 */
export function createControls(element: HTMLElement, { flat, panMode, onView, onSelect, onGround, onGesture, onHover }: Options) {
  let width = Math.max(1, element.clientWidth)
  let height = Math.max(1, element.clientHeight)
  let pose = initialPose(width, height, flat)
  let destination = pose
  let focused: Landmark | undefined
  let close = false
  let overview = true
  let previousAngles = pose
  let frame = 0
  let animation = 0
  let wheelTimer = 0
  let moving = false
  const view = () => makeView(width, height, pose, flat)
  const limitZoom = (zoom: number) => clamp(zoom, minimumZoom, flat ? flatMaximumZoom : maximumZoom)

  function render() {
    frame = 0
    moving = !!(animation || pointers.size || wheelTimer)
    onView(view(), moving)
  }

  function update(next: Pose) {
    pose = boundPose(next, width, height, flat)
    if (!frame) frame = requestAnimationFrame(render)
  }

  function interrupt() {
    cancelAnimationFrame(animation)
    animation = 0
    destination = pose
    focused = undefined
    overview = false
  }

  function move(next: Pose, animate = true) {
    cancelAnimationFrame(animation)
    // 连续按方向键必须从最终可见的边界继续，不能累积越界的目标坐标。
    next = destination = boundPose(next, width, height, flat)
    onHover()
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animation = 0
      update(next)
      return
    }
    const start = performance.now()
    const from = pose
    const delta = next.bearing - from.bearing
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta))
    const duration = next.center === from.center ? 210 : 430
    function step(time: number) {
      const progress = clamp((time - start) / duration, 0, 1)
      const t = progress * progress * (3 - 2 * progress)
      // 按比例变焦，避免跨越校园时在高倍视图下横扫大片建筑。
      const zoom = from.zoom * (next.zoom / from.zoom) ** t
      const travel = t * next.zoom / lerp(from.zoom, next.zoom, t)
      update(progress === 1 ? next : {
        center: [lerp(from.center[0], next.center[0], travel), lerp(from.center[1], next.center[1], travel)],
        zoom, bearing: from.bearing + angle * t, tilt: lerp(from.tilt, next.tilt, t)
      })
      animation = progress === 1 ? 0 : requestAnimationFrame(step)
    }
    animation = requestAnimationFrame(step)
  }

  function reset(animate = true) {
    overview = true
    focused = undefined
    move(initialPose(width, height, flat), animate)
  }

  function focus(place: Landmark, animate = true, detail = false) {
    overview = false
    focused = place
    close = detail
    const shot = detail && !flat ? closeUps[place.id] : undefined
    move(shot ? closeUpPose(shot, width, height) : focusPose(place, width, height, flat, destination.tilt === 0), animate)
  }

  function adjust(change: Partial<Pose>, animate = true) {
    overview = false
    focused = undefined
    move({ ...destination, ...change }, animate)
  }

  // 先投影再取包围盒，静态全图和可旋转的 3D 图都能容纳两段路线。
  function fit(points: Point[], animate = true) {
    if (!points.length) return reset(animate)
    const base = initialPose(width, height, flat)
    const { bearing, tilt } = flat ? base : { bearing: 0, tilt: destination.tilt ? .35 : 0 }
    const projection = makeView(width, height, { ...base, tilt, bearing, zoom: 1 }, flat)
    const pixels = points.map(point => projection.project(point))
    const xs = pixels.map(p => p[0]), ys = pixels.map(p => p[1])
    const left = Math.min(...xs), right = Math.max(...xs)
    const top = Math.min(...ys), bottom = Math.max(...ys)
    const zoom = limitZoom(Math.min(6, Math.max(60, width - 128) / Math.max(1, right - left),
      Math.max(60, height - 172) / Math.max(1, bottom - top)))
    const center = projection.unproject([(left + right) / 2, (top + bottom) / 2 - 8 / zoom])
    adjust({ center, zoom, bearing, tilt }, animate)
  }

  function toggleTilt() {
    if (flat) return
    const overhead = destination.tilt !== 0
    if (overhead) previousAngles = destination
    if (focused) {
      close = false
      return move(focusPose(focused, width, height, flat, overhead))
    }
    if (overview) return move(initialPose(width, height, flat, overhead))
    const { bearing, tilt } = previousAngles
    move({ ...destination, bearing: overhead ? 0 : bearing, tilt: overhead ? 0 : tilt })
  }

  function rotate(angle: number) {
    if (flat) return
    adjust({ bearing: destination.bearing + angle * Math.PI / 6 })
  }

  function pan(dx: number, dy: number) {
    const current = makeView(width, height, destination, flat)
    adjust({ center: current.unproject([width / 2 + dx, height / 2 + dy]) })
  }

  function resize() {
    if (width === element.clientWidth && height === element.clientHeight) return
    width = Math.max(1, element.clientWidth)
    height = Math.max(1, element.clientHeight)
    if (focused) focus(focused, false, close)
    else if (overview) move(initialPose(width, height, flat, destination.tilt === 0), false)
    else move(destination, false)
    // ResizeObserver 在本帧绘制之前触发，同步更新投影，避免横竖屏切换时沿用上一帧的标注。
    cancelAnimationFrame(frame)
    render()
  }

  // 以指针或双指中点为锚。倾斜时竖直平移的米数也要随视角改变。
  function drag(from: Point, to: Point, factor = 1) {
    const anchor = view().unproject(from)
    const zoom = limitZoom(pose.zoom * factor)
    const [x, z] = makeView(width, height, { ...pose, zoom }, flat).unproject(to)
    update({ ...pose, zoom, center: [pose.center[0] + anchor[0] - x, pose.center[1] + anchor[1] - z] })
    destination = pose
  }

  const pointers = new Map<number, Point>()
  let tap: { origin: Point, marker?: Landmark } | undefined
  let panning = false

  function clientPoint(event: MouseEvent): Point {
    const rect = element.getBoundingClientRect()
    return [event.clientX - rect.left, event.clientY - rect.top]
  }

  function markerAt(event: PointerEvent) {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-place]') : null
    return button ? placeFromKey(button.dataset.target ?? button.dataset.place!) : undefined
  }

  function down(event: PointerEvent) {
    if (event.button !== 0 && event.button !== 2) return
    interrupt()
    onHover()
    const point = clientPoint(event)
    pointers.set(event.pointerId, point)
    tap = event.button === 0 && event.isPrimary && pointers.size === 1
      ? { origin: point, marker: markerAt(event) } : undefined
    const secondary = event.button === 2 || event.shiftKey || event.ctrlKey
    panning = flat || pose.tilt === 0 || secondary !== panMode()
    element.setPointerCapture(event.pointerId)
  }

  function motion(event: PointerEvent) {
    const previous = pointers.get(event.pointerId)
    const point = clientPoint(event)
    if (!previous) {
      if (!pointers.size && !animation && event.pointerType === 'mouse' && !event.buttons) {
        onHover(markerAt(event) ?? pickPlace(view(), point))
      }
      return
    }
    if (tap && distance(tap.origin, point) <= (event.pointerType === 'touch' ? 7 : 4)) return
    onGesture?.()
    tap = undefined
    pointers.set(event.pointerId, point)
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)![1]
      const factor = Math.max(8, distance(other, point)) / Math.max(8, distance(other, previous))
      drag(midpoint(previous, other), midpoint(point, other), factor)
    } else if (pointers.size === 1) {
      if (panning) drag(previous, point)
      else {
        const bearing = pose.bearing - (point[0] - previous[0]) * 3.3 / Math.min(width, height)
        const tilt = clamp(pose.tilt - (point[1] - previous[1]) * 2.2 / height, .08, 1.38)
        update({ ...pose, bearing, tilt })
        destination = pose
      }
    }
  }

  function release(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return
    const point = clientPoint(event)
    const press = tap
    const click = press && event.type === 'pointerup' && distance(point, press.origin) <= (event.pointerType === 'touch' ? 7 : 4)
    tap = undefined
    if (!pointers.size && moving) update(pose)
    if (!click) return
    const place = press.marker ?? pickPlace(view(), point)
    if (place) onSelect(place)
    else onGround?.(view().unproject(point))
  }

  function wheel(event: WheelEvent) {
    onGesture?.()
    event.preventDefault()
    interrupt()
    onHover()
    const point = clientPoint(event)
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1)
    window.clearTimeout(wheelTimer)
    wheelTimer = window.setTimeout(() => {
      wheelTimer = 0
      if (moving) update(pose)
    }, 135)
    drag(point, point, Math.exp(-clamp(delta, -300, 300) * (event.ctrlKey ? .009 : .0016)))
  }

  const observer = new ResizeObserver(resize)
  observer.observe(element)
  const events = new AbortController()
  const { signal } = events
  element.addEventListener('pointerdown', down, { signal })
  element.addEventListener('pointermove', motion, { signal })
  element.addEventListener('pointerup', release, { signal })
  element.addEventListener('pointercancel', release, { signal })
  element.addEventListener('lostpointercapture', release, { signal })
  element.addEventListener('pointerleave', () => onHover(), { signal })
  element.addEventListener('contextmenu', event => event.preventDefault(), { signal })
  element.addEventListener('wheel', wheel, { passive: false, signal })
  reset(false)
  return {
    reset, focus, fit, rotate, pan, toggleTilt,
    zoom: (factor: number) => adjust({ zoom: limitZoom(destination.zoom * factor) }),
    north: () => adjust({ bearing: 0 }),
    jump: (center: Point) => adjust({ center }),
    locate: (center: Point) => adjust({ center, zoom: Math.max(3.6, destination.zoom) }),
    dispose() {
      interrupt()
      window.clearTimeout(wheelTimer)
      cancelAnimationFrame(frame)
      events.abort()
      observer.disconnect()
    }
  }
}
