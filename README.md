# dsh-xiaoyu-plugin

把「小鱼陪你打游戏」这只桌宠，接上你自己的 DSH / DeepSeek / Ollama。

它是一个 **DSH 组合包（bundle）**：装进 DSH 之后，会在固定端口上开一个 OpenAI 兼容服务，
桌宠靠 `/pet/info` 自动发现它，不用你填地址、填 Key、猜端口。

```
桌宠 App  ──自动发现──▶  dsh-xiaoyu-plugin :8000  ──▶  DSH / DeepSeek / Ollama
（Windows / 安卓）        （就是本仓库，零依赖）           （任何 OpenAI 兼容服务）
```

## 为什么 v1.x 装不上

v1.x 是纯 Python 的独立服务，仓库里没有 `package.json`。
DSH 装插件时会去解析 `dsh.bundle`，找不到就报：

```
dsh: cannot resolve profile bundle "dsh-xiaoyu-plugin" ...
```

**v2.0.0 起根目录就是一个标准 npm 包**（`package.json` + `dsh.bundle` + `cordis.patch.yml` + `index.js`），
所以插件页直接填仓库地址就能装。原来的 Python 版挪到了 [`python/`](python/)，还能单独跑。

## 装法一：装进 DSH（推荐）

### 界面里装

豆包 / DSH 的「插件 → 添加插件 → Git 仓库」，填：

```
https://github.com/17637973293cntw-wq/dsh-xiaoyu-plugin
```

### 命令行装

```bash
dsh plugin --profile web add github:17637973293cntw-wq/dsh-xiaoyu-plugin
```

装完确认一下：

```bash
dsh --profile web --dump-config | grep xiaoyu   # 能看到 `# == dsh-xiaoyu-plugin` 这一层
```

桌面端要装到 `desktop` profile，把 `--profile web` 换成 `--profile desktop`（装之前先把桌面端完全退出）。

> 本仓库是纯 JavaScript，没有 `prepare` 构建脚本、没有 npm 依赖，
> 所以不会触发 pnpm 的 `allowBuilds` 授权，装上就能用。

## 装法二：不装 DSH，单独跑

有 Node 18+ 就行：

```bash
git clone https://github.com/17637973293cntw-wq/dsh-xiaoyu-plugin
cd dsh-xiaoyu-plugin
node index.js
# [xiaoyu] v2.0.0 在 http://0.0.0.0:8000 上跑着（本机所有网卡）
```

然后用手机 App「大脑」页点「识别电脑 DSH」，或者在浏览器打开 `http://电脑IP:8000` 看状态页。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 浏览器能看的运行状态页 |
| GET | `/healthz`、`/pet/ping` | 活没活着 |
| GET | `/pet/info` | **桌宠自动发现用**，返回 `ok` / `name` / `version` / `base` / `model`，不需要鉴权 |
| GET | `/v1/models` | 有上游就代理上游，没有就报本地默认模型 |
| GET | `/v1/conversations` | 对话列表 |
| POST | `/v1/conversations` | 新建对话 `{"title":"..."}` |
| POST | `/v1/chat/completions` | OpenAI 兼容；带 `X-Conversation-Id` 续聊；支持 `stream` |
| POST | `/pet/chat` | 更简单的入口 `{"text":"...","conversation_id":"..."}` |

对话存在 `~/.xiaoyu-dsh/conversations.json`（80 个会话 × 40 条），和 Python 版是同一份文件，换版本不会丢。

## 配置

配置按顺序找，第一个找到的生效：

1. 环境变量 `XIAOYU_CONFIG` 指向的文件
2. 当前工作目录 `config.json`
3. 插件目录 `config.json`、`config.local.json`
4. `~/.config/xiaoyu-dsh/config.json`
5. `~/.xiaoyu-dsh/config.json`

从 [`config.example.json`](config.example.json) 复制一份改名 `config.json` 就行：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `host` | `0.0.0.0` | **`0.0.0.0` 手机才连得上**；只想本机用改 `127.0.0.1` |
| `port` | `8000` | 被占了会自动往后试 8001、8002… |
| `upstream_base` | `http://127.0.0.1:8080/v1` | 上游 OpenAI 兼容地址 |
| `upstream_key` | `""` | 上游 Key；本机 DSH/Ollama 一般留空 |
| `model` | `deepseek-chat` | 默认模型名 |
| `pet_system` | 小鱼的设定 | 系统提示词 |
| `timeout` | `90` | 上游超时（秒） |
| `auth_token` | `""` | 想给局域网加把锁就填；空 = 不鉴权 |

几个常见的 `upstream_base`：

| 上游 | 值 |
|---|---|
| 本机 DSH | `http://127.0.0.1:8080/v1` |
| 本机 Ollama | `http://127.0.0.1:11434/v1` |
| DeepSeek 官方 | `https://api.deepseek.com/v1`（要填 `upstream_key`） |

## 排错

| 现象 | 原因 |
|---|---|
| `cannot resolve profile bundle "dsh-xiaoyu-plugin"` | 装的是 v1.x（没有 `package.json`），升级到 v2.0.0+ |
| 手机连不上，电脑上能打开 | `host` 还是 `127.0.0.1`，改 `0.0.0.0`；再看防火墙有没有放行 8000 |
| 回的都是"本鱼在，但脑子还没接上" | `upstream_base` 没配或连不上，`curl 上游地址/v1/models` 自己验一下 |
| 端口被占 | 会自动 +1，日志里会写换了哪个端口 |

## 开发

```bash
node index.js          # 直接跑
node tests/smoke.mjs   # 冒烟测试：真起服务 + 假上游，把接口全打一遍
```

CI 会跑 Node 18/20/22（Linux）和 20（Windows/macOS），外加 `python/` 那份的测试。

## License

MIT
