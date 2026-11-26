import {
  dayLength,
  solarAltitude,
  localTime,
  zoneTime,
  solarDeclination,
} from '../geo-core'
import { orbit } from '../phys-core'
import {
  curve,
  figure,
  parametric,
  green,
  blue,
  gold,
  fmt,
} from '../math-core/figures'
import {
  coordinates,
  geoMetrics,
  type Layers,
  type Camera,
  type Readout,
} from './earthInfo'
import { plot } from './plot'
import type { Ctx } from './drawing'
import type { Scene, Params } from '../schema'
export const detailLabel = (id: string) =>
  ({
    'A-01': '球面距离',
    'A-02': '太阳高度曲线',
    'A-03': '理论时区',
    'A-04': '跨日对照',
    'A-05': '公转轨道',
    'A-06': '直射点轨迹',
    'A-07': '昼长曲线',
    'A-08': '正午高度',
    'A-09': '太阳高度曲线',
  })[id] ?? '对照图'
export function earthDetail(
  c: Ctx,
  w: number,
  h: number,
  s: Scene,
  p: Params,
  t: number,
  l: Layers,
  cam: Camera,
  alpha: boolean,
): Readout {
  const { day, utc } = coordinates(s, p, t),
    f = figure()
  const add = (
    name: string,
    fn: (n: number) => number,
    lo: number,
    hi: number,
    color = green,
  ) => f.traces.push(...curve(name, fn, lo, hi, color))
  switch (s.id) {
    case 'A-01': {
      f.x = '球心角 / °'
      f.y = '大圆距离 / km'
      add('弧长 Rθ，R = 6371 km', (n) => (6371 * n * Math.PI) / 180, 0, 180)
      const a = Math.abs(p.lon)
      f.marks.push({
        p: [a, (6371 * a * Math.PI) / 180],
        label: '赤道上经度差 ' + fmt(a) + '°',
      })
      break
    }
    case 'A-03':
    case 'A-04': {
      f.x = '经度 / °（东经为正）'
      f.y = '相对当日 0 时 / h'
      add('地方时', (lon) => utc + lon / 15, -180, 180)
      for (let z = -12; z <= 12; z++) {
        const lo = Math.max(-180, (z - 0.5) * 15),
          hi = Math.min(180, (z + 0.5) * 15)
        f.traces.push({
          name: z === -12 ? '理论区时' : '',
          color: gold,
          points: [
            [lo, utc + z],
            [hi, utc + z],
          ],
        })
      }
      const zone = zoneTime(p.lon, utc),
        local = localTime(p.lon, utc)
      f.marks.push(
        { p: [p.lon, zone.day * 24 + zone.hour], label: '区时' },
        {
          p: [p.lon, local.day * 24 + local.hour],
          label: '地方时',
          color: blue,
        },
      )
      break
    }
    case 'A-05': {
      f.equal = true
      f.x = '黄道面 x / AU'
      f.y = '黄道面 y / AU'
      const e = p.e ?? 0.0167
      const pos = (d: number) =>
        orbit(e, ((d - 3) * Math.PI * 2) / 365) as [number, number]
      f.traces.push(parametric('以太阳为焦点的轨道', pos, 1, 366))
      f.marks.push(
        { p: [0, 0], label: '太阳', color: gold },
        { p: pos(day), label: '地球' },
      )
      for (const [date, label] of s.clock.markers)
        f.marks.push({ p: pos(date), label, color: blue })
      break
    }
    case 'A-06':
    case 'A-07':
    case 'A-08': {
      const fn = (d: number) =>
        s.id === 'A-06'
          ? solarDeclination(d, p.tilt)
          : s.id === 'A-07'
            ? dayLength(p.lat, d, p.tilt)
            : 90 - Math.abs(p.lat - solarDeclination(d, p.tilt))
      f.x = '年内日期 / 日'
      f.y =
        s.id === 'A-06'
          ? '直射纬度 / °'
          : s.id === 'A-07'
            ? '白昼时长 / h'
            : '正午太阳高度 / °'
      add(f.y, fn, 1, 365)
      f.marks.push({ p: [day, fn(day)], label: '当前日期' })
      break
    }
    default: {
      f.x = '世界时 UTC / h'
      f.y = '太阳高度 / °'
      const fn = (h: number) => solarAltitude(p.lat, p.lon, h, day, p.tilt)
      add('观测点一日太阳高度', fn, 0, 24)
      add('地平线', () => 0, 0, 24, gold)
      f.marks.push({ p: [utc, fn(utc)], label: '当前时刻' })
      break
    }
  }
  plot(c, w, h, f, l, cam, alpha)
  return geoMetrics(s, p, t, [])
}
