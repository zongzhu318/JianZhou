export const rad = Math.PI / 180
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x))
export const mod = (x: number, n: number) => ((x % n) + n) % n
export type Vec3 = [number, number, number]
export function geoToVec3(lat: number, lon: number, r = 1): Vec3 {
  const c = Math.cos(lat * rad)
  return [
    r * c * Math.sin(lon * rad),
    r * Math.sin(lat * rad),
    r * c * Math.cos(lon * rad),
  ]
}
export function vec3ToGeo([x, y, z]: Vec3) {
  return {
    lat: Math.atan2(y, Math.hypot(x, z)) / rad,
    lon: Math.atan2(x, z) / rad,
  }
}
export const dot = (a: Vec3, b: Vec3) => a.reduce((s, v, i) => s + v * b[i], 0)
export const solarDeclination = (day: number, tilt = 23.44) =>
  tilt * Math.sin((2 * Math.PI * (day - 81)) / 365)
export const subsolarPoint = (utc: number, day: number, tilt = 23.44) => ({
  lat: solarDeclination(day, tilt),
  lon: mod(180 - 15 * (utc - 12), 360) - 180,
})
export function solarAltitude(
  lat: number,
  lon: number,
  utc: number,
  day: number,
  tilt = 23.44,
) {
  const sun = subsolarPoint(utc, day, tilt)
  return (
    Math.asin(
      clamp(dot(geoToVec3(lat, lon), geoToVec3(sun.lat, sun.lon)), -1, 1),
    ) / rad
  )
}
export function dayLength(lat: number, day: number, tilt = 23.44) {
  const d = solarDeclination(day, tilt)
  if (Math.abs(d) < 1e-9) return 12
  return (
    (2 * Math.acos(clamp(-Math.tan(lat * rad) * Math.tan(d * rad), -1, 1))) /
    (15 * rad)
  )
}
export function terminatorCircle(
  dec: number,
  lon: number,
  count = 180,
): Vec3[] {
  const east = geoToVec3(0, lon + 90),
    north = geoToVec3(90 - Math.abs(dec), lon + (dec > 0 ? 180 : 0))
  return Array.from(
    { length: count + 1 },
    (_, i) =>
      east.map(
        (x, j) =>
          x * Math.cos((2 * Math.PI * i) / count) +
          north[j] * Math.sin((2 * Math.PI * i) / count),
      ) as Vec3,
  )
}
function timeAt(hours: number) {
  return { hour: mod(hours, 24), day: Math.floor(hours / 24) }
}
export const localTime = (lon: number, utc: number) => timeAt(utc + lon / 15)
export const zoneTime = (lon: number, utc: number) =>
  timeAt(utc + Math.sign(lon) * Math.floor(Math.abs(lon) / 15 + 0.5))
export const distance = (a: Vec3, b: Vec3) =>
  6371 * Math.acos(clamp(dot(a, b), -1, 1))
// Azimuth is clockwise from true north. Ideal horizon, with no refraction or solar disc radius.
export function solarAzimuth(
  lat: number,
  lon: number,
  utc: number,
  day: number,
  tilt = 23.44,
) {
  const sun = subsolarPoint(utc, day, tilt),
    direction = geoToVec3(sun.lat, sun.lon)
  const east = geoToVec3(0, lon + 90),
    north = geoToVec3(90 - lat, lon + 180)
  const e = dot(direction, east),
    n = dot(direction, north)
  return Math.hypot(e, n) < 1e-10 || Math.abs(lat) === 90
    ? null
    : mod(Math.atan2(e, n) / rad, 360)
}
