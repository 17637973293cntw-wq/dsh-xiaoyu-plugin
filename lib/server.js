// 小鱼插件的 HTTP 服务：固定端口 + 自动发现 + OpenAI 兼容 + 对话记忆。
// 纯 Node 标准库，零依赖；既能在 DSH 里跑，也能 node index.js 单独跑。
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { loadConfig } from './config.js'
import { loadStore, saveStore, convGet, convNew, convPush } from './store.js'

const NAME = '小鱼 DSH 插件'
const ID = 'dsh-xiaoyu-plugin'
const MAX_BODY = 2 * 1024 * 1024

const STATUS_PAGE = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>小鱼插件在跑</title>
<style>
body{margin:0;background:#0b1220;color:#e8f0ff;font:16px/1.7 -apple-system,"Segoe UI","Noto Sans SC",sans-serif;
display:flex;min-height:100vh;align-items:center;justify-content:center}
.card{max-width:560px;padding:40px;border-radius:20px;background:#131c2f;border:1px solid #24344f}
h1{margin:0 0 8px;font-size:24px}.ok{color:#4ade80}.k{color:#7d93b5;font-size:14px}
code{background:#0b1220;padding:2px 6px;border-radius:6px;color:#8fdcff}</style></head><body>
<div class="card"><h1>小鱼插件在跑 <span class="ok">●</span></h1>
<p class="k">版本 {{version}} · 端口 {{port}}</p>
<div class="k">上游</div><p><code>{{upstream}}</code></p>
<div class="k">桌宠自动发现</div><p><code>GET /pet/info</code></p>
<div class="k">OpenAI 兼容</div><p><code>/v1/models</code> <code>/v1/chat/completions</code></p>
<p class="k">手机连同一个 Wi-Fi，在 App「大脑」页点「识别电脑 DSH」就行。</p>
</div></body></html>`

// ---------------------------------------------------------------- 工具
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Conversation-Id')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Max-Age', '86400')
}

function send(res, code, body, type = 'application/json; charset=utf-8') {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(
    typeof body === 'string' ? body : JSON.stringify(body), 'utf8')
  res.writeHead(code, { 'Content-Type': type, 'Content-Length': buf.length })
  res.end(buf)
}

function readBody(req) {
  return new Promise((resolve) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) { req.destroy(); resolve({}) ; return }
      chunks.push(c)
    })
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) }
      catch { resolve({}) }
    })
    req.on('error', () => resolve({}))
  })
}

function joinURL(base, path) {
  return String(base || '').replace(/\/+$/, '') + path
}

function fallbackReply(text) {
  const t = String(text || '')
  if (/在吗|在不在|hi|hello|你好/i.test(t)) return '在的在的，本鱼刚睡醒。'
  if (/累|困|睡觉|晚安/.test(t)) return '困就睡呗，本鱼陪你一起躺。'
  if (/打游戏|上号|三角洲/.test(t)) return '上号上号，这局我盯着你打。'
  if (/模型|没连上|连不上|报错/.test(t)) {
    return '脑子还没接上，去「大脑」页点一下「识别电脑 DSH」，或者把 API Key 填上。'
  }
  return '本鱼在，但脑子还没接上——把上游地址配上，我就能好好说话了。'
}

// ---------------------------------------------------------------- 上游
async function upstreamModels(cfg) {
  if (!cfg.upstream_base) return null
  try {
    const r = await fetch(joinURL(cfg.upstream_base, '/models'), {
      headers: authHeaders(cfg),
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return null
    const j = await r.json()
    return j && Array.isArray(j.data) ? j : null
  } catch {
    return null
  }
}

function authHeaders(cfg) {
  const h = { 'Content-Type': 'application/json' }
  if (cfg.upstream_key) h.Authorization = `Bearer ${cfg.upstream_key}`
  return h
}

async function upstreamChat(cfg, messages, model) {
  if (!cfg.upstream_base) return { reply: null, err: '没有配置 upstream_base' }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), cfg.timeout * 1000)
  try {
    const r = await fetch(joinURL(cfg.upstream_base, '/chat/completions'), {
      method: 'POST',
      headers: authHeaders(cfg),
      body: JSON.stringify({ model, messages, stream: false }),
      signal: ctrl.signal,
    })
    const raw = await r.text()
    if (!r.ok) return { reply: null, err: `上游 ${r.status}：${raw.slice(0, 200)}` }
    const j = JSON.parse(raw)
    const reply = j?.choices?.[0]?.message?.content
    if (!reply) return { reply: null, err: '上游没给内容' }
    return { reply: String(reply), err: '' }
  } catch (e) {
    return { reply: null, err: `上游连不上：${e.message}` }
  } finally {
    clearTimeout(timer)
  }
}

// 流式：把上游 SSE 原样喂给客户端，同时把内容攒下来存历史
async function upstreamStream(cfg, messages, model, write) {
  if (!cfg.upstream_base) return { reply: '', err: '没有配置 upstream_base' }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), cfg.timeout * 1000)
  let acc = ''
  try {
    const r = await fetch(joinURL(cfg.upstream_base, '/chat/completions'), {
      method: 'POST',
      headers: authHeaders(cfg),
      body: JSON.stringify({ model, messages, stream: true }),
      signal: ctrl.signal,
    })
    if (!r.ok || !r.body) {
      const raw = r.body ? await r.text() : ''
      return { reply: '', err: `上游 ${r.status}：${String(raw).slice(0, 200)}` }
    }
    const decoder = new TextDecoder()
    let buf = ''
    let sentDone = false
    const emit = (s) => { try { write(s) } catch { /* 客户端先走了 */ } }
    for await (const chunk of r.body) {
      buf += decoder.decode(chunk, { stream: true })
      let idx
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).replace(/\r$/, '')
        buf = buf.slice(idx + 1)
        if (!line) continue
        if (!line.startsWith('data:')) { emit(line + '\n\n'); continue }
        const payload = line.slice(5).trim()
        if (payload === '[DONE]') {
          // 上游自己会发 [DONE]，只透传一次，别再补一个
          if (!sentDone) { emit('data: [DONE]\n\n'); sentDone = true }
          continue
        }
        try {
          const j = JSON.parse(payload)
          const d = j?.choices?.[0]?.delta?.content
          if (d) acc += d
        } catch { /* 单行坏了不影响整体 */ }
        emit(line + '\n\n')
      }
    }
    if (!sentDone) emit('data: [DONE]\n\n')
    return { reply: acc, err: '' }
  } catch (e) {
    return { reply: acc, err: `上游流断了：${e.message}` }
  } finally {
    clearTimeout(timer)
  }
}

// ---------------------------------------------------------------- 对话
async function doChat(ctx, { text, cid, model, stream, plain }) {
  const { cfg } = loadConfig()
  if (!text) return { code: 400, body: { error: { message: 'text 是空的' } } }
  const useModel = model || cfg.model || 'deepseek-chat'

  const st = loadStore()
  let c = convGet(st, cid)
  if (!c) c = convNew(st, String(text).slice(0, 14) || '新对话')

  const messages = [{ role: 'system', content: cfg.pet_system }]
  for (const m of (c.messages || []).slice(-16)) {
    messages.push({ role: m.role || 'user', content: m.content || '' })
  }
  messages.push({ role: 'user', content: text })

  if (stream && !plain) {
    ctx.res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    const r = await upstreamStream(cfg, messages, useModel, (s) => ctx.res.write(s))
    let reply = r.reply
    if (!reply) {
      reply = fallbackReply(text)
      const chunk = {
        id: 'chatcmpl-' + crypto.randomBytes(5).toString('hex'),
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: useModel,
        choices: [{ index: 0, delta: { content: reply }, finish_reason: null }],
      }
      ctx.res.write(`data: ${JSON.stringify(chunk)}\n\n`)
      ctx.res.write('data: [DONE]\n\n')
    }
    ctx.res.end()
    convPush(c, 'user', text)
    convPush(c, 'assistant', reply)
    saveStore(st)
    return { done: true }
  }

  const { reply: up, err } = await upstreamChat(cfg, messages, useModel)
  const reply = up || fallbackReply(text)
  convPush(c, 'user', text)
  convPush(c, 'assistant', reply)
  saveStore(st)

  if (plain) {
    const out = { reply, conversation_id: c.id, model: useModel }
    if (err) out.upstream_error = err
    return { code: 200, body: out }
  }
  const body = {
    id: 'chatcmpl-' + crypto.randomBytes(5).toString('hex'),
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: useModel,
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: reply } }],
  }
  if (err) body.upstream_error = err
  return { code: 200, body }
}

function pickConvId(req, payload) {
  return req.headers['x-conversation-id'] || payload.conversation_id || ''
}

// ---------------------------------------------------------------- 路由
async function handle(req, res) {
  const cfg = loadConfig().cfg
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname.replace(/\/+$/, '') || '/'
  cors(res)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Content-Length': 0 })
    return res.end()
  }

  // 永免鉴权：桌宠靠这几条自动发现
  if (path === '/') {
    return send(res, 200, STATUS_PAGE.replace('{{version}}', VERSION_FALLBACK)
      .replace('{{port}}', String(cfg.port))
      .replace('{{upstream}}', cfg.upstream_base || '（未配置）'), 'text/html; charset=utf-8')
  }
  if (path === '/healthz' || path === '/pet/ping') {
    return send(res, 200, { ok: true, name: NAME, id: ID, version: VERSION_FALLBACK, upstream: cfg.upstream_base || '' })
  }
  if (path === '/pet/info') {
    // base 用请求自带的 Host 回填：手机从 192.168.x.x 访问就拿 192.168.x.x，
    // 不会把 127.0.0.1 回给手机导致它连自己。
    const reqHost = String(req.headers.host || '').trim()
    const fallbackHost = cfg.host === '0.0.0.0' ? '127.0.0.1' : cfg.host
    const baseHost = reqHost || `${fallbackHost}:${cfg.port}`
    return send(res, 200, {
      ok: true,
      name: NAME,
      id: ID,
      version: VERSION_FALLBACK,
      base: `http://${baseHost}/v1`,
      model: cfg.model,
      conversations: '/v1/conversations',
      chat: '/v1/chat/completions',
    })
  }

  if (cfg.auth_token) {
    const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim()
    if (got !== cfg.auth_token) {
      return send(res, 401, { error: { message: '需要 Authorization: Bearer <auth_token>' } })
    }
  }

  if (req.method === 'GET') {
    if (path === '/v1/models' || path === '/models') {
      const up = await upstreamModels(cfg)
      if (up && up.data.length) return send(res, 200, up)
      return send(res, 200, {
        object: 'list',
        data: [{ id: cfg.model, object: 'model', owned_by: ID }],
      })
    }
    if (path === '/v1/conversations' || path === '/conversations') {
      const st = loadStore()
      return send(res, 200, {
        data: st.conversations.map((c) => ({
          id: c.id, title: c.title, created: c.created, count: (c.messages || []).length,
        })),
      })
    }
    return send(res, 404, { error: { message: '没有这个路径：' + path } })
  }

  if (req.method === 'POST') {
    const p = await readBody(req)
    if (path === '/v1/conversations' || path === '/conversations') {
      const st = loadStore()
      const c = convNew(st, String(p.title || '新对话'))
      return send(res, 200, { id: c.id, title: c.title, created: c.created })
    }
    if (path === '/pet/chat') {
      const out = await doChat({ req, res }, {
        text: String(p.text || '').trim(),
        cid: pickConvId(req, p),
        plain: true,
        stream: false,
      })
      if (!out.done) send(res, out.code, out.body)
      return
    }
    if (path === '/v1/chat/completions' || path === '/chat/completions') {
      const msgs = Array.isArray(p.messages) ? p.messages : []
      let text = ''
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i] && msgs[i].role === 'user') { text = String(msgs[i].content || ''); break }
      }
      const out = await doChat({ req, res }, {
        text,
        cid: pickConvId(req, p),
        model: p.model,
        plain: false,
        stream: !!p.stream,
      })
      if (!out.done) send(res, out.code, out.body)
      return
    }
    return send(res, 404, { error: { message: '没有这个路径：' + path } })
  }

  return send(res, 405, { error: { message: '这个路径不支持 ' + req.method } })
}

// 版本只认 package.json，避免两处对不上
const PKG = JSON.parse(
  fs.readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'package.json'), 'utf8'),
)
export const VERSION_FALLBACK = PKG.version || '0.0.0'

// ---------------------------------------------------------------- 启动
export function startXiaoyu(opts = {}) {
  const { cfg, path: cfgPath } = loadConfig()
  const host = opts.host || cfg.host
  let port = Number(opts.port || cfg.port) || 8000
  const attempts = opts.tryNextPort === false ? 1 : 10

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (!res.headersSent) {
        send(res, 500, { error: { message: String(e && e.message || e) } })
      } else {
        try { res.end() } catch { /* 已经断了 */ }
      }
    })
  })

  let closed = false
  let lastErr = null

  const listenOnce = (p) => new Promise((resolve) => {
    const onError = (e) => {
      server.off('listening', onOk)
      resolve({ ok: false, err: e })
    }
    const onOk = () => {
      server.off('error', onError)
      resolve({ ok: true })
    }
    server.once('error', onError)
    server.once('listening', onOk)
    server.listen(p, host)
  })

  ;(async () => {
    for (let i = 0; i < attempts; i++) {
      const r = await listenOnce(port)
      if (r.ok) {
        const real = server.address()
        const p = typeof real === 'object' && real ? real.port : port
        cfg.port = p
        const shown = host === '0.0.0.0' ? '本机所有网卡' : host
        console.log(`[xiaoyu] v${VERSION_FALLBACK} 在 http://${host === '0.0.0.0' ? '0.0.0.0' : host}:${p} 上跑着（${shown}）`)
        console.log(`[xiaoyu] 上游 ${cfg.upstream_base || '（没配）'} · 模型 ${cfg.model}`)
        console.log(`[xiaoyu] 配置来自 ${cfgPath || '默认值'}`)
        if (host === '127.0.0.1' || host === 'localhost') {
          console.warn('[xiaoyu] 提醒：host 绑在回环地址，只有本机能连；想让手机连就把 config.json 的 host 改成 0.0.0.0')
        }
        return
      }
      lastErr = r.err
      if (r.err && r.err.code === 'EADDRINUSE') {
        console.warn(`[xiaoyu] 端口 ${port} 被占了，试 ${port + 1}`)
        port += 1
        continue
      }
      console.error(`[xiaoyu] 启动失败：${r.err && r.err.message}`)
      return
    }
    console.error(`[xiaoyu] 试了 ${attempts} 个端口都不行：${lastErr && lastErr.message}`)
  })()

  return {
    server,
    get port() { return cfg.port },
    host,
    close() {
      if (closed) return
      closed = true
      try { server.close() } catch { /* 还没起来 */ }
    },
  }
}
