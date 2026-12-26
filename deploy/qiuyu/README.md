# CampusBridge 独立站

[站点](https://campusbridge.qiuyu.online/) · [Web 助手](https://campusbridge.qiuyu.online/assistant) · [GitHub Actions](https://github.com/hanabinano/CampusBridge/actions/workflows/ci.yml?query=branch%3Afeat%2Fweb-agent)

## 日常发布

在 `hanabinano/CampusBridge` 的 `feat/web-agent` 分支完成改动并提交后，执行以下命令。

```sh
git status -sb
git push origin feat/web-agent
```

推送和以该分支为目标的 PR 都会检查 Java、MySQL、Redis、前端浏览器交互、Agent、PostgreSQL 和部署配置。只有分支推送通过全部检查后才能发布。原项目的 `main` 和 `deploy/prod` 继续使用原有环境。

1. [CI](../../.github/workflows/ci.yml) 调用[镜像构建工作流](../../.github/workflows/qiuyu.yml)，将三个应用镜像推到 GHCR。前端构建开启 `VITE_WEB_AGENT=true`。
2. 部署任务再次核对分支最新提交，通过 SSH 把提交编号和镜像摘要交给[服务器发布命令](release.sh)。环境 `qiuyu-web` 只允许 `feat/web-agent`，PR 无法触发发布。
3. 服务器独立核对公开分支的最新提交，匿名拉取公开镜像并校验来源和版本。已有部署会先备份两个数据库，再根据摘要更新容器。Java 和 Agent 启动时分别执行 Flyway、Alembic 迁移。
4. 依次检查容器、回环地址、源站 HTTPS 和公网 HTTPS。全部通过后原子更新 `state/current.env`。GitHub 运行器随后从站外再检查一次。

如果网络错误导致任务失败，可在 Actions 里重新运行最新提交的失败任务。遇到旧版本被拒绝时，请检查分支最新提交的运行记录。工作流不会自动清空数据或重灌演示库。

## 主机边界

生产目录为 `/opt/campusbridge-qiuyu`，仅管理员可读。Compose 项目名称固定为 `campusbridge-qiuyu`。数据库不发布宿主机端口。应用仅监听以下回环地址。

| 服务 | 宿主机端口 | 路径 |
| --- | --- | --- |
| 前端 | 18231 | `/` 和 `/assistant` |
| Java | 18230 | `/api/v1/`，含通知 SSE 和聊天 WebSocket |
| Agent | 18232 | `/api/agent/`，含未缓冲的对话流 |

`compose.yaml`、`my.cnf`、`demo-files/`、Nginx 配置和 `/usr/local/sbin/campusbridge-qiuyu-release` 由主机管理员安装维护。修改这些文件后，需管理员审核并同步到主机。CI 凭据只允许调用固定命令，不能上传脚本、修改 Nginx 或使用交互终端。独立站没有权限管理其他 Compose 项目。

### 环境配置

- GitHub 的 `qiuyu-web` 环境保存 `QIYU_DEPLOY_HOST`、`QIYU_KNOWN_HOSTS` 和 `QIYU_DEPLOY_SSH_KEY`。主机公钥别名为 `campusbridge-qiuyu-production`。私钥对应主机专用用户 `cb-qiuyu-ci` 的受限公钥。
- 主机 `.env` 权限为 `0600`。数据库密码 `MYSQL_ROOT_PASSWORD`、`MYSQL_PASSWORD` 和 `AGENT_POSTGRES_PASSWORD` 分别生成，另设独立的 `JWT_SECRET` 和 `CAMPUSBRIDGE_IDENTITY_SECRET`。保留原有身份密钥，已存实名材料依赖它。勿直接更换已有数据库卷对应的密码。
- `MAIN_AGENT` 只传入 Agent，格式见[助手配置说明](../../docs/agent/web-client.md)。独立站发布后的外部检查要求存储和 Java 可用，并且 `/api/agent/v1/health` 返回 `data.mainAgentConfigured=true`。检查本身不消耗模型额度。更换配置后应使用普通测试账号发送只读查询，核对模型能否正常流式回复并调用工具。
- 注册、找回密码和换绑邮箱共用 Java 邮件通道。独立站在主机私有 `.env` 中设置 `CAMPUSBRIDGE_MAIL_CHANNEL=resend`、`CAMPUSBRIDGE_MAIL_FROM="CampusBridge <no-reply@qiuyu.online>"` 和 `RESEND_API_KEY`。建议使用只允许已验证域名发信的密钥。未指定通道时保留原有的 `http` 配置，使用 `CAMPUSBRIDGE_MAIL_API_BASE` 与 `CAMPUSBRIDGE_MAIL_API_KEY`。
- 宿主机 [Nginx 站点](nginx/site.conf) 使用独立证书和 Certbot webroot `/var/www/campusbridge-qiuyu`。首次签发可用 [HTTP 配置](nginx/bootstrap.conf)。正式配置修改后先运行 `nginx -t`，通过后再重载。登录、验证码和 Agent 运行请求按来源地址限流。

### 更新发件配置

发布流程只更新镜像。首次启用 Resend 时应同步本目录的 `compose.yaml` 到部署目录，并确认业务镜像已支持该通道。在主机更新私有 `.env` 后，执行以下命令使业务容器读取新配置。不要把密钥写入 Git、镜像构建参数或终端历史。

```sh
cd /opt/campusbridge-qiuyu
docker compose --env-file .env --env-file state/current.env config --quiet
docker compose --env-file .env --env-file state/current.env up -d --no-deps --wait core-service
```

用 [Resend 官方测试地址](https://resend.com/docs/dashboard/emails/send-test-emails) 验证发码及投递状态。健康接口不主动发送邮件。回退到不支持 `resend` 的业务镜像前先恢复对应的邮件通道配置。

## 巡检与恢复

以下命令在主机部署目录以管理员身份执行。不要把完整的 Compose 渲染结果或密钥文件粘贴进日志。

```sh
cd /opt/campusbridge-qiuyu
docker compose --env-file .env --env-file state/current.env ps
grep '^RELEASE_SHA=' state/current.env
curl -fsS 'https://campusbridge.qiuyu.online/api/v1/content?size=1' | jq .code
curl -fsS https://campusbridge.qiuyu.online/api/agent/v1/health | jq .data
```

发布脚本在切换镜像后发现健康检查失败，会尝试恢复上一组应用镜像。首次部署失败会保持站点关闭。若需要撤销已成功的发布，优先在分支上用 `git revert` 新增回退提交并推送。

`backups/` 保留最近五次发布前的 MySQL、PostgreSQL 快照和对应镜像清单。快照存放在同一台主机，Redis 和上传文件使用独立持久卷。镜像回滚不会自动回滚数据库。涉及不兼容迁移时先停止写入、保全现场，在隔离库验证快照再决定恢复范围。
