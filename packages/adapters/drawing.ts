export type Ctx = CanvasRenderingContext2D
export const mint = '#77e4c0',
  amber = '#efc075',
  blue = '#7ebbe5',
  muted = '#9ab4b9'
export type XY = [number, number]
export function line(
  c: Ctx,
  pts: XY[],
  color: string,
  width = 1,
  dash: number[] = [],
) {
  if (!pts.length) return
  c.beginPath()
  c.strokeStyle = color
  c.lineWidth = width
  c.setLineDash(dash)
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.stroke()
  c.setLineDash([])
}
export function circle(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  c.beginPath()
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = 1
    c.stroke()
  }
}
export function textAt(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  color = muted,
  size = 12,
  align: CanvasTextAlign = 'left',
) {
  c.font = size + 'px "Inter","PingFang SC","Microsoft YaHei",sans-serif'
  c.fillStyle = color
  c.textAlign = align
  c.fillText(s, x, y)
  c.textAlign = 'left'
}
export function arrow(c: Ctx, a: XY, b: XY, color: string, width = 1.4) {
  line(c, [a, b], color, width)
  const dir = Math.atan2(b[1] - a[1], b[0] - a[0])
  line(
    c,
    [
      [b[0] - 7 * Math.cos(dir - 0.4), b[1] - 7 * Math.sin(dir - 0.4)],
      b,
      [b[0] - 7 * Math.cos(dir + 0.4), b[1] - 7 * Math.sin(dir + 0.4)],
    ],
    color,
    width,
  )
}
export function backdrop(c: Ctx, w: number, h: number, stars = false) {
  const g = c.createRadialGradient(
    w * 0.52,
    h * 0.43,
    8,
    w * 0.48,
    h * 0.5,
    w * 0.71,
  )
  g.addColorStop(0, stars ? '#1b3641' : '#1e343b')
  g.addColorStop(0.65, '#142630')
  g.addColorStop(1, '#101d27')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  if (stars)
    for (let i = 1; i <= Math.floor((w * h) / 1200); i++) {
      const n = Math.sin(i * 78.233) * 43758.5453,
        m = Math.sin(i * 12.9898) * 33141.59
      circle(
        c,
        (n - Math.floor(n)) * w,
        (m - Math.floor(m)) * h,
        i % 11 === 0 ? 1 : 0.55,
        'rgba(202,227,229,' + (0.15 + (i % 6) * 0.07) + ')',
      )
    }
}
