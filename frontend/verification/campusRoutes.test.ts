import assert from 'node:assert/strict'
import { it } from 'node:test'
import { closeToStop, framePoints, minutes, planLeg, planTrip } from '@/components/campus/directions'
import { insideCampus, landmarks } from '@/components/campus/landmarks'
import { routeAreas } from '@/components/campus/markers'
import { placeKey, sections } from '@/components/campus/residences'
import { landmarkStop, metres, pickedGrid, resolveStop, stopFromKey, suggestedPlaces, taskStops, type RouteStop } from '@/components/campus/routePlaces'
import { sharingGrid } from '@/components/campus/useCampusLocation'
import { makeView } from '@/components/campus/view'
import { nearestRoad, openSegment, roadSegments } from '@/components/campus/walkNetwork'
import { draftFields, toCreateTaskRequest, toDraftRequest } from '@/composables/task/taskForm'

const south = stopFromKey('south')!
const library = stopFromKey('library')!
const west = stopFromKey('west')!
const east = stopFromKey('east')!

it('所有已核实地标和楼座都能从南门沿连通路网抵达，规划路段不穿水面、楼体或校界', () => {
  const places = landmarks.flatMap(place => [place, ...sections(place.id)])
  assert.ok(places.length >= 63)
  for (const place of places) {
    const stop = landmarkStop(place)
    assert.equal(resolveStop(place.name)?.key, placeKey(place))
    assert.deepEqual(stopFromKey(placeKey(place)), stop)
    assert.ok(insideCampus(stop.point))
    const leg = planLeg(south, stop, 'walk')
    assert.ok(leg, place.name)
    assert.ok(leg.exitGap <= 125)
    assert.ok(leg.seconds >= 0 && leg.length >= 0)
    const steps = leg.directions.reduce((n, step) => n + step.length, 0)
    assert.ok(Math.abs(leg.length - steps) < .001)
  }
  for (const { a, b } of roadSegments()) assert.ok(openSegment(a.point, b.point))
  assert.equal(openSegment([-160, 0], [200, 0]), false)
  assert.equal(nearestRoad([980, 0]), undefined)
})

it('地标排版为路线留空，斜向道路旁仍能显示地名', () => {
  const view = makeView(390, 410, { zoom: 3, center: [0, 0], bearing: .23, tilt: .6 })
  const areas = routeAreas(view, [view.unproject([50, 360]), view.unproject([340, 70]), view.unproject([340, 280])])
  function contains(x: number, y: number) {
    return areas.some(([l,t,r,b]) => x >= l && x <= r && y >= t && y <= b)
  }
  for (let x = 50; x <= 340; x++) assert.ok(contains(x, 410 - x))
  assert.ok(contains(343, 230))
  assert.equal(contains(130, 130), false)
})

it('绕行校内道路，步道按推行估时，反向、同一点及校外定位可处理', () => {
  const walk = planLeg(west, east, 'walk')!
  const bike = planLeg(west, east, 'cycle')!
  assert.ok(walk.length > metres(west.point, east.point))
  assert.ok(bike.seconds < walk.seconds)
  assert.ok(planLeg(south, library, 'cycle')!.directions.some(d => d.walking))
  assert.ok(Math.abs(planLeg(east, west, 'walk')!.length - walk.length) < .01)
  assert.equal(minutes(planLeg(south, library, 'walk')!.seconds), 5)
  assert.equal(planLeg(west, west, 'walk')!.length, 0)
  assert.equal(planLeg({ ...west, point: [-800, 200] }, east, 'walk'), undefined)
})

it('手选公开标记拒绝水面、校外和非规范网格，老任务只匹配明确地址', () => {
  const valid = pickedGrid([2, 648])!
  assert.equal(valid.key, 'grid:0:650')
  assert.deepEqual(stopFromKey(valid.key), valid)
  for (const key of ['grid:0:0', 'grid:-600:-600', 'grid:-0:650', 'grid:1:230', 'grid:0:780', '114.59136,36.65641']) {
    assert.equal(stopFromKey(key), undefined)
  }
  assert.equal(resolveStop('图书馆', 'invalid'), undefined)
  assert.equal(resolveStop('河北工程大学 主校区 图书馆一楼服务台')?.key, 'library')
  assert.equal(resolveStop('J01东203')?.key, 'study-west')
  assert.equal(resolveStop('32 号楼后的小蓝房')?.key, 'logistics')
  assert.equal(resolveStop('小蓝房快递站')?.key, 'logistics')
  assert.equal(resolveStop('四社区门口')?.key, 'dorm4')
  assert.equal(resolveStop('一社区宿舍区')?.key, 'dorm1')
  assert.equal(resolveStop('南门自提点')?.key, 'south')
  assert.equal(resolveStop('东门停车棚')?.key, 'east')
  assert.deepEqual(suggestedPlaces('公教楼西连廊').map(place => place.id), ['study-west', 'study-east'])
  assert.equal(suggestedPlaces('校门口图文店').length, 3)
  assert.equal(resolveStop('文法学院楼共享桌')?.key, 'humanities')
  assert.equal(resolveStop('图书馆打印区')?.key, 'library')
  assert.equal(resolveStop('东操场看台')?.key, 'track-east')
  assert.equal(resolveStop('数理学院楼讨论室')?.key, 'mathematics')
  assert.equal(resolveStop('第三社区B座')?.key, 'dorm3-b')
  for (const label of ['第一社区 B 座', '学校', '食堂', '宿舍楼下', '驿站', '公教楼', '自习', '教学楼北门']) {
    assert.equal(resolveStop(label), undefined, label)
  }
})

it('配送导航仅在取件后跳过第一站，不把网格位置作为公开标记', () => {
  const traveller: RouteStop = { name: '接单人', source: 'courier', point: [-625, 125] }
  const params = { traveller, pickup: library, dropoff: east, mode: 'walk', delivery: true } as const
  const first = planTrip({ ...params, pickedUp: false })
  assert.deepEqual(first.legs.map(leg => leg.to.key), ['library', 'east'])
  assert.ok(framePoints(first).includes(traveller.point))
  assert.equal(first.courier?.key, undefined)
  const later = planTrip({ ...params, pickedUp: true })
  assert.deepEqual(later.legs.map(leg => leg.to.key), ['east'])
  assert.equal(later.legs[0].from, traveller)
  const waiting = planTrip({ ...params, courier: traveller, pickup: undefined, traveller: undefined, pickedUp: false })
  assert.equal(waiting.legs.length, 0)
  assert.equal(waiting.courier, traveller)
  const personal = planTrip({ ...params, courier: traveller, traveller: south, pickedUp: false })
  assert.equal(personal.legs[0].from, south)
  assert.equal(personal.courier, traveller)
  assert.ok(framePoints(personal).includes(traveller.point))
  assert.equal(closeToStop(library.point, library, 80), false)
  assert.equal(closeToStop(library.point, library, 15), true)
  assert.equal(closeToStop(south.point, library, 10), false)
})

it('共享仅传校内 25 米网格和取整后的精度，拒绝超界、异常和低精度读数', () => {
  const fix = { point: [305.21, -259.52] as [number, number], time: 8000, heading: 88, accuracy: 33 }
  assert.deepEqual(sharingGrid(fix), { x: 300, z: -250, accuracy: 50 })
  for (const accuracy of [0, -10, 105, NaN]) assert.equal(sharingGrid({ ...fix, accuracy }), undefined)
  assert.equal(sharingGrid({ ...fix, point: [773, -133] }), undefined)
  assert.equal(sharingGrid({ ...fix, point: [764, 580] }), undefined)
})

it('公开标记随草稿复制、编辑、发布保留，清空地址时不提交旧标记', () => {
  const form = draftFields({ category: 'ERRAND', title: '取书', description: '代取课本', location: '图书馆',
    deliveryLocation: '南门附近', locationPin: 'library', deliveryPin: 'grid:0:650', deadline: '2099-01-20T18:00:00',
    deliveryDeadline: '2099-01-21T18:00:00', rewardType: 'FREE', completionStandard: '当面交接' })
  const draft = toDraftRequest(form)
  assert.equal(draft.locationPin, 'library')
  assert.equal(toCreateTaskRequest(form)?.deliveryPin, 'grid:0:650')
  assert.equal(taskStops(draftFields(draft, true)).dropoff?.key, 'grid:0:650')
  assert.equal(toDraftRequest({ ...form, deliveryLocation: ' ' }).deliveryPin, undefined)
})
