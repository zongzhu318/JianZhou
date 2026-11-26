export type Timeline = {
  min: number
  max: number
  step: number
  speed: number
  unit: string
  markers: [number, string][]
}
export function seek(c: Timeline, t: number) {
  const value = c.min + Math.round((t - c.min) / c.step) * c.step
  return Math.min(c.max, Math.max(c.min, Number(value.toFixed(6))))
}
export function advance(
  c: Timeline,
  start: number,
  elapsed: number,
  rate: number,
) {
  return seek(c, start + elapsed * c.speed * rate)
}
