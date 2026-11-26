import * as THREE from 'three'
import { clamp, dot, geoToVec3, rad, type Vec3 } from '../geo-core'
import type { Layers } from './earthInfo'

const sources = import.meta.glob<string>(
  '../../content/atlas/tiles/*.{jpg,png}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
)

const columns = 16,
  rows = 8,
  size = 1024
const padded = size + 2
const sectors = Array.from({ length: columns * rows }, (_, id) => {
  const row = Math.floor(id / columns),
    col = id % columns
  const lat = 90 - ((row + 0.5) * 180) / rows
  const lon = ((col + 0.5) * 360) / columns - 180
  const halfLat = 90 / rows,
    halfLon = 180 / columns
  // Upper bound on the chord from the sector centre to any surface point.
  const radius =
    (halfLat + halfLon * Math.cos(Math.max(0, Math.abs(lat) - halfLat) * rad)) *
    rad
  return { row, col, direction: geoToVec3(lat, lon), radius }
})

export function canvas(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el
}

export async function loadImage(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

export async function pixels(url: string) {
  const image = await loadImage(url)
  const ctx = canvas(image.width, image.height).getContext('2d')!
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, image.width, image.height)
}

// The overview wraps in longitude. Each detail tile has a one-pixel gutter.
export function paintMap(
  map: HTMLCanvasElement,
  relief: HTMLImageElement,
  ids: ImageData,
  l: Layers,
  wrap: boolean,
) {
  const ctx = map.getContext('2d', { willReadFrequently: true })!
  const { width, height } = map
  if (l.labels) ctx.drawImage(relief, 0, 0, width, height)
  const scale = ids.width / width,
    src = ids.data
  for (let top = 0; top < height; top += 128) {
    const band = Math.min(128, height - top)
    const strip = l.labels
      ? ctx.getImageData(0, top, width, band)
      : ctx.createImageData(width, band)
    const dst = strip.data
    for (let y = 0; y < band; y++) {
      const row = Math.floor((top + y + 0.5) * scale) * ids.width * 4
      const north =
        Math.max(0, Math.floor((top + y - 0.5) * scale)) * ids.width * 4
      let west = row + (wrap ? 4 * Math.floor((width - 0.5) * scale) : 0)
      for (let x = 0; x < width; x++) {
        const dx = 4 * Math.floor((x + 0.5) * scale),
          k = row + dx
        const boundary =
          l.grid && (src[k] !== src[west] || src[k] !== src[north + dx])
        west = k
        const i = 4 * (y * width + x)
        if (l.guide && (src[k + 1] || src[k + 2])) {
          dst[i] = 64
          dst[i + 1] = 180
          dst[i + 2] = 225
        } else if (boundary) {
          dst[i] = 80
          dst[i + 1] = 65
          dst[i + 2] = 54
        } else if (l.labels) continue
        else if (src[k]) {
          dst[i] = 164
          dst[i + 1] = 184
          dst[i + 2] = 140
        } else {
          dst[i] = 46
          dst[i + 1] = 99
          dst[i + 2] = 127
        }
        dst[i + 3] = 255
      }
    }
    ctx.putImageData(strip, 0, top)
  }
}

type Tile = {
  map: HTMLCanvasElement
  material?: THREE.MeshBasicMaterial
  colors?: Uint32Array
}
type Frame = {
  front: Vec3
  right: Vec3
  up: Vec3
  r: number
  width: number
  height: number
}

// Regroup the existing sphere triangles without changing their vertices or pick geometry.
function groupSphere(surface: THREE.SphereGeometry) {
  const { widthSegments, heightSegments } = surface.parameters
  if (widthSegments % columns || heightSegments % rows)
    throw Error('球面与地图分块不对齐')
  const index = surface.getIndex()!
  const ordered = new Uint32Array(index.count)
  let offset = 0
  for (const [id, { row, col }] of sectors.entries()) {
    const start = offset
    for (
      let j = (row * heightSegments) / rows;
      j < ((row + 1) * heightSegments) / rows;
      j++
    ) {
      const rowStart =
        j === 0 ? 0 : 3 * widthSegments + (j - 1) * 6 * widthSegments
      const stride = j === 0 || j === heightSegments - 1 ? 3 : 6
      const count = (stride * widthSegments) / columns
      const from = rowStart + col * count
      ordered.set(index.array.subarray(from, from + count), offset)
      offset += count
    }
    surface.addGroup(start, offset - start, id)
  }
  surface.setIndex(new THREE.BufferAttribute(ordered, 1))
}

export class AtlasTiles {
  readonly materials: THREE.MeshBasicMaterial[]
  private tiles = new Map<number, Tile>()
  private wanted = new Set<number>()
  private loading = new Set<number>()
  private failed = new Set<number>()
  private layerKey = ''
  private generation = 0
  private redraw = 0
  private disposed = false

  constructor(
    surface: THREE.SphereGeometry,
    private overview: THREE.MeshBasicMaterial,
    private invalidate: () => void,
  ) {
    groupSphere(surface)
    this.materials = sectors.map(() => overview)
  }

  update(
    frame: Frame,
    zoom: number,
    layers: Layers,
    anisotropy: number,
    gpu: boolean,
  ) {
    const { front, right, up, r, width, height } = frame
    const key = [layers.grid, layers.guide, layers.labels, gpu].join('-')
    if (key !== this.layerKey) {
      this.generation++
      this.clear()
      this.layerKey = key
    }
    const wanted = new Set<number>()
    if (zoom >= 4) {
      // Land is displaced radially outwards, so a point already beyond the
      // viewport on the unit sphere cannot enter it through displacement.
      const halfWidth = width / (2 * r),
        halfHeight = (0.51 * height) / r
      sectors.forEach(({ direction, radius }, id) => {
        if (
          dot(direction, front) >= -radius &&
          Math.abs(dot(direction, right)) <= halfWidth + radius &&
          Math.abs(dot(direction, up)) <= halfHeight + radius
        )
          wanted.add(id)
      })
    }
    this.wanted = wanted
    for (const id of this.tiles.keys()) if (!wanted.has(id)) this.release(id)
    for (const id of this.failed) if (!wanted.has(id)) this.failed.delete(id)
    for (const id of wanted) {
      if (this.loading.size >= 3) break
      if (this.tiles.has(id) || this.loading.has(id) || this.failed.has(id))
        continue
      this.load(id, layers, anisotropy, gpu)
    }
    if (!wanted.size) return 'overview'
    if (this.failed.size) return 'fallback'
    return this.tiles.size === wanted.size ? '16k' : 'loading'
  }

  private async load(
    id: number,
    layers: Layers,
    anisotropy: number,
    gpu: boolean,
  ) {
    this.loading.add(id)
    const generation = this.generation
    const { row, col } = sectors[id]
    const prefix = '../../content/atlas/tiles/' + row + '-' + col
    try {
      const [relief, ids] = await Promise.all([
        loadImage(sources[prefix + '.jpg']),
        pixels(sources[prefix + '.png']),
      ])
      if (
        this.disposed ||
        generation !== this.generation ||
        !this.wanted.has(id)
      )
        return
      const map = canvas(padded, padded)
      paintMap(map, relief, ids, layers, false)
      const tile: Tile = { map }
      if (gpu) {
        const texture = new THREE.CanvasTexture(map)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = anisotropy
        texture.repeat.set((columns * size) / padded, (rows * size) / padded)
        texture.offset.set(
          (1 - col * size) / padded,
          (1 - (rows - 1 - row) * size) / padded,
        )
        tile.material = new THREE.MeshBasicMaterial({ map: texture })
        this.materials[id] = tile.material
      } else {
        const ctx = map.getContext('2d')!
        tile.colors = new Uint32Array(
          ctx.getImageData(0, 0, padded, padded).data.buffer,
        )
        map.width = map.height = 1
      }
      this.tiles.set(id, tile)
    } catch {
      if (
        !this.disposed &&
        generation === this.generation &&
        this.wanted.has(id)
      )
        this.failed.add(id)
    } finally {
      this.loading.delete(id)
      if (!this.disposed && !this.redraw)
        this.redraw = requestAnimationFrame(() => {
          this.redraw = 0
          this.invalidate()
        })
    }
  }

  sample(u: number, v: number) {
    const px = Math.min(columns * size - 1, Math.floor(u * columns * size))
    const py = clamp(Math.floor(v * rows * size), 0, rows * size - 1)
    const tile = this.tiles.get(
      Math.floor(py / size) * columns + Math.floor(px / size),
    )
    return tile?.colors?.[((py % size) + 1) * padded + (px % size) + 1]
  }

  private release(id: number) {
    const tile = this.tiles.get(id)!
    this.materials[id] = this.overview
    tile.material?.map?.dispose()
    tile.material?.dispose()
    tile.map.width = tile.map.height = 1
    this.tiles.delete(id)
  }

  private clear() {
    for (const id of this.tiles.keys()) this.release(id)
    this.failed.clear()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.redraw)
    this.clear()
  }
}
