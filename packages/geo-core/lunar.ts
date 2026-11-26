import { clamp, dot, mod, rad, type Vec3 } from './index.ts'

export const yearDays = 365.256
export const siderealMonth = 27.32166
export const synodicMonth = 1 / (1 / siderealMonth - 1 / yearDays)
export function moonDirection(angle: number, tilt: number): Vec3 {
  return [
    -Math.cos(angle),
    Math.sin(angle) * Math.sin(tilt * rad),
    Math.sin(angle) * Math.cos(tilt * rad),
  ]
}
// Epoch is a model equinox and an ascending-node new moon, not a civil date.
export function lunarSystem(days: number, inclination = 5.145) {
  const earthAngle = (2 * Math.PI * days) / yearDays
  const moonAngle = (2 * Math.PI * days) / siderealMonth
  const earth: Vec3 = [Math.cos(earthAngle), 0, -Math.sin(earthAngle)]
  const moon = moonDirection(moonAngle, inclination)
  const elongation = Math.acos(clamp(-dot(earth, moon), -1, 1)) / rad
  const illuminated = (1 + dot(earth, moon)) / 2
  const age = mod(days, synodicMonth)
  const fraction = age / synodicMonth
  const quarter = Math.round(fraction * 4)
  const nearQuarter = Math.abs(age - (quarter * synodicMonth) / 4) <= 0.5
  const phase = nearQuarter
    ? ['朔月', '上弦月', '望月', '下弦月'][quarter % 4]
    : ['娥眉月', '盈凸月', '亏凸月', '残月'][Math.floor(fraction * 4)]
  return {
    earth,
    moon,
    earthAngle,
    moonAngle,
    elongation,
    illuminated,
    age,
    phase,
    declination: Math.asin(-earth[2] * Math.sin(23.44 * rad)) / rad,
    alignment:
      elongation < 1.5
        ? '近朔且接近交点（日食条件）'
        : elongation > 179
          ? '近望且接近交点（月食条件）'
          : '未达到近共线条件',
    waxing: fraction < 0.5,
  }
}
