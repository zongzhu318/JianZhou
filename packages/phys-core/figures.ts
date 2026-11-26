import {
  curve,
  figure,
  fmt,
  gold,
  green,
  blue,
  parametric,
  type Figure,
} from '../math-core/figures.ts'
import type { Point } from '../math-core/index.ts'
import { slideSimulation } from './simulation.ts'
import {
  motion,
  brake,
  gravity as g,
  collision,
  pendulumPeriod,
  magneticForceY,
  orbit,
  refraction,
  lens,
} from './index.ts'
export function physicsFigure(
  id: string,
  a: number,
  b: number,
  t: number,
  mode = 0,
): Figure {
  const f = figure('时间 t / s', ''),
    tau = 2 * Math.PI,
    ang = Math.PI / 180
  const read = (k: string, n: number | string, unit = '') =>
    f.readings.push([
      k,
      (typeof n === 'number' ? fmt(n) : n) + (unit ? ' ' + unit : ''),
    ])
  const mark = (x: number, y: number, label = '', color = gold) =>
    f.marks.push({ p: [x, y], label, color })
  const trace = (
    name: string,
    fn: (x: number) => number,
    lo = 0,
    hi = 10,
    color = green,
  ) => f.traces.push(...curve(name, fn, lo, hi, color))
  const path = (name: string, points: Point[], color = green) =>
    f.traces.push({ name, points, color })
  const pointOn = (name: string, fn: (x: number) => number, color = green) => {
    trace(name, fn, 0, 10, color)
    mark(t, fn(t), '', color)
  }
  const phase = (xLabel: string, yLabel: string, equal = false) => {
    f.x = xLabel
    f.y = yLabel
    f.equal = equal
  }
  const orbitPath = (name: string, fn: (q: number) => Point, color = green) =>
    f.traces.push(parametric(name, fn, 0, tau, color))
  const vec = (
    name: string,
    x: number,
    y: number,
    color = green,
    origin: Point = [0, 0],
  ) => {
    path(name, [origin, [origin[0] + x, origin[1] + y]], color)
    mark(origin[0] + x, origin[1] + y, name, color)
  }
  switch (id) {
    case 'D-01': {
      phase('位置 x / m', '频闪位置')
      const pts: Point[] = Array.from({ length: 21 }, (_, i) => [
        motion(a, b, i / 50).x,
        0,
      ])
      f.traces.push({ name: '50 Hz 频闪', points: pts, mode: 'dots' })
      const i = Math.round(t * 2)
      mark(...pts[i], '第 ' + i + ' 帧')
      read('实际时刻', i / 50, 's')
      read('相邻时间', 0.02, 's')
      break
    }
    case 'D-02':
      f.y = '位移 / m · 速度 / (m/s)'
      pointOn('位移 x', (q) => motion(a, b, q).x)
      pointOn('速度 v', (q) => motion(a, b, q).v, gold)
      read('位移', motion(a, b, t).x, 'm')
      read('速度', motion(a, b, t).v, 'm/s')
      break
    case 'D-03':
      f.y = '位置 / m'
      pointOn('追车 · a = 1 m/s²', (q) => (q * q) / 2)
      pointOn('前车', (q) => b + a * q, gold)
      read('相遇时刻', a + Math.sqrt(a * a + 2 * b), 's')
      read('前车领先', b + a * t - (t * t) / 2, 'm')
      break
    case 'D-04':
      f.y = '位移 / m'
      pointOn('制动位移', (q) => brake(a, b, q).x)
      read('当前速度', brake(a, b, t).v, 'm/s')
      read('停车距离', (a * a) / (2 * b), 'm')
      break
    case 'D-05': {
      phase('水平分量 / N', '竖直分量 / N', true)
      const x = b * Math.cos(a * ang),
        y = b * Math.sin(a * ang)
      vec('F₁', 3, 0, blue)
      vec('F₂', x, y, gold)
      vec('合力', 3 + x, y)
      path(
        '辅助线',
        [
          [3, 0],
          [3 + x, y],
          [x, y],
        ],
        '#77898d',
      )
      read('合力大小', Math.hypot(3 + x, y), 'N')
      read('水平分量', 3 + x, 'N')
      break
    }
    case 'D-06': {
      phase('水平分量 / N', '竖直分量 / N', true)
      const T = b / 2 / Math.cos(a * ang),
        x = T * Math.sin(a * ang)
      vec('重力', 0, -b, gold)
      vec('左绳', -x, b / 2, blue, [0, -b])
      vec('右绳', x, b / 2, green, [-x, -b / 2])
      read('单绳张力', T, 'N')
      read('合力', 0, 'N')
      break
    }
    case 'D-07': {
      phase('推力 / N', '摩擦力大小 / N')
      const fn = (x: number) => (x <= a ? x : a * b)
      trace('静摩擦', (x) => x, 0, a)
      trace('滑动摩擦', () => a * b, a, 10, gold)
      mark(t, fn(t))
      read('当前推力', t, 'N')
      read('摩擦力', fn(t), 'N')
      break
    }
    case 'D-08':
      f.y = '速度 / (m/s)'
      pointOn('两块共同速度 · 右块 1 kg', (q) => (b * q) / (a + 1))
      read('加速度', b / (a + 1), 'm/s²')
      read('绳张力', (a * b) / (a + 1), 'N')
      break
    case 'D-09':
      phase('加速度 / (m/s²)', '支持力 / N')
      trace('N = m(g + a)', (q) => b * (g + q), -g, 5)
      mark(a, b * (g + a))
      read('支持力', b * (g + a), 'N')
      read('状态', a > 0 ? '超重' : a < 0 ? '失重' : '正常')
      break
    case 'D-10': {
      f.y = mode === 1 ? '位移 / m' : '速度 / (m/s)'
      const v = (q: number) => Math.min(a / 2, b * g * q)
      if (mode === 1) {
        const samples = slideSimulation(a, b, 10)
        for (const [key, name, color] of [
          ['block', '滑块', green],
          ['board', '木板', gold],
        ] as const) {
          f.traces.push({
            name,
            color,
            points: samples.map((v) => [v.t, v[key]]),
          })
          const q = samples[Math.min(samples.length - 1, Math.round(t * 30))]
          mark(q.t, q[key], '', color)
        }
        read('仿真步长', '1/30 s')
      } else {
        pointOn('滑块 · 1 kg', v)
        pointOn('长木板 · 1 kg', (q) => a - v(q), gold)
      }
      read('共速时刻（解析）', a / (2 * b * g), 's')
      read('最终速度', a / 2, 'm/s')
      break
    }
    case 'D-11': {
      phase('水平位置 / m', '竖直位置 / m（向上为正）')
      const end = 2,
        q = (t / 10) * end
      trace('水平抛出 · 自由下落', (x) => (-b * (x / a) ** 2) / 2, 0, a * end)
      mark(a * q, (-b * q * q) / 2, '小球')
      read('实际时刻', q, 's')
      read('竖直速度', -b * q, 'm/s')
      break
    }
    case 'D-12': {
      phase('水平位置 / m', '高度 / m', true)
      const vx = a * Math.cos(b * ang),
        vy = a * Math.sin(b * ang),
        end = (2 * vy) / g,
        q = (end * t) / 10
      trace(
        '忽略空气阻力',
        (x) => (vy * x) / vx - (g * (x / vx) ** 2) / 2,
        0,
        end * vx,
      )
      mark(q * vx, vy * q - (g * q * q) / 2, '小球')
      read('飞行时间', end, 's')
      read('射程', end * vx, 'm')
      break
    }
    case 'D-13': {
      phase('x / m', 'y / m', true)
      const p = (q: number): Point => [a * Math.cos(q), a * Math.sin(q)]
      orbitPath('圆轨迹', p)
      const pos = p((b * t) / a)
      mark(...pos, '小球')
      path('半径', [[0, 0], pos], gold)
      read('周期', (tau * a) / b, 's')
      read('向心加速度', (b * b) / a, 'm/s²')
      break
    }
    case 'D-14':
      phase('顶点速率 / (m/s)', '所需向心力 / N')
      trace('m = 1 kg', (q) => (q * q) / a, 0, 10)
      trace('重力', () => g, 0, 10, gold)
      mark(b, (b * b) / a)
      read('临界速率', Math.sqrt(g * a), 'm/s')
      read('绳状态', (b * b) / a < g ? '松弛，圆轨迹失效' : '可保持张紧')
      break
    case 'D-15':
    case 'D-16': {
      phase('轨道平面 x', '轨道平面 y', true)
      const e = id === 'D-15' ? a : (a - 1) / (a + 1),
        r = id === 'D-15' ? b : (1 + a) / 2
      const trajectory = (q: number) => orbit(e, q, r) as Point
      orbitPath('椭圆轨道', trajectory)
      mark(0, 0, '中心天体', gold)
      if (id === 'D-16') {
        for (const radius of [1, a])
          orbitPath(
            radius === 1 ? '内轨' : '外轨',
            (q) => [radius * Math.cos(q), radius * Math.sin(q)],
            blue,
          )
      }
      mark(
        ...trajectory((t / 10) * (id === 'D-16' ? Math.PI : tau)),
        '运行位置',
      )
      read('离心率', e)
      read('半长轴', r, id === 'D-15' ? 'AU' : '')
      break
    }
    case 'D-17':
      f.y = '能量 / J'
      pointOn('合力功 = 动能变化', (q) => (a * a * q * q) / (2 * b))
      read('合力做功', (a * a * t * t) / (2 * b), 'J')
      read('末速度', (a * t) / b, 'm/s')
      break
    case 'D-18': {
      phase('实际下落时间 / s', '能量 / J')
      const end = Math.sqrt((2 * a) / g),
        q = (end * t) / 10
      trace('重力势能', (x) => b * g * (a - (g * x * x) / 2), 0, end)
      trace('动能', (x) => (b * g * g * x * x) / 2, 0, end, gold)
      mark(q, b * g * (a - (g * q * q) / 2))
      read('机械能', b * g * a, 'J')
      read('当前高度', a - (g * q * q) / 2, 'm')
      break
    }
    case 'D-19': {
      const spring = mode === 1,
        T = spring ? tau / Math.sqrt(a) : pendulumPeriod(a)
      f.y = spring ? '位移 / cm' : '偏角 / °'
      pointOn(
        spring ? '弹簧振子 · k (N/m)，m = 1 kg' : '小角度单摆 · L (m)',
        (q) => b * Math.cos((tau * q) / T),
      )
      read('周期', T, 's')
      read(
        spring ? '位移' : '偏角',
        b * Math.cos((tau * t) / T),
        spring ? 'cm' : '°',
      )
      break
    }
    case 'D-20':
    case 'D-21': {
      phase('水平位置 / m', '位移 / m')
      const combined = id === 'D-21',
        k = tau / (combined ? b : a),
        w = tau * (combined ? 0.5 : b),
        base = (x: number) => Math.sin(k * x - w * t)
      trace('波 1', base, 0, 10)
      if (combined) {
        const second = (x: number) => Math.sin(k * x - w * t + a * ang)
        trace('波 2', second, 0, 10, blue)
        trace('叠加波', (x) => base(x) + second(x), 0, 10, gold)
        read('合振幅', 2 * Math.abs(Math.cos((a * ang) / 2)), 'm')
      } else {
        mark(3, base(3), '质点')
        read('传播速度', a * b, 'm/s')
      }
      read('波长', combined ? b : a, 'm')
      break
    }
    case 'D-22':
    case 'D-23': {
      phase('屏上位置 / mm', '相对光强')
      const gap = id === 'D-22' ? (a / b) * 0.001 : (b / a) * 0.001
      const fn = (x: number) => {
        const k = (Math.PI * x) / gap
        return id === 'D-22'
          ? Math.cos(k) ** 2
          : Math.abs(k) < 1e-10
            ? 1
            : (Math.sin(k) / k) ** 2
      }
      trace('屏距 1 m · 强度分布', fn, -3 * gap, 3 * gap)
      mark((t / 10 - 0.5) * 6 * gap, fn((t / 10 - 0.5) * 6 * gap))
      read(
        id === 'D-22' ? '条纹间距' : '中央亮纹宽度',
        id === 'D-22' ? gap : 2 * gap,
        'mm',
      )
      break
    }
    case 'D-24': {
      phase('示意容器 x', '示意容器 y', true)
      const reflect = (v: number) => 1 - Math.abs((((v % 2) + 2) % 2) - 1)
      f.bounds = [0, 1, 0, 1]
      const speed = Math.sqrt(a / 300) * 0.18
      f.traces.push({
        name: '弹性壁面 · 平面投影',
        mode: 'dots',
        points: Array.from({ length: 65 }, (_, i) => [
          reflect(i * 0.618 + t * speed * Math.cos(i * 2.4)),
          reflect(i * 0.414 + t * speed * Math.sin(i * 2.4)),
        ]),
      })
      read('温度', a, 'K')
      read('速率比（300 K）', Math.sqrt(a / 300))
      break
    }
    case 'D-25':
      phase('温度 / K', '压强 / kPa')
      trace('p = nkT', (x) => b * 0.1380649 * x, 0, 600)
      mark(a, b * 0.1380649 * a)
      read('气体压强', b * 0.1380649 * a, 'kPa')
      read('平均动能', (1.5 * 1.380649 * a) / 100, '×10⁻²¹ J')
      break
    case 'D-26': {
      phase('体积 / L', '压强 / kPa')
      const v0 = 20,
        p0 = (b * 8.314 * a) / v0
      trace('等温', (v) => (b * 8.314 * a) / v, 10, 40)
      trace('等压', () => p0, 10, 40, gold)
      path(
        '等容',
        [
          [v0, p0 / 2],
          [v0, p0 * 2],
        ],
        blue,
      )
      mark(10 + 3 * t, (b * 8.314 * a) / (10 + 3 * t))
      read('等温过程温度', a, 'K')
      read('当前等温压强', (b * 8.314 * a) / (10 + 3 * t), 'kPa')
      break
    }
    case 'D-27': {
      phase('x / m', 'y / m', true)
      f.bounds = [-3, 3, -3, 3]
      if (a !== 0) {
        for (let i = 0; i < 12; i++) {
          const q = (i * tau) / 12,
            s = a > 0 ? 2.7 : 0.35
          path(
            i ? '' : '径向电场线',
            [
              [0.2 * Math.cos(q), 0.2 * Math.sin(q)],
              [2.7 * Math.cos(q), 2.7 * Math.sin(q)],
            ],
            green,
          )
          mark(s * Math.cos(q), s * Math.sin(q), a > 0 ? '外' : '内', green)
        }
        for (const r of [0.7, 1.4, 2.1])
          orbitPath('等势线', (q) => [r * Math.cos(q), r * Math.sin(q)], blue)
      }
      mark(0, 0, fmt(a) + ' μC')
      read('1 m 处电势', 8.99 * a, 'kV')
      break
    }
    case 'D-28':
      phase('外电阻 / Ω', '路端电压 / V')
      trace('电动势 6 V', (r) => (6 * r) / (r + b), 0, 12)
      mark(a, (6 * a) / (a + b))
      read('电流', 6 / (a + b), 'A')
      read('路端电压', (6 * a) / (a + b), 'V')
      break
    case 'D-29': {
      phase('电压 / V', '电流 / A')
      const fn = (u: number) => (2 * u) / (a + Math.sqrt(a * a + 4 * b * u))
      trace('非线性 U = R₀I + kI²', fn)
      trace('欧姆元件', (u) => u / a, 0, 10, gold)
      mark(t, fn(t))
      read('当前电流', fn(t), 'A')
      read('当前电压', t, 'V')
      break
    }
    case 'D-30':
      phase('夹角 / °', '安培力 / N')
      trace('I = 1 A，L = 1 m', (x) => b * Math.sin(x * ang), 0, 180)
      mark(a, b * Math.sin(a * ang))
      read('安培力', b * Math.sin(a * ang), 'N')
      read('夹角', a, '°')
      break
    case 'D-31': {
      phase('x / m', 'y / m', true)
      const p = (q: number): Point => [
        b * Math.sin(q),
        -a * b * (1 - Math.cos(q)),
      ]
      orbitPath('B 向外 · |q| = m = B = 1', p)
      mark(...p(t), '粒子')
      read('初始受力', magneticForceY(a, b, 1) > 0 ? '向上' : '向下')
      read('轨道半径', b, 'm')
      break
    }
    case 'D-32': {
      phase('x / m', 'y / m', true)
      const p = (q: number): Point => [
        (a / b) * (q - Math.sin(b * q) / b),
        (a / b ** 2) * (1 - Math.cos(b * q)),
      ]
      f.traces.push(parametric('E 向上，B 向外，q/m = 1', p, 0, 10))
      mark(...p(t), '粒子')
      read('漂移速度', a / b, 'm/s')
      read('回旋周期', tau / b, 's')
      break
    }
    case 'D-33':
      f.y = '磁通量 / Wb'
      pointOn('向外为正', (q) => a * q)
      read('感应电流', Math.abs(a / b), 'A')
      read('电流方向', a > 0 ? '顺时针' : a < 0 ? '逆时针' : '无感应电流')
      break
    case 'D-34':
    case 'D-35': {
      const n = id === 'D-34' ? a : b,
        w = id === 'D-34' ? b : a
      f.y = '磁通量 / Wb · 电动势 / V'
      pointOn('单匝磁通量', (x) => Math.cos(w * x), blue)
      pointOn('感应电动势', (x) => n * w * Math.sin(w * x))
      read('电动势峰值', n * w, 'V')
      read('当前电动势', n * w * Math.sin(w * t), 'V')
      break
    }
    case 'D-36':
      f.y = '瞬时电压 / V'
      pointOn('原线圈', (x) => 6 * Math.sin(x), blue)
      pointOn('副线圈', (x) => ((6 * b) / a) * Math.sin(x))
      read('副原电压比', b / a)
      read('副原电流比', a / b)
      break
    case 'D-37':
      f.y = '速度 / (m/s)'
      pointOn('m = L = 1，v₀ = 4 m/s', (x) => 4 * Math.exp((-a * a * x) / b))
      read('当前速度', 4 * Math.exp((-a * a * t) / b), 'm/s')
      read('动能', 8 * Math.exp((-2 * a * a * t) / b), 'J')
      break
    case 'D-38':
      phase('电流 / A', '内部磁场 / mT')
      trace('长直空气芯线圈', (i) => 4 * Math.PI * 1e-4 * a * i, -3, 3)
      mark(b, 4 * Math.PI * 1e-4 * a * b)
      read('轴向磁场', 4 * Math.PI * 1e-4 * a * b, 'mT')
      read('方向', b > 0 ? '沿正轴' : b < 0 ? '沿负轴' : '无电流')
      break
    case 'D-39': {
      f.y = '位置 / m'
      const [v1, v2] = collision(1, a, 2, 0, b)
      pointOn('小球 1 · 1 kg', (q) => (q <= 3 ? 2 * q : 6 + v1 * (q - 3)))
      pointOn('小球 2', (q) => (q <= 3 ? 6 : 6 + v2 * (q - 3)), gold)
      read('系统动量', 2, 'kg·m/s')
      read('碰后速度', fmt(v1) + ' / ' + fmt(v2), 'm/s')
      break
    }
    case 'D-40': {
      phase('频率 / 10¹⁴ Hz', '最大初动能 / eV')
      const h = 0.413567,
        cut = a / h
      trace('光电子', (q) => h * q - a, cut, 15)
      if (b >= cut) mark(b, h * b - a)
      read('截止频率', cut, '×10¹⁴ Hz')
      read('最大初动能', b >= cut ? fmt(h * b - a) + ' eV' : '未逸出')
      break
    }
    case 'D-41': {
      phase('能级示意', '能量 / eV')
      for (let n = 1; n <= 6; n++)
        path(
          'n = ' + n,
          [
            [0, -13.6 / n ** 2],
            [1, -13.6 / n ** 2],
          ],
          n === a || n === b ? green : blue,
        )
      vec(
        a === b ? '同一能级' : '跃迁',
        0,
        -13.6 / b ** 2 + 13.6 / a ** 2,
        gold,
        [0.5, -13.6 / a ** 2],
      )
      read('过程', a > b ? '发射光子' : a < b ? '吸收光子' : '无跃迁')
      read('能量差', 13.6 * Math.abs(1 / b ** 2 - 1 / a ** 2), 'eV')
      break
    }
    case 'D-42':
      f.y = '剩余核数期望值'
      pointOn('N = N₀·2⁻ᵗᐟᵀ', (q) => b * 2 ** (-q / a))
      read('剩余比例', 100 * 2 ** (-t / a), '%')
      read('剩余期望', b * 2 ** (-t / a))
      break
    case 'D-43': {
      phase('水平位置', '法线方向', true)
      const r = refraction(b, 1, a),
        sx = Math.sin(a * ang),
        cy = Math.cos(a * ang)
      path(
        '界面',
        [
          [-2, 0],
          [2, 0],
        ],
        blue,
      )
      path(
        '法线',
        [
          [0, -1.5],
          [0, 1.5],
        ],
        '#90a3a9',
      )
      path(
        '入射光',
        [
          [-sx, cy],
          [0, 0],
        ],
        gold,
      )
      path(
        '反射光',
        [
          [0, 0],
          [sx, cy],
        ],
        gold,
      )
      if (r !== null)
        path('折射光', [
          [0, 0],
          [Math.sin(r * ang), -Math.cos(r * ang)],
        ])
      read('折射角', r === null ? '全反射' : fmt(r) + '°')
      read('临界角', fmt(Math.asin(1 / b) / ang) + '°')
      break
    }
    case 'D-44': {
      phase('光轴位置 / cm', '高度 / cm')
      const v = lens(b, a)
      path(
        '透镜',
        [
          [0, -2],
          [0, 2],
        ],
        blue,
      )
      vec('物', 0, 1, green, [-a, 0])
      mark(-b, 0, 'F₁')
      mark(b, 0, 'F₂')
      path(
        '平行入射',
        [
          [-a, 1],
          [0, 1],
          [2 * b, -1],
        ],
        gold,
      )
      path(
        '经光心',
        [
          [-a, 1],
          [0, 0],
          [2 * b, (-2 * b) / a],
        ],
        green,
      )
      if (Number.isFinite(v)) {
        vec(v > 0 ? '实像' : '虚像', 0, -v / a, blue, [v, 0])
        if (v < 0)
          path(
            '反向延长',
            [
              [0, 1],
              [v, -v / a],
            ],
            '#889fa8',
          )
      }
      read('像距', v, 'cm')
      read('放大率', -v / a)
      break
    }
    default:
      throw Error('未知物理模型 ' + id)
  }
  return f
}
