# 更新记录

## 2.2.7 — 2026-12-25

**跟着客户端 2.4.8 一起发：安卓端把「液体玻璃」找回来了，说话的声音不再被系统语音骗。**

- 客户端 2.4.8（安卓）把面板从「近白实色」换回液体玻璃·静态版：半透明底 + 顶部径向高光 +
  斜向扫光 + 内外双描边 + 双层投影，底下的深蓝渐变透上来，有流动的玻璃层次；
  仍然不用 `backdrop-filter`，所以不掉帧（安卓 WebView 的全屏软件高斯会直接掉到 10 帧）。
- 「说话的声音」选项修正：本机没有内置离线引擎时（安卓就是），"只用内置离线语音"会置灰并写明原因，
  已存成 piper 的配置自动回落到 auto，不再出现"选了却没生效"。
- 提示语按平台分开：安卓直接说明用的是系统自带离线语音（不联网），要更好听去系统里下中文语音包。
- 插件侧接口与行为零改动，只把 `version` 2.2.6 → 2.2.7、`xiaoyu.clientVersion` 跟到 `2.4.8`。

## 2.2.6 — 2026-12-25

**跟着客户端 2.4.7 一起发：Agent 动手之前必须先问人，并且随时能急停。**

- 客户端 2.4.7 给 Agent 加了逐次确认：`open_url`、`launch_app`、`web_search`、`ui_tap`、`nav`、`remember`、`pet_action`
  在执行前都会弹一张确认卡（允许这次 / 这类都允许（仅本次运行） / 不允许，30 秒不点算拒绝）；
  `get_time`、`calc`、`recall` 这类只读工具不打断。
  设置里新增开关「Agent 每次操作都先问我」，默认开。
- 急停：右下角常驻红色按钮（Agent 开启时才显示），点一下立刻停止后续工具执行、拒掉挂起的确认、停掉朗读与麦克风；
  按钮变成绿色「继续」，再点恢复。快捷键 `Ctrl+Shift+Esc` 同样有效。
- 插件侧接口与行为零改动，只把 `version` 2.2.5 → 2.2.6、`xiaoyu.clientVersion` 跟到 `2.4.7`。

## 2.2.5 — 2026-12-25

**跟着客户端 2.4.6 一起发：两端能互相连、能挑已有对话、填 ID 自动识别。**

- 新增 `GET /v1/conversations/{id}`（也认 `/conversations/{id}`）：按 id 单条查，返回 `title / created / count / source`；
  查不到回 404。客户端手填 session / conversation id 时用它认出"这到底是哪条对话"。
  查找顺序与列表一致：插件自己记的 → DSH 本体会话服务 → 上游 HTTP 兜底。
- `/pet/info` 增 `conversation: "/v1/conversations/{id}"` 字段，客户端不用猜路径。
- 客户端 2.4.6 配套改动：会话接口按「裸地址 + /conversations / /v1/conversations」多路径依次试；
  「刷新」拉列表、「填 ID」自动识别（列表匹配 → 含尾号模糊匹配 → 单条查）、识别不出再按原 ID 绑定；
  自动找 DSH 在本机没扫到时会继续扫同网段，所以电脑能连手机 DSHA、手机也能连电脑 DSH。
- `version` 2.2.4 → 2.2.5，`xiaoyu.clientVersion` → `2.4.6`。

## 2.2.4 — 2026-12-25

**跟着客户端 2.4.5 一起发：客户端总算不靠系统语音包也能说话了。**

- 客户端 2.4.5 在 Windows 端内置了离线语音引擎（piper + zh_CN-huayan-medium 模型，约 99MB），
  `/pet/info`、`/health` 的接口契约没动，插件只把 `xiaoyu.clientVersion` 跟到 `2.4.5`。
- 插件本身零改动：`version` 2.2.3 → 2.2.4，只是让"关于"页能对上这一批。
- 客户端新增的都是本地能力（Windows 朗读、语音素材播放），不经过插件，所以老插件配新客户端也不会坏。

## 2.2.3 — 2026-12-25

**跟着客户端 2.4.4 换图标，一起升版本。**

- 客户端 2.4.4 把 App 图标换成 dsh-pet 原版 `logo.png`（原样，不裁、不改色、不加圆角底），
  插件这边只把 `xiaoyu.clientVersion` 跟到 `2.4.4`，接口与行为零改动。
- `version` 由 2.2.2 抬到 2.2.3：插件包换了版本号，客户端"关于"页才能确认自己配的是这一批。
- 全套产物同步更新：Windows 2.4.4、安卓 2.4.4（versionCode 30）、插件 2.2.3、源码 2.4.4。

## 2.2.2 — 2026-12-25

**和客户端 2.4.3 同一批发版：插件现在会自己说清"我配哪个客户端"。**

- `package.json` 新增 `xiaoyu.clientVersion`（当前 `2.4.3`），作为"本插件配套的客户端版本"的**唯一出处**，
  不再散落在文档和客户端代码里。
- `GET /pet/info` 与 `GET /health` 新增 `client_version` 字段，值取自上面那一处；
  桌宠"关于"页可直接比对，插件旧了还是在客户端旧了一眼就能看出来。
- 顺手补齐 README：接口表补上 `GET /health` 这一行（2.2.1 就加了接口，文档漏写），并新增"插件版本 ↔ 客户端版本"对照表。
- 无破坏性变更：`version` 仍是 `2.2.2`，老客户端不认新字段也照常工作。
- 验证方式：`node --check lib/server.js`；以 `host=127.0.0.1`、`port=8124`、`tunnel=false` 起服务后
  `curl /pet/info` 与 `curl /health`，两者都回 `version=2.2.2`、`client_version=2.4.3`；`tests/smoke.mjs` 13 项全过。

## 2.2.1 — 2026-12-25

**连不上时终于有地方可查了。**

- 新增 `GET /health`：一次返回版本、运行时长、监听地址、PID、内存占用、配置文件来源、
  DSH 对接状态（`in_dsh` / `service` / `method` / `count` / 候选服务名）、隧道地址与 6 位码。
- `dsh-bridge.js` 新增 `bridgeStatus()`，同步读缓存、不发请求、不阻塞。
- `/pet/info` 多返回一个 `health` 字段，桌宠可以直接提示去哪儿看诊断。
- 无接口破坏性变更，客户端 2.4.x 全部兼容（插件不托管界面，客户端换图标/拖动与它无关）。

## 2.2.0 — 2026-12-25

**会话列表改成真对接 DSH 本体，不再翻本地文件。**

- 新增 `lib/dsh-bridge.js`：插件在 DSH 里跑时能拿到 cordis 的 `ctx`，
  直接枚举上下文里的服务，认出会话服务后调它的只读方法要列表（`session` / `conversations` / `threads` 等按可信度排序）。
- 只调只读方法（`list` / `getAll` / `all` / `getSessions` / `query` / `find`），无参、`{}`、`{limit:100}` 依次试，全程容错，失败不抛。
- 服务方法是异步的就真的 `await`，修掉了"第一次拿不到、要等缓存"的时序 bug。
- 认不出服务时不瞎猜：`GET /v1/dsh-sessions` 会把候选服务名如实列出来，便于按真名对接。
- 会话列表接口新增 `via`（走的是哪个服务）、`source`（每条的来源：`dsh` / `plugin`）、`hint` 字段；DSH 里的真会话排前面。
- 桌宠端据此显示蓝色 `DSH` / 灰色 `插件` 标签，一眼分清是那边原有的还是插件自己记的。

## 2.1.0 — 2026-12-24

**不用再手填 IP 和端口了：输 6 位码就能连。**

- 启动时自动拉一条 cloudflared 免费隧道，拿到公网地址（不需要服务器、不需要账号）。
- 生成 6 位配对码，把地址挂到 `ntfy.sh` 上；桌宠端输码 → 查地址 → 验证 → 连上。
- 第一次运行会自动下载 `cloudflared`（约 50MB）到 `~/.xiaoyu-plugin/`；Windows 自带就用系统里那份。
- 隧道起不来不影响本体：自动降级成局域网直连，控制台会提示。
- 电脑睡眠醒来、隧道断了会自动重连（4 小时续期一次配对码）。
- `config.json` 里写 `"tunnel": false` 可以关掉，只走局域网。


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
- 端口被占时自动往后试（8000 → 8001 → …），不再直接失败。
- 流式对话修掉重复 `data: [DONE]`：上游自己发的 `[DONE]` 会被透传一次，本地又补一次，客户端会以为流异常结束。
- 上游 SSE 逐行解析，客户端提前断开不再抛未捕获异常。
- 版本号统一从 `package.json` 读，不再两处各写一遍。
- 新增 `tests/smoke.mjs`：真起服务 + 假上游，把 `/pet/info`、`/v1/models`、会话读写、非流式、流式、404 全打一遍（11 项）。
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
