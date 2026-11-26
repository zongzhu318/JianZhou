import land from 'world-atlas/land-50m.json'
type Topology = {
  transform: { scale: number[]; translate: number[] }
  arcs: number[][][]
  objects: { land: { geometries: { type: string; arcs: number[][][] }[] } }
}
let cached: HTMLCanvasElement | undefined
export function earthMap() {
  if (cached) return cached
  const topo = land as Topology,
    w = 2048,
    h = 1024,
    cvs = document.createElement('canvas')
  cvs.width = w
  cvs.height = h
  const c = cvs.getContext('2d')!,
    { scale, translate } = topo.transform
  const arcs = topo.arcs.map((arc) => {
    let x = 0,
      y = 0
    return arc.map(([dx, dy]) => {
      x += dx
      y += dy
      return [
        ((x * scale[0] + translate[0] + 180) * w) / 360,
        ((90 - y * scale[1] - translate[1]) * h) / 180,
      ]
    })
  })
  c.fillStyle = '#316e83'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#96c7a8'
  c.strokeStyle = '#b0d3bc'
  c.lineWidth = 0.65
  for (const geo of topo.objects.land.geometries) {
    for (const polygon of geo.arcs) {
      c.beginPath()
      for (const ring of polygon) {
        let started = false
        for (const index of ring) {
          const path = arcs[index < 0 ? ~index : index]
          for (let j = 0; j < path.length; j++) {
            const [x, y] = path[index < 0 ? path.length - 1 - j : j]
            if (started) c.lineTo(x, y)
            else c.moveTo(x, y)
            started = true
          }
        }
        c.closePath()
      }
      c.fill('evenodd')
      c.stroke()
    }
  }
  // Deterministic relief-like tint. Coastlines are the public-domain Natural Earth dataset.
  const im = c.getImageData(0, 0, w, h)
  for (let i = 0; i < im.data.length; i += 4) {
    const x = (i / 4) % w,
      y = Math.floor(i / 4 / w)
    const grain =
      Math.sin(x * 0.77 + y * 0.97) * Math.sin(y * 0.23 - x * 0.6) * 2.5 +
      Math.cos(x * 0.024 + Math.sin(y * 0.032) * 4) * 2 +
      Math.sin(y * 0.042 + Math.cos(x * 0.037) * 3) * 2
    for (let k = 0; k < 3; k++) im.data[i + k] += grain
  }
  c.putImageData(im, 0, 0)
  cached = cvs
  return cvs
}
