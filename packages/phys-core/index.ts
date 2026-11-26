export const gravity = 9.8
export const motion = (v: number, a: number, t: number) => ({
  x: v * t + (a * t * t) / 2,
  v: v + a * t,
})
export function brake(v: number, deceleration: number, t: number) {
  return motion(v, -deceleration, Math.min(t, v / deceleration))
}
export function collision(
  m1: number,
  m2: number,
  u1: number,
  u2: number,
  e: number,
) {
  const p = m1 * u1 + m2 * u2,
    relative = e * (u1 - u2)
  return [(p - m2 * relative) / (m1 + m2), (p + m1 * relative) / (m1 + m2)]
}
export const pendulumPeriod = (length: number) =>
  2 * Math.PI * Math.sqrt(length / gravity)
export const magneticForceY = (charge: number, vx: number, bz: number) =>
  -charge * vx * bz
export function orbit(e: number, meanAnomaly: number, a = 1) {
  let E = meanAnomaly
  for (let i = 0; i < 12; i++)
    E -= (E - e * Math.sin(E) - meanAnomaly) / (1 - e * Math.cos(E))
  return [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)]
}
export function refraction(n1: number, n2: number, i: number) {
  const s = (n1 * Math.sin((i * Math.PI) / 180)) / n2
  return Math.abs(s) > 1 ? null : (Math.asin(s) * 180) / Math.PI
}
export const lens = (f: number, u: number) =>
  u === f ? Infinity : (f * u) / (u - f)
