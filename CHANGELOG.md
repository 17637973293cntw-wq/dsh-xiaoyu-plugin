# 更新记录

## 2.0.0 — 2026-12-23

**改成一个真正的 DSH 组合包 —— 这是"插件页装不上"的根因修复。**

`dsh: cannot resolve profile bundle "dsh-xiaoyu-plugin"` 不是网络问题，也不是权限问题：
v1.x 是纯 Python 服务，仓库里**没有 `package.json`**，DSH 装插件时会去找包里的 `dsh.bundle`
声明，找不到自然解析不出来，装完也激活不了任何层。

现在（纯 JavaScript，零 npm 依赖，无构建步骤）：

- 根 `package.json` 声明 `dsh.bundle.patch`，配 `cordis.patch.yml` 插入 `id: xiaoyu` 这一行。
- 入口 `index.js` 导出 `name` / `apply(ctx)`，并在 DSH 卸载或热重载时 `dispose` 释放端口。
- 逻辑拆成 `lib/config.js`、`lib/store.js`、`lib/server.js`，用 `node:http` 重写，**不再需要 Python**。
- 因为纯 JS 且没有 `prepare` 脚本，`dsh plugin add github:...` 不会触发 pnpm 的 `allowBuilds` 授权。
- **`host` 默认从 `127.0.0.1` 改成 `0.0.0.0`**：原来只绑本机回环，同一 Wi-Fi 下的手机根本连不上。
- **`/pet/info` 的 `base` 按请求的 Host 回填**：原来固定拼 `127.0.0.1`，手机拿到这个地址会去连它自己，改成谁访问就回谁的地址（手机访问就是 `192.168.x.x:8000`）。
- 端口被占时自动往后试（8000 → 8001 → …），不再直接失败。
- 流式对话修掉重复 `data: [DONE]`：上游自己发的 `[DONE]` 会被透传一次，本地又补一次，客户端会以为流异常结束。
- 上游 SSE 逐行解析，客户端提前断开不再抛未捕获异常。
- 版本号统一从 `package.json` 读，不再两处各写一遍。
- 新增 `tests/smoke.mjs`：真起服务 + 假上游，把 `/pet/info`、`/v1/models`、会话读写、非流式、流式、404 全打一遍（13 项）。
- CI 换成 Node 18/20/22（Linux）+ 20（Windows/macOS），另留一个 job 跑 `python/` 那份。
- Python 版整体挪进 `python/`（`python -m xiaoyu_dsh` 仍可用），配置搜索路径、`~/.xiaoyu-dsh/conversations.json` 数据结构完全不变，换版本不丢对话。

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
