import assert from 'node:assert/strict'
import { it } from 'node:test'
import { campusPosition, findPlaces, insideCampus, landmarks } from '@/components/campus/landmarks'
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
