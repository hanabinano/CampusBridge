import { placeById, type Landmark, type Point } from './landmarks'

// 学校「校园东／校园西」实景中可辨认的楼座。只在所属社区内按楼段中心分组。
// 第四社区东门旁新建的四栋、第一社区中段、第二社区北部不推断座号。
type Section = { place: Landmark, contains: (x: number, z: number) => boolean }
const groups = new Map<string, Section[]>()
const named = new Map<string, Landmark>()

export function placeKey(place: Landmark) {
  return place.section ? place.id + '-' + place.section.toLowerCase() : place.id
}

function add(id: string, section: string, point: Point, description: string, contains: Section['contains']) {
  const place = { ...placeById.get(id)!, section, point, description, span: 135 }
  place.name += ' ' + section + ' 座'
  const group = groups.get(id) ?? []
  group.push({ place, contains })
  groups.set(id, group)
  named.set(placeKey(place), place)
}

add('dorm1', 'A', [-637, -157], '第一社区最北边的长楼，面向社区中间的绿地。', (x, z) => x < -580 && z < -132)
add('dorm1', 'D', [-700, 100], '在第一餐厅西面，靠近西门。', (x, z) => x < -660 && z > 15)
add('dorm1', 'E', [-539, -78], '在第一社区东侧，三段楼围成开口向西的院子。', (x, z) => x > -580 && z < -60)
add('dorm2', 'E', [-243, -231], '在第二餐厅东北面，靠近精工湖的斜向楼群。', (x, z) => x > -265 && z > -280)
add('dorm3', 'A', [290, -313], '位于第三社区西侧，从南面能看到对面的水利馆和动力馆。', x => x < 330)
add('dorm3', 'B', [386, -365], '第三社区中间的长楼，门厅朝向院子，东西两侧是 A 座和 C 座。', (x, z) => x > 330 && x < 435 && z > -395)
add('dorm3', 'C', [483, -313], '在第三社区东侧，隔路是后勤服务楼和校医院。', x => x > 435)
add('dorm4', 'A', [604, 70], '第四社区西北侧，在配套楼北面，靠近排球场。', (x, z) => x < 650 && z < 100)
add('dorm4', 'B', [604, 229], '第四社区西南侧，配套楼以南，往南隔路是新公寓。', (x, z) => x < 650 && z > 150 && z < 253)
add('dorm4', 'C', [688, 74], '第四社区东北侧，靠近东区篮球场。', (x, z) => x > 650 && z < 100)
add('dorm4', 'D', [688, 178], '在第四社区东侧，C 座以南，向南隔路是新公寓。', (x, z) => x > 650 && z > 100 && z < 253)

export function placeFromKey(key: string) {
  return placeById.get(key) ?? named.get(key)
}

export function sections(id: string) {
  return groups.get(id)?.map(section => section.place) ?? []
}

export function sectionAt(id: string, x: number, z: number) {
  return groups.get(id)?.find(item => item.contains(x, z))?.place
}

export function requestedSection(query: string) {
  const text = query.normalize('NFKC').toUpperCase().replace(/\s+/g, '')
  return /(?:社区|^(?:12|21|30|40)(?:号楼?)?)([A-Z])(?:座|楼|栋)?$/.exec(text)?.[1]
}
