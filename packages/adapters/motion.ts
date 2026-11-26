import '@pixi/unsafe-eval'
import { Container, Graphics, Renderer } from 'pixi.js'
import { brake, collision, gravity, pendulumPeriod } from '../phys-core'
import {
  line,
  textAt,
  circle,
  backdrop,
  mint,
  type XY,
  type Ctx,
  amber,
  blue,
} from './drawing'
import type { Params } from '../schema'
import type { Layers, Camera } from './earthInfo'
type Body = { at: XY; r: number; color: string; label: string }
type Path = { points: XY[]; color: string }
export class MotionRenderer {
  renderer: Renderer | null = null
  root = new Container()
  graphics = new Graphics()
  constructor() {
    this.root.addChild(this.graphics)
    try {
      this.renderer = new Renderer({
        width: 4,
        height: 4,
        antialias: true,
        backgroundAlpha: 0,
        preserveDrawingBuffer: true,
      })
    } catch {
      this.renderer = null
    }
  }
  dispose() {
    this.root.destroy({ children: true })
    this.renderer?.destroy(true)
    this.renderer = null
  }
  draw(
    c: Ctx,
    w: number,
    h: number,
    id: string,
    p: Params,
    t: number,
    l: Layers,
    cam: Camera,
    transparent = false,
  ) {
    if (!transparent) backdrop(c, w, h)
    const { a, b } = p,
      X = (x: number) => w * 0.5 + (x - 0.5) * w * 0.78 * cam.zoom + cam.yaw,
      Y = (y: number) => h * 0.54 - y * h * 0.31 * cam.zoom + cam.pitch
    const pos = (x: number, y: number): XY => [X(x), Y(y)],
      paths: Path[] = [],
      bodies: Body[] = []
    const add = (points: XY[], color: string) =>
      paths.push({ points: points.map(([x, y]) => pos(x, y)), color })
    const body = (x: number, y: number, label: string, color = mint, r = 8) =>
      bodies.push({ at: pos(x, y), color, r, label })
    if (id === 'D-11' || id === 'D-12') {
      const flat = id === 'D-11',
        theta = (b * Math.PI) / 180,
        vx = flat ? a : a * Math.cos(theta),
        vy = flat ? 0 : a * Math.sin(theta),
        g = flat ? b : gravity,
        end = flat ? 2 : (2 * vy) / g,
        maxH = flat ? (g * end * end) / 2 : (vy * vy) / (2 * g)
      const unit = Math.min((w * 0.78) / (end * vx), (h * 0.56) / maxH)
      const at = (q: number): XY => [
        w * 0.5 + cam.yaw + (vx * q - (end * vx) / 2) * unit * cam.zoom,
        h * (flat ? 0.24 : 0.76) +
          cam.pitch -
          (vy * q - (g * q * q) / 2) * unit * cam.zoom,
      ]
      if (l.guide)
        paths.push({
          points: Array.from({ length: 101 }, (_, i) => at((end * i) / 100)),
          color: blue,
        })
      const xy = at((end * t) / 10)
      bodies.push({ at: xy, r: 9, color: mint, label: '小球' })
      if (l.grid)
        paths.push({
          points: [
            [at(0)[0], at(end)[1]],
            [at(end)[0] + 15, at(end)[1]],
          ],
          color: '#677d80',
        })
    } else if (id === 'D-13') {
      const r = Math.min(w * 0.27, h * 0.27) * cam.zoom,
        ox = w * 0.5 + cam.yaw,
        oy = h * 0.48 + cam.pitch
      const at = (q: number): XY => [
          ox + r * Math.cos(q),
          oy - r * Math.sin(q),
        ],
        xy = at((b * t) / a)
      paths.push(
        {
          points: Array.from({ length: 121 }, (_, i) => at((i * Math.PI) / 60)),
          color: blue,
        },
        { points: [[ox, oy], xy], color: amber },
      )
      bodies.push({ at: xy, r: 8, color: mint, label: '小球' })
      if (l.guide)
        paths.push({
          points: [
            xy,
            [
              xy[0] - r * 0.32 * Math.sin((b * t) / a),
              xy[1] - r * 0.32 * Math.cos((b * t) / a),
            ],
          ],
          color: mint,
        })
    } else if (id === 'D-19') {
      if (p.mode === 1) {
        const q = b * Math.cos(Math.sqrt(a) * t),
          x = 0.55 + q / 22
        const pts: XY[] = [[0, 0]]
        for (let j = 1; j < 24; j++)
          pts.push([(x * j) / 24, j % 2 ? 0.08 : -0.08])
        pts.push([x, 0])
        add(pts, amber)
        body(x, 0, '振子')
      } else {
        const angle =
            ((b * Math.PI) / 180) *
            Math.cos((2 * Math.PI * t) / pendulumPeriod(a)),
          length = Math.min(w, h) * 0.48 * cam.zoom
        const pivot: XY = [w / 2 + cam.yaw, h * 0.23 + cam.pitch],
          bob: XY = [
            pivot[0] + length * Math.sin(angle),
            pivot[1] + length * Math.cos(angle),
          ]
        paths.push({ points: [pivot, bob], color: amber })
        bodies.push(
          { at: pivot, r: 4, color: blue, label: '悬点' },
          { at: bob, r: 11, color: mint, label: '摆球' },
        )
      }
    } else {
      add(
        [
          [0, -0.05],
          [1, -0.05],
        ],
        '#708c89',
      )
      if (id === 'D-01') {
        const end = 0.4 * a + b * 0.08 || 1,
          position = (j: number) =>
            ((a * j) / 50 + (b * (j / 50) ** 2) / 2) / end
        for (let j = 0; j <= 20; j++)
          body(
            position(j),
            0,
            '',
            j === Math.round(t * 2) ? amber : mint,
            j === Math.round(t * 2) ? 6 : 2.5,
          )
      } else if (id === 'D-04') {
        body(brake(a, b, t).x / ((a * a) / (2 * b)), 0, '制动车')
        if (l.guide) body(1, 0, '停车点', amber, 3)
      } else if (id === 'D-03') {
        const max = Math.max(50, b + 10 * a)
        body((t * t) / 2 / max, 0.2, '追车')
        body((b + a * t) / max, -0.2, '前车', amber)
      } else {
        const [v1, v2] = collision(1, a, 2, 0, b),
          min = Math.min(0, 6 + 7 * v1),
          max = Math.max(6, 6 + 7 * v1, 6 + 7 * v2)
        const norm = (x: number) => (x - min) / (max - min)
        body(norm(t <= 3 ? 2 * t : 6 + v1 * (t - 3)), 0, '球 1')
        body(
          norm(t <= 3 ? 6 : 6 + v2 * (t - 3)),
          0,
          '球 2',
          amber,
          8 * Math.sqrt(a),
        )
      }
    }
    const gpu = this.renderer
    if (gpu && !gpu.gl.isContextLost()) {
      const ratio = c.getTransform().a
      if (gpu.resolution !== ratio) gpu.resolution = ratio
      if (gpu.screen.width !== w || gpu.screen.height !== h) gpu.resize(w, h)
      const g = this.graphics
      g.clear()
      for (const path of paths) {
        g.lineStyle(1.5, parseInt(path.color.slice(1), 16))
        path.points.forEach(([x, y], i) =>
          i ? g.lineTo(x, y) : g.moveTo(x, y),
        )
      }
      g.lineStyle(0)
      for (const body of bodies)
        g.beginFill(parseInt(body.color.slice(1), 16))
          .drawCircle(...body.at, body.r)
          .endFill()
      gpu.render(this.root)
      c.drawImage(gpu.view as HTMLCanvasElement, 0, 0, w, h)
    } else {
      for (const p of paths) line(c, p.points, p.color, 1.5)
      for (const b of bodies) circle(c, ...b.at, b.r, b.color)
    }
    if (l.labels)
      for (const b of bodies)
        if (b.label)
          textAt(c, b.label, b.at[0] + b.r + 4, b.at[1] - 4, b.color, 12)
  }
}
