import {
  backdrop,
  line,
  circle,
  textAt,
  type Ctx,
  type XY,
  mint,
  muted,
} from './drawing'
import type { Layers, Camera } from './earthInfo'
import { fmt, type Figure } from '../math-core/figures'
const ticks = (span: number) => {
  const power = 10 ** Math.floor(Math.log10(span / 5)),
    n = span / (5 * power)
  return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * power
}
export function plot(
  c: Ctx,
  w: number,
  h: number,
  f: Figure,
  l: Layers,
  cam: Camera,
  transparent = false,
) {
  if (!transparent) backdrop(c, w, h)
  const pts = [
    ...f.traces.flatMap((tr) => tr.points),
    ...f.marks.map((m) => m.p),
  ].filter((p) => p.every(Number.isFinite))
  if (!pts.length) return
  let [x0, x1, y0, y1] = f.bounds ?? [
    Math.min(0, ...pts.map((p) => p[0])),
    Math.max(0, ...pts.map((p) => p[0])),
    Math.min(0, ...pts.map((p) => p[1])),
    Math.max(0, ...pts.map((p) => p[1])),
  ]
  const dx = (x1 - x0 || 1) * 0.09,
    dy = (y1 - y0 || 1) * 0.13
  x0 -= dx
  x1 += dx
  y0 -= dy
  y1 += dy
  const left = 52,
    right = w - 24,
    top = 55,
    bottom = h - 55,
    pw = right - left,
    ph = bottom - top
  let sx = pw / (x1 - x0),
    sy = ph / (y1 - y0)
  if (f.equal) sx = sy = Math.min(sx, sy)
  sx *= cam.zoom
  sy *= cam.zoom
  const ox = (left + right) / 2 - ((x1 + x0) * sx) / 2 + cam.yaw,
    oy = (top + bottom) / 2 + ((y1 + y0) * sy) / 2 + cam.pitch
  const project = ([x, y]: XY): XY => [ox + x * sx, oy - y * sy]
  c.save()
  c.beginPath()
  c.rect(left, top, pw, ph)
  c.clip()
  for (const axis of [0, 1]) {
    const scale = axis === 0 ? sx : sy,
      lower = axis === 0 ? (left - ox) / sx : (oy - bottom) / sy,
      upper = axis === 0 ? (right - ox) / sx : (oy - top) / sy,
      d = ticks(upper - lower)
    for (let v = Math.ceil(lower / d) * d; v <= upper + 1e-9; v += d) {
      const q = axis === 0 ? ox + v * scale : oy - v * scale
      if (l.grid || Math.abs(v) < 1e-8)
        line(
          c,
          axis === 0
            ? [
                [q, top],
                [q, bottom],
              ]
            : [
                [left, q],
                [right, q],
              ],
          Math.abs(v) < 1e-8 ? '#839b9d' : '#344950',
          0.8,
        )
      if (l.labels)
        textAt(
          c,
          fmt(v),
          axis === 0 ? q + 3 : left + 3,
          axis === 0 ? bottom - 3 : q - 4,
          muted,
          10,
        )
    }
  }
  for (const tr of f.traces) {
    const color = tr.color ?? mint,
      points = tr.points.map(project)
    if (tr.mode === 'dots') {
      points.forEach((p) => circle(c, ...p, 3, color))
      continue
    }
    line(
      c,
      points,
      color,
      tr.mode === 'fill' ? 1 : 2,
      tr.mode === 'dash' ? [5, 4] : [],
    )
    if (tr.mode === 'fill') {
      c.closePath()
      c.fillStyle = color + '33'
      c.fill()
    }
  }
  if (l.guide)
    for (const m of f.marks) {
      if (!m.p.every(Number.isFinite)) continue
      const q = project(m.p)
      circle(c, ...q, 4, m.color ?? '#f5cd83', '#153832')
      if (l.labels)
        textAt(c, m.label, q[0] + 7, q[1] - 7, m.color ?? '#f5cd83', 11)
    }
  c.restore()
  if (l.labels) {
    textAt(c, f.x, right, bottom + 18, muted, 11, 'right')
    textAt(c, f.y, left, top - 8, muted, 11)
    const seen = new Set<string>()
    let x = left
    for (const tr of f.traces) {
      if (!tr.name || seen.has(tr.name) || x > w - 100) continue
      seen.add(tr.name)
      circle(c, x, bottom + 36, 3, tr.color ?? mint)
      textAt(c, tr.name, x + 9, bottom + 40, '#b4c8c8', 10)
      x += c.measureText(tr.name).width + 29
    }
  }
}
