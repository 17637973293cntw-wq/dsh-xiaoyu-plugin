# 更新记录

## 1.1.2 — 2026-12-23

**改名 dsh-xiaoyu-plugin。**

- 插件 ID、显示名、状态页标题、命令行 prog、Python 包名、npm/pip 入口全部统一为 dsh-xiaoyu-plugin。
- 桌宠 App 判定插件靠的是 /pet/info 返回的 ok / name 字段，不校验 ID，所以旧版 App 照样能认出来，不需要跟着升级。
- 模块名 xiaoyu_dsh 与数据目录 ~/.xiaoyu-dsh 故意保留原样：前者一改所有 import 都要连坐，后者一改用户已有的对话记录会丢。

## 1.1.1 — 2026-12-23

**修一个会让 Windows 用户白改配置的 bug。**

- `install.bat` 原来把 `config.json` 生成到 `%USERPROFILE%\.xiaoyu-dsh\`，可服务端根本不去那儿找配置，于是改了 `upstream_base` 也不生效、一直用默认值。现在直接生成在插件目录（服务端第一个就找这里），并把完整路径打印出来。
- 配置搜索顺序补了一条 `~/.xiaoyu-dsh/config.json`，按老脚本生成过的用户的配置也能被读到。
- `install.bat` 加了 Python 版本检查（低于 3.8 直接说清楚，不再抛莫名其妙的错）。

## 1.1.0 — 2026-12-23

**重构为可上传 GitHub 的标准仓库，功能与协议保持兼容。**

修掉：
- 状态页 `/` 500：HTML 里的 `%` 被当作格式化占位符，改用占位符替换。
- 流式对话挂死：SSE 分支多写了一个 `Content-Length`，客户端一直等不到结束。改成写完即关连接。
- 配置文件损坏直接崩：现在跳过坏配置、退回默认值并打一行警告。
- 便携版 `server.py` 单文件 267 行难维护：逻辑收进 `xiaoyu_dsh/` 包，根 `server.py` 退化为 3 行转发壳。

新增：
- `GET /pet/info` 在设置了 `auth_token` 时**仍然免鉴权**，保证桌宠自动发现不会被拦。
- 请求头 `X-Conversation-Id` / `X-Session-Id` 也能续聊（原来只认 body 字段）。
- `--print-config` 打印生效配置与来源路径，Key 自动打码。
- `--version`、`XIAOYU_CONFIG` / `XIAOYU_PORT` 环境变量。
- `HEAD` / `OPTIONS` 支持；写盘改为临时文件 + `os.replace`，断电不写坏数据。
- `pyproject.toml`（`pip install -e .` 后可用 `xiaoyu-dsh` 命令）、`tests/test_smoke.py`（13 项）、GitHub Actions CI/Release。
- 会话列表最多留 80 个、单会话 40 条消息，避免 JSON 无限变大。

## 1.0.0 — 2026-12-XX

首个版本：`/pet/info` 自动发现、OpenAI 兼容对话、按会话续聊、上游不可用兜底、CORS 全开。
