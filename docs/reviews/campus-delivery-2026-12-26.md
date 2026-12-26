# 主校区定位及取送验收

2026 年 12 月 26 日，在 Web 分支以 `329c49d0` 为基线核对。适用范围为河北工程大学主校区。操作见[地图和路线](../core/hebeu.md#找任务和规划路线)及[开发与运行](../core/development.md)。

## 已验证

| 范围 | 结果和证据 |
| --- | --- |
| 校园路网 | 52 处地标和 11 个已核对楼座都能从南门生成步行路线。算法检查 615 段模型道路，排除穿出校界、穿过楼体和穿湖的路段。骑行遇步道按推行计时。另测同点、反向、无通路、未授权、模糊地址及非法网格。见 [campusRoutes.test.ts](../../frontend/verification/campusRoutes.test.ts) |
| 服务和契约 | 本地 JDK 17、MySQL 8.0.43 和 Redis 7.4 隔离环境，从空库执行 Flyway 到 V6。Checkstyle、OpenAPI 导出和 Maven verify 通过，493 项通过。覆盖真实数据库读写、HTTP 角色、重复和乱序请求、并发推进、旧共享撤销、到达后不结算、退回后重新配送。见 [DeliveryJourneyMySqlTest](../../core-service/src/test/java/com/campusbridge/task/DeliveryJourneyMySqlTest.java) 和 [DeliveryHttpMySqlTest](../../core-service/src/test/java/com/campusbridge/task/DeliveryHttpMySqlTest.java) |
| Web | Node 24，类型、ESLint、API 一致性及启用 Web Agent 的生产构建通过。118 项单元测试、6 项组件测试、108 项浏览器测试通过。含三维与兼容地图、320 像素窄屏、附近任务、选点、模拟移动、授权迟到、断网过期、切后台和关闭地图。见 [routes.test.ts](../../frontend/verification/browser/routes.test.ts) |
| 双账号 | 在全新本地演示库，浏览器通过真实应用接口从图书馆发单到第三社区 B 座。另一浏览器接单，主动开启共享。发单页收到位置及两段路线。取件后只显示送达段，到达后位置消失，仍须提交交付。见 [delivery.ts](../../frontend/verification/live/delivery.ts) |
| 助手 | 重新生成业务客户端，Ruff、Pyright 通过。使用临时 PostgreSQL 环境运行单元、评估与本地集成测试，368 项通过。未启用付费真模型试调用，跳过 1 项。依赖 Docker 的 3 项核心服务联调由 CI 在独立环境运行。助手保留原地址未改动时已有的公开标记，不能开启或查询实时共享 |

## 仍需留意

- 发布前只读抽样的 60 条公开招募任务中，38 个起点能对应到地标，另有 7 个起点提供多个候选。13 条带交付地点的任务中有 4 条可自动确定两端。此为当次地址识别统计，不能代表实际入口精度。旧记录未批量补写。无法唯一对应的点须由用户选择。
- 所有移动与精度变化均使用模拟设备读数。尚未经校内实地走测。线路依赖简化的楼体和路网，无法判断实时施工、封门、是否允许骑行及楼内通道。预计到达时间只含道路行进时间。
- 当前正式部署为单业务实例。共享只在进程内保存最新网格。实例重启、授权过期后需主动重新开启。轮询存在延迟，断网时接收端按服务器给出的到期时间移除标记。多实例部署前需另行设计短时、无持久化的位置同步。
