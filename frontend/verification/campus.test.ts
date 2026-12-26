import assert from 'node:assert/strict'
import { it } from 'node:test'
import { BoxGeometry, Color, Matrix4 } from 'three'
import { buildings, type Block } from '@/components/campus/buildings'
import type { AddSurface } from '@/components/campus/facades'
import { batch } from '@/components/campus/instances'
import { sportsEquipment } from '@/components/campus/sports'
import { buildingsByPlace, supportWings } from '@/components/campus/footprints'
import { footprints, pickPlace, shapesOf } from '@/components/campus/geometry'
import { boundary, campusPosition, findPlaces, insideCampus, landmarks, placeById, type Point } from '@/components/campus/landmarks'
import { placeFromKey, placeKey, requestedSection, sections } from '@/components/campus/residences'
import { mainRoads } from '@/components/campus/sitePlan'
import { boundPose, closeUpPose, closeUps, focusPose, initialPose, makeView, metricScale } from '@/components/campus/view'
import { previewView } from '@/components/campus/markers'
import { timelineDate } from '@/composables/presentation'

it('校园动态按北京时间处理无时区时间、跨日、跨年和未指定日期', () => {
  const now = Date.parse('2026-12-31T16:05:00Z')
  assert.deepEqual(timelineDate('2026-12-31T16:00:00Z', now), {
    date: '2027-01-01', label: '今天', weekday: '星期五', time: '00:00'
  })
  assert.equal(timelineDate('2026-12-31T23:59:00', now).label, '昨天')
  assert.equal(timelineDate('2027-01-02T00:00:00+08:00', now).label, '明天')
  assert.equal(timelineDate('2026-12-29T00:00:00', now).label, '2026年12月29日')
  assert.equal(timelineDate(undefined, now).time, '')
  assert.equal(timelineDate('unknown', now).date, '')
})

it('定位按校园边界判定，校外、无效值和西南角校界外的体育中心均不投到校内', () => {
  assert.deepEqual(campusPosition(114.59136, 36.65641), [0, 0])
  assert.equal(campusPosition(114.5846, 36.6514), undefined)
  assert.equal(campusPosition(114.49, 36.66), undefined)
  assert.equal(campusPosition(NaN, 36.65641), undefined)
  assert.equal(campusPosition(114.59136, Infinity), undefined)
  assert.ok(campusPosition(114.59236, 36.65741)![0] > 0)
  assert.ok(campusPosition(114.59236, 36.65741)![1] < 0)
})

it('所有校园地标在校界内，编号唯一，横竖屏兼容图上的定位点不溢出', () => {
  assert.equal(new Set(landmarks.map(place => place.id)).size, landmarks.length)
  for (const place of landmarks) {
    assert.ok(insideCampus(place.point), place.name)
    for (const [width, height] of [[375, 540], [900, 680]]) {
      const [x, y] = previewView(width, height).project(place.point, place.height)
      assert.ok(x > 0 && x < width && y > 0 && y < height, place.name)
    }
  }
})

it('地点搜索支持社区简称、类别与用途，不把校外搜索当作校内地点', () => {
  assert.equal(findPlaces(' 三社区 ')[0].name, '第三社区')
  assert.equal(findPlaces('自习')[0].name, '图书馆')
  assert.equal(findPlaces('宿舍', '生活').length, 4)
  assert.equal(findPlaces('', '校门').length, 3)
  assert.deepEqual(findPlaces('图书馆', '运动'), [])
  assert.deepEqual(findPlaces('其他校区'), [])
})

it('楼号、课表和同楼单位各归到对应楼群，不混淆 38 与 39 或 2 与 12', () => {
  const cases: Record<string, string[]> = {
    'study-west': ['２＃', '2号楼', '一公教', 'J01东118', '基础一西'],
    'study-east': ['3', '第二公教', 'j02西302', '基础二'],
    landscape: ['39号', '39#4029', '三十九号楼', '生态学院'],
    bioscience: ['３８号楼', '38-4009', '生命学院'],
    management: ['马院', '管商', '体育与健康工程学院'], humanities: ['继续教育学院', '10#262'],
    service: ['教务处', '财务处', '学生处'], logistics: ['32号楼', '快递', '小蓝房'],
    hospital: ['新生体检'], dorm4: ['第四学生社区', '四社区C座', '研究生公寓']
  }
  for (const [id, terms] of Object.entries(cases)) {
    for (const term of terms) assert.equal(findPlaces(term)[0]?.id, id, term)
  }
  for (const { number, id } of landmarks) {
    if (number) assert.deepEqual(findPlaces(number + '号楼').map(item => item.id), [id])
  }
  assert.deepEqual(findPlaces('0号楼'), [])
  assert.deepEqual(findPlaces('999-123'), [])
})

it('分段楼体各角点在校界内，主路避开首层，架空通道例外', () => {
  const plans = [...Object.values(buildingsByPlace).flatMap(item => item.wings), ...supportWings]
  for (const [x, z, w, d, floors, angle = 0, open = 0] of plans) {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const name = [x, z].join(',')
    assert.ok(w > 0 && d > 0 && floors > open && open >= 0, name)
    for (const u of [-w / 2, w / 2]) {
      for (const v of [-d / 2, d / 2]) assert.ok(insideCampus([x + u * c + v * s, z - u * s + v * c]), name)
    }
    if (open) continue
    for (const road of mainRoads) {
      for (let i = 1; i < road.length; i++) {
        const [a, b] = road[i - 1]
        const [dx, dz] = [road[i][0] - a, road[i][1] - b]
        const steps = Math.ceil(Math.hypot(dx, dz) / 2)
        for (let j = 0; j <= steps; j++) {
          const u = a + dx * j / steps - x
          const v = b + dz * j / steps - z
          assert.ok(Math.abs(u * c - v * s) >= w / 2 + 5 || Math.abs(u * s + v * c) >= d / 2 + 5, name)
        }
      }
    }
  }
})

it('大屏放大到亚米级时比例尺仍有长度', () => {
  assert.deepEqual(metricScale(300), { metres: .2, pixels: 60 })
})

it('正交相机投影可逆，兼容全图、俯视和旋转后屋顶均能回到原位置', () => {
  for (const [width, height] of [[320, 430], [900, 620], [1440, 690]]) {
    const pose = initialPose(width, height)
    const views = [previewView(width, height), makeView(width, height, pose),
      makeView(width, height, { ...pose, bearing: -1.33, tilt: 1.21, zoom: 7.2 }),
      makeView(width, height, { ...pose, tilt: 0, bearing: 0 })]
    for (const view of views) {
      for (const { point, height: h } of landmarks) {
        const [x, z] = view.unproject(view.project(point, h), h)
        assert.ok(Math.hypot(x - point[0], z - point[1]) < 1e-8)
      }
      const { metres, pixels } = metricScale(view.scale)
      assert.ok(metres > 0 && pixels > 0 && pixels <= 96)
      assert.equal(pixels, metres * view.scale)
    }
    for (const view of [views[1], makeView(width, height, initialPose(width, height, false, true))]) {
      for (const point of boundary) {
        const [x, y] = view.project(point)
        assert.ok(x >= 0 && x <= width && y >= 0 && y <= height, String(point))
      }
    }
  }
})

it('正俯视可按每栋实际轮廓选中地标，院落、车道和空地不会误选最近的建筑', () => {
  const view = makeView(1000, 800, { center: [0, 0], zoom: 1, tilt: 0, bearing: 0 })
  for (const { place, shapes } of footprints) {
    assert.ok(shapes.length, place.name)
    assert.equal(pickPlace(view, view.project(place.point))?.id, place.id, place.name)
  }
  const lookup = (point: Point) => pickPlace(view, view.project(point))?.id
  assert.equal(lookup([-31, 345]), undefined)
  assert.equal(lookup([44, 345]), undefined)
  assert.equal(lookup([6, 344]), 'library')
  assert.equal(lookup([4, 738]), 'south')
  assert.equal(lookup([540, 185]), undefined)
  assert.equal(lookup([597, -335]), 'hospital')
  assert.equal(lookup([597, -384]), 'logistics')
  assert.equal(lookup([317, -206]), 'water-lab')
  assert.equal(lookup([317, -211]), undefined)
  assert.equal(lookup([381, -208]), 'power-lab')
  assert.equal(lookup([-267, 229]), 'study-west')
  for (const x of [609, 699]) {
    for (const z of [278, 332]) assert.equal(lookup([x, z]), 'dorm4')
  }
  assert.equal(lookup([652, 306]), undefined)
})

it('斜视优先拾取遮在后方屋顶前面的立面，并能从架空通道望向背后', () => {
  const view = makeView(1200, 800, { center: [6, 350], zoom: 5, tilt: 1.1, bearing: 0 })
  assert.equal(pickPlace(view, view.project([50, 404], 16))?.id, 'library')
  assert.equal(pickPlace(view, view.project([386, -356], 14))?.id, 'dorm3')
  assert.equal(pickPlace(view, view.project([609, 340], 10))?.id, 'dorm4')
  const through = makeView(800, 500, { center: [172, 231], zoom: 4, tilt: 1.25, bearing: 0 })
  assert.equal(pickPlace(through, through.project([172, 216]))?.id, 'study-east')
  assert.equal(pickPlace(through, through.project([172, 221]))?.id, undefined)
})

it('取景包括整个楼群与全部门翼，不因最初的地标点偏离楼群中心而被截断', () => {
  for (const [width, height] of [[320, 436], [390, 691], [985, 680], [1342, 620]]) {
    for (const { place, shapes } of footprints) {
      assert.equal(placeById.get(place.id), place)
      for (const overhead of [false, true]) {
        const pose = focusPose(place, width, height, false, overhead)
        const view = makeView(width, height, pose)
        assert.ok(Number.isFinite(view.scale) && view.scale > 0, place.name)
        for (const point of shapes.flat()) {
          for (const level of [0, place.height]) {
            const [x, y] = view.project(point, level)
            assert.ok(x > 1 && y > 1 && x < width - 1 && y < height - 1, place.name)
          }
        }
      }
    }
  }
})

it('建筑及运动设施构件不越出校界，贴图面没有零尺寸或无效坐标', () => {
  const box: Block = (x, z, w, d, h, color, base = 0, angle = 0) => {
    assert.ok(color && [x, z, w, d, h, base, angle].every(Number.isFinite))
    assert.ok(Math.min(w, d, h) > 0 && base >= 0)
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    for (const u of [-w / 2, w / 2]) {
      for (const v of [-d / 2, d / 2]) assert.ok(insideCampus([x + u * c + v * s, z - u * s + v * c]))
    }
  }
  const surface: AddSurface = (_, x, z, w, h, y, angle, cols = 1, rows = 1) => {
    assert.ok([x, z, w, h, y, angle, cols, rows].every(Number.isFinite))
    assert.ok(Math.min(w, h, cols, rows) > 0)
  }
  buildings(box, surface)
  sportsEquipment(box, surface)
})

it('近景视角对准对应门厅或景观，包含高度补偿', () => {
  for (const [id, shot] of Object.entries(closeUps)) {
    assert.ok(shot && placeById.has(id), id)
    const [, point, height] = shot
    for (const [w, h] of [[390, 655], [1024, 680]]) {
      const view = makeView(w, h, closeUpPose(shot, w, h))
      const [x, y] = view.project(point, height)
      assert.ok(Math.hypot(x - w / 2, y - h / 2) < 1e-6, id)
      if (id === 'dorm4') {
        // 四栋新公寓的取景中心恰好在十字路口，空地不应被当作楼体。
        assert.equal(pickPlace(view, [x, y]), undefined)
        for (const a of [609, 699]) {
          for (const b of [278, 332]) {
            const [u, v] = view.project([a, b], 20)
            assert.ok(u > 0 && u < w && v > 0 && v < h)
            assert.equal(pickPlace(view, [u, v])?.id, id)
          }
        }
      } else assert.equal(pickPlace(view, [x, y])?.id, id)
    }
  }
})

it('移动相机时裁剪离屏构件，返回原地后恢复矩阵、颜色和细部', () => {
  const blocks = batch()
  blocks.put(-600, 0, 4, 4, 4, '#ff0000')
  blocks.put(0, 0, 4, 4, 4, '#00ff00')
  blocks.put(2, 0, .1, .1, 3, '#0000ff')
  blocks.put(600, 0, 4, 4, 4, '#eeeeee')
  const { mesh, cull } = blocks.build(new BoxGeometry())
  const matrix = new Matrix4()
  const color = new Color()
  function check(x: number, count: number, hex: string, moving = false) {
    cull(makeView(500, 500, { center: [x, 0], zoom: 6, bearing: .5, tilt: .7 }), moving)
    assert.equal(mesh.count, count)
    mesh.getMatrixAt(0, matrix)
    mesh.getColorAt(0, color)
    assert.equal(matrix.elements[12], x)
    assert.equal(color.getHexString(), hex)
  }
  assert.equal(mesh.count, 4)
  check(0, 1, '00ff00', true)
  check(600, 1, 'eeeeee')
  check(-600, 1, 'ff0000')
  check(0, 2, '00ff00')
  mesh.getColorAt(1, color)
  assert.equal(color.getHexString(), '0000ff')
  mesh.dispose()
  mesh.material.dispose()
  mesh.geometry.dispose()
})
it('近看可点中两座公教楼的室外梯、门柱和校医院坡道', () => {
  const step = 4.7 * 5 / 24
  const targets: [string, Point, number][] = [
    ['study-west', [-180.04, 241.725], step], ['study-east', [256.395, 191.36], step],
    ['study-east', [259.95, 209.65], 4], ['hospital', [596, -318.4], .35]
  ]
  for (const [id, point, height] of targets) {
    const view = makeView(1000, 600, closeUpPose(closeUps[id]!, 1000, 600))
    const [x, y] = view.project(point, height)
    assert.ok(x > 0 && x < 1000 && y > 0 && y < 600, id)
    assert.equal(pickPlace(view, [x, y])?.id, id)
  }
})

it('侧视保留一公教天井、图书馆和东西校门的通道净空', () => {
  const look = (center: Point, bearing: number) => {
    const view = makeView(1000, 600, { center, bearing, tilt: 1.25, zoom: 18 })
    return pickPlace(view, [500, 300])?.id
  }
  assert.equal(look([-180, 147.6], 0), undefined)
  assert.equal(look([-180, 130], 0), 'study-west')
  assert.equal(look([-188, 238], 0), undefined)
  assert.equal(look([258, 203], Math.PI / 2), undefined)
  assert.equal(look([67, 341], Math.PI / 2), undefined)
  assert.equal(look([56, 341], Math.PI / 2), 'library')
  assert.equal(look([748, 363], Math.PI / 2), undefined)
  assert.equal(look([-752, 135], -Math.PI / 2), undefined)
})

it('俯视能点到南门泰山石两端、服务设施门厅及餐厅外台阶，开敞内院不误选', () => {
  const targets: [string, Point][] = [
    ['south', [11, 663.4]], ['south', [-3, 663.4]], ['library', [-92, 321]], ['library', [104, 321]],
    ['materials', [-272, -38]], ['training', [391, 512]], ['gym', [-622, 299]],
    ['hospital', [605, -319]], ['logistics', [560, -386]], ['international', [638, 673]],
    ['dorm3', [386, -348]], ['dining-1', [-603, 68]], ['dining-2', [-334, -183]],
    ['dining-3', [586, -148]], ['dining-3', [560, -106]]
  ]
  const view = makeView(1000, 800, { center: [0, 0], zoom: 1, tilt: 0, bearing: 0 })
  for (const [id, point] of targets) assert.equal(pickPlace(view, view.project(point))?.id, id, id)
  for (const point of [[-111, 632], [590, -140], [638, 680], [-188, 229]] as Point[]) {
    assert.equal(pickPlace(view, view.project(point)), undefined, String(point))
  }
})

it('实拍中的公寓楼座可分别取景、点选和分享，未核实的楼座仍回到社区', () => {
  const view = makeView(1024, 800, initialPose(1024, 800, false, true))
  const known = landmarks.flatMap(place => sections(place.id))
  assert.equal(known.length, 11)
  for (const place of known) {
    const key = placeKey(place)
    assert.equal(placeFromKey(key), place)
    for (const query of [place.name, place.number + place.section!, place.number + '号楼' + place.section + '座']) {
      assert.equal(requestedSection(query), place.section)
      assert.deepEqual(findPlaces(query).map(item => item.id), [place.id])
    }
    assert.equal(pickPlace(view, view.project(place.point)), place, key)
    for (const flat of [false, true]) {
      const camera = makeView(390, 540, focusPose(place, 390, 540, flat), flat)
      for (const corner of shapesOf(place).flat()) {
        const [x, y] = camera.project(corner)
        assert.ok(x > 0 && x < 390 && y > 0 && y < 540, key)
      }
    }
  }
  assert.equal(placeFromKey('dorm1-c'), undefined)
  assert.equal(placeFromKey('dorm4-e'), undefined)
  assert.equal(findPlaces('四社区Ｇ栋')[0].id, 'dorm4')
  assert.equal(pickPlace(view, view.project([609, 332]))?.section, undefined)
})

it('高倍拖拽和缩略图跳转在不规则边缘仍保留校园，不改变预设视角', () => {
  for (const [w, h] of [[320, 445], [720, 360], [1000, 790]]) {
    for (const center of [[-630, 672], [-750, -710], [1347, 904], [0, -1677]] as Point[]) {
      const pose = boundPose({ center, bearing: .52, tilt: 1.07, zoom: 48 }, w, h)
      const view = makeView(w, h, pose)
      const hits = Array.from({ length: 17 }, (_, i) =>
        Array.from({ length: 17 }, (_, j) => insideCampus(view.unproject([i / 16 * w, j / 16 * h]))))
      assert.ok(hits.flat().includes(true))
    }
    for (const shot of Object.values(closeUps)) {
      const pose = closeUpPose(shot!, w, h)
      assert.deepEqual(boundPose(pose, w, h), pose)
    }
  }
})
