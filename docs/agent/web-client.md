# Web 助手开发与验收

登录普通用户后，从主导航打开「AI 助手」，或在任务、履约详情和已保存的草稿里点击「问助手」。网页沿用站内账号，不需要单独登录模型服务。刷新 `/assistant/<threadId>` 后能继续查询、回答问题或处理审批。

## 连续查询和长期记忆

1. 发送「帮我找两条主校区的跑腿任务」，再问「第二条的要求是什么？」。也可以用输入框上方的页码、序号和「看详情」继续查询。点击翻页或详情会直接发送一条新消息，输入框已有草稿时会暂时禁用这些快捷操作。
2. 发送「请记住，我每周三下午都在图书馆自习」，等助手确认后新开对话，问「我一般哪天去图书馆自习？」。同一账号能跨会话使用长期记忆，列表序号和待处理的审批只属于原对话。
3. 打开「偏好与记忆」可以直接添加、修改或删除记录。「任务偏好」单独保存常用时间、任务类型、报酬和沟通偏好。也可以说「把记忆“我每周三下午都在图书馆自习”改成“我每周六上午都在图书馆自习”」或「忘掉“我每周六上午都在图书馆自习”」。请一次只改一条，并提供完整原文。

每条记忆最多 200 字。不要填写账号、私密地址、联系方式、凭据、一次性口令和动态业务状态。删除记忆后不会再从长期库读取它，已有聊天记录会保留。新开对话可以避免继续使用旧对话里的上下文。

### 任务地图与助手的边界

公开标记由网页选点确认。助手编辑、复制或发布已有任务和草稿时，从有权限的业务记录保留地址未改变的标记。地址改变时移除对应旧标记。模型不能直接构造标记。个人定位、导航、配送进度和临时共享由 Web 地图独立完成，不作为助手工具或长期记忆输入。

## 启动

### 使用仓库的测试栈

1. 在第一次启动时复制 `deploy/test/.env.example` 为 `deploy/test/.env`。已有文件请直接编辑，保留现有数据库密码。设置 `MYSQL_ROOT_PASSWORD`、`MYSQL_PASSWORD`、`JWT_SECRET` 和 `AGENT_POSTGRES_PASSWORD`。可为每项单独运行 `openssl rand -hex 32`。
2. 在同一份服务端配置中填写 `MAIN_AGENT`。主模型需支持流式输出和工具调用。下面是 OpenAI 兼容接口的格式，地址、模型和密钥均为占位符。

```dotenv
MAIN_AGENT='{"provider":"openai","base_url":"https://model.example/v1","name":"your-model","api_key":"replace-locally"}'
```

3. 在仓库根目录执行下列命令。若 8080 已占用，可在上述文件设置其他 `HTTP_PORT`，并同步调整访问地址。

```sh
(cd deploy/test && docker compose up -d --build --wait)
curl -fsS http://127.0.0.1:8080/api/agent/v1/health
```

在浏览器访问 [本机测试入口](http://127.0.0.1:8080/assistant)。新建的演示库可用 `chenyue@campusbridge.test` 和 `password` 登录。只在隔离演示环境使用这组公开账号。健康检查通过后还要发送一条真实查询，确认主模型已配置且支持工具调用。

主模型配置只交给 Agent 服务。不要写入前端、`VITE_*`、提交记录或公开日志。模型服务会处理对话、相关记忆和工具结果。`data.mainAgentConfigured` 为 `false` 时，网页仍可读取历史和维护偏好，发送按钮会暂时禁用。配置变更并重启 Agent 后可点「重新检查」。

仅配置 `MAIN_AGENT` 即可显式保存和查询记忆，中文本地匹配不需要额外模型。`MEMORY_EXTRACTION` 控制后台自动提取，`EMBEDDING` 用于语义检索，`SUMMARIZATION` 用于长对话滚动摘要。未配置这些选项时不会借用主模型执行后台任务。

### 在 Vite 上开发

可直接复用测试网关，仅在本机启动前端。

```sh
cd frontend
npm ci
CAMPUSBRIDGE_API_TARGET=http://127.0.0.1:8080 npm run dev
```

若 Java 和 FastAPI 分开运行，两个目标分别用 `CAMPUSBRIDGE_API_TARGET` 和 `CAMPUSBRIDGE_AGENT_TARGET` 显式设置。两个地址只填写源站，不加 API 路径。两项都不设置时，`/api/agent` 默认转到本机 8000，其他 `/api` 请求转到本机 8080。只设置前一项时，两类请求共用该网关。

独立启动 Python 服务时，在 `agent-service/.env` 配置 `AGENT_DATABASE_URL`、与 Java 一致的 `JWT_SECRET`、`BUSINESS_API_BASE_URL` 和 `MAIN_AGENT`，使用具备 pgvector 的 PostgreSQL 数据库。然后在 `agent-service` 目录运行以下命令。

```sh
uv sync --locked
uv run --locked alembic upgrade head
uv run --locked uvicorn campusbridge_agent.main:app --host 127.0.0.1 --port 8000
```

Vite 默认启用助手。前端 Docker 镜像构建参数 `VITE_WEB_AGENT` 默认关闭，以兼容只部署 Java 的环境。仓库的 `deploy/test` 已显式开启。自行部署完整栈时，构建前端时传入 `--build-arg VITE_WEB_AGENT=true`，将 `/api/agent/` 反向代理到 Agent 并关闭缓冲，可参考 [测试网关](../../deploy/test/nginx/default.conf)。不要让新规则覆盖私信 WebSocket 或通知流。

## 验收

在 `frontend` 下执行。常规测试使用模拟接口，无需模型密钥。

```sh
npm run typecheck
npm run lint
npm run check:api
npm test
npx playwright install chromium --only-shell
npm run test:components
npm run test:browser
```

真实联调单独运行。下列命令会用演示账号登录本机、创建会话并发送一次查询。需要有主校区正在招募的跑腿任务，会使用配置的模型额度。测试会刷新页面，把历史卡片与 Java 任务详情逐项比对，再验证「问助手」带回的任务编号和版本。

```sh
CAMPUSBRIDGE_WEB_URL=http://127.0.0.1:5173 npm run test:assistant:live
```

在隔离演示环境手动验证写入时，按顺序核对实际记录。

| 步骤 | 预期结果 |
| --- | --- |
| 请助手查找两条主校区的跑腿任务 | 卡片来自查询结果，地点、报酬和约定版本与详情一致 |
| 刷新后追问第二条，翻到下一页，再返回上一页 | 详情与原显示顺序一致，页码变化，筛选条件和每页条数不变 |
| 在不同会话依次保存、查询、更正、删除偏好 | 管理页与新的模型上下文一致，原始聊天可读。另一个账号看不到这些偏好 |
| 查询未读通知，再要求查看某条帖子回复 | 从当前楼层定位对应回复，删除或无权访问时不引用旧正文 |
| 请助手帮忙从快递站代取包裹，暂不提供送达地 | 助手追问，可刷新后继续填写或回复文字 |
| 补全任务内容、报酬和未来的两项期限，明确要求先保存草稿 | 草稿箱出现记录，可以进入原有编辑器核对 |
| 要求发布，在审批面板点拒绝 | 任务列表不新增记录，草稿保留 |
| 重新发起发布审批，再到另一个页面修改草稿 | 旧确认失效，需要核对新版本并重新审批 |
| 核对发布内容和风险后确认 | 以「我的任务」中实际出现的招募或待审核记录为准，重复点击不重复发布 |
| 生成中点击停止，或断开网络再连接 | 停止后重新读取会话。已发生的业务操作不会撤销，结果不明确时先检查业务记录 |

## 维护入口

- [通信层](../../frontend/src/api/webAgent.ts)复用现有登录和续期，使用 AG-UI 客户端订阅 POST 事件流。每轮只发一项输入，不自动重放流式请求。
- [会话编排](../../frontend/src/views/assistant/useAssistant.ts)处理路由、历史翻页、取消和异常恢复。流式输出是暂显内容，最终以服务端时间线为准。
- [卡片解析](../../frontend/src/views/assistant/surface.ts)和[业务卡片](../../frontend/src/views/assistant/BusinessCard.vue)只渲染已登记组件。修改服务端组件模型后，在仓库根目录运行 `(cd agent-service && uv run --locked python scripts/generate_ui_catalog.py)`，同时生成前后端组件目录。单元测试检查两份目录是否一致。Markdown 的 HTML、外部链接和远程图片不会直接执行或加载。
- [审批面板](../../frontend/src/views/assistant/ApprovalPanel.vue)只处理最新的服务端审批。网页只回传确认或拒绝，实际业务写入由 Agent 和 Java 服务完成。审批失效或断流后先重新读取状态。
- 视觉调整集中在 [AssistantView.vue](../../frontend/src/views/assistant/AssistantView.vue) 和 [assistant.css](../../frontend/src/views/assistant/assistant.css)。找任务、草稿和履约详情复用现有站内路由。
