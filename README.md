# CampusBridge 校园互助系统

**河北工程大学 · 企业级 Web 应用开发实践 · 2026—2027 学年第一学期**

[体验 Web 版](https://campusbridge.qiuyu.online/) · [主校区地图](https://campusbridge.qiuyu.online/?map=campus) · [校园话题](https://campusbridge.qiuyu.online/?view=posts&tag=贴吧话题) · [本地运行](#31-环境搭建与原始数据) · [验收步骤](#51-手工验收)

本分支用于 Web 开发与课程演示。三周课程从 2026 年 12 月 21 日到 2027 年 1 月 8 日。下文按任务书列出两名成员各自负责的四个模块，另列主校区配送和智能助手的实现。演示账号、测试脚本和样本数据仅用于独立的本地环境。

[1 项目概述](#1-项目概述) · [2 需求分析](#2-需求分析) · [3 系统设计](#3-系统设计) · [4 系统实现](#4-系统实现) · [5 系统测试](#5-系统测试) · [参考文献](#参考文献与项目资料)

## 1 项目概述

### 1.1 选题背景

“从图书馆带两本参考书到湖东教学区一楼大厅”发到群里，可能有两个人同时动身，也可能有人只回复了“已送到”，双方却说不清在哪里交接。CampusBridge 把这次互助记录为一笔任务。发布人先约定地点、时限和验收标准，接单人提交交付凭证，双方在验收后互评。

### 1.2 实践目的与意义

项目面向河北工程大学主校区，支持跑腿代取、事务代办和学习辅导。同学可以在社区讨论公共问题，通过私聊商定交接细节。课程实践重点是用 Java 事务处理多人竞争和积分结算，并用浏览器、接口及数据库记录核对同一笔业务。

### 1.3 实践内容

围绕同一笔送书任务，先用角色和状态划分权限，再设计数据关系、实现接口和页面。检查时以任务编号串起浏览器操作、HTTP 响应和数据库记录，核对谁接了单、交付了什么、积分最终转给了谁。

### 1.4 成员与分工

<p align="center"><strong>表1-1 小组分工与交叉验收</strong></p>

| 成员 | 独立负责的四个模块 | 协作内容 |
| --- | --- | --- |
| 甲组员 | A1 草稿与发布、A2 双模式接单、A3 交付验收、A4 互评信誉 | Web 前端、系统测试、智能助手 |
| 乙组员 | B1 注册与登录、B2 实名审核、B3 社区互动、B4 一对一私聊 | 运行环境、后端基础架构 |

两人共同验收实名资格、私聊权限、积分结算和助手操作确认。甲负责核对任务状态与余额，乙负责核对登录身份与材料访问权限。

## 2 需求分析

### 2.1 角色与业务规则

- **游客**可以浏览公开任务、帖子和校园地图。**登录用户**可以发帖、回复、收藏、私聊和提交实名申请。
- **通过校园实名的学生**可以维护任务草稿、发布、直接接单或申请接单。报酬可选无偿、线下协商或站内积分托管。一笔任务最多确定一名接单人，发布人不能承接自己的任务。
- **发布人和接单人**按同一份约定交付。发布人最多退回两次，只有当前待验收凭证可以人工确认。完成后双方各有一次评价机会。
- **管理员**审核实名材料、处理举报与履约争议。其他用户即使知道文件编号，也无权读取与自己无关的实名证明或交付附件。

### 2.2 性能、可行性与方案取舍

查询性能验收采用 5 个并发客户端，每组预热后采集 100 次有效请求。任务列表和两类详情查询的 P95 目标均为 300 毫秒以内。并发抢单必须只有一人成功，重复验收不能重复划转积分。断线重连后，同一条消息只能显示一次。

直接接单适合时效优先的跑腿，申请选人适合需要先核对能力和时间的辅导。两种方式共用一个履约流程，减少重复开发。课程使用站内虚拟积分，省去外部支付接入成本。任务地点优先选公共交接点，双方可就近交接、减少往返。遇到超重物品应改约或拒接。公开任务不填写私人联系方式。实名材料和私聊按权限读取，演示全部使用虚构身份。对外展示地图时保留数据来源和许可说明。

### 2.3 个人需求分析与创新点

**甲关注同一任务的多次修改。** 发布人可能在两个标签页编辑同一草稿，也可能在同学准备接单时更改交接地点。即使任务状态相同，也要让接单人看到最新约定，并让发布人知道自己验收的是哪一次交付。

**乙关注多人操作同一份记录。** 两名管理员同时审核同一学号时，只能通过一份申请。两名同学从对方主页同时发起私聊时，双方应进入同一个会话，各自的已读位置互不影响。

## 3 系统设计

### 3.1 环境搭建与原始数据

**课堂演示**使用 [`deploy/test`](deploy/test/docker-compose.yml)，同一网关提供 Vue 页面、Java 业务接口和 Python 助手。初始[演示样本](deploy/mysql/reseed_demo_data.sql)包括 45 个虚构账号、131 条互助任务、194 篇帖子，以及模拟实名、申请、评价与会话记录。地标和话题来源见[校园资料](docs/core/hebeu.md)。

本机安装带 Compose 插件的 Docker，使用 Linux 容器。首次构建需要联网。网关默认监听 `127.0.0.1:8080`，MySQL 9.7.4、Redis 8.2 和 PostgreSQL 16 分别使用宿主机的 `3307`、`6380` 和 `5433` 端口。先确认终端环境变量没有指向其他服务或覆盖本地配置。

1. 首次运行时，将 [`deploy/test/.env.example`](deploy/test/.env.example) 复制为同目录的 `.env`。保留已有环境的配置、项目名和数据卷。
2. 分别填写 `MYSQL_ROOT_PASSWORD`、`MYSQL_PASSWORD`、`AGENT_POSTGRES_PASSWORD` 和 `JWT_SECRET`。每项可单独运行一次 `openssl rand -hex 32`。Java 与助手共用同一份签名密钥。演示库沿用模板的虚构实名材料配置，邮件通道保持 `log`，模型项可留空。请勿提交 `.env`。
3. 在源码根目录打开终端，执行以下命令。

```sh
cd deploy/test
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

打开[本机首页](http://127.0.0.1:8080/)，再检查[助手健康接口](http://127.0.0.1:8080/api/agent/v1/health)。待数据库迁移结束后，核对 `data.status` 为 `UP`，`postgres` 和 `pgvector` 为 `true`。如果助手暂时返回 502，在 `deploy/test` 运行 `docker compose logs --tail 50 agent-service gateway` 查看启动进度。

演示结束后，在 `deploy/test` 运行 `docker compose stop`。保留配置和数据卷，后续命令均从源码根目录另开终端执行。

首次启动由 Flyway 迁移数据库。配置了样本脚本且 `users` 表为空时，Java 服务才会导入样本。已有数据重启后保留。重灌脚本会清空业务数据，只能用于专用演示库。

<details>
<summary>本地开发与热更新（可代替上面的全栈启动方式）</summary>

准备 JDK 17、Maven 3.9+、Node.js 24 和 Docker。仅在没有现有配置时复制以下模板。

1. 将 [`deploy/dev/.env.example`](deploy/dev/.env.example) 复制为同目录的 `.env`，分别填写 `MYSQL_ROOT_PASSWORD`、`MYSQL_PASSWORD`。
2. 将 [`application-local.example.yml`](core-service/src/main/resources/application-local.example.yml) 复制为同目录的 `application-local.yml`，填入相同的应用库密码和独立生成的 JWT 密钥。
3. 从仓库根目录启动 MySQL、Redis 和 Java 服务。全栈网关占用相同的 8080 端口，请先停止该网关所在的测试环境。

```sh
(cd deploy/dev && docker compose up -d --wait)
mkdir -p core-service/runtime/uploads/demo
cp deploy/demo-files/* core-service/runtime/uploads/demo/
(cd core-service && mvn spring-boot:run)
```

另开终端，从仓库根目录运行前端。

```sh
(cd frontend && npm ci && npm run dev)
```

访问 [Vite 开发页](http://localhost:5173/)。普通 `/api` 请求转发至 Java 的 8080 端口，`/api/agent` 转发至 FastAPI 的 8000 端口。需要调试助手时另启 [Agent 服务](docs/agent/web-client.md)。开发配置和常见问题见[开发与运行](docs/core/development.md)。

</details>

### 3.2 分层与技术选择

浏览器由 Vue 3、TypeScript 和 Vite 构建。Java 17 与 Spring Boot 3.5 提供 `/api/v1` 接口。Controller 接收参数，Service 判断权限和业务状态，MyBatis-Plus 与 Mapper 执行持久化。接口约定和错误处理见[接口说明](docs/core/api-guide.md)。

任务、订单、积分和评价放在同一 MySQL 实例中，便于把验收和结算放入一个本地事务。Redis 管理有时效的验证码、刷新会话和连接票据。可选的 FastAPI / LangGraph 助手使用独立的 PostgreSQL 存储会话和记忆，经业务 API 获取授权数据。查找任务可以直接返回结果，发布等写操作需要用户确认。

**小组设计取舍**

甲把当前状态放在任务主表，按轮保存凭证，并分别记录申请和积分流水。详情页要多查几张表，但退回原因和结算对象都能沿任务编号追溯。乙按从小到大的顺序存放会话双方的编号，用唯一约束防止双向重复建会。回复同时保存直接父编号和根编号，多占一个字段，换来按楼层加载和检查可见性的便利。

加载新消息时，WebSocket 能及时推送，但连接可能中断。客户端重连后通过 HTTP 按消息编号补拉并去重。自动化测试分别用 JUnit 检查事务结果，用 Playwright 检查页面操作，再用 SQL 核对关键记录。

### 3.3 数据库概念模型与关键表

一个用户可以发布多笔任务，一笔任务可有多份申请和多轮交付凭证。每一轮有独立编号，退回后保留历史。一对用户共用一个会话，一个会话可含多条消息，已读位置按参与者分别保存。

<p align="center"><strong>表3-1 关键字段与完整性约束</strong></p>

| 表 | 字段及类型 | 业务约束 |
| --- | --- | --- |
| `task_drafts` | `draft_version INT` | 从 1 开始，保存时校验版本和归属 |
| `tasks` | `terms_version INT UNSIGNED`、`provider_id BIGINT UNSIGNED` | 接单时核对约定版本，尚未匹配时接单人可为空 |
| `completion_proofs` | `task_id BIGINT UNSIGNED`、`pending_task_id BIGINT UNSIGNED` | 后者为生成列，唯一索引限制每笔任务最多一份未退回凭证 |
| `reviews` | `task_id`、`reviewer_id` 均为 `BIGINT UNSIGNED` | 两列联合唯一，限制同一人对同一笔任务重复评价 |
| `campus_verifications` | `verified_student_number_hash CHAR(64)` | 审核通过后参与唯一性校验 |
| `replies` | `parent_reply_id`、`root_reply_id` 均为 `BIGINT UNSIGNED` | 分别关联直接回复对象和所属一级回复 |
| `conversation_participants` | `last_read_message_id BIGINT UNSIGNED` | 以会话和用户为联合主键，已读编号只能前进 |

[V1](core-service/src/main/resources/db/migration/V1__init_schema.sql) 定义 32 张业务表，[V4](core-service/src/main/resources/db/migration/V4__version_task_drafts.sql) 加入草稿版本，[V5](core-service/src/main/resources/db/migration/V5__hebeu_main_campus.sql) 统一主校区。[V6](core-service/src/main/resources/db/migration/V6__campus_delivery.sql) 在 `tasks` 和 `task_drafts` 上保存 `location_pin`、`delivery_pin` 两个公开地点，在 `tasks` 上增加配送阶段 `delivery_stage` 和更新时间 `delivery_stage_at`。接单人的临时位置不写入这些字段。

<details>
<summary>查看 MySQL 和 PostgreSQL 关系图（点击图片查看原图）</summary>

下图来自 DbGate 中只含表结构的本地副本。MySQL 共 33 张表，含 Flyway 历史表。助手 PostgreSQL 共 9 张表，含迁移记录。图中连线对应数据库外键。跨库的用户归属由服务调用时核对。

<p align="center"><a href="docs/course/mysql-erd.jpg"><img src="docs/course/mysql-erd.jpg" alt="MySQL 业务库的任务、账号、积分、社区与私聊表关系"></a></p>
<p align="center">图3-1 MySQL 业务库表关系</p>

<p align="center"><a href="docs/course/agent-erd.jpg"><img src="docs/course/agent-erd.jpg" alt="PostgreSQL 助手库的会话、检查点与记忆表"></a></p>
<p align="center">图3-2 PostgreSQL 助手库表关系</p>

</details>

字段和约束以 [MySQL 迁移](core-service/src/main/resources/db/migration/)和 [PostgreSQL 迁移](agent-service/migrations/versions/)为准。接口入参与返回值见 [OpenAPI](docs/openapi.yaml)。

### 3.4 三周进度计划

<p align="center"><strong>表3-2 分阶段工作与检查点</strong></p>

| 计划时间 | 甲 | 乙 | 联合检查 |
| --- | --- | --- | --- |
| 12 月 21—25 日 | 梳理任务状态、角色和验收标准 | 配置环境，梳理身份、帖子和会话关系 | 统一用户编号、实名要求和错误码 |
| 12 月 28 日—1 月 1 日 | 联调两种接单、凭证与结算 | 联调登录、审核、帖子和私聊 | 切换账号核对通知、文件权限与数据库记录 |
| 1 月 4—8 日 | 复验并发接单、旧凭证与互评 | 复验身份权限、重连和已读同步 | 核对两份个人说明书、演示数据与答辩流程 |

按两人各 15 个计划日估算，需求和设计占 6 人日，开发联调占 12 人日，测试与文档占 6 人日，预留 6 人日处理集成问题和复测。实际验证范围见第 5 章。

## 4 系统实现

### 4.1 甲组员 · 互助任务与履约

<p align="center"><strong>表4-1 从草稿到互评的关键代码和测试</strong></p>

| 模块 | 实现方法 | 复验入口 |
| --- | --- | --- |
| A1 草稿与发布 | [草稿服务](core-service/src/main/java/com/campusbridge/task/service/impl/TaskDraftServiceImpl.java)校验所有者和版本，再调用[发布服务](core-service/src/main/java/com/campusbridge/task/service/impl/TaskServiceImpl.java)。发布成功后删除原草稿，积分不足时整笔回滚。 | [旧版覆盖与重复发布](core-service/src/test/java/com/campusbridge/task/TaskPublicationMySqlTest.java) |
| A2 双模式接单 | [接单服务](core-service/src/main/java/com/campusbridge/task/service/impl/TaskApplicationServiceImpl.java)锁定任务，核对招募状态、模式和约定版本。申请制还要由发布人选定候选人。 | [竞争接单与申请选人](core-service/src/test/java/com/campusbridge/task/TaskMatchingMySqlTest.java) |
| A3 交付与验收 | [交付服务](core-service/src/main/java/com/campusbridge/task/service/impl/CompletionServiceImpl.java)核对当前凭证与期限，再由[任务工作流](core-service/src/main/java/com/campusbridge/task/service/impl/TaskWorkflowImpl.java)推进状态并结算。 | [交付与结算](core-service/src/test/java/com/campusbridge/task/TaskDeliveryMySqlTest.java) |
| A4 互评与信誉 | [评价服务](core-service/src/main/java/com/campusbridge/review/service/impl/ReviewServiceImpl.java)检查参与关系和完成状态，区分发布人和接单人统计收评情况。 | [角色统计与越权评价](core-service/src/test/java/com/campusbridge/review/TaskReviewMySqlTest.java) |

**为什么验收还要传凭证编号？** 接单人补交后，任务会再次进入 `PENDING_CONFIRMATION`。旧页面和新页面看到的状态相同，凭证却不同。[`CompletionServiceImpl`](core-service/src/main/java/com/campusbridge/task/service/impl/CompletionServiceImpl.java) 在锁定任务后检查本次请求指向的凭证。

```java
private CompletionProof pendingProof(Task task, long user, long proofId) {
    TaskWorkflow.owner(user, task.getRequesterId());
    TaskWorkflow.require(task.getStatus() == TaskStatus.PENDING_CONFIRMATION);
    var proof = proofs.lockPending(task.getId());
    TaskWorkflow.require(proof != null && proof.getId() == proofId
            && LocalDateTime.now().isBefore(proof.confirmationAt()));
    return proof;
}
```

例如，发布人退回第一次交付后，接单人补交了第二份凭证。此时用第一次的凭证编号请求验收，服务端会拒绝。图4-1 展示课程演示时发布人如何核对两次提交。

<p align="center"><a href="docs/course/proof-compare.png"><img src="docs/course/proof-compare.png" alt="发布人对比已退回和本次补交的图书交接凭证" width="680"></a></p>
<p align="center">图4-1 交付凭证对比（课程版三账号联调）</p>

### 4.2 乙组员 · 校园身份与交流

<p align="center"><strong>表4-2 从注册到私聊的关键代码和测试</strong></p>

| 模块 | 实现方法 | 复验入口 |
| --- | --- | --- |
| B1 账号与登录 | [验证码服务](core-service/src/main/java/com/campusbridge/account/service/impl/EmailCodesImpl.java)区分邮箱与用途。[认证服务](core-service/src/main/java/com/campusbridge/account/service/impl/AuthServiceImpl.java)负责登录、续期和退出。 | [注册校验](core-service/src/test/java/com/campusbridge/account/RegistrationAndResetIntegrationTest.java) · [会话轮换](core-service/src/test/java/com/campusbridge/account/BrowserSessionIntegrationTest.java) |
| B2 校园实名 | [实名服务](core-service/src/main/java/com/campusbridge/account/service/impl/VerificationServiceImpl.java)按申请编号撤回或审核，结合唯一索引处理同一学号的并发审批。 | [重复绑定与过期申请](core-service/src/test/java/com/campusbridge/account/VerificationIntegrationTest.java) |
| B3 社区互动 | [帖子服务](core-service/src/main/java/com/campusbridge/community/service/impl/PostServiceImpl.java)管理图文和评论开关。[回复服务](core-service/src/main/java/com/campusbridge/community/service/impl/ReplyServiceImpl.java)记录父回复与根回复，支持两级展示和置顶，[互动服务](core-service/src/main/java/com/campusbridge/community/service/impl/InteractionServiceImpl.java)管理点赞与收藏。 | [楼层可见性](core-service/src/test/java/com/campusbridge/community/ReplyVisibilityMySqlTest.java) · [并发计数](core-service/src/test/java/com/campusbridge/community/PostConcurrencyMySqlTest.java) |
| B4 私聊消息 | [会话访问控制](core-service/src/main/java/com/campusbridge/chat/service/impl/ChatAccessImpl.java)将两个用户编号从小到大排列。[会话服务](core-service/src/main/java/com/campusbridge/chat/service/impl/ConversationServiceImpl.java)复用会话，发送前检查参与关系和拉黑状态。 | [会话复用与已读位置](core-service/src/test/java/com/campusbridge/chat/ChatMySqlTest.java) |

**哪些消息算已读？** 假设电脑已经读到编号 15 的消息，手机较早发出的编号 12 已读回执才到达。[`ConversationMapper`](core-service/src/main/java/com/campusbridge/chat/mapper/ConversationMapper.java) 的更新条件让后一个请求影响 0 行，已读位置仍为 15，也不会改变对方的记录。

```sql
UPDATE conversation_participants SET last_read_message_id=#{latest}, last_read_at=CURRENT_TIMESTAMP
WHERE conversation_id=#{conversationId} AND user_id=#{userId} AND last_read_message_id < #{latest}
```

<p align="center"><a href="docs/course/chat.png"><img src="docs/course/chat.png" alt="私聊面板显示按序补拉的四条消息及保留的输入草稿" width="680"></a></p>
<p align="center">图4-2 断线后恢复会话（课程版 Vue 页面，模拟 HTTP 与 WebSocket 响应）</p>

### 4.3 主校区地图与跑腿配送

从[图书馆](http://127.0.0.1:8080/?map=campus&place=library)进入[任务编辑](frontend/src/components/task/TaskEditor.vue)，选择取件和交接地点。[路线卡片](frontend/src/components/task/TaskRouteCard.vue)提供步行、骑行里程和分段指引。用户可手选参照点，也可在 HTTPS 或本机回环地址上授权浏览器定位。设备不支持 WebGL 2 时可用兼容全图。

[配送服务](core-service/src/main/java/com/campusbridge/task/service/impl/DeliveryServiceImpl.java)核对接单人、任务状态和约定版本。出发取件、已取件、已到达分别记为 `TO_PICKUP`、`DELIVERING`、`ARRIVED`。到达后仍须提交凭证，再由验收流程处理结算。退回后可以重新配送，也可以直接补交。

位置共享默认关闭。接单人单独同意后，本单发布人才能看到校内约 25 米的网格位置。[位置管理](core-service/src/main/java/com/campusbridge/task/service/impl/DeliveryPositions.java)只暂存最后一个网格，60 秒无更新或共享满 30 分钟即失效。切到后台或关闭地图会停止上报，回到前台需重新授权共享。

### 4.4 Web 智能助手

[Web 助手](docs/agent/web-client.md)通过[事件流](frontend/src/api/webAgent.ts)接收文本、任务卡和[确认请求](frontend/src/views/assistant/ApprovalPanel.vue)。[检索上下文](agent-service/src/campusbridge_agent/tools/search_context.py)保存本轮候选任务，用户说“看第二条”时可取回对应编号。[会话](frontend/src/views/assistant/useAssistant.ts)与[长期记忆](agent-service/src/campusbridge_agent/memory/long_term.py)分开存储，用户可在[偏好页](frontend/src/views/assistant/AssistantPreferences.vue)查看和调整记忆。审批后由[恢复逻辑](agent-service/src/campusbridge_agent/harness/resume.py)继续操作。

- 当[健康接口](http://127.0.0.1:8080/api/agent/v1/health)里的 `data.mainAgentConfigured` 为 `false` 时，登录后仍能维护偏好和查看已有历史，发送按钮停用。
- 需要实际对话时，仅在本机 `deploy/test/.env` 设置支持流式输出与工具调用的 `MAIN_AGENT`，然后在 `deploy/test` 重跑 `docker compose up -d --build --wait`。模型服务会收到对话、相关记忆与工具结果，可能产生费用。请使用获准的测试配置和虚构内容，勿把密钥写入前端。
- 在有招募任务的演示库中，先问“找两条主校区的跑腿任务”，再问“第二条在哪里交接”，比对两次返回的任务。要求助手准备草稿并发起发布，检查标题、报酬和截止时间，选择拒绝后核对没有新增任务。

## 5 系统测试

### 5.1 手工验收

以下账号只在本机独立演示库中使用，样例口令统一为 `password`。用普通窗口登录 `chenyue@campusbridge.test`（陈月），用无痕窗口登录 `liangfan@campusbridge.test`（梁帆）。两名用户均已实名。请用虚构资料操作，避免向正式站提交演示记录。

<p align="center"><strong>表5-1 业务操作与预期结果</strong></p>

| 核对模块 | 操作 | 应看到的结果 |
| --- | --- | --- |
| A1、A2 | 陈月暂存送书草稿，补齐两本书、交接地点和期限，选直接接单，托管 1 积分。梁帆打开任务链接接单。 | 草稿移出草稿箱，发布人冻结额增加 1，任务只显示一名接单人。 |
| A2 | 另发一笔无偿的申请制任务，收取申请后由陈月选择一人。 | 申请时尚未确定接单人，选中后进入履约，无积分托管。 |
| A3、A4 | 梁帆提交“两本书已送到”，陈月退回要求补写地点。梁帆补交后，陈月验收，双方互评。 | 保留上一轮退回原因，接单人只收到 1 积分，双方各有一条评价。 |
| B1 | 用新的虚构邮箱注册，先输入错误验证码，再用本地日志中的有效码提交。登录后退出，再访问个人页面。 | 错误验证码不能完成注册，注册成功后可登录，退出后需重新登录。 |
| B2 | 分别用待审账号 `yiran@campusbridge.test` 和管理员 `admin@campusbridge.test` 查看同一份申请。申请人撤回后，管理员刷新列表。 | 待审用户不能正式发单，撤回后原申请从待审列表移除。 |
| B3、B4 | 陈月发帖，梁帆回复、点赞和收藏。陈月置顶回复后关闭评论。两人从对方主页进入私聊，发送消息后刷新。 | 置顶回复靠前，关闭评论后不能再回复。两人进入同一会话，刷新后消息不重复。 |

演示注册时，在 `deploy/test` 执行 `docker compose logs --tail 30 -f core-service`，从本地日志读取测试验证码。用本地开发模式时可直接查看 Java 控制台。请勿分享含验证码的日志。

### 5.2 配送与助手验收

1. 在刚导入的演示库中分别以陈月、梁帆登录，打开任务 10“有人从文法学院回图书馆吗，帮带三本书”。这笔样本处于待验收状态，只用来查看文法学院到图书馆的路线。拒绝定位授权后，尝试手选参照点。
2. 按表5-1 的 A1、A2 新发一笔跑腿任务，为取件与交接各选一个地标。梁帆接单后，在提交凭证前依次操作出发、取件和到达。核对发布人看到的进度。不开位置共享也应能登记进度，到达时仍未结算。再用模拟坐标核对共享、撤销和过期行为，见[浏览器用例](frontend/verification/browser/routes.test.ts)、[配送服务测试](core-service/src/test/java/com/campusbridge/task/DeliveryJourneyMySqlTest.java)和[本机联调说明](docs/core/development.md#定位与配送验收)。
3. 打开“AI 助手”，按第 4.4 节验证有无主模型时的界面和拒绝操作。自动化测试见[助手浏览器用例](frontend/verification/browser/assistant.test.ts)。有模型配置时另行核对真实回复、历史恢复和拒绝后业务数据是否变化。

### 5.3 验证结果与边界

<p align="center"><strong>表5-2 Web 分支本地复验（2026 年 12 月 30 日）</strong></p>

| 检查项 | 结果 | 验证方式 |
| --- | --- | --- |
| 接口与构建 | 通过 | `npm run check:api`、`npm run typecheck`、`npm run lint`、`npm run build` |
| 前端单元 | 119 项通过 | 校园路线、表单、会话、任务状态和助手事件等 |
| 组件与浏览器 | 6 项组件、109 项浏览器测试通过 | Playwright 在 Chromium 中渲染页面，模拟业务接口和浏览器定位 |
| 容器配置 | `dev`、`test` 均通过解析 | 使用临时参数运行 `docker compose config --quiet` |
| Java 与数据 | 88 个测试类，493 项通过，无跳过 | Flyway 升至 V6，OpenAPI 导出比对一致，样本连续导入两次并对账 |
| 跑腿配送 | 双浏览器联调通过 | Vue、Java、MySQL 和 Redis 真实运行，浏览器模拟坐标。到达后数据库记录为 `ARRIVED`，任务仍为 `IN_PROGRESS` |
| 助手 | 368 项通过，另有 3 项跨服务用例单独通过，1 项真实模型用例跳过 | PostgreSQL 16.2、pgvector 0.6.2 与脚本模型。覆盖账号查询、重复审批和草稿变更后旧审批失效 |

本轮使用 [`feat/web-agent` 的 26b32715](https://github.com/hanabinano/CampusBridge/tree/26b327154a3e11840aba00de90e55480f025f6fe)。本机 Java 17 连接独立的 MySQL 8.0.43、Redis 7.4.3。Docker 引擎未启动，[三项跨服务用例](agent-service/tests/integration/test_core_service.py)在临时副本中改由本机 Java 提供接口，测试断言保持原样。整套容器、外部邮件、真实模型和校园实地定位精度均未复验。图4-1 和图4-2 取自课程版。

**性能复验方法**　在专用的本机数据库导入初始样本，分别以游客访问 `GET /api/v1/tasks`、`GET /api/v1/tasks/35`，以陈月访问 `GET /api/v1/tasks/10`。每个接口由 5 个客户端各预热 2 次，再各请求 20 次。计时截止到读完响应体。确认 100 次请求均成功后，将耗时从小到大排列，检查第 95 个值是否低于 300 毫秒。本次三组各 100 次请求均有效，P95 依次为 **18.932、9.018、13.506 毫秒**。测量使用本机回环地址，不包含登录、JSON 解析或页面渲染，无法据此判断公网高峰容量。

### 5.4 自动化复验

<details>
<summary>按服务复跑自动化测试（从源码根目录开始）</summary>

**Java 服务**需要 Bash、Docker、OpenSSL、JDK 17 和 Maven 3.9+。下方第一条只跑交付回归，第二条运行完整测试。脚本创建专用 MySQL 和 Redis 容器，结束后清理自己的容器。仅在隔离的测试环境执行。

```sh
bash core-service/test-mysql.sh -Dtest=TaskDeliveryMySqlTest
bash core-service/test-mysql.sh
```

**Web 前端**使用 Node.js 24，与 Java 测试分开执行。保留默认助手开关。组件和浏览器用例使用模拟业务接口，`test:browser` 会先构建前端。

```sh
cd frontend
npm ci
npx playwright install chromium --only-shell
npm run check:api
npm run typecheck
npm run lint
npm test
npm run test:components
npm run test:browser
```

**助手服务**需要 Docker、Bash、OpenSSL、uv 和 Python 3.13。在未配置外部服务的测试副本根目录运行 `bash agent-service/test-postgres.sh`，脚本准备临时 pgvector 容器，执行迁移、静态检查、单元和集成测试。仅跑预设行为用例可用 `(cd agent-service && uv run --locked pytest tests/evals)`。查看通过、失败和跳过数量，真实模型联调需单独配置。

</details>

## 参考文献与项目资料

[1] [CampusBridge Web 分支](https://github.com/hanabinano/CampusBridge/tree/feat/web-agent) [CP/OL]，基于 [X-Immortal/CampusBridge](https://github.com/X-Immortal/CampusBridge) 开展 Web 版开发。课程分工见表1-1。

[2] Spring. [Using @Transactional](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html) [EB/OL].

[3] Oracle. [MySQL 8.0 Reference Manual · Locking Reads](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html) [EB/OL].

[4] MyBatis. [MyBatis 3 中文文档 · XML 映射器](https://mybatis.org/mybatis-3/zh_CN/sqlmap-xml.html) [EB/OL].

[5] Fette I, Melnikov A. [The WebSocket Protocol](https://www.rfc-editor.org/rfc/rfc6455) [S/OL]. RFC 6455, 2011.

[6] Microsoft. [Playwright · Mock APIs](https://playwright.dev/docs/mock) [EB/OL].

[7] [校园资料与地标来源](docs/core/hebeu.md)。主校区校界数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。

<details>
<summary>仓库结构与开发文档</summary>

- [Web 前端](frontend/) · [Java 业务服务](core-service/) · [Python 助手](agent-service/) · [部署配置](deploy/) · [脚本](scripts/)
- [文档索引](docs/README.md) · [需求规格](docs/core/srs.md) · [Web 设计](docs/core/web-product-design.md) · [架构](docs/core/architecture.md) · [接口说明](docs/core/api-guide.md) · [运行说明](docs/core/development.md) · [待决事项](docs/core/open-questions.md)
- [助手需求](docs/agent/srs.md) · [助手架构](docs/agent/architecture.md) · [Web 端操作](docs/agent/web-client.md) · [独立站部署](deploy/qiuyu/README.md)
- [工程约定](AGENTS.md) · [工程评审](docs/reviews/README.md) · [原项目阶段交付](docs/coursework/README.md) · [历史归档](docs/archive/README.md) · [联调资料](evidence/)
- 仓库另保留[原生客户端工程](app/README.md)、[产品设计](docs/agent/harmonyos-product-design.md)和[架构说明](docs/agent/harmonyos-client.md)。本课程验收使用 Web 端。

</details>
