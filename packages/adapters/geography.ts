import {
  backdrop,
  line,
  circle,
  textAt,
  arrow,
  mint,
  amber,
  blue,
  muted,
  type Ctx,
  type XY,
} from './drawing'
import type { Scene } from '../schema'
import type { Layers, Readout } from './earthInfo'
export function geography(
  c: Ctx,
  w: number,
  h: number,
  s: Scene,
  t: number,
  l: Layers,
  transparent = false,
): Readout {
  if (!transparent) backdrop(c, w, h, true)
  const idx = Math.min(2, Math.round(t)),
    steps = s.stages!,
    n = Number(s.id.slice(2))
  const scale = Math.min((w - 48) / 560, (h - 110) / 230),
    cx = w / 2,
    cy = h * 0.49
  c.save()
  c.translate(cx, cy)
  c.scale(scale, scale)
  const seg = (pts: XY[], cl = mint, wd = 2) => line(c, pts, cl, wd)
  const ar = (a: XY, b: XY, color = amber) => arrow(c, a, b, color, 2)
  const label = (txt: string, x: number, y: number, cl = muted) => {
    if (l.labels) textAt(c, txt, x, y, cl, 13, 'center')
  }
  const polygon = (pts: XY[], color: string) => {
    seg([...pts, pts[0]], color)
    c.fillStyle = color + '3b'
    c.fill()
  }
  const hill: XY[] = [
    [-245, 60],
    [-200, 45],
    [-140, 28],
    [-65, -75],
    [-43, -59],
    [-23, -69],
    [54, 18],
    [112, 40],
    [220, 47],
    [245, 60],
  ]
  const ground = () => polygon([...hill, [245, 89], [-245, 89]], '#79ab94')
  const water = (height: number) => {
    polygon(
      [
        [-245, height],
        [245, height],
        [245, 90],
        [-245, 90],
      ],
      blue,
    )
  }
  const cloud = (x: number, y: number) => {
    for (let i = 0; i < 5; i++)
      circle(c, x + i * 9, y - Math.sin((i * Math.PI) / 4) * 7, 11, '#92b9c4')
  }
  const ring = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
  ) => {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    c.strokeStyle = color
    c.lineWidth = 1.6
    c.stroke()
  }
  if (l.grid)
    for (let i = -5; i <= 5; i++)
      seg(
        [
          [i * 48, -90],
          [i * 48, 90],
        ],
        '#293f49',
        0.6,
      )
  switch (n) {
    case 10:
    case 18:
    case 32: {
      for (let i = 1; i <= 4; i++)
        ring(0, 0, i * 40, i * 19, i === idx + 1 ? mint : '#577c88')
      label('低压', 0, 5, mint)
      if (l.guide)
        for (let i = 0; i < 7; i++) {
          const angle = (i * 2 * Math.PI) / 7 + idx * 0.25
          const start: XY = [146 * Math.cos(angle), 72 * Math.sin(angle)],
            end: XY =
              n === 10 && idx === 0
                ? [start[0] * 0.55, start[1] * 0.55]
                : [112 * Math.cos(angle - 0.55), 55 * Math.sin(angle - 0.55)]
          ar(start, end)
        }
      label(n === 32 ? '眼墙环绕中心' : '北半球 · 俯视', 0, 108)
      break
    }
    case 11: {
      ground()
      const level = [50, 20, -30][idx]
      seg(
        [
          [-210, level],
          [185, level],
        ],
        amber,
      )
      label('等高面', 178, level - 10, amber)
      label('剖面线 A—B', 0, 110)
      break
    }
    case 12:
    case 13:
    case 14:
    case 20: {
      ground()
      cloud(50, -68)
      circle(c, -183, -69, 19, amber)
      if (n === 12) {
        ar([-160, -59], [-115, 21])
        ar([-90, 19], [-105, -53], mint)
        ar([43, -52], [34, 9], blue)
      }
      if (n === 13) {
        seg(
          [
            [-200, 0],
            [180, 0],
          ],
          amber,
          3,
        )
        seg(
          [
            [-200, -30],
            [180, -30],
          ],
          blue,
          3,
        )
        label('逆温层：上暖下冷', 50, -8, amber)
      }
      if (n === 14) {
        ar([-170, 25], [-170, -39], amber)
        ar([-150, -46], [143, -46])
        ar([157, -37], [157, 28], blue)
        ar([142, 35], [-133, 35], mint)
      }
      if (n === 20) {
        water(71)
        ar([180, 50], [173, -40], blue)
        ar([140, -60], [70, -64], mint)
        for (let i = 0; i < 4; i++)
          ar([48 + i * 10, -45], [30 + i * 10, -17], blue)
        ar([1, 1], [96, 45], mint)
      }
      break
    }
    case 15:
    case 16:
    case 19: {
      const shift = [0, -20, 20][idx]
      for (let i = -2; i <= 2; i++) {
        const y = i * 31
        seg(
          [
            [-205, y],
            [205, y],
          ],
          '#466976',
        )
        label(String(-i * 15) + '°', -228, y + 4)
      }
      for (let i = -2; i <= 2; i++) {
        const y = i * 30 + shift
        ar([-150, y], [125, y + (i % 2 ? 16 : -16)], i % 2 ? blue : amber)
      }
      label(n === 19 ? '东亚季风区 · 雨带示意' : '纬向风带示意', 0, 109)
      break
    }
    case 17: {
      polygon(
        [
          [-230, 58],
          [-230, -63],
          [152, 58],
        ],
        blue,
      )
      seg(
        [
          [-230, 58],
          [230, 58],
        ],
        mint,
      )
      ar([101, 32], [-23, -19], amber)
      cloud(-30, -36)
      label('冷气团', -150, 30, blue)
      label('暖气团', 140, 4, amber)
      break
    }
    case 21:
    case 24: {
      const pts: XY[] = Array.from({ length: 71 }, (_, i) =>
        n === 21
          ? [-125 + 250 / (1 + Math.exp((i - 25) / 6)), -65 + i * 1.8]
          : [
              -180 + i * 5,
              53 - 95 * Math.exp(-((i - [42, 22, 48][idx]) ** 2) / 100),
            ],
      )
      seg(
        [
          [-195, -75],
          [-195, 65],
          [195, 65],
        ],
        muted,
      )
      seg(pts, mint, 3)
      label(n === 21 ? '相对温度 →' : '一月 → 十二月', 0, 95)
      label(n === 21 ? '深度向下' : '径流量', -115, -63)
      break
    }
    case 22:
    case 23: {
      water(40)
      for (let i = 0; i < 4; i++)
        seg(
          Array.from(
            { length: 80 },
            (_, j) =>
              [-220 + j * 5.5, -40 + i * 21 + 8 * Math.sin(j / 8 + idx)] as XY,
          ),
          i % 2 ? blue : mint,
        )
      ar([-170, -60], [-55, -60], amber)
      ar([155, 50], [45, 50], blue)
      label(n === 23 ? '副热带环流 · 示意' : '海面起伏 · 示意', 0, 111)
      break
    }
    case 25: {
      const pts: XY[] = Array.from({ length: 120 }, (_, i) => [
        -210 + i * 3.5,
        45 * Math.sin(i / 16),
      ])
      seg(pts, '#33748b', 35)
      seg(pts, blue, 1)
      label('凹岸侵蚀', -116, 85, amber)
      label('凸岸堆积', -112, 10, mint)
      break
    }
    case 26:
    case 27:
    case 28:
    case 31: {
      ground()
      if (n === 26) {
        for (let i = 0; i < 3; i++)
          ring(-65 + i * 38, 42 + (i % 2) * 12, 24, 12, blue)
        ar([-67, -47], [-65, 22], blue)
      }
      if (n === 27) {
        polygon(
          [
            [-200, 52],
            [61, -49],
            [103, 52],
          ],
          amber,
        )
        ar([-185, -25], [-83, -25])
        label('迎风缓坡', -62, 48)
        label('背风陡坡', 150, 40)
      }
      if (n === 28) {
        seg(
          Array.from(
            { length: 91 },
            (_, i) => [-130 + i * 3, 39 - 80 * ((i - 45) / 45) ** 4] as XY,
          ),
          blue,
          6,
        )
        label('U 形谷剖面', 0, 80)
      }
      if (n === 31) {
        for (let i = 0; i < 3; i++) {
          seg(
            [
              [-95 + i * 13, -17 - i * 18],
              [14 - i * 15, -17 - i * 18],
            ],
            i === idx ? amber : mint,
            3,
          )
        }
      }
      break
    }
    case 29:
    case 30: {
      if (n === 29) {
        polygon(
          [
            [-230, -5],
            [-10, -5],
            [106, 65],
            [92, 79],
            [-30, 19],
            [-230, 19],
          ],
          blue,
        )
        polygon(
          [
            [-9, -13],
            [225, -13],
            [225, 13],
            [40, 13],
          ],
          mint,
        )
        ar([-154, -45], [-57, -45])
        ar([154, -45], [57, -45])
      } else {
        const pts: XY[] = [
          [-140, 42],
          [0, -60],
          [140, 42],
        ]
        pts.forEach((p, i) => {
          circle(c, ...p, 23, i === idx ? '#40776c' : '#294850', mint)
          label(['岩浆岩', '沉积岩', '变质岩'][i], p[0], p[1] + 4, '#e7f4ea')
        })
        ar([-106, 17], [-39, -37])
        ar([39, -37], [106, 17])
        label('物质可经多种路径转化', 0, 89)
      }
      break
    }
    case 33: {
      seg(
        [
          [-210, 0],
          [210, 0],
        ],
        muted,
      )
      seg(
        Array.from(
          { length: 150 },
          (_, i) => [-210 + i * 2.8, -38 * Math.sin(i * 0.13 + idx)] as XY,
        ),
        blue,
      )
      for (let i = 0; i < 32; i++) {
        const x = -210 + i * 13 + 5 * Math.sin(i * 0.65 + idx)
        seg(
          [
            [x, 47],
            [x, 65],
          ],
          amber,
        )
      }
      label('横向振动与纵向疏密', 0, 103)
      break
    }
    case 34: {
      const pts: XY[] = [
        [-165, -25],
        [0, 45],
        [165, -29],
      ]
      seg(pts, blue)
      for (let i = 0; i < 3; i++) {
        circle(c, ...pts[i], 22, i === idx ? '#346f62' : '#25434c', mint)
        label(['RS', 'GIS', 'GNSS'][i], pts[i][0], pts[i][1] + 4, mint)
      }
      break
    }
  }
  c.restore()
  textAt(c, steps[idx][0], w / 2, h - 42, mint, 15, 'center')
  return [
    ['当前环节', steps[idx][0]],
    ['进度', idx + 1 + ' / 3'],
  ]
}
