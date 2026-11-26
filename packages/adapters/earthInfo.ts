import {
  subsolarPoint,
  distance,
  solarAltitude,
  solarAzimuth,
  dayLength,
  localTime,
  zoneTime,
  type Vec3,
} from '../geo-core'
import type { Scene, Params } from '../schema'
export type Layers = { grid: boolean; guide: boolean; labels: boolean }
export type Camera = { yaw: number; pitch: number; zoom: number }
export type Readout = [string, string][]
export const homeCamera = (): Camera => ({ yaw: 0, pitch: 0, zoom: 1 })
export function coordinates(s: Scene, p: Params, t: number) {
  const seasonal = s.clock.unit === '日',
    day = seasonal ? t : p.day,
    utc = seasonal ? p.utc : t
  return { day, utc, sun: subsolarPoint(utc, day, p.tilt) }
}
export const deg = (n: number) => Math.abs(n).toFixed(1) + '°'
export const latLon = (lat: number, lon: number) =>
  deg(lat) + (lat < 0 ? 'S' : 'N') + ' · ' + deg(lon) + (lon < 0 ? 'W' : 'E')
export function hour(h: number) {
  const min = ((Math.round(h * 60) % 1440) + 1440) % 1440
  return (
    String(Math.floor(min / 60)).padStart(2, '0') +
    ':' +
    String(min % 60).padStart(2, '0')
  )
}
function timeText(v: { day: number; hour: number }) {
  return hour(v.hour) + (v.day === 0 ? '' : v.day === 1 ? ' 次日' : ' 前日')
}
export function geoMetrics(
  s: Scene,
  p: Params,
  t: number,
  picks: Vec3[],
): Readout {
  const { day, utc, sun } = coordinates(s, p, t)
  switch (s.id) {
    case 'A-01':
      return [
        ['观测坐标', latLon(p.lat, p.lon)],
        [
          '两点距离',
          picks.length === 2
            ? distance(picks[0], picks[1]).toFixed(0) + ' km'
            : '点选两处地表',
        ],
      ]
    case 'A-03':
    case 'A-04':
      return [
        ['地方时', timeText(localTime(p.lon, utc))],
        ['理论区时', timeText(zoneTime(p.lon, utc))],
      ]
    case 'A-07':
      return [
        ['当地昼长', dayLength(p.lat, day, p.tilt).toFixed(2) + ' h'],
        ['当地夜长', (24 - dayLength(p.lat, day, p.tilt)).toFixed(2) + ' h'],
      ]
    case 'A-08':
      return [
        ['正午太阳高度', (90 - Math.abs(p.lat - sun.lat)).toFixed(2) + '°'],
        ['直射纬度', deg(sun.lat) + (sun.lat < 0 ? 'S' : 'N')],
      ]
    case 'A-09': {
      const az = solarAzimuth(p.lat, p.lon, utc, day, p.tilt),
        duration = dayLength(p.lat, day, p.tilt)
      return [
        ['太阳方位角', az === null ? '方位不定' : az.toFixed(1) + '°'],
        [
          '日出 / 日落（地方时）',
          duration === 24
            ? '极昼'
            : duration === 0
              ? '极夜'
              : hour(12 - duration / 2) + ' / ' + hour(12 + duration / 2),
        ],
        [
          '太阳高度',
          solarAltitude(p.lat, p.lon, utc, day, p.tilt).toFixed(2) + '°',
        ],
        ['地方时', timeText(localTime(p.lon, utc))],
      ]
    }
    default:
      return [
        ['直射点纬度', deg(sun.lat) + (sun.lat < 0 ? ' S' : ' N')],
        ['直射点经度', deg(sun.lon) + (sun.lon < 0 ? ' W' : ' E')],
      ]
  }
}
