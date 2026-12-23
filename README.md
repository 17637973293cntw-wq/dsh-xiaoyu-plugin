# dsh-xiaoyu-plugin

[![CI](https://github.com/17637973293cntw-wq/dsh-xiaoyu-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/17637973293cntw-wq/dsh-xiaoyu-plugin/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/17637973293cntw-wq/dsh-xiaoyu-plugin?label=release)](https://github.com/17637973293cntw-wq/dsh-xiaoyu-plugin/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/python-3.8%2B-blue)](pyproject.toml)

> 给「小鱼陪你打游戏」桌宠用的**固定入口**：装上就能被自动发现，不用填地址、不用填 API Key、不用猜端口。
> 纯 Python 标准库实现，**零第三方依赖**，装好 Python 就能跑。

它把桌面上的小鱼和你本机的大模型服务（DSH / DSHA / DeepSeek / Ollama / vLLM / LM Studio）接起来：桌宠说话 → 插件转给模型 → 回复带回桌宠，对话还能按会话续着聊。

---

## 它解决了什么

以前连桌宠要干三件事：找到模型服务端口、把地址抄进桌宠、再填一个 Key。错一个就连不上。

现在桌宠里点「自动找本机 DSH」，它会去扫本机的 `8000 / 8001 / 8080 / 11434` 等常见端口，命中 `GET /pet/info` 就自动接管——插件就是这个"暗号"。

| 你可能遇到 | 插件怎么处理 |
| --- | --- |
| 不知道 DSH 端口 | 起在固定 8000，桌宠自动扫到 |
| 不想填 Key | 默认本机免鉴权（`auth_token` 留空） |
| 模型那边挂了 | 返回兜底话术，桌宠不会卡死在"思考中" |
| 想问上句说过什么 | 带 `X-Conversation-Id` 就自动续上下文（最近 16 条） |
| 别的软件也想用 | 完整 OpenAI 兼容，可直接当 `base_url` |

---

## 快速开始

```bash
git clone <你的仓库地址> dsh-xiaoyu-plugin
cd dsh-xiaoyu-plugin

cp config.example.json config.json     # 按需改一行 upstream_base
python3 -m xiaoyu_dsh                  # 或 python3 server.py / ./install.sh
```

看到这行就通了：

```
dsh-xiaoyu-plugin 1.1.0 已启动：http://127.0.0.1:8000
```

浏览器打开 `http://127.0.0.1:8000` 有状态页；`curl http://127.0.0.1:8000/pet/info` 能返回 JSON 就说明桌宠能找到它。

> 没装 Python 3.8+ 就先装 Python（Windows 勾选 "Add python.exe to PATH"）。不需要 `pip install` 任何东西。

### Windows 一键

双击 `install.bat`，会在 `%USERPROFILE%\.xiaoyu-dsh` 建配置并直接启动。

### 让它开机自启（可选）

- **Windows**：`Win+R` → `shell:startup` → 放进一个 `pythonw -m xiaoyu_dsh` 的快捷方式（`pythonw` 不弹黑框）。
- **macOS / Linux**：`./install.sh --service` 会生成一个 `launchd` / `systemd --user` 单元。

---

## 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/` | 运行状态页（浏览器可看） |
| GET | `/healthz` | 存活探针，`{"ok":true}` |
| GET | `/pet/info` | **自动发现**用：名字/版本/base/默认模型。**永不要求鉴权** |
| GET | `/v1/models` | 有上游就代理上游列表，没有就返回本地默认模型 |
| GET | `/v1/conversations` | 会话列表（id/标题/时间/条数） |
| POST | `/v1/conversations` | 新建会话，body `{"title":"..."}` |
| POST | `/v1/chat/completions` | OpenAI 兼容对话，支持 `stream`、`X-Conversation-Id` |
| POST | `/pet/chat` | 简版对话，body `{"text":"...","conversation_id":"..."}` |

### 最短的用法

```bash
curl -s -X POST http://127.0.0.1:8000/pet/chat \
  -H "Content-Type: application/json" \
  -d '{"text":"本鱼在吗"}'
```

```json
{"reply": "在。","conversation_id": "6f8988321f78", "model": "deepseek-chat"}
```

### 当普通 OpenAI 客户端用

```python
from openai import OpenAI
c = OpenAI(base_url="http://127.0.0.1:8000/v1", api_key="随便填")
print(c.chat.completions.create(
    model="deepseek-chat",
    messages=[{"role": "user", "content": "在吗"}],
).choices[0].message.content)
```

续聊就把返回的 `conversation_id` 塞进 header：

```
X-Conversation-Id: 6f8988321f78
```

---

## 配置

配置按顺序找第一个存在的文件，**改完重启生效**：

1. 环境变量 `XIAOYU_CONFIG` 指向的路径
2. 当前工作目录 `./config.json`
3. 插件目录 `./config.json`
4. 上一级目录 `../config.json`
5. `~/.config/xiaoyu-dsh/config.json`
6. `~/.xiaoyu-dsh/config.json`

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `host` | `127.0.0.1` | 只给本机用。想手机也能连就改 `0.0.0.0`（**务必同时设 `auth_token`**） |
| `port` | `8000` | 桌宠自动扫描的端口之一；改了桌宠也能扫到，但别撞别的服务 |
| `upstream_base` | `http://127.0.0.1:8080/v1` | 你的 DSH / DSHA / DeepSeek / Ollama 地址，**要带 `/v1`** |
| `upstream_key` | `""` | 上游要 Key 就填；本机 Ollama 一般留空 |
| `model` | `deepseek-chat` | 上游的模型名，Ollama 是 `qwen2.5:7b` 这种 |
| `pet_system` | 见示例 | 小鱼的设定，想换性格就改这里 |
| `timeout` | `90` | 上游超时秒数，本地小模型可以调小 |
| `auth_token` | `""` | 设了就要求 `Authorization: Bearer <token>`（`/pet/info` 除外） |

查当前到底读的哪份配置：

```bash
python3 -m xiaoyu_dsh --print-config
```

常见上游对照：

| 你的服务 | `upstream_base` | `model` |
| --- | --- | --- |
| DSHA 本地网关 | `http://127.0.0.1:8080/v1` | `deepseek-chat` |
| Ollama | `http://127.0.0.1:11434/v1` | `qwen2.5:7b` |
| LM Studio | `http://127.0.0.1:1234/v1` | 界面里那个模型名 |
| 官方 DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat`（要填 `upstream_key`） |

---

## 数据存在哪

- 会话：`~/.xiaoyu-dsh/conversations.json`（最多留 80 个会话、每个 40 条消息；写盘用临时文件替换，断电不会写坏）
- 配置：上面那张表
- 日志：默认打到终端（stderr）

想清空就让小鱼失忆：删掉 `conversations.json` 即可，插件会自动重建。

---

## 开发

```bash
python3 -m unittest discover -s tests -v     # 13 项冒烟测试，随机端口、不联网
```

目录：

```
xiaoyu_dsh/
  __init__.py      # 版本号
  __main__.py      # python -m xiaoyu_dsh
  server.py        # 全部逻辑（配置、存储、上游转发、HTTP 路由）
server.py          # 兼容老用法：python server.py
tests/test_smoke.py
```

改代码只动 `xiaoyu_dsh/server.py`；`server.py` 是个三行的转发壳，别在里面写逻辑。

---

## 常见问题

**桌宠提示"没找到本机 DSH"**
先 `curl http://127.0.0.1:8000/healthz`。不通就说明插件没在跑：看终端有没有报"端口 8000 起不来"，有就 `--port 8123` 换一个。

**回复总是"插件通了，模型没通"**
这是兜底话术，意思是本服务活着、上游连不上。`python3 -m xiaoyu_dsh --print-config` 看 `upstream_base`，然后 `curl <upstream_base>/models` 自己验一下。返回里 `upstream_error` 字段有具体原因（HTTP 404 = 路径少了 `/v1`）。

**手机上连不上**
`host` 改 `0.0.0.0`、设 `auth_token`，手机填电脑局域网 IP。别忘了系统防火墙放行 8000。

**能不能给多个桌宠共用**
可以，会话是按 `conversation_id` 隔离的，几个客户端各用各的 id 互不干扰。

**要装依赖吗**
不要。全程只用 `http.server`、`urllib`、`json` 这些标准库，特意做成可以拷一个文件就走。

---

## License

MIT © 2026 xiaoyu
