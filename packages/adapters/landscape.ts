import { orbit } from '../phys-core'
import {
  backdrop,
  line,
  arrow,
  circle,
  textAt,
  mint,
  amber,
  blue,
  type XY,
  type Ctx,
} from './drawing'
import type { Params, Scene } from '../schema'
import type { Camera, Layers, Readout } from './earthInfo'
import type { Point3 } from '../math-core/index'
export const terrainScenes = new Set([
  'A-25',
  'A-26',
  'A-27',
  'A-28',
  'A-29',
  'A-30',
  'A-31',
  'A-32',
  'A-33',
])
export const atmosphereScenes = new Set(['A-15', 'A-16', 'A-22', 'A-23'])
export const spacePhysics = new Set(['D-16', 'D-24', 'D-32', 'D-35', 'D-38'])
export function projector(w: number, h: number, cam: Camera) {
  const yaw = ((30 + cam.yaw) * Math.PI) / 180,
    pitch = ((24 + cam.pitch) * Math.PI) / 180,
    k = Math.min(w * 0.145, h * 0.235) * cam.zoom
  return (p: Point3): [number, number, number] => {
    const x = p[0] * Math.cos(yaw) - p[2] * Math.sin(yaw),
      z = p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)
    return [
      w / 2 + x * k,
      h * 0.52 - (p[1] * Math.cos(pitch) - z * Math.sin(pitch)) * k,
      z * Math.cos(pitch) + p[1] * Math.sin(pitch),
    ]
  }
}
export function landscape(
  c: Ctx,
  w: number,
  h: number,
  s: Scene,
  t: number,
  cam: Camera,
  l: Layers,
  alpha: boolean,
): Readout {
  if (!alpha) backdrop(c, w, h, true)
  const stage = Math.round(t),
    n = Number(s.id.slice(2)),
    project = projector(w, h, cam)
  const pt = (v: Point3) => project(v).slice(0, 2) as XY
  const label = (p: Point3, v: string, color = amber) => {
    if (l.labels) {
      const q = pt(p)
      circle(c, ...q, 3, color)
      textAt(c, v, q[0] + 7, q[1] - 5, color, 12)
    }
  }
  const poly = (pts: Point3[], color: string) => {
    const points = pts.map(pt)
    line(c, [...points, points[0]], l.grid ? '#72988c' : color, 0.5)
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  const mesh = (
    height: (x: number, z: number) => number,
    tint: (x: number, z: number, y: number) => string,
  ) => {
    const faces: { v: Point3[]; color: string; d: number }[] = []
    const count = 36,
      step = 3.2 / count
    for (let i = 0; i < count; i++)
      for (let j = 0; j < count; j++) {
        const x = -1.6 + i * step,
          z = -1.6 + j * step
        const corners = [
          [x, z],
          [x + step, z],
          [x + step, z + step],
          [x, z + step],
        ]
        const v = corners.map(([x, z]) => [x, height(x, z), z] as Point3)
        faces.push({
          v,
          color: tint(x, z, v[0][1]),
          d: v.reduce((sum, p) => sum + project(p)[2], 0) / 4,
        })
      }
    faces.sort((a, b) => a.d - b.d).forEach((face) => poly(face.v, face.color))
  }
  const relief = (y: number, hue = 150) =>
    'hsl(' + hue + ',24%,' + (36 + (y + 0.6) * 17) + '%)'
  switch (n) {
    case 25: {
      const river = (z: number) => 0.65 * Math.sin(2.5 * z + stage * 0.18),
        bed = (x: number, z: number) =>
          -0.22 - 0.21 * Math.exp(-((x - river(z)) ** 2) / 0.045)
      mesh(bed, (x, z, y) =>
        Math.abs(x - river(z)) < 0.22 ? '#468b9d' : relief(y),
      )
      label([river(0.6) + 0.25, -0.1, 0.6], '凹岸 · 侵蚀')
      label([river(0.6) - 0.24, -0.1, 0.6], '凸岸 · 堆积', mint)
      break
    }
    case 26: {
      const peaks = (x: number, z: number) =>
        -0.51 +
        0.93 * Math.exp(-((x + 0.65) ** 2 + z * z) / 0.14) +
        1.16 * Math.exp(-((x - 0.55) ** 2 + (z + 0.25) ** 2) / 0.12) +
        0.7 * Math.exp(-((x + 0.05) ** 2 + (z - 0.9) ** 2) / 0.09)
      mesh(peaks, (_x, _z, y) => relief(y, 130))
      label([0.55, 0.7, -0.25], '石灰岩峰林')
      label(
        [0, -0.45, 0.4],
        stage === 0 ? '可溶性岩层' : stage === 1 ? '裂隙下渗' : '溶蚀洼地',
        blue,
      )
      break
    }
    case 27: {
      const dune = (x: number, z: number) => {
        const u = x - 0.3 * Math.cos(1.5 * z)
        return (
          -0.45 +
          1.25 *
            Math.max(0, u < 0 ? 1 + u / 1.45 : 1 - u / 0.47) *
            Math.exp((-z * z) / 0.95)
        )
      }
      mesh(dune, (_x, _z, y) => relief(y, 39))
      label([-0.5, 0.14, 0], '迎风缓坡')
      label([0.62, 0.18, 0], '背风陡坡')
      if (l.guide) arrow(c, pt([-1.4, 0.5, -1]), pt([-0.5, 0.5, -1]), amber)
      break
    }
    case 28: {
      const valley = (x: number, z: number) =>
        -0.5 + 0.9 * Math.min(1, Math.abs(x) ** 3) + 0.12 * z
      mesh(valley, (x, _z, y) =>
        Math.abs(x) < 0.65 ? '#a1c4ca' : relief(y, 165),
      )
      label([0, -0.48, 0.5], '宽平谷底')
      label([1, 0.5, 0.2], '陡峭谷壁')
      break
    }
    case 29: {
      if (stage === 0) {
        mesh(
          (x) =>
            -0.4 +
            0.55 * Math.exp((-x * x) / 0.15) -
            0.18 * Math.exp((-x * x) / 0.012),
          (_x, _z, y) => relief(y, 193),
        )
        if (l.guide) {
          arrow(c, pt([-0.25, 0.2, 0]), pt([-1.2, 0.2, 0]), amber)
          arrow(c, pt([0.25, 0.2, 0]), pt([1.2, 0.2, 0]), amber)
        }
        label([0, 0.1, 0], '张裂边界 · 洋脊')
        break
      }
      mesh(
        (x, z) =>
          -0.35 +
          0.75 *
            Math.exp(-((x - 0.15) ** 2) / 0.16) *
            (0.9 + 0.1 * Math.sin(8 * z)),
        (x, _z, y) => (x < -0.15 ? relief(y, 199) : relief(y, 147)),
      )
      if (l.guide) {
        arrow(c, pt([-1.5, 0.1, 0]), pt([-0.55, 0.1, 0]), amber)
        arrow(c, pt([1.5, 0.1, 0]), pt([0.7, 0.1, 0]), amber)
      }
      label([0.2, 0.45, 0], stage === 1 ? '俯冲带 · 火山弧' : '大陆碰撞 · 隆起')
      break
    }
    case 30: {
      const pts: Point3[] = [
        [-1.1, -0.4, 0.6],
        [0, 0.7, -0.6],
        [1.1, -0.4, 0.6],
      ]
      pts.forEach((p, i) => {
        const q = pt(p)
        circle(c, ...q, 20, i === stage ? '#366f60' : '#31505a', mint)
        textAt(
          c,
          ['岩浆岩', '沉积岩', '变质岩'][i],
          q[0],
          q[1] + 4,
          '#e2f2ed',
          12,
          'center',
        )
      })
      if (l.guide) {
        arrow(c, pt([-0.8, -0.1, 0.4]), pt([-0.25, 0.48, -0.45]), blue)
        arrow(c, pt([0.26, 0.45, -0.4]), pt([0.86, -0.13, 0.36]), amber)
      }
      break
    }
    case 31: {
      const hill = (x: number, z: number) =>
        -0.52 + 2 * Math.exp(-((x * x) / 0.82 + (z * z) / 0.68))
      mesh(hill, (_x, _z, y) =>
        y > 1
          ? '#dde8e4'
          : y > 0.62
            ? '#9fa29d'
            : y > 0.2
              ? '#8ea184'
              : y > -0.1
                ? '#658f72'
                : '#477e63',
      )
      label([0, 1.47, 0], '高山带')
      label([1.25, -0.21, 0], '山麓基带', mint)
      break
    }
    case 32: {
      for (let j = 0; j < 9; j++) {
        const pts: Point3[] = Array.from({ length: 100 }, (_, i) => {
          const u = i / 99,
            r = 0.22 + u * 1.55,
            q = j * 0.7 + u * 3.2
          return [r * Math.cos(q), 0.25 * (1 - u), r * Math.sin(q)]
        })
        line(c, pts.map(pt), j % 3 ? blue : mint, 2)
        if (l.guide) arrow(c, pt(pts[65]), pt(pts[61]), amber)
      }
      label([0, 0, 0], '台风眼')
      if (l.guide) arrow(c, pt([0, 1, 0]), pt([0, 0.05, 0]), blue)
      break
    }
    case 33: {
      for (const [r, color] of [
        [1.48, '#75a587'],
        [1.29, '#ab9067'],
        [0.78, '#cb985c'],
        [0.36, '#e9c583'],
      ] as const) {
        const q = pt([0, 0, 0])
        circle(c, ...q, r * Math.min(w * 0.145, h * 0.235) * cam.zoom, color)
      }
      label([0, 0.65, 0], '液态外核')
      if (l.guide) {
        const a = pt([-1.3, 0.52, 0]),
          b = pt([-0.55, 0.25, 0])
        arrow(c, a, b, blue)
        textAt(c, 'S 波在液态界面截止', a[0] - 10, a[1] - 15, blue, 12)
      }
      break
    }
  }
  return [
    ['当前环节', s.stages![stage][0]],
    ['视图', '空间示意'],
  ]
}
export function spatialPhysics(
  c: Ctx,
  w: number,
  h: number,
  s: Scene,
  p: Params,
  t: number,
  cam: Camera,
  l: Layers,
  alpha: boolean,
): Readout {
  if (!alpha) backdrop(c, w, h, true)
  const project = projector(w, h, cam),
    pt = (v: Point3) => project(v).slice(0, 2) as XY,
    { a, b } = p
  const curve = (
    fn: (u: number) => Point3,
    lo: number,
    hi: number,
    color: string,
  ) =>
    line(
      c,
      Array.from({ length: 181 }, (_, i) => pt(fn(lo + ((hi - lo) * i) / 180))),
      color,
      1.7,
    )
  const text = (pos: Point3, s: string) => {
    if (l.labels) {
      const q = pt(pos)
      textAt(c, s, q[0] + 6, q[1] - 5, amber, 12)
    }
  }
  if (l.grid)
    for (let i = -2; i <= 2; i++) {
      line(c, [pt([-1.5, -1, i * 0.6]), pt([1.5, -1, i * 0.6])], '#334c51')
      line(c, [pt([i * 0.6, -1, -1.5]), pt([i * 0.6, -1, 1.5])], '#334c51')
    }
  if (s.id === 'D-16') {
    const r = (1 + a) / 2,
      e = (a - 1) / (a + 1),
      k = 1.7 / a
    for (const radius of [1, a])
      curve(
        (q) => [k * radius * Math.cos(q), 0, k * radius * Math.sin(q)],
        0,
        2 * Math.PI,
        blue,
      )
    const pos = (q: number): Point3 => {
      const [x, z] = orbit(e, q, r)
      return [x * k, 0, z * k]
    }
    curve(pos, 0, Math.PI, mint)
    circle(c, ...pt([0, 0, 0]), 8, amber)
    circle(c, ...pt(pos((t * Math.PI) / 10)), 4, mint)
    text([0, 0, 0], '中心天体')
    return [
      ['转移半长轴', r.toFixed(2)],
      ['转移离心率', e.toFixed(3)],
    ]
  }
  if (s.id === 'D-24') {
    const reflect = (v: number) => 1 - Math.abs((((v % 2) + 2) % 2) - 1),
      speed = 0.23 * Math.sqrt(a / 300)
    const pts = Array.from({ length: 85 }, (_, i) =>
      project(
        [0, 1, 2].map(
          (k) =>
            2.4 *
            (reflect(
              i * (0.317 + k * 0.13) + speed * t * Math.cos(i * 2.3 + k * 2),
            ) -
              0.5),
        ) as Point3,
      ),
    ).sort((a, b) => a[2] - b[2])
    for (const [x, y, z] of pts)
      circle(c, x, y, 3.3 + 0.6 * z, z > 0 ? mint : '#658e8d')
    return [
      ['温度', a + ' K'],
      ['典型速率比', Math.sqrt(a / 300).toFixed(2)],
    ]
  }
  if (s.id === 'D-35') {
    const q = t * a
    const v = (x: number, z: number): Point3 => [
      x,
      z * Math.sin(q),
      z * Math.cos(q),
    ]
    line(
      c,
      [v(-1, -0.7), v(1, -0.7), v(1, 0.7), v(-1, 0.7), v(-1, -0.7)].map(pt),
      amber,
      3,
    )
    if (l.guide)
      for (const x of [-1, 0, 1])
        arrow(c, pt([x, -0.9, 0]), pt([x, 0.9, 0]), blue)
    text([1, 0.8, 0], '磁场 B')
    return [
      ['线圈转角', (((q * 180) / Math.PI) % 360).toFixed(1) + '°'],
      ['感应电动势', (b * a * Math.sin(q)).toFixed(2) + ' V'],
    ]
  }
  if (s.id === 'D-38') {
    const turns = Math.max(3, Math.round(a / 60))
    curve(
      (u) => [
        -1.6 + 3.2 * u,
        0.5 * Math.cos(u * turns * 2 * Math.PI),
        0.5 * Math.sin(u * turns * 2 * Math.PI),
      ],
      0,
      1,
      amber,
    )
    if (b !== 0 && l.guide)
      for (const z of [-0.2, 0, 0.2])
        arrow(
          c,
          pt([-Math.sign(b) * 1.8, 0, z]),
          pt([Math.sign(b) * 1.8, 0, z]),
          blue,
        )
    text([1.2, 0.65, 0], '空气芯长螺线管')
    return [
      ['匝密度', a + ' 匝/m'],
      ['轴向磁场', (4 * Math.PI * 1e-4 * a * b).toFixed(3) + ' mT'],
    ]
  }
  if (s.id === 'D-32') {
    const pos = (u: number): Point3 => {
      const scale = 3.2 / Math.max(1, (a / b) * (10 + 1 / b), (2 * a) / b ** 2)
      return [
        -1.5 + ((scale * a) / b) * (u - Math.sin(b * u) / b),
        ((scale * a) / b ** 2) * (1 - Math.cos(b * u)) - 0.45,
        0,
      ]
    }
    curve(pos, 0, 10, mint)
    circle(c, ...pt(pos(t)), 5, amber)
    if (l.guide) {
      arrow(c, pt([0, -0.5, 0]), pt([0, 0.65, 0]), amber)
      arrow(c, pt([0, -0.5, 0]), pt([0, -0.5, 1]), blue)
    }
    text([0, 0.65, 0], 'E')
    text([0, -0.5, 1], 'B')
    return [
      ['漂移速度', (a / b).toFixed(2) + ' m/s'],
      ['回旋周期', ((2 * Math.PI) / b).toFixed(2) + ' s'],
    ]
  }
  return []
}
