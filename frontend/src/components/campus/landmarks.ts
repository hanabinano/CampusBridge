/** 本地坐标以米为单位，x 向东、z 向南。校内地标按迎新示意图布置，并非测绘点。 */
export type Point = [x: number, z: number]

// 三维相机的初始视角也用于导出兼容预览图。
export const overview = { center: [46, 98] as Point, angle: .32, tilt: .79, width: 1990, height: 1430 }
export const narrowOverview = { center: [17, 47] as Point, angle: .135, tilt: .6, width: 1750, height: 1500 }

// 校区外轮廓 © OpenStreetMap contributors，ODbL。https://www.openstreetmap.org/way/1288935075
export const boundary: Point[] = [
  [46, -626], [57, -637], [756, -752], [767, -743], [763, 718], [726, 753],
  [-268, 748], [-270, 580], [-338, 578], [-359, 575], [-384, 564], [-407, 547],
  [-552, 336], [-598, 368], [-767, 367], [-761, -343], [-563, -409], [-533, -416],
  [-499, -421], [-449, -424], [47, -424]
]

export function insideCampus([x, z]: Point) {
  let inside = false
  let [lastX, lastZ] = boundary[boundary.length - 1]
  for (const [nextX, nextZ] of boundary) {
    if ((nextZ > z) !== (lastZ > z) && x < nextX + (lastX - nextX) * (z - nextZ) / (lastZ - nextZ)) {
      inside = !inside
    }
    lastX = nextX
    lastZ = nextZ
  }
  return inside
}

// 浏览器提供 WGS84 坐标，仅在当前页面投影。经度比例按主校区所在纬度近似。
export function campusPosition(longitude: number, latitude: number): Point | undefined {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return
  const point: Point = [(longitude - 114.59136) * 89330, (36.65641 - latitude) * 110980]
  return insideCampus(point) ? point : undefined
}

export const categories = ['地标', '教学', '生活', '运动', '校门'] as const
export type Category = typeof categories[number]
export interface Landmark {
  id: string
  name: string
  category: Category
  point: Point
  height: number
  description: string
  aliases?: string
}

// 顺序也是概览视角下标注避让的优先级。
export const landmarks: Landmark[] = [
  { id: 'library', name: '图书馆', category: '地标', point: [0, 241], height: 53,
    description: '主校区中轴线上的红砖色建筑。向北是精工湖，向南沿广场可到正门。', aliases: '自习 阅览 借书' },
  { id: 'lake', name: '精工湖', category: '地标', point: [0, -153], height: 1,
    description: '校园中部的湖区，位于图书馆北侧。东西两侧分布着教学楼。', aliases: '湖畔 湖边' },
  { id: 'south', name: '南门', category: '校门', point: [0, 727], height: 13,
    description: '学校正门，朝向太极路。进校后沿中轴线向北可到图书馆。', aliases: '正门 太极路19号' },
  { id: 'west', name: '西门', category: '校门', point: [-752, 20], height: 10,
    description: '临赵王大街，离第一、第二社区较近。', aliases: '赵王大街' },
  { id: 'east', name: '东门', category: '校门', point: [749, 235], height: 10,
    description: '临毛遂大街，离第三、第四社区较近。', aliases: '毛遂大街' },
  { id: 'dorm1', name: '第一社区', category: '生活', point: [-605, -153], height: 33,
    description: '西门北侧的学生生活区，沿校内主路向东可到湖西教学区。', aliases: '一社区 1社区 宿舍 学生公寓' },
  { id: 'dorm3', name: '第三社区', category: '生活', point: [318, -512], height: 33,
    description: '校园东北部的学生生活区，位于湖东教学区北侧。', aliases: '三社区 3社区 宿舍 学生公寓' },
  { id: 'dorm2', name: '第二社区', category: '生活', point: [-316, -305], height: 33,
    description: '精工湖西北侧的学生生活区，由西门进校较近。', aliases: '二社区 2社区 宿舍 学生公寓' },
  { id: 'dorm4', name: '第四社区', category: '生活', point: [610, 22], height: 33,
    description: '东门北侧的学生生活区，西侧连接教学区。', aliases: '四社区 4社区 宿舍 学生公寓' },
  { id: 'track-east', name: '东侧田径场', category: '运动', point: [635, -333], height: 1,
    description: '第四社区北侧，跑道中央是足球场，南北两端有球场。', aliases: '操场 运动场 足球 跑步 篮球' },
  { id: 'track-west', name: '西侧田径场', category: '运动', point: [-657, 192], height: 1,
    description: '西门以南，靠近赵王大街。校界西南侧另有邯郸市体育中心。', aliases: '操场 运动场 足球 跑步' },
  { id: 'study-west', name: '湖西教学区', category: '教学', point: [-235, 80], height: 32,
    description: '精工湖西南侧，位于西门与图书馆之间。', aliases: '教学楼 公共教学 基础教学楼 教室 上课' },
  { id: 'study-east', name: '湖东教学区', category: '教学', point: [195, 65], height: 32,
    description: '精工湖东南侧的教学楼群，向西穿过绿地可到湖西教学区。', aliases: '教学楼 公共教学 基础教学楼 教室 上课' },
  { id: 'plaza', name: '图书馆前广场', category: '地标', point: [0, 419], height: 3,
    description: '图书馆与南门之间的开阔区域，沿中轴线布置有步道和绿地。', aliases: '中央广场' }
]

export function findPlaces(query: string, category?: Category) {
  const term = query.trim().toLowerCase()
  return landmarks.filter(place => (!category || place.category === category) &&
    (!term || [place.name, place.category, place.aliases].some(text => text?.toLowerCase().includes(term))))
}
