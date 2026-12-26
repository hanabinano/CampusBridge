import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { campusPosition, insideCampus, type Point } from './landmarks'

export interface CampusFix {
  point: Point
  accuracy: number
  heading?: number
  time: number
}

export type CampusLocation = ReturnType<typeof useCampusLocation>

export function sharingGrid(fix: CampusFix) {
  if (!Number.isFinite(fix.accuracy) || fix.accuracy <= 0 || fix.accuracy > 100 || !insideCampus(fix.point)) return
  const x = Math.round(fix.point[0] / 25) * 25
  const z = Math.round(fix.point[1] / 25) * 25
  if (!insideCampus([x, z])) return
  return { x, z, accuracy: Math.ceil(fix.accuracy / 25) * 25 }
}

/** 设备坐标只存在当前对话框。轮次编号可拦截关闭、撤权及切到后台后的迟到回调。 */
export function useCampusLocation(notify: (text: string) => void, center: (point: Point, first: boolean) => void) {
  const fix = shallowRef<CampusFix>()
  const locating = ref(false)
  const tracking = ref(false)
  const following = ref(false)
  const position = computed(() => fix.value?.point)
  let token = 0
  let watchId: number | undefined
  let timer = 0
  let expires = 0
  let refresh = 0
  let retry = 0
  let lastTime = 0

  function stop(clear = false) {
    token++
    if (watchId !== undefined) navigator.geolocation?.clearWatch?.(watchId)
    watchId = undefined
    following.value = tracking.value = locating.value = false
    window.clearTimeout(timer)
    window.clearInterval(refresh)
    window.clearTimeout(retry)
    if (clear) {
      fix.value = undefined
      window.clearTimeout(expires)
    }
  }

  function request(live: boolean) {
    stop(true)
    const current = token
    const geo = navigator.geolocation
    const valid = () => token === current && !document.hidden
    function fail(text: string) {
      if (!valid()) return
      stop(true)
      notify(text)
    }
    if (!geo) return fail('当前环境不支持定位，可按地名搜索。')
    if (live && !geo.watchPosition) return fail('当前浏览器不支持连续定位，可使用单次定位。')
    locating.value = true
    tracking.value = live
    following.value = live
    lastTime = 0
    let recovering = false
    const accept = (reading: GeolocationPosition) => {
      if (!valid()) return
      const { longitude, latitude, heading } = reading.coords
      const accuracy = reading.coords.accuracy === 0 ? 1 : reading.coords.accuracy
      const time = reading.timestamp || Date.now()
      if (time <= lastTime || Date.now() - time > 30000 || time - Date.now() > 5000) return
      const point = campusPosition(longitude, latitude)
      if (!point) return fail('当前位置在主校区范围外，已保留校园视图。')
      if (!Number.isFinite(accuracy) || accuracy <= 0 || accuracy > 100) {
        return fail('定位误差较大，请到开阔处重试或手动选点。')
      }
      const first = locating.value
      const recenter = !recovering && first || following.value
      recovering = false
      lastTime = time
      locating.value = false
      window.clearTimeout(timer)
      window.clearTimeout(retry)
      window.clearTimeout(expires)
      fix.value = { point, accuracy, time,
        heading: heading != null && Number.isFinite(heading) && heading >= 0 ? heading : undefined }
      if (recenter) center(point, first)
      if (first) notify((live ? '定位已更新，' : '已标出大致位置，') + '设备定位精度约 ' + Math.ceil(accuracy) + ' 米。')
      expires = window.setTimeout(() => {
        if (valid() && tracking.value) fail('定位已过期，请重新开始跟随。')
        else if (fix.value?.time === time) fix.value = undefined
      }, live ? 45000 : 120000)
    }
    const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    const reject = (error: GeolocationPositionError) => {
      if (!valid()) return
      if (error.code === 1) return fail('未获定位权限，仍可按地名浏览。')
      if (!live || !lastTime || !geo.getCurrentPosition) return fail('暂时无法获取位置，请稍后再试。')
      // 设备切换定位源时可能先发出一次 POSITION_UNAVAILABLE，再返回新读数。
      if (recovering) return
      recovering = true
      locating.value = true
      fix.value = undefined
      window.clearTimeout(expires)
      timer = window.setTimeout(() => fail('定位持续不可用，已停止跟随。'), 16000)
      retry = window.setTimeout(() => {
        if (!valid() || !recovering) return
        try {
          geo.getCurrentPosition(accept, error => { if (error.code === 1) reject(error) }, options)
        } catch { fail('定位暂时不可用，已停止跟随。') }
      }, 700)
    }
    timer = window.setTimeout(() => fail('获取位置超时，请重试或手动选点。'), 16000)
    try {
      if (live) {
        const id = geo.watchPosition(accept, reject, options)
        if (current === token) {
          watchId = id
          // 静止时 watchPosition 可能不返回新点，续期也必须取得新的设备读数。
          refresh = window.setInterval(() => {
            if (valid() && Date.now() - lastTime >= 15000 && geo.getCurrentPosition) {
              try {
                geo.getCurrentPosition(accept, error => { if (error.code === 1) reject(error) }, options)
              } catch { fail('定位暂时不可用，已停止跟随。') }
            }
          }, 20000)
        } else geo.clearWatch?.(id)
      } else geo.getCurrentPosition(accept, reject, options)
    } catch {
      fail('当前环境无法获取位置，仍可按地名浏览。')
    }
  }

  function suspend() { stop(true) }
  function visibility() { if (document.hidden) suspend() }
  onMounted(() => {
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', suspend)
  })
  onBeforeUnmount(() => {
    suspend()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', suspend)
  })
  return { fix, position, locating, tracking, following, request, stop }
}
