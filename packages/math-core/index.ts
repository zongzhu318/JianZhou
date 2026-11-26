export type Point = [number, number]
export type Point3 = [number, number, number]
// The clipping plane x+y+z=h intersects the twelve edges of the unit cube.
export function cubeSection(h: number): Point3[] {
  const points: Point3[] = []
  for (let axis = 0; axis < 3; axis++)
    for (const u of [0, 1])
      for (const v of [0, 1]) {
        const w = h - u - v
        if (w < 0 || w > 1) continue
        const p: Point3 = [0, 0, 0]
        p[axis] = w
        p[(axis + 1) % 3] = u
        p[(axis + 2) % 3] = v
        if (!points.some((q) => q.every((x, i) => Math.abs(p[i] - x) < 1e-9)))
          points.push(p)
      }
  const angle = ([x, y, z]: Point3) =>
    Math.atan2((x + y - 2 * z) / Math.sqrt(6), (x - y) / Math.sqrt(2))
  return points.sort((a, b) => angle(a) - angle(b))
}
export function sampleCurve(
  fn: (x: number) => number,
  min: number,
  max: number,
  count: number,
  poles: number[] = [],
): Point[][] {
  const segments: Point[][] = []
  let part: Point[] = []
  for (let i = 0; i <= count; i++) {
    const x = min + ((max - min) * i) / count,
      y = fn(x),
      prev = part.at(-1)
    if (
      !Number.isFinite(y) ||
      poles.some((p) => p === x || (prev && prev[0] < p && p < x))
    ) {
      if (part.length) segments.push(part)
      part = []
    }
    if (Number.isFinite(y) && !poles.some((p) => Math.abs(p - x) < 1e-10))
      part.push([x, y])
  }
  if (part.length) segments.push(part)
  return segments
}
