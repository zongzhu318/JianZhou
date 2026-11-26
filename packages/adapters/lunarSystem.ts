import { lunarSystem, moonDirection } from '../geo-core/lunar'
import { clamp, geoToVec3, dot, rad, type Vec3 } from '../geo-core'
import { backdrop, circle, line, textAt, type Ctx, type XY } from './drawing'
import type { Camera, Layers, Readout } from './earthInfo'
import { earthMap } from './terrain'

let geography: ImageData | undefined
function globe(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  day: number,
  light: Vec3,
  right: Vec3,
  up: Vec3,
  front: Vec3,
  earth: boolean,
) {
  if (earth && !geography) {
    const map = earthMap()
    geography = map.getContext('2d')!.getImageData(0, 0, map.width, map.height)
  }
  const side = Math.max(8, Math.ceil(2 * r * c.getTransform().a))
  const n = Math.min(140, side)
  const cv = document.createElement('canvas')
  cv.width = cv.height = n
  const ctx = cv.getContext('2d')!,
    im = ctx.createImageData(n, n)
  const tilt = 23.44 * rad,
    spin = (day * 2 * Math.PI) / 0.99727
  const cs = Math.cos(spin),
    ss = Math.sin(spin)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (2 * (i + 0.5)) / n - 1,
        v = 1 - (2 * (j + 0.5)) / n,
        q = 1 - u * u - v * v
      if (q <= 0) continue
      const z = Math.sqrt(q)
      const world = front.map(
        (a, k) => a * z + right[k] * u + up[k] * v,
      ) as Vec3
      const brightness = 0.16 + 0.84 * Math.sqrt(Math.max(0, dot(light, world)))
      let rgb = [226, 227, 218]
      if (earth && geography) {
        const b = world[2] * Math.cos(tilt) - world[1] * Math.sin(tilt)
        const lat = Math.asin(
          clamp(world[1] * Math.cos(tilt) + world[2] * Math.sin(tilt), -1, 1),
        )
        const lon = Math.atan2(world[0] * cs - b * ss, world[0] * ss + b * cs)
        const k =
          4 *
          (clamp(
            Math.floor((0.5 - lat / Math.PI) * geography.height),
            0,
            geography.height - 1,
          ) *
            geography.width +
            clamp(
              Math.floor((0.5 + lon / (2 * Math.PI)) * geography.width),
              0,
              geography.width - 1,
            ))
        rgb = [geography.data[k], geography.data[k + 1], geography.data[k + 2]]
      }
      const off = 4 * (j * n + i)
      for (let k = 0; k < 3; k++) im.data[off + k] = rgb[k] * brightness
      im.data[off + 3] = 255
    }
  ctx.putImageData(im, 0, 0)
  c.drawImage(cv, x - r, y - r, 2 * r, 2 * r)
}

export function drawLunarSystem(
  c: Ctx,
  w: number,
  h: number,
  t: number,
  tilt: number,
  cam: Camera,
  l: Layers,
  transparent: boolean,
): Readout {
  const state = lunarSystem(t, tilt)
  if (!transparent) backdrop(c, w, h, true)
  const lon = cam.yaw,
    lat = clamp(cam.pitch + 37, -85, 85),
    front = geoToVec3(lat, lon)
  const right = geoToVec3(0, lon + 90),
    up = geoToVec3(90 - lat, lon + 180)
  const scale = Math.min(w * 0.335, h * 0.54) * cam.zoom,
    cx = w * 0.49,
    cy = h * 0.52
  const project = (v: Vec3): XY => [
    cx + scale * dot(v, right),
    cy - scale * dot(v, up),
  ]
  const earth = state.earth,
    moonAt = (a: number): Vec3 =>
      moonDirection(a, tilt).map((v, i) => earth[i] + 0.29 * v) as Vec3
  const moon = moonAt(state.moonAngle)
  const orbit = (fn: (a: number) => Vec3, color: string) =>
    line(
      c,
      Array.from({ length: 181 }, (_, i) => project(fn((i * Math.PI) / 90))),
      color,
      1.2,
    )
  if (l.grid) {
    orbit((a) => [Math.cos(a), 0, -Math.sin(a)], '#739aa0')
    orbit(moonAt, '#7a94a3')
  }
  const E = project(earth),
    M = project(moon)
  if (l.guide) {
    line(c, [[cx, cy], E], '#ac9162', 1, [5, 5])
    line(c, [E, M], '#a5aeba', 1, [3, 4])
  }
  const sun = earth.map((v) => -v) as Vec3
  const er = Math.max(7, Math.min(17, scale * 0.085)),
    mr = Math.max(4, er * 0.45),
    sr = er * 1.5
  const bodies = [
    {
      depth: 0,
      draw: () => {
        const grad = c.createRadialGradient(
          cx - sr * 0.2,
          cy - sr * 0.2,
          0,
          cx,
          cy,
          sr,
        )
        grad.addColorStop(0, '#fff4ab')
        grad.addColorStop(0.7, '#f6c161')
        grad.addColorStop(1, '#e18e38')
        c.beginPath()
        c.arc(cx, cy, sr, 0, 2 * Math.PI)
        c.fillStyle = grad
        c.fill()
      },
    },
    {
      depth: dot(earth, front),
      draw: () => globe(c, ...E, er, t, sun, right, up, front, true),
    },
    {
      depth: dot(moon, front),
      draw: () => globe(c, ...M, mr, t, sun, right, up, front, false),
    },
  ]
  bodies.sort((a, b) => a.depth - b.depth).forEach((b) => b.draw())
  if (l.labels) {
    textAt(c, '太阳', cx, cy + sr + 16, '#f6ce82', 12, 'center')
    const earthSide = E[0] >= M[0] ? 1 : -1
    function label(
      point: XY,
      radius: number,
      side: number,
      title: string,
      color: string,
    ) {
      const [x, y] = point
      const end: XY = [x + side * (radius + 12), y - radius - 8]
      line(c, [[x + side * radius, y - 2], end], color, 0.8)
      textAt(
        c,
        title,
        end[0] + 3 * side,
        end[1],
        color,
        12,
        side > 0 ? 'left' : 'right',
      )
    }
    label(E, er, earthSide, '地球', '#a6dfce')
    label(M, mr, -earthSide, '月球', '#ece9d9')
  }
  // Inset uses the Earth observer's phase angle, with a fixed northern-hemisphere orientation.
  const x = w - 54,
    y = h - 96,
    r = 22,
    cosine = 2 * state.illuminated - 1
  circle(c, x, y, r + 2, '#30434c')
  globe(
    c,
    x,
    y,
    r,
    t,
    [
      Math.sqrt(Math.max(0, 1 - cosine * cosine)) * (state.waxing ? 1 : -1),
      0,
      cosine,
    ],
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    false,
  )
  textAt(c, '地球所见 · ' + state.phase, x, y + 39, '#d9e9e5', 10, 'center')
  return [
    ['月相', state.phase],
    ['月龄', state.age.toFixed(2) + ' 日'],
    ['可见月面亮区占比', (100 * state.illuminated).toFixed(1) + '%'],
    ['日月角距', state.elongation.toFixed(1) + '°'],
    ['太阳直射纬度', state.declination.toFixed(1) + '°'],
    ['日月食几何', state.alignment],
  ]
}
