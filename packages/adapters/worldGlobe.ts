import * as THREE from 'three'
import reliefUrl from '../../content/atlas/overview.jpg?inline'
import featureUrl from '../../content/atlas/features.png?inline'
import heightUrl from '../../content/atlas/elevation.png?inline'
import names from '../../content/atlas/names.json'
import { clamp, dot, geoToVec3, mod, vec3ToGeo, type Vec3 } from '../geo-core'
import { backdrop, circle, textAt, type Ctx } from './drawing'
import { latLon, type Camera, type Layers, type Readout } from './earthInfo'
import type { Params } from '../schema'

import { AtlasTiles, canvas, loadImage, paintMap, pixels } from './atlasTiles'

async function loadData() {
  const [relief, features, heights] = await Promise.all([
    loadImage(reliefUrl),
    pixels(featureUrl),
    pixels(heightUrl),
  ])
  const meters = new Int16Array(heights.width * heights.height)
  for (let i = 0; i < meters.length; i++)
    meters[i] = 256 * heights.data[i * 4] + heights.data[i * 4 + 1] - 12000
  return {
    relief,
    features,
    heights: { meters, width: heights.width, height: heights.height },
  }
}
type Data = Awaited<ReturnType<typeof loadData>>
let pending: Promise<Data> | undefined

function elevation(data: Data['heights'], lon: number, lat: number) {
  const u = (mod(lon + 180, 360) / 360) * (data.width - 1)
  const v = (clamp(90 - lat, 0, 180) / 180) * (data.height - 1)
  const i = Math.floor(u),
    j = Math.floor(v)
  const h = (x: number, y: number) => {
    return data.meters[y * data.width + x]
  }
  const j2 = Math.min(j + 1, data.height - 1)
  return (
    (1 - (v - j)) * ((1 - (u - i)) * h(i, j) + (u - i) * h(i + 1, j)) +
    (v - j) * ((1 - (u - i)) * h(i, j2) + (u - i) * h(i + 1, j2))
  )
}

function mapIndex(map: ImageData, lon: number, lat: number) {
  const x = Math.floor((mod(lon + 180, 360) / 360) * map.width)
  const y = clamp(
    Math.floor(((90 - lat) / 180) * map.height),
    0,
    map.height - 1,
  )
  return 4 * (y * map.width + x)
}

export class WorldGlobe {
  static async create(invalidate: () => void) {
    pending ??= loadData().catch((e) => {
      pending = undefined
      throw e
    })
    return new WorldGlobe(await pending, invalidate)
  }
  private surface = new THREE.SphereGeometry(1, 544, 272)
  private material = new THREE.MeshBasicMaterial()
  private tiles: AtlasTiles
  private mesh: THREE.Mesh<
    THREE.SphereGeometry,
    THREE.MeshBasicMaterial | THREE.MeshBasicMaterial[]
  >
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 12)
  private renderer: THREE.WebGLRenderer | null = null
  private map: HTMLCanvasElement
  private texture: THREE.CanvasTexture
  private softwareMap?: ImageData
  private lastLayers = ''
  private exaggeration = -1
  private raster = canvas(1, 1)
  private frame?: {
    x: number
    y: number
    r: number
    width: number
    height: number
    right: Vec3
    up: Vec3
    front: Vec3
    gpu: boolean
  }
  private original: Float32Array
  private heights: Float32Array

  private constructor(
    private data: Data,
    invalidate: () => void,
  ) {
    this.tiles = new AtlasTiles(this.surface, this.material, invalidate)
    this.mesh = new THREE.Mesh(this.surface, this.tiles.materials)
    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
      this.renderer.setClearColor(0, 0)
    } catch {
      /* The software globe uses the same geographic layers. */
    }
    const limit =
      this.renderer?.capabilities.maxTextureSize ?? data.features.width
    const width = Math.min(limit, data.relief.width)
    this.map = canvas(width, Math.round(width / 2))
    this.texture = new THREE.CanvasTexture(this.map)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.wrapS = THREE.RepeatWrapping
    if (this.renderer)
      this.texture.anisotropy = Math.min(
        8,
        this.renderer.capabilities.getMaxAnisotropy(),
      )
    this.material.map = this.texture
    this.surface.rotateY(-Math.PI / 2)
    const verts = this.surface.getAttribute('position')
    this.original = Float32Array.from(verts.array)
    this.heights = new Float32Array(verts.count)
    for (let i = 0; i < verts.count; i++) {
      const { lat, lon } = vec3ToGeo([
        verts.getX(i),
        verts.getY(i),
        verts.getZ(i),
      ])
      this.heights[i] = this.land(lon, lat)
        ? Math.max(0, elevation(data.heights, lon, lat))
        : 0
    }
    this.scene.add(this.mesh)
  }
  private land(lon: number, lat: number) {
    return this.data.features.data[mapIndex(this.data.features, lon, lat)]
  }
  private paint(l: Layers) {
    const key = [l.grid, l.guide, l.labels].join('-')
    if (key === this.lastLayers) return
    paintMap(this.map, this.data.relief, this.data.features, l, true)
    this.softwareMap = undefined
    this.texture.needsUpdate = true
    this.lastLayers = key
  }
  private displace(scale: number) {
    if (scale === this.exaggeration) return
    const pos = this.surface.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const r = 1 + (this.heights[i] * scale) / 6371000,
        k = i * 3
      pos.setXYZ(
        i,
        this.original[k] * r,
        this.original[k + 1] * r,
        this.original[k + 2] * r,
      )
    }
    pos.needsUpdate = true
    this.surface.computeBoundingSphere()
    this.exaggeration = scale
  }
  private spherePoint(x: number, y: number): Vec3 | null {
    const f = this.frame!
    const u = (x - f.x) / f.r,
      v = (f.y - y) / f.r,
      z2 = 1 - u * u - v * v
    if (z2 < 0) return null
    const z = Math.sqrt(z2)
    return f.front.map((n, i) => n * z + u * f.right[i] + v * f.up[i]) as Vec3
  }
  pick(x: number, y: number) {
    const f = this.frame
    if (!f) return null
    if (f.gpu) {
      const ray = new THREE.Raycaster()
      ray.setFromCamera(
        new THREE.Vector2((2 * x) / f.width - 1, 1 - (2 * y) / f.height),
        this.camera,
      )
      const hit = ray.intersectObject(this.mesh)[0]
      return hit ? vec3ToGeo(hit.point.toArray() as Vec3) : null
    }
    const n = this.spherePoint(x, y)
    return n ? vec3ToGeo(n) : null
  }
  private software(c: Ctx) {
    const f = this.frame!
    const left = Math.max(0, Math.floor(f.x - f.r)),
      top = Math.max(0, Math.floor(f.y - f.r))
    const width = Math.min(f.width, Math.ceil(f.x + f.r)) - left
    const height = Math.min(f.height, Math.ceil(f.y + f.r)) - top
    // Sample the visible viewport at display density even when the globe extends off screen.
    const density = Math.min(
      c.getTransform().a,
      Math.sqrt(1200000 / (width * height)),
    )
    const cv = this.raster
    const outWidth = Math.max(1, Math.round(width * density)),
      outHeight = Math.max(1, Math.round(height * density))
    if (cv.width !== outWidth) cv.width = outWidth
    if (cv.height !== outHeight) cv.height = outHeight
    const ctx = cv.getContext('2d')!,
      out = ctx.createImageData(cv.width, cv.height)
    this.softwareMap ??= this.map
      .getContext('2d')!
      .getImageData(0, 0, this.map.width, this.map.height)
    const colors = new Uint32Array(this.softwareMap.data.buffer),
      result = new Uint32Array(out.data.buffer)
    for (let y = 0; y < cv.height; y++) {
      const v = (f.y - top - ((y + 0.5) * height) / cv.height) / f.r
      for (let x = 0; x < cv.width; x++) {
        const u = (left + ((x + 0.5) * width) / cv.width - f.x) / f.r
        const z2 = 1 - u * u - v * v
        if (z2 < 0) continue
        const z = Math.sqrt(z2)
        const nx = z * f.front[0] + u * f.right[0] + v * f.up[0]
        const ny = z * f.front[1] + u * f.right[1] + v * f.up[1]
        const nz = z * f.front[2] + u * f.right[2] + v * f.up[2]
        const lon = (Math.atan2(nx, nz) * 180) / Math.PI,
          lat = (Math.asin(clamp(ny, -1, 1)) * 180) / Math.PI
        const mapU = mod(lon + 180, 360) / 360,
          mapV = (90 - lat) / 180
        result[y * cv.width + x] =
          this.tiles.sample(mapU, mapV) ??
          colors[mapIndex(this.softwareMap, lon, lat) / 4]
      }
    }
    ctx.putImageData(out, 0, 0)
    c.drawImage(cv, left, top, width, height)
  }
  draw(
    c: Ctx,
    w: number,
    h: number,
    p: Params,
    t: number,
    l: Layers,
    cam: Camera,
    picks: Vec3[],
    transparent: boolean,
  ): Readout {
    if (!transparent) backdrop(c, w, h, true)
    this.paint(l)
    this.displace(l.labels ? p.a : 0)
    const lon = p.lon + cam.yaw - t,
      lat = clamp(p.lat + cam.pitch, -89.9, 89.9)
    const front = geoToVec3(lat, lon),
      right = geoToVec3(0, lon + 90),
      up = geoToVec3(90 - lat, lon + 180)
    const r = Math.min(w * 0.435, h * 0.435) * cam.zoom,
      x = w * 0.5,
      y = h * 0.49
    const gpu = !!this.renderer && !this.renderer.getContext().isContextLost()
    this.frame = { x, y, r, width: w, height: h, front, right, up, gpu }
    c.canvas.dataset.atlasDetail = this.tiles.update(
      this.frame,
      cam.zoom,
      l,
      this.texture.anisotropy,
      gpu,
    )
    this.mesh.material = cam.zoom >= 4 ? this.tiles.materials : this.material
    if (gpu && this.renderer) {
      // Match the stage pixels directly. A close-up only renders its visible area.
      const target = this.renderer.domElement
      if (target.width !== c.canvas.width || target.height !== c.canvas.height)
        this.renderer.setSize(c.canvas.width, c.canvas.height, false)
      Object.assign(this.camera, {
        left: -x / r,
        right: (w - x) / r,
        top: y / r,
        bottom: (y - h) / r,
      })
      this.camera.position.set(...front).multiplyScalar(4)
      this.camera.up.set(...up)
      this.camera.lookAt(0, 0, 0)
      this.camera.updateProjectionMatrix()
      this.renderer.render(this.scene, this.camera)
      c.drawImage(target, 0, 0, w, h)
    } else this.software(c)
    const n = picks.at(-1) ?? front,
      pos = vec3ToGeo(n),
      { features } = this.data
    const idx = mapIndex(features, pos.lon, pos.lat),
      land = features.data[idx]
    const name = names.countries[land - 1]?.name ?? '海域'
    // Preserve the geographic search radius across map resolutions.
    const searchRadius = Math.ceil((features.width * 3) / 2048)
    let river = 0,
      closest = searchRadius * searchRadius + 1
    for (let dy = -searchRadius; dy <= searchRadius; dy++)
      for (let dx = -searchRadius; dx <= searchRadius; dx++) {
        const d = dx * dx + dy * dy
        if (d >= closest) continue
        const k = mapIndex(
          features,
          pos.lon + (dx * 360) / features.width,
          pos.lat - (dy * 180) / features.height,
        )
        const id = features.data[k + 1] + 256 * features.data[k + 2]
        if (id) {
          river = id
          closest = d
        }
      }
    if (l.grid) {
      c.save()
      c.font = '11px system-ui'
      c.textAlign = 'center'
      const placed: { x: number; y: number }[] = []
      const labels = names.countries
        .map((label) => ({
          ...label,
          direction: geoToVec3(label.lat, label.lon),
        }))
        .sort(
          (a, b) =>
            Number(b.name === name) - Number(a.name === name) ||
            a.rank - b.rank ||
            dot(b.direction, front) - dot(a.direction, front),
        )
      for (const label of labels) {
        if (label.rank > (cam.zoom > 1.3 ? 5 : 3)) continue
        const v = label.direction
        if (dot(v, front) < 0.5) continue
        const a = x + r * dot(v, right),
          b = y - r * dot(v, up) - 5
        if (
          placed.some((q) => Math.abs(q.x - a) < 61 && Math.abs(q.y - b) < 18)
        )
          continue
        placed.push({ x: a, y: b })
        c.lineWidth = 3
        c.strokeStyle = '#314537'
        c.strokeText(label.name, a, b)
        c.fillStyle = '#fffce9'
        c.fillText(label.name, a, b)
      }
      c.restore()
    }
    if (dot(n, front) > 0.06) {
      const radius =
        1 +
        (gpu && land
          ? (Math.max(0, elevation(this.data.heights, pos.lon, pos.lat)) *
              this.exaggeration) /
            6371000
          : 0)
      const px = x + r * radius * dot(n, right),
        py = y - r * radius * dot(n, up)
      circle(c, px, py, 4, '#ffdb75', '#263a2e')
      if (picks.length && river && l.guide) {
        c.save()
        c.font = '12px system-ui'
        const label = names.rivers[river - 1]
        const width = c.measureText(label).width + 14
        const left = clamp(px + 8, 3, w - width - 3),
          top = clamp(py + 5, 2, h - 24)
        c.fillStyle = '#18343c'
        c.fillRect(left, top, width, 21)
        textAt(c, label, left + 7, top + 15, '#a6eaff', 12)
        c.restore()
      }
    }
    textAt(
      c,
      l.labels ? '低地 绿 · 山地 褐 · 高地 浅色' : '陆地与海洋',
      w - 13,
      h - 47,
      '#cfe0d9',
      10,
      'right',
    )
    return [
      ['观测坐标', latLon(pos.lat, pos.lon)],
      ['国家 / 地区', name],
      ['邻近河流', river ? names.rivers[river - 1] : '—'],
      [
        '网格平均高程',
        Math.round(elevation(this.data.heights, pos.lon, pos.lat)) + ' m',
      ],
      [
        '地形显示',
        gpu ? (l.labels ? p.a + ' 倍垂直夸张' : '平滑球面') : '软件球面投影',
      ],
    ]
  }
  dispose() {
    this.tiles.dispose()
    this.texture.dispose()
    this.material.dispose()
    this.surface.dispose()
    this.renderer?.dispose()
    this.renderer?.forceContextLoss()
  }
}
