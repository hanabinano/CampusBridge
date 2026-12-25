# 河北工程大学主校区

[打开校园动态](https://campusbridge.qiuyu.online/) · [查看主校区 3D 地图](https://campusbridge.qiuyu.online/?map=campus) · [定位到图书馆](https://campusbridge.qiuyu.online/?map=campus&place=library) · [查看贴吧话题](https://campusbridge.qiuyu.online/?view=posts&tag=贴吧话题)

本站是学生互助项目，未代表校方发布通知。网页和助手只使用“主校区”。校内地点、取件位置和交付位置仍由用户填写。公共区域可以写“小蓝房”或“三社区”，取件码、门牌号等私密信息请留到双方建立协作后再交流。

## 校园资料

- 学校名称与地址参考[河北工程大学官网](https://www.hebeu.edu.cn/)，院系名称参考[学校教学单位](https://www.hebeu.edu.cn/jigou/dzjg.htm#jxdw)。
- 四个学生社区、校门和 32 号楼附近的取件点参考[2026 级入学攻略](https://www.sohu.com/a/1069428778_121124017)。领取快递以实际到件通知为准。
- 首页及演示帖子中的校园场景是重新绘制的插画。建筑参考[主校区图集](https://www.hebeu.edu.cn/yinxiang/dmxiao_yuan.htm)和[图书馆设计介绍](https://www.gooood.cn/library-of-hebei-university-of-engineering-gu-zhihong-studio-aatu.htm)。插画只作场景展示，不能用于导航。

## 主校区地图

从首页封面的「3D 校园地图」或右侧预览图进入。桌面拖动旋转、滚轮缩放、按住右键平移。触屏单指旋转、双指缩放或平移。键盘聚焦模型后可按左右方向键旋转、上下方向键缩放，按 Home 恢复全景，按 Esc 关闭地图。选中地标后可复制地点链接。

- 校区轮廓按 [OpenStreetMap 校界](https://www.openstreetmap.org/way/1288935075)转换为以米为单位的本地坐标。校界数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供，转换后的顶点见 [landmarks.ts](../../frontend/src/components/campus/landmarks.ts)。
- 楼群、校门、道路及水系依据上面的迎新示意图和校园资料手工建模。位置、形状和高度为近似值，用于认识校园布局，不提供实景导航、路线规划或楼内寻路。
- 仅点击「我的位置」后调用浏览器定位。页面在本地将 WGS84 经纬度投影到校区模型，不向业务接口发送坐标，不写入本地存储，也不将其放入分享链接。设备报告的定位精度不含模型本身的误差。
- 搜索和分类均在本地执行。Three.js 按需加载，不支持 WebGL 2 时改用同一场景渲染的校园全图。预览图和全图存放在 [校园资源目录](../../frontend/src/assets/campus)。

## 河北工程大学吧的话题

2026 年 12 月 25 日从百度贴吧公开话题页核对了吧名、原帖标题和帖子编号。按主题去重后选取以下八条。站内标题和讨论引子为重新编写，原始帖子可能已变化，访问时百度也可能要求登录或验证。站内时间用于演示排序，与原帖发布时间无关。

| 站内话题 | 公开索引 | 贴吧原帖 |
| --- | --- | --- |
| 新生取快递 | [快递取件](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=2676083) | [8575480674](https://tieba.baidu.com/p/8575480674) |
| 软件工程课程 | [专业学习](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=4419051) | [6936156197](https://tieba.baidu.com/p/6936156197) |
| 听力耳机电池 | [四级耳机](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=5007139) | [6285469777](https://tieba.baidu.com/p/6285469777) |
| 第二课堂学分 | [到梦空间](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=2319318) | [8638367807](https://tieba.baidu.com/p/8638367807) |
| 考研复习计划 | [往届备考经验](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=4769653) | [9012014046](https://tieba.baidu.com/p/9012014046) |
| 校园诗词互动 | [趣味古诗](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=2310835) | [5110456293](https://tieba.baidu.com/p/5110456293) |
| 四六级做题时间 | [题型与分值](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=1452646) | [3815152406](https://tieba.baidu.com/p/3815152406) |
| 等级考试成绩归档 | [计算机等级考试](https://tieba.baidu.com/hottopic/browse/hottopic?topic_id=1033349) | [2348313510](https://tieba.baidu.com/p/2348313510) |

仅整理公开主题，不采集个人主页、昵称、联系方式、照片或评论。话题集中在“河工程话题摘编”演示账号，不同步原帖互动数量。前端只会为带有“贴吧话题”标签、以指定来源行结尾的帖子展示原帖链接。其他文字保持纯文本。

## 数据升级

- Java 启动时执行 Flyway V5，将既有任务、非空草稿和个人资料的校区归为主校区，保留记录编号和原有修改时间。升级前备份数据库，应用与库表一起切换。旧版应用无法识别新枚举。
- 只有空白开发库或明确要重新初始化的隔离演示库才使用 [演示数据脚本](../../deploy/mysql/reseed_demo_data.sql)。脚本会清空原有数据。常规发布不调用它，也不向已有数据库自动灌入帖子。
- 已运行的演示环境如需更新文案和图片，先核对演示账号、记录编号和原始字段。只迁移匹配的样例，跳过用户改动。挂载目录中的演示文件按[部署说明](../../deploy/qiuyu/README.md)独立同步。真实用户的历史消息、审核记录及旧版迁移文件保留原样。
