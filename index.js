// DSH 组合包入口：DSH 通过 cordis.patch.yml 里的 `name: dsh-xiaoyu-plugin`
// 加载这个文件，拿到 name 和 apply()。
//
// 也可以完全脱离 DSH 单独跑：  node index.js
import { pathToFileURL } from 'node:url'
import { startXiaoyu } from './lib/server.js'

export const name = 'xiaoyu-plugin'

export function apply(ctx) {
  const handle = startXiaoyu()

  // DSH 卸载 / 热重载这个插件时把端口让出来，别占着不放
  const dispose = () => handle.close()
  try {
    if (ctx && typeof ctx.effect === 'function') ctx.effect(() => dispose)
    else if (ctx && typeof ctx.on === 'function') ctx.on('dispose', dispose)
  } catch (e) {
    console.warn(`[xiaoyu] 挂 dispose 钩子失败：${e.message}`)
  }

  return handle
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const handle = startXiaoyu()
  const bye = () => { handle.close(); process.exit(0) }
  process.on('SIGINT', bye)
  process.on('SIGTERM', bye)
}
