import { sampleCurve, type Point } from './index.ts'
export type Trace = {
  points: Point[]
  name: string
  color?: string
  mode?: 'line' | 'dots' | 'fill' | 'dash'
}
export type Mark = { p: Point; label: string; color?: string }
export type Figure = {
  traces: Trace[]
  marks: Mark[]
  readings: [string, string][]
  x: string
  y: string
  equal?: boolean
  bounds?: [number, number, number, number]
}
export const gold = '#efbd78',
  green = '#7ae0bb',
  blue = '#85bde7'
export const fmt = (n: number) =>
  Number.isFinite(n) ? Number(n.toFixed(3)).toString() : '∞'
export function curve(
  name: string,
  fn: (x: number) => number,
  lo: number,
  hi: number,
  color = green,
  poles: number[] = [],
): Trace[] {
  return sampleCurve(fn, lo, hi, 360, poles).map((points, i) => ({
    name: i ? '' : name,
    points,
    color,
  }))
}
export function parametric(
  name: string,
  fn: (t: number) => Point,
  lo: number,
  hi: number,
  color = green,
): Trace {
  return {
    name,
    color,
    points: Array.from({ length: 241 }, (_, i) =>
      fn(lo + ((hi - lo) * i) / 240),
    ),
  }
}
export function figure(x = 'x', y = 'y'): Figure {
  return { x, y, traces: [], marks: [], readings: [] }
}
export function mathFigure(
  id: string,
  a: number,
  b: number,
  t: number,
  mode = 0,
): Figure {
  const f = figure(),
    u = t / 10,
    phi = u * 2 * Math.PI
  f.equal = true
  f.bounds = [-5, 5, -3.8, 3.8]
  const trace = (
    s: string,
    fn: (x: number) => number,
    color = green,
    lo = -5,
    hi = 5,
    poles: number[] = [],
  ) => f.traces.push(...curve(s, fn, lo, hi, color, poles))
  const read = (k: string, v: string | number) =>
    f.readings.push([k, typeof v === 'string' ? v : fmt(v)])
  const mark = (x: number, y: number, label = 'P') =>
    f.marks.push({ p: [x, y], label })
  const path = (name: string, points: Point[], color = green) =>
    f.traces.push({ name, points, color })
  const ellipse = (rx: number, ry: number, cx = 0) =>
    f.traces.push(
      parametric(
        '轨迹',
        (q) => [cx + rx * Math.cos(q), ry * Math.sin(q)],
        0,
        Math.PI * 2,
      ),
    )
  const x = 8 * u - 4
  switch (id) {
    case 'C-01':
      trace('y = kx + b', (x) => a * x + b)
      mark(x, a * x + b)
      read('斜率', a)
      read('截距', b)
      break
    case 'C-02':
      trace('y = a(x − h)²', (x) => a * (x - b) ** 2)
      mark(b, 0, '顶点')
      mark(x, a * (x - b) ** 2)
      read('对称轴', 'x = ' + fmt(b))
      read('开口', a === 0 ? '退化为水平线' : a > 0 ? '向上' : '向下')
      break
    case 'C-03':
      trace('y = k / x', (x) => a / x, green, -5, 5, [0])
      read('比例系数', a)
      read('定义域', 'x ≠ 0')
      if (Math.abs(x) > 0.01) mark(x, a / x)
      break
    case 'C-04':
      if (mode === 1) a = 1 / a
      trace('指数', (x) => a ** x)
      trace('对数', (x) => Math.log(x) / Math.log(a), gold, 0.001, 5)
      trace('y = x', (x) => x, blue)
      mark(x, a ** x)
      read('底数', a)
      read('对称轴', 'y = x')
      break
    case 'C-05':
      trace('y = xⁿ', (x) => x ** a, green, -5, 5, a < 0 ? [0] : [])
      mark(x, x ** a)
      read('指数', a)
      read('奇偶性', a % 2 === 0 ? '偶函数' : '奇函数')
      break
    case 'C-06': {
      const trig = [Math.sin, Math.cos, Math.tan][mode] ?? Math.sin,
        fn = (v: number) => a * trig(b * v)
      const poles =
        mode === 2
          ? Array.from(
              { length: 31 },
              (_, i) => (Math.PI / 2 + (i - 15) * Math.PI) / b,
            )
          : []
      trace(
        ['A sin(ωx)', 'A cos(ωx)', 'A tan(ωx)'][mode],
        fn,
        green,
        -5,
        5,
        poles,
      )
      if (poles.every((v) => Math.abs(v - x) > 1e-8)) mark(x, fn(x))
      read('周期', (mode === 2 ? Math.PI : 2 * Math.PI) / b)
      read(mode === 2 ? '纵向系数' : '振幅', a)
      break
    }
    case 'C-07':
      trace('原函数', Math.sin, blue)
      trace('变换后', (x) => b * Math.sin(x - a))
      mark(x, b * Math.sin(x - a))
      read('水平平移', a)
      read('纵向倍数', b)
      break
    case 'C-08': {
      let lo = 0,
        hi = 3
      for (let i = 0; i < b; i++) {
        const m = (lo + hi) / 2
        if (m * m < a) lo = m
        else hi = m
      }
      trace('x² − a', (x) => x * x - a)
      mark(lo, 0, 'L')
      mark(hi, 0, 'R')
      mark(lo + (hi - lo) * u, 0, '区间内动点')
      read('左端点', lo)
      read('右端点', hi)
      break
    }
    case 'C-09':
      trace('y = x³', (x) => x ** 3)
      trace('切线', (x) => 3 * a * a * (x - a) + a ** 3, gold)
      mark(a, a ** 3, '切点')
      read('切线斜率', 3 * a * a)
      read('切点纵坐标', a ** 3)
      break
    case 'C-10':
      trace('原函数', (x) => x ** 3 + a * x)
      trace('导函数', (x) => 3 * x * x + a, gold)
      mark(x, x ** 3 + a * x)
      mark(x, 3 * x * x + a, '导数')
      read('当前 x', x)
      read('当前导数', 3 * x * x + a)
      break
    case 'C-11': {
      const dx = b / a
      let sum = 0
      for (let i = 0; i < a; i++) {
        const x = i * dx,
          y = x * x - 1
        sum += y * dx
        f.traces.push({
          name: i ? '' : '左端点矩形',
          points: [
            [x, 0],
            [x, y],
            [x + dx, y],
            [x + dx, 0],
          ],
          mode: 'fill',
          color: blue,
        })
      }
      trace('x² − 1', (x) => x * x - 1)
      read('黎曼和', sum)
      read('定积分', b ** 3 / 3 - b)
      break
    }
    case 'C-12': {
      const q = (a * Math.PI) / 180,
        dx = Math.cos(q),
        dy = Math.sin(q)
      path('直线', [
        [-10 * dx, b - 10 * dy],
        [10 * dx, b + 10 * dy],
      ])
      mark(0, b, '已知点')
      read('斜率', a === 90 ? '不存在' : fmt(Math.tan(q)))
      read('倾斜角', a + '°')
      break
    }
    case 'C-13':
      ellipse(a, a, b)
      mark(b, 0, '圆心')
      mark(b + a * Math.cos(phi), a * Math.sin(phi))
      read('半径', a)
      read('面积', Math.PI * a * a)
      break
    case 'C-14': {
      const ry = a * b,
        c = Math.sqrt(a * a - ry * ry)
      ellipse(a, ry)
      mark(-c, 0, 'F₁')
      mark(c, 0, 'F₂')
      mark(a * Math.cos(phi), ry * Math.sin(phi))
      read('焦距', 2 * c)
      read('距离之和', 2 * a)
      break
    }
    case 'C-15':
      for (const sign of [-1, 1]) {
        f.traces.push(
          parametric(
            sign === 1 ? '双曲线' : '',
            (u) => [sign * a * Math.cosh(u), b * Math.sinh(u)],
            -3,
            3,
          ),
        )
        trace('渐近线', (x) => (sign * b * x) / a, blue)
      }
      mark(a * Math.cosh(3 * u - 1.5), b * Math.sinh(3 * u - 1.5))
      read('焦距', 2 * Math.hypot(a, b))
      read('离心率', Math.hypot(a, b) / a)
      break
    case 'C-16':
      f.traces.push(
        parametric('y² = 2px', (y) => [(y * y) / (2 * a), y], -5, 5),
      )
      path(
        '准线',
        [
          [-a / 2, -5],
          [-a / 2, 5],
        ],
        gold,
      )
      mark(a / 2, 0, 'F')
      mark((x * x) / (2 * a), x)
      read('焦点横坐标', a / 2)
      read('准线', 'x = ' + fmt(-a / 2))
      break
    case 'C-17':
      ellipse(a, a)
      trace('截线', () => b, gold)
      if (Math.abs(b) <= a) {
        const q = Math.sqrt(a * a - b * b)
        mark(-q, b, 'A')
        mark(q, b, 'B')
        read('弦长', 2 * q)
      } else read('交点', '无')
      read('圆心距', Math.abs(b))
      break
    case 'C-18':
      ellipse(a, a)
      mark(0, 0, 'O')
      path(
        '连线',
        [
          [0, 0],
          [a * Math.cos(phi), a * Math.sin(phi)],
        ],
        gold,
      )
      mark(a * Math.cos(phi), a * Math.sin(phi))
      read('距离 OP', a)
      read('转角', fmt(u * 360) + '°')
      break
    case 'C-19': {
      const verts: Point[] = [
          [0, 0],
          [4, 0],
          [0, 3],
        ],
        best = 4 * a >= 3 * b ? verts[1] : verts[2],
        z = u * Math.max(4 * a, 3 * b)
      f.traces.push({
        name: '可行域',
        mode: 'fill',
        points: [...verts, verts[0]],
      })
      trace('目标等值线', (x) => (z - a * x) / b, gold)
      mark(...best, '最优点')
      read('最大值', Math.max(4 * a, 3 * b))
      read('当前等值线', z)
      break
    }
    case 'C-20': {
      f.equal = false
      f.bounds = undefined
      f.x = '项数 n'
      f.y = '数列值'
      const pts = Array.from(
        { length: 12 },
        (_, i) => [i + 1, mode === 1 ? a * b ** i : a + i * b] as Point,
      )
      f.traces.push({ name: 'aₙ', mode: 'dots', points: pts })
      const n = Math.round(11 * u)
      mark(...pts[n], '第 ' + (n + 1) + ' 项')
      read('当前项', pts[n][1])
      read(mode === 1 ? '公比' : '公差', b)
      break
    }
    case 'C-21': {
      const r = a / 2
      ellipse(r, r)
      path(
        '样本空间',
        [
          [-r, -r],
          [r, -r],
          [r, r],
          [-r, r],
          [-r, -r],
        ],
        gold,
      )
      const n = 1 + Math.floor(u * 199),
        pts = Array.from(
          { length: n },
          (_, i) =>
            [
              (2 * ((i * 0.618034) % 1) - 1) * r,
              (2 * ((i * 0.414214) % 1) - 1) * r,
            ] as Point,
        )
      f.traces.push({
        points: pts,
        name: '均匀示例点',
        mode: 'dots',
        color: blue,
      })
      read('理论概率', 'π / 4')
      read(
        '样本频率',
        pts.filter(([x, y]) => x * x + y * y <= r * r).length / n,
      )
      break
    }
    case 'C-22': {
      const q = (a * Math.PI) / 180
      path(
        '向量 u',
        [
          [0, 0],
          [2, 0],
        ],
        gold,
      )
      path('向量 v', [
        [0, 0],
        [b * Math.cos(q), b * Math.sin(q)],
      ])
      mark(b * Math.cos(q), b * Math.sin(q), 'v')
      read('数量积', 2 * b * Math.cos(q))
      read('标量投影', b * Math.cos(q))
      break
    }
  }
  return f
}
