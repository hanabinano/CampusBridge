/** 本地坐标以米为单位，x 向东、z 向南。校内地标为方位示意，并非测绘点。 */
export type Point = [x: number, z: number]

// 三维相机的初始视角也用于导出兼容预览图。
export const overview = { center: [40, 81] as Point, angle: .27, tilt: .72, width: 1950, height: 1410 }
export const narrowOverview = { center: [17, 47] as Point, angle: .13, tilt: .56, width: 1790, height: 1570 }

// 校区外轮廓 © OpenStreetMap contributors，ODbL。https://www.openstreetmap.org/way/1288935075
export const boundary: Point[] = [
  [46, -626], [57, -637], [756, -752], [767, -743], [763, 718], [726, 753],
  [-268, 748], [-270, 580], [-338, 578], [-359, 575], [-384, 564], [-407, 547],
  [-552, 336], [-598, 368], [-767, 367], [-761, -343], [-563, -409], [-533, -416],
  [-499, -421], [-449, -424], [47, -424]
]

export function insideCampus(point: Point) {
  return insidePolygon(point, boundary)
}

export function insidePolygon([x, z]: Point, polygon: Point[]) {
  let inside = false
  let [lastX, lastZ] = polygon[polygon.length - 1]
  for (const [nextX, nextZ] of polygon) {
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
  number?: number
  /** 小比例尺下的短标注。搜索与读屏仍然使用完整名称。 */
  label?: string
  /** 仅公开影像能确认位置的公寓楼座有值，用父地点的 id 维持原有社区链接。 */
  section?: string
  /** 选择地标时希望容纳的水平范围（米）。 */
  span: number
  /** 720 云首次进入总是打开主广场，按实际分组引导到场景。 */
  panorama?: '校园门口' | '学习场景' | '生活场景' | '学院建筑' | '运动场所'
}

// id 同时用于原有分享链接、楼群构件和拾取。顺序决定同级标注冲突时的优先级。
export const landmarks: Landmark[] = [
  { id: 'library', name: '图书馆', category: '地标', number: 1, point: [6, 350], height: 37, span: 295,
    description: '南侧大台阶面向图书馆南广场。档案馆在一楼北侧，校史馆在一楼西北侧。', aliases: '自习 阅览 借书 档案馆 校史馆 图书 图书馆 tsg library', panorama: '学习场景' },
  { id: 'lake', name: '精工湖', category: '地标', point: [12, -33], height: 1, span: 514,
    description: '湖在两栋公教楼北面，靠近东岸有一座小岛。可从南岸的广场找到环湖步道。', aliases: '湖畔 湖边 环湖 湖心岛 jgh', panorama: '生活场景' },
  { id: 'study-west', name: '第一公共教学楼', label: '一公教', category: '教学', number: 2, point: [-179, 169], height: 24, span: 365,
    description: '图书馆西北侧。西楼靠樱花大道，有一段明显的折角，东楼靠近中央广场。', aliases: '一公教 1公教 第一公教 公教一 公教1 一教 1教 湖西教学区 基础教学楼 基础一教学楼 基础一 基础1 基础一东 基础一西 J01 J01东 J01西 教室 上课 自习 西楼 东楼 ygj', panorama: '学习场景' },
  { id: 'study-east', name: '第二公共教学楼', label: '二公教', category: '教学', number: 3, point: [144, 166], height: 24, span: 344,
    description: '图书馆东北侧，东临海棠大道。几个教学楼翼由架空连廊连接，围出两处庭院。', aliases: '二公教 2公教 第二公教 公教二 公教2 二教 2教 湖东教学区 基础教学楼 基础二教学楼 基础二 基础2 基础二东 基础二西 J02 J02东 J02西 教室 上课 自习 egj', panorama: '学习场景' },
  { id: 'south', name: '南门', category: '校门', point: [4, 712], height: 6, span: 171,
    description: '太极路上的正门。面向校内，左边是综合服务中心，右边是会议服务中心，正前方是图书馆。', aliases: '正门 大门 太极路19号 南大门 校名石 泰山石', panorama: '校园门口' },
  { id: 'west', name: '西门', category: '校门', point: [-759, 131], height: 6, span: 107,
    description: '临赵王大街，北面是第一社区和第一餐厅，南面是运动场。往第一、第二社区可从这里进校。', aliases: '赵王大街 西大门' },
  { id: 'east', name: '东门', category: '校门', point: [758, 357], height: 10, span: 118,
    description: '临毛遂大街，入校向北是第四社区，向南是建筑与艺术学院。前往第三、第四社区可从这里进校。', aliases: '毛遂大街 东大门 校训石', panorama: '校园门口' },
  { id: 'dorm1', name: '第一社区', category: '生活', number: 12, point: [-637, -157], height: 22, span: 446,
    description: '西门北侧的学生公寓，几排宿舍环绕中心绿地，第一餐厅在南侧。', aliases: '一社区 1社区 第一学生社区 宿舍 学生公寓 寝室 生活区' },
  { id: 'dorm2', name: '第二社区', category: '生活', number: 21, point: [-333, -392], height: 22, span: 457,
    description: '精工湖西北侧，南面是第二餐厅。靠近湖的一组宿舍沿斜向道路布置。', aliases: '二社区 2社区 第二学生社区 宿舍 学生公寓 寝室 生活区' },
  { id: 'dorm3', name: '第三社区', category: '生活', number: 30, point: [386, -365], height: 22, span: 417,
    description: '精工湖东北侧的学生公寓，东侧分布着后勤服务楼、校医院和第三餐厅。', aliases: '三社区 3社区 第三学生社区 宿舍 学生公寓 寝室 生活区' },
  { id: 'dorm4', name: '第四社区', category: '生活', number: 40, point: [688, 128], height: 22, span: 422,
    description: '东侧田径场以南，靠东门的两排是新建公寓。社区配套楼在中间道路的西侧。', aliases: '四社区 4社区 第四学生社区 宿舍 学生公寓 寝室 生活区 研究生公寓 新公寓', panorama: '生活场景' },
  { id: 'track-east', name: '东侧田径场', label: '东操场', category: '运动', point: [687, -167], height: 1, span: 311,
    description: '东侧运动区的红色跑道，中间是足球场。北侧有网球场和篮球场，南侧通往第四社区。', aliases: '操场 东操场 第三操场 三操场 田径 运动场 足球 跑步 3操场', panorama: '运动场所' },
  { id: 'track-west', name: '西侧田径场', label: '西操场', category: '运动', point: [-711, 263], height: 1, span: 302,
    description: '从西门进校向南即到。东侧是体育综合馆，西南方的邯郸市体育中心在校界外。', aliases: '操场 西操场 第一操场 一操场 田径 运动场 足球 跑步 1操场' },

  { id: 'plaza', name: '图书馆南广场', label: '南广场', category: '地标', point: [5, 490], height: 2, span: 318,
    description: '图书馆南台阶前的方格铺装广场，科研楼在东侧。校内双选会曾在这里举办。', aliases: '图书馆前广场 馆前广场 主广场 双选会', panorama: '学习场景' },
  { id: 'central', name: '中央广场', category: '地标', point: [6, 220], height: 1, span: 335,
    description: '位于两栋公共教学楼之间，北望精工湖，南接图书馆北侧。', aliases: '图书馆北广场 北广场 公教广场' },
  { id: 'cherry', name: '樱花大道', category: '地标', point: [-330, 38], height: 8, span: 305,
    description: '从第二餐厅向南延伸，经过第一公共教学楼西侧。春季路边可赏樱花。', aliases: '花路 樱花路 赏花' },
  { id: 'crabapple', name: '海棠大道', category: '地标', point: [286, 116], height: 8, span: 330,
    description: '第二公共教学楼东侧的南北向道路，和一公教西边的樱花大道隔湖相望。', aliases: '花路 海棠路 赏花' },
  { id: 'taiji', name: '太极广场', category: '地标', point: [507, 648], height: 1, span: 205,
    description: '校园东南侧林地里的圆形广场，地面有太极图案。', aliases: '太极图 小广场', panorama: '运动场所' },

  { id: 'dining-1', name: '第一餐厅', category: '生活', number: 11, point: [-628, 69], height: 17, span: 182,
    description: '西门内北侧，靠近第一社区和机械与装备工程学院。', aliases: '一餐 1餐 一食堂 第一食堂 1食堂 餐饮 吃饭 超市' },
  { id: 'dining-2', name: '第二餐厅', category: '生活', number: 20, point: [-360, -187], height: 17, span: 234,
    description: '在第二社区南侧，沿樱花大道向南可到第一公共教学楼。', aliases: '二餐 2餐 二食堂 第二食堂 2食堂 餐饮 吃饭 超市' },
  { id: 'dining-3', name: '第三餐厅', category: '生活', number: 34, point: [588, -209], height: 17, span: 252,
    description: '东侧田径场西面，楼群南端是超市。向北过路可到校医院。', aliases: '三餐 3餐 三食堂 第三食堂 3食堂 餐饮 吃饭 超市', panorama: '生活场景' },
  { id: 'logistics', name: '第一后勤服务楼', label: '后勤服务楼', category: '生活', number: 32, point: [597, -410], height: 16, span: 192,
    description: '第三社区东侧。迎新指南标注的快递点在楼后小蓝房，取件请以到件通知为准。', aliases: '小蓝房 后勤管理处 公寓管理科 取件 快递驿站 邮政 菜鸟 京东 顺丰 包裹', panorama: '生活场景' },
  { id: 'hospital', name: '校医院', category: '生活', number: 33, point: [596, -335], height: 16, span: 192,
    description: '位于第三社区东面，第一后勤服务楼与第三餐厅之间。', aliases: '医务室 门诊 卫生室 校医 看病 新生体检', panorama: '生活场景' },
  { id: 'dorm4-hub', name: '第四社区配套楼', label: '四社区配套楼', category: '生活', number: 41, point: [610, 134], height: 15, span: 146,
    description: '位于第四社区内，西侧是校园东部的南北向道路。', aliases: '四社区配套 4社区配套' },
  { id: 'international', name: '留学生公寓', category: '生活', number: 44, point: [644, 658], height: 24, span: 254,
    description: '在校区东南角，太极广场东侧。东苑酒店也在这栋楼。', aliases: '东苑酒店 国际交流 留学生', panorama: '生活场景' },
  { id: 'service', name: '综合服务中心', category: '生活', number: 6, point: [-111, 652], height: 24, span: 201,
    description: '南门内西侧的回字形建筑，入口朝向中轴，西侧有停车场。', aliases: '行政楼 办公楼 办事大厅 综合楼 行政办公楼 教务处 财务处 学工部 学生工作部 学生处 武装部 学生资助中心' },
  { id: 'conference', name: '会议服务中心', category: '地标', number: 5, point: [125, 634], height: 25, span: 203,
    description: '进南门右手边的建筑，与综合服务中心相对。主厅上方有一整片浅色金属屋面。', aliases: '会议中心 学术会议 报告厅', panorama: '学习场景' },
  { id: 'research', name: '科研楼', category: '教学', number: 4, point: [161, 435], height: 24, span: 270,
    description: '图书馆南广场东侧的院落楼群，南面是会议服务中心。', aliases: '科技楼 大学科技楼 研究生部 科研楼南楼 4号楼南楼 研招办 研究生招生办公室 现代教育技术中心 分析测试实验中心 国际教育学院 机房', panorama: '学习场景' },
  { id: 'training', name: '工程实训中心', label: '实训中心', category: '教学', number: 42, point: [394, 497], height: 20, span: 267,
    description: '科研楼东侧，院落东半部是大跨实训用房，屋顶设有多排采光窗。', aliases: '金工实习 就业创业服务中心 工训 实训楼', panorama: '学习场景' },
  { id: 'architecture', name: '建筑与艺术学院', label: '建艺学院', category: '教学', number: 43, point: [647, 543], height: 24, span: 239,
    description: '东门以南，留学生公寓北侧。楼群围绕临街庭院展开。', aliases: '建艺 建筑学院 设计 艺术', panorama: '学院建筑' },

  { id: 'gym', name: '体育综合馆', category: '运动', number: 8, point: [-622, 265], height: 19, span: 213,
    description: '西门以南，紧邻西侧田径场。南边是浅色四坡顶主馆，北边的副馆稍低，外墙都带红色竖格栅。', aliases: '综合体育馆 体育馆 体育器材 室内运动 篮球馆' },
  { id: 'courts', name: '东区球场', category: '运动', point: [706, -312], height: 2, span: 210,
    description: '在东侧田径场以北、第三餐厅以东。北排是篮球场，南侧是两排蓝色网球场。', aliases: '篮球场 网球场 球场 东区网球场', panorama: '运动场所' },
  { id: 'table-tennis', name: '乒乓球场', category: '运动', point: [651, -305], height: 1, span: 126,
    description: '第三餐厅东面、网球场西侧的露天球台。', aliases: '乒乓球台 乒乓球桌 乒乓球区', panorama: '运动场所' },
  { id: 'basketball', name: '东区篮球场', category: '运动', point: [724, -44], height: 2, span: 128,
    description: '在东侧田径场东南角，隔路就是第四社区。网球场北面也有篮球场。', aliases: '篮球 篮球场 四社区篮球场', panorama: '运动场所' },
  { id: 'volleyball', name: '东区排球场', category: '运动', point: [575, -63], height: 2, span: 114,
    description: '第三餐厅以南，沿路向东可到东侧田径场。', aliases: '排球 排球场', panorama: '运动场所' },
  { id: 'west-courts', name: '西北球场', category: '运动', point: [-515, -216], height: 2, span: 213,
    description: '在第一社区北侧、第二餐厅西侧，沿路有成排的室外球场。', aliases: '篮球场 排球场 球场' },
  { id: 'management', name: '管理工程与商学院', label: '管商学院', category: '教学', number: 9, point: [-447, 323], height: 20, span: 234,
    description: '一公教西南侧的学院组团一。管理工程与商学院、体育与健康工程学院和马克思主义学院共用这栋楼。', aliases: '管商 经管 管理 商学院 组团一 学院组团1 马院 马克思主义学院 体育与健康工程学院 体育学院', panorama: '学院建筑' },
  { id: 'humanities', name: '文法学院', category: '教学', number: 10, point: [-442, 221], height: 20, span: 190,
    description: '在西门主路南侧、体育综合馆以东。继续教育学院也在这栋楼。', aliases: '文法 继续教育学院 法学' },
  { id: 'mechanical', name: '机械与装备工程学院', label: '机械学院', category: '教学', number: 15, point: [-445, 102], height: 24, span: 204,
    description: '在西门主路北侧，两列红砖教学楼之间围出长庭院，东侧连廊通向信电学院方向。', aliases: '机械 机电 装备', panorama: '学院建筑' },
  { id: 'electrical', name: '信息与电气工程学院', label: '信电学院', category: '教学', number: 16, point: [-365, -56], height: 24, span: 194,
    description: '樱花大道西侧，第二餐厅以南。隔路与材料科学与工程学院相望。', aliases: '信电 电气 信息 自动化 计算机 软件工程' },
  { id: 'geology', name: '地球科学与工程学院', label: '地学院', category: '教学', number: 17, point: [-214, 57], height: 24, span: 213,
    description: '精工湖西南岸，第一公共教学楼以北，向北是矿业与测绘工程学院。', aliases: '地科 地科学院 地球学院 地质 地学', panorama: '学院建筑' },
  { id: 'mining', name: '矿业与测绘工程学院', label: '矿测学院', category: '教学', number: 18, point: [-222, 0], height: 24, span: 198,
    description: '湖西工科楼群的中间一排，北邻材料学院，南邻地学院。', aliases: '矿测 矿业 测绘 采矿', panorama: '学院建筑' },
  { id: 'materials', name: '材料科学与工程学院', label: '材料学院', category: '教学', number: 19, point: [-238, -56], height: 24, span: 224,
    description: '第二餐厅东南侧，樱花大道以东。长条形楼翼朝向精工湖。', aliases: '材料 材工', panorama: '学院建筑' },
  { id: 'energy', name: '能源与环境工程学院', label: '能环学院', category: '教学', number: 24, point: [197, -172], height: 24, span: 213,
    description: '第三社区西南侧，靠近精工湖东北岸，南面是土木工程学院。', aliases: '能环 环工 能源 环境', panorama: '学院建筑' },
  { id: 'civil', name: '土木工程学院', label: '土木学院', category: '教学', number: 25, point: [233, -56], height: 24, span: 244,
    description: '精工湖东岸，能源与环境工程学院以南，东侧隔路可见水利水电学院。', aliases: '土木 建工' },
  { id: 'hydraulics', name: '水利水电学院实验主楼', label: '水电学院', category: '教学', number: 26, point: [356, -56], height: 24, span: 205,
    description: '位于湖东教学楼群，北侧是水利馆和动力馆。', aliases: '水电学院 水利学院 水利水电 实验主楼', panorama: '学院建筑' },
  { id: 'water-lab', name: '水利馆', category: '教学', number: 27, point: [321, -173], height: 16, span: 189,
    description: '第三社区以南、水利水电学院实验主楼北侧的实验场馆。', aliases: '水利水电 水利实验', panorama: '学院建筑' },
  { id: 'power-lab', name: '动力馆', category: '教学', number: 28, point: [384, -216], height: 16, span: 172,
    description: '水利馆东侧的独立实验用房，向北隔路是第三社区。', aliases: '水利水电 动力实验' },
  { id: 'mathematics', name: '数理科学与工程学院', label: '数理学院', category: '教学', number: 36, point: [358, 38], height: 24, span: 206,
    description: '位于海棠大道东侧、医学院北面。', aliases: '数理 数学 物理' },
  { id: 'medicine', name: '医学院', category: '教学', number: 37, point: [368, 107], height: 24, span: 187,
    description: '位于第二公共教学楼东面、第四社区西面。就诊请查找校医院。', aliases: '医学部 医学教学' },
  { id: 'landscape', name: '园林与生态工程学院', label: '生态学院', category: '教学', number: 39, point: [374, 170], height: 24, span: 188,
    description: '院办在 39 号楼，北邻医学院，西面隔海棠大道可见第二公共教学楼。', aliases: '园林 园林学院 生态 生态学院 农学', panorama: '学院建筑' },
  { id: 'bioscience', name: '生命科学与食品工程学院', label: '生命学院', category: '教学', number: 38, point: [460, 180], height: 20, span: 234,
    description: '38 号楼在园林与生态工程学院东侧，靠近第四社区。部分活动也在相邻楼举行。', aliases: '生食 生食学院 生科 食品 生命 生命科学' }
]

export const placeById = new Map(landmarks.map(place => [place.id, place]))

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/號/g, '号')
}

const searchIndex = landmarks.map(place => ({
  place,
  keywords: [place.name, place.label, place.category, ...(place.aliases?.split(' ') ?? [])]
    .filter((name): name is string => !!name).map(normalize)
}))

function buildingNumber(term: string) {
  // 院系通知里也用「38-4009」「10#262」等房间写法，只定位到楼。
  const code = /^(?:第)?0*(\d+)(?:#|号(?:楼|建筑)?|栋|楼|(?:[-#]|号楼)\d{3,4})?$/.exec(term)
  if (code) return Number(code[1])
  const chinese = /^第?([一二三四]?十)?([一二三四五六七八九]?)(?:号楼?|栋)$/.exec(term)
  if (!chinese || !chinese[1] && !chinese[2]) return
  const digit = (value: string) => '零一二三四五六七八九'.indexOf(value)
  const tens = !chinese[1] ? 0 : chinese[1] === '十' ? 1 : digit(chinese[1][0])
  return tens * 10 + digit(chinese[2])
}

export function findPlaces(query: string, category?: Category) {
  // 坐标未细分到所有学生公寓单元，带字母的查询回到所属社区。
  const text = normalize(query)
  const community = text.replace(/(社区|^(?:12|21|30|40)(?:号楼?)?)[a-z](?:座|楼|栋)?$/, '$1')
  const term = community.replace(/^(j0[12][东西]?|基础[一二][东西]?)\d{3,4}$/, '$1')
  const code = buildingNumber(term)
  const matches: { place: Landmark; rank: number }[] = []
  for (const { place, keywords } of searchIndex) {
    if (category && place.category !== category) continue
    if (text !== community && !/^dorm[1-4]$/.test(place.id)) continue
    // 楼号完整匹配，搜「2号楼」不应命中 12、32 或 42 号楼。
    if (code !== undefined) {
      if (place.number === code) matches.push({ place, rank: 0 })
      continue
    }
    const rank = !term || keywords.includes(term) ? 0 : keywords.some(key => key.startsWith(term)) ? 1 : 2
    if (rank < 2 || keywords.some(key => key.includes(term))) matches.push({ place, rank })
  }
  return matches.sort((a, b) => a.rank - b.rank).map(match => match.place)
}
