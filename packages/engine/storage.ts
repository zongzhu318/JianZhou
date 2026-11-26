import { findScene } from './catalog'
import { earthTimeZones } from './earthTime'
import type { Params } from '../schema'
export type SavedView = {
  cam: { yaw: number; pitch: number; zoom: number }
  detail: boolean
  picks: [number, number, number][]
}
export type Note = {
  view?: SavedView
  layers?: { guide: boolean; grid: boolean; labels: boolean }
  id: string
  scene: string
  text: string
  params: Params
  time: number
  date: string
  image: string
}
export type Attempt = {
  scene: string
  index: number
  choice: number | string | number[]
  correct: boolean
  date: string
}
export type History = {
  version: 1
  earthTimeZone?: number
  last: string
  visited: string[]
  stars: string[]
  notes: Note[]
  attempts: Attempt[]
}
const empty = (): History => ({
  version: 1,
  last: 'A-02',
  visited: [],
  stars: [],
  notes: [],
  attempts: [],
})
const key = 'jianzhou.workbench.v1'
export function loadHistory(): History {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!v || v.version !== 1) return empty()
    const ids = (list: unknown) =>
      Array.isArray(list)
        ? list.filter((id) => typeof id === 'string' && findScene(id))
        : []
    return {
      version: 1,
      earthTimeZone: earthTimeZones.includes(v.earthTimeZone) ? v.earthTimeZone : 0,
      last: findScene(v.last) ? v.last : 'A-02',
      visited: ids(v.visited),
      stars: ids(v.stars),
      notes: Array.isArray(v.notes)
        ? v.notes.filter(
            (n: Note) =>
              n &&
              findScene(n.scene) &&
              typeof n.text === 'string' &&
              Number.isFinite(n.time) &&
              n.params &&
              typeof n.image === 'string' &&
              typeof n.date === 'string',
          )
        : [],
      attempts: Array.isArray(v.attempts)
        ? v.attempts.filter(
            (a: Attempt) =>
              a &&
              findScene(a.scene)?.quiz[a.index] &&
              typeof a.correct === 'boolean',
          )
        : [],
    }
  } catch {
    return empty()
  }
}
export function saveHistory(h: History) {
  localStorage.setItem(key, JSON.stringify(h))
}
export async function exportPNG(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error('图片生成失败'))),
      'image/png',
    ),
  )
  const shell = (
    window as unknown as {
      __TAURI__?: {
        core: { invoke: (cmd: string, args: unknown) => Promise<boolean> }
      }
    }
  ).__TAURI__
  if (shell)
    return shell.core.invoke('save_png', {
      name,
      bytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
    })
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
  return true
}
