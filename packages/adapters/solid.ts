import { cubeSection, type Point3 as P } from '../math-core/index'
import { fmt } from '../math-core/figures'
import {
  line,
  circle,
  textAt,
  backdrop,
  mint,
  blue,
  amber,
  type Ctx,
  type XY,
} from './drawing'
import type { Camera, Layers, Readout } from './earthInfo'
type Face = { p: P[]; color: string }
export function solid(
  c: Ctx,
  w: number,
  h: number,
  id: string,
  a: number,
  b: number,
  t: number,
  cam: Camera,
  l: Layers,
  transparent = false,
  mode = 0,
): Readout {
  if (!transparent) backdrop(c, w, h)
  const faces: Face[] = [],
    edges: Face[] = [],
    labels: { p: P; s: string }[] = [],
    out: Readout = []
  const q = (a * Math.PI) / 180,
    yaw = ((32 + cam.yaw + t * 8) * Math.PI) / 180,
    pitch = ((19 + cam.pitch) * Math.PI) / 180,
    scale = Math.min(w * 0.17, h * 0.235) * cam.zoom
  const rot = ([x, y, z]: P): P => {
    const X = x * Math.cos(yaw) - z * Math.sin(yaw),
      Z = x * Math.sin(yaw) + z * Math.cos(yaw)
    return [
      X,
      y * Math.cos(pitch) - Z * Math.sin(pitch),
      Z * Math.cos(pitch) + y * Math.sin(pitch),
    ]
  }
  const proj = (p: P): XY => {
    const [x, y] = rot(p)
    return [w / 2 + x * scale, h / 2 - y * scale]
  }
  const face = (p: P[], color = mint) => faces.push({ p, color })
  const edge = (p: P[], color = amber) => edges.push({ p, color })
  const circle3 = (fn: (s: number) => P) =>
    Array.from({ length: 65 }, (_, i) => fn((i * Math.PI) / 32))
  function frustum(n: number, base: number, top: number, height: number) {
    const ring = (r: number, y: number) =>
      Array.from(
        { length: n },
        (_, i) =>
          [
            r * Math.cos((i * 2 * Math.PI) / n),
            y,
            r * Math.sin((i * 2 * Math.PI) / n),
          ] as P,
      )
    const lo = ring(base, -height / 2),
      hi = ring(top, height / 2)
    face(lo)
    face(hi)
    for (let i = 0; i < n; i++)
      face([lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]])
  }
  function cube(x: number, y: number, z: number) {
    const ring = (v: number): P[] => [
        [-x / 2, v, -z / 2],
        [-x / 2, v, z / 2],
        [x / 2, v, z / 2],
        [x / 2, v, -z / 2],
      ],
      lo = ring(-y / 2),
      hi = ring(y / 2)
    face(lo)
    face(hi)
    for (let i = 0; i < 4; i++)
      face([lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]])
  }
  const plane = () =>
    face(
      [
        [-1.6, 0, -1.1],
        [-1.6, 0, 1.1],
        [1.6, 0, 1.1],
        [1.6, 0, -1.1],
      ],
      blue,
    )
  switch (id) {
    case 'C-23':
      plane()
      edge([
        [0, 0, 0],
        [1, a, 1],
      ])
      edge(
        [
          [1, 0, 1],
          [1, a, 1],
        ],
        blue,
      )
      labels.push({ p: [1, a, 1], s: 'v (1, ' + fmt(a) + ', 1)' })
      out.push(
        ['向量模长', fmt(Math.hypot(1, a, 1))],
        ['水平投影', fmt(Math.SQRT2)],
      )
      break
    case 'C-24':
      frustum(4, 1, a, b)
      out.push(
        ['形体', a === 0 ? '棱锥' : a === 1 ? '棱柱' : '棱台'],
        ['体积', fmt((2 * b * (1 + a + a * a)) / 3)],
      )
      break
    case 'C-25':
      frustum(48, 1, a, b)
      out.push(
        ['形体', a === 0 ? '圆锥' : a === 1 ? '圆柱' : '圆台'],
        ['体积', fmt((Math.PI * b * (1 + a + a * a)) / 3)],
      )
      break
    case 'C-26': {
      cube(a, a, a)
      const r = mode === 1 ? a / 2 : (a * Math.sqrt(3)) / 2
      for (let i = 0; i < 8; i++)
        edge(
          circle3((q) => [
            r * Math.cos(q) * Math.cos((i * Math.PI) / 8),
            r * Math.sin(q),
            r * Math.cos(q) * Math.sin((i * Math.PI) / 8),
          ]),
          '#74989b',
        )
      out.push(
        ['外接球半径', fmt((a * Math.sqrt(3)) / 2)],
        ['内切球半径', fmt(a / 2)],
      )
      break
    }
    case 'C-27':
      plane()
      edge([
        [-1.3 * Math.cos(q), -1.3 * Math.sin(q), 0],
        [1.3 * Math.cos(q), 1.3 * Math.sin(q), 0],
      ])
      edge(
        [
          [0, 0, 0],
          [0, 1.6, 0],
        ],
        blue,
      )
      out.push(['线面夹角', a + '°'], ['与法向夹角', 90 - a + '°'])
      break
    case 'C-28':
      edge(
        [
          [-1, 0, 0],
          [1, 0, 0],
        ],
        mint,
      )
      edge([
        [-Math.cos(q), 1, -Math.sin(q)],
        [Math.cos(q), 1, Math.sin(q)],
      ])
      edge(
        [
          [0, 0, 0],
          [Math.cos(q), 0, Math.sin(q)],
        ],
        blue,
      )
      out.push(['异面直线夹角', a + '°'], ['平移后方向', '保持不变'])
      break
    case 'C-29':
      face(
        [
          [-1, 0, 0],
          [1, 0, 0],
          [1, 0, 1.3],
          [-1, 0, 1.3],
        ],
        blue,
      )
      face(
        [
          [-1, 0, 0],
          [1, 0, 0],
          [1, 1.3 * Math.sin(q), 1.3 * Math.cos(q)],
          [-1, 1.3 * Math.sin(q), 1.3 * Math.cos(q)],
        ],
        amber,
      )
      edge(
        [
          [-1.2, 0, 0],
          [1.2, 0, 0],
        ],
        mint,
      )
      out.push(['二面角', a + '°'], ['补角', 180 - a + '°'])
      break
    case 'C-30': {
      cube(1.7, 1.7, 1.7)
      const pts = cubeSection(a).map((p) => p.map((v) => (v - 0.5) * 1.7) as P)
      if (pts.length > 2) face(pts, amber)
      if (pts.length) edge([...pts, pts[0]], amber)
      out.push(['截面顶点', String(pts.length)], ['平面常数', fmt(a)])
      break
    }
    case 'C-31': {
      const s = 0.65,
        co = Math.cos(q),
        si = Math.sin(q)
      face([
        [-s, 0, -s],
        [s, 0, -s],
        [s, 0, s],
        [-s, 0, s],
      ])
      for (const sign of [-1, 1]) {
        const xx = sign * (s + 2 * s * co),
          yy = 2 * s * si
        face(
          [
            [sign * s, 0, -s],
            [sign * s, 0, s],
            [xx, yy, s],
            [xx, yy, -s],
          ],
          blue,
        )
        face(
          [
            [-s, 0, sign * s],
            [s, 0, sign * s],
            [s, yy, xx],
            [-s, yy, xx],
          ],
          mint,
        )
        if (sign === 1)
          face(
            [
              [xx, yy, -s],
              [xx, yy, s],
              [xx + 2 * s * Math.cos(2 * q), yy + 2 * s * Math.sin(2 * q), s],
              [xx + 2 * s * Math.cos(2 * q), yy + 2 * s * Math.sin(2 * q), -s],
            ],
            amber,
          )
      }
      out.push(['折叠角', a + '°'], ['面数', '6'])
      break
    }
    case 'C-32':
      cube(a, b, 1)
      out.push(
        ['正视图尺寸', fmt(a) + ' × ' + fmt(b)],
        ['俯视图尺寸', fmt(a) + ' × 1'],
      )
      break
  }
  if (l.grid)
    for (let i = -3; i <= 3; i++) {
      line(c, [proj([i * 0.5, -1, -1.5]), proj([i * 0.5, -1, 1.5])], '#375157')
      line(c, [proj([-1.5, -1, i * 0.5]), proj([1.5, -1, i * 0.5])], '#375157')
    }
  faces.sort(
    (a, b) =>
      a.p.reduce((s, p) => s + rot(p)[2], 0) / a.p.length -
      b.p.reduce((s, p) => s + rot(p)[2], 0) / b.p.length,
  )
  for (const f of faces) {
    const points = f.p.map(proj)
    line(c, [...points, points[0]], f.color + 'b8')
    c.closePath()
    c.fillStyle = f.color + '29'
    c.fill()
  }
  for (const e of edges) {
    if (l.guide || e.color === amber) line(c, e.p.map(proj), e.color, 1.7)
  }
  if (l.labels)
    labels.forEach((o) => {
      const p = proj(o.p)
      circle(c, ...p, 3, amber)
      textAt(c, o.s, p[0] + 7, p[1], amber)
    })
  return out
}
