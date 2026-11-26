import * as THREE from 'three'
import { earthMap } from './terrain'
import {
  arrow,
  backdrop,
  circle,
  line,
  textAt,
  amber,
  mint,
  blue,
  type Ctx,
  type XY,
} from './drawing'
import {
  clamp,
  geoToVec3,
  vec3ToGeo,
  dot,
  rad,
  terminatorCircle,
  type Vec3,
} from '../geo-core'
import type { Scene, Params } from '../schema'
import { coordinates, type Camera, type Layers } from './earthInfo'
type Basis = { right: Vec3; up: Vec3; front: Vec3 }
function basis(lon: number, lat: number): Basis {
  const e = geoToVec3(0, lon + 90),
    n = geoToVec3(90 - lat, lon + 180),
    tilt = -13 * rad
  return {
    right: e.map((x, i) => x * Math.cos(tilt) + n[i] * Math.sin(tilt)) as Vec3,
    up: n.map((x, i) => x * Math.cos(tilt) - e[i] * Math.sin(tilt)) as Vec3,
    front: geoToVec3(lat, lon),
  }
}
const shader = `
uniform sampler2D atlas;
uniform mat3 basis;
uniform vec3 sun;
uniform bool gridOn;
uniform bool zone;uniform bool thematic;
varying vec2 pt;
void main(){
 vec2 p=pt;float r=dot(p,p);
 if(r>1.)discard;
 vec3 n=basis*vec3(p,sqrt(max(0.,1.-r)));
 float lon=atan(n.x,n.z);float lat=asin(clamp(n.y,-1.,1.));
 vec2 uv=vec2(.5+lon/6.2831853,.5+lat/3.14159265);
 vec3 col=texture2D(atlas,uv).rgb;
 float light=dot(n,sun);
 col*=thematic?(.70+.30*sqrt(1.-r)):(.23+.80*smoothstep(-.06,.56,light));
 if(zone)col=mix(col,vec3(.73,.56,.32),.29*mod(floor(lon/0.2617994+.5),2.));
 col+=vec3(.018,.03,.045)*(1.-smoothstep(-.25,.25,light));
 if(gridOn){
 vec2 ang=vec2(lon,lat)*3.8197186;
 vec2 delta=abs(fract(ang+.5)-.5)/max(fwidth(ang),vec2(.0001));
 float g=1.-smoothstep(.2,1.,min(delta.x,delta.y));
 col=mix(col,vec3(.66,.82,.81),g*.26);
 }
 col+=vec3(.09,.18,.18)*pow(r,9.);
 gl_FragColor=vec4(col,1.);
}`
export class EarthRenderer {
  gl: THREE.WebGLRenderer | null = null
  scene = new THREE.Scene()
  cam = new THREE.Camera()
  plane = new THREE.PlaneGeometry(2, 2)
  mat: THREE.ShaderMaterial | null = null
  texture: THREE.CanvasTexture | null = null
  fallback: ImageData | null = null
  cache = document.createElement('canvas')
  frame: { x: number; y: number; r: number; b: Basis } | null = null
  constructor() {
    const atlas = earthMap()
    try {
      this.gl = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      })
      this.texture = new THREE.CanvasTexture(atlas)
      this.mat = new THREE.ShaderMaterial({
        uniforms: {
          atlas: { value: this.texture },
          basis: { value: new THREE.Matrix3() },
          sun: { value: new THREE.Vector3() },
          gridOn: { value: true },
          zone: { value: false },
          thematic: { value: false },
        },
        vertexShader:
          'varying vec2 pt;void main(){pt=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: shader,
      })
      this.scene.add(new THREE.Mesh(this.plane, this.mat))
    } catch {
      this.gl = null
    }
  }
  dispose() {
    this.texture?.dispose()
    this.mat?.dispose()
    this.plane.dispose()
    this.gl?.dispose()
    this.gl?.forceContextLoss()
    this.gl = null
    this.cache.width = 1
  }
  pick(x: number, y: number) {
    if (!this.frame) return null
    const f = this.frame,
      u = (x - f.x) / f.r,
      v = (f.y - y) / f.r,
      k = 1 - u * u - v * v
    if (k < 0) return null
    return vec3ToGeo(
      f.b.right.map(
        (s, i) => s * u + f.b.up[i] * v + f.b.front[i] * Math.sqrt(k),
      ) as Vec3,
    )
  }
  raster(
    size: number,
    b: Basis,
    sun: Vec3,
    grid: boolean,
    zone: boolean,
    thematic: boolean,
  ) {
    if (this.gl && this.mat && !this.gl.getContext().isContextLost()) {
      if (this.gl.domElement.width !== size) this.gl.setSize(size, size, false)
      const [e, n, f] = [b.right, b.up, b.front]
      this.mat.uniforms.basis.value.set(
        e[0],
        n[0],
        f[0],
        e[1],
        n[1],
        f[1],
        e[2],
        n[2],
        f[2],
      )
      this.mat.uniforms.sun.value.set(...sun)
      this.mat.uniforms.gridOn.value = grid
      this.mat.uniforms.zone.value = zone
      this.mat.uniforms.thematic.value = thematic
      this.gl.render(this.scene, this.cam)
      return this.gl.domElement
    }
    const map = earthMap()
    this.fallback ??= map
      .getContext('2d')!
      .getImageData(0, 0, map.width, map.height)
    const pixels = this.fallback.data,
      side = Math.min(size, 440),
      cv = this.cache
    cv.width = cv.height = side
    const c = cv.getContext('2d')!,
      im = c.createImageData(side, side)
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        const x = (2 * (i + 0.5)) / side - 1,
          y = 1 - (2 * (j + 0.5)) / side,
          k = 1 - x * x - y * y
        if (k < 0) continue
        const z = Math.sqrt(k),
          n = b.front.map(
            (v, l) => z * v + b.right[l] * x + b.up[l] * y,
          ) as Vec3
        const { lat, lon } = vec3ToGeo(n),
          u = clamp(
            Math.floor(((lon + 180) / 360) * map.width),
            0,
            map.width - 1,
          ),
          v = clamp(
            Math.floor(((90 - lat) / 180) * map.height),
            0,
            map.height - 1,
          )
        const light = thematic
          ? 0.7 + 0.3 * z
          : 0.24 + 0.8 * clamp((dot(n, sun) + 0.06) / 0.62, 0, 1)
        const gridline =
          grid &&
          (Math.abs(lon / 15 - Math.round(lon / 15)) < 0.017 ||
            Math.abs(lat / 15 - Math.round(lat / 15)) < 0.014)
        const off = 4 * (j * side + i)
        for (let a = 0; a < 3; a++)
          im.data[off + a] =
            pixels[4 * (v * map.width + u) + a] * light +
            (gridline ? 25 : 0) +
            (zone && Math.abs(Math.round(lon / 15)) % 2 === 1 ? 15 : 0) +
            (1 - k) ** 9 * 20
        im.data[off + 3] = 255
      }
    c.putImageData(im, 0, 0)
    return cv
  }
  draw(
    c: Ctx,
    w: number,
    h: number,
    s: Scene,
    p: Params,
    t: number,
    l: Layers,
    cam: Camera,
    picks: Vec3[],
    transparent = false,
  ) {
    if (!transparent) backdrop(c, w, h, true)
    const thematic = s.view === 'sequence',
      zone = ['A-03', 'A-04'].includes(s.id)
    const { utc, sun } = thematic
        ? { utc: 12, sun: { lat: 12, lon: 50 } }
        : coordinates(s, p, t),
      dir = geoToVec3(sun.lat, sun.lon)
    const center = thematic
      ? s.id === 'A-23'
        ? -50
        : 55
      : s.id === 'A-04'
        ? 180
        : 65
    const b = basis(
      center - (utc - 12) * 15 + cam.yaw,
      clamp(17 + cam.pitch, -85, 85),
    )
    const r = Math.min(w * 0.255, h * 0.335) * cam.zoom,
      x = w * 0.515,
      y = h * 0.5
    this.frame = { r, x, y, b }
    const project = (v: Vec3, scale = 1): XY => [
      x + dot(v, b.right) * r * scale,
      y - dot(v, b.up) * r * scale,
    ]
    if (!transparent) {
      const halo = c.createRadialGradient(x, y, r * 0.88, x, y, r * 1.28)
      halo.addColorStop(0, 'rgba(105,206,206,.13)')
      halo.addColorStop(1, 'rgba(105,206,206,0)')
      circle(c, x, y, r * 1.28, 'transparent')
      c.fillStyle = halo
      c.fill()
    }
    const d: XY = [dot(dir, b.right), -dot(dir, b.up)],
      dn = Math.hypot(...d) || 1
    if (!thematic && l.guide && dn > 0.2) {
      const a = d[0] / dn,
        bb = d[1] / dn
      for (let i = -2; i <= 2; i++) {
        const end: XY = [
          x + a * r * 1.09 - bb * i * r * 0.25,
          y + bb * r * 1.09 + a * i * r * 0.25,
        ]
        arrow(
          c,
          [end[0] + a * r * 0.66, end[1] + bb * r * 0.66],
          end,
          'rgba(238,192,116,.72)',
          1,
        )
      }
      if (l.labels)
        textAt(
          c,
          '太阳光线',
          clamp(x + a * r * 1.68, 35, w - 70),
          clamp(y + bb * r * 1.68 - r * 0.61, 55, h - 55),
          amber,
          11,
          'center',
        )
    }
    c.drawImage(
      this.raster(
        Math.ceil(r * 2 * (c.getTransform().a || 1)),
        b,
        dir,
        l.grid,
        zone,
        thematic,
      ),
      x - r,
      y - r,
      2 * r,
      2 * r,
    )
    circle(c, x, y, r, 'transparent', 'rgba(166,221,219,.56)')
    if (thematic) {
      const arc = (
        from: [number, number],
        to: [number, number],
        color: string,
      ) => {
        const points = Array.from({ length: 25 }, (_, i) =>
          geoToVec3(
            from[0] + ((to[0] - from[0]) * i) / 24,
            from[1] + ((to[1] - from[1]) * i) / 24,
          ),
        )
        for (let i = 1; i < points.length; i++)
          if (
            dot(points[i - 1], b.front) > 0.015 &&
            dot(points[i], b.front) > 0.015
          )
            line(c, [project(points[i - 1]), project(points[i])], color, 1.5)
        if (dot(points[24], b.front) > 0.04 && l.guide)
          arrow(c, project(points[21]), project(points[24]), color, 1.6)
      }
      if (s.id === 'A-15' || s.id === 'A-16') {
        const shift = s.id === 'A-16' ? [0, 7, -7][Math.round(t)] : 0
        for (const lat of [-60, -30, 0, 30, 60])
          for (let lon = -180; lon < 180; lon += 6)
            arc(
              [lat + shift, lon],
              [lat + shift, lon + 6],
              Math.abs(lat) === 30 ? amber : mint,
            )
        if (l.guide)
          for (let lon = -165; lon < 180; lon += 35)
            for (const lat of [-45, -15, 15, 45]) {
              const sign = Math.sign(lat),
                west = Math.abs(lat) < 30
              arc(
                [lat + shift, lon],
                [
                  lat + shift + (west ? -1 : 1) * sign * 8,
                  lon + (west ? -10 : 10),
                ],
                west ? mint : amber,
              )
            }
      } else if (s.id === 'A-23') {
        for (const [from, to, color] of [
          [[12, -25], [12, -60], amber],
          [[18, -70], [38, -74], amber],
          [[38, -74], [51, -24], amber],
          [[34, -13], [13, -24], blue],
          [[11, 152], [11, 128], amber],
          [[20, 122], [35, 142], amber],
          [[40, -127], [23, -115], blue],
        ] as [[number, number], [number, number], string][])
          arc(from, to, color)
      } else {
        const phase = Math.round(t)
        if (phase === 0) {
          for (let i = 0; i < 5; i++)
            arc([-30 + i * 3, 65], [-29 + i * 3, 79], blue)
        } else if (phase === 1) {
          const axis = geoToVec3(0, 66)
          for (let j = 0; j < 2; j++) {
            const sign = j ? 1 : -1,
              q = project(axis.map((v) => v * sign) as Vec3, 1.14)
            if (l.guide) arrow(c, [x, y], q, blue)
            if (l.labels)
              textAt(c, '潮汐隆起示意', q[0], q[1] - 8, blue, 10, 'center')
          }
        } else arc([-28, 45], [-37, 23], amber)
      }
      if (l.labels)
        textAt(
          c,
          s.stages![Math.round(t)][0],
          x,
          y + r + 26,
          mint,
          12,
          'center',
        )
      return
    }
    if (zone && l.guide) {
      for (let lat = -88; lat < 88; lat += 2) {
        const a = geoToVec3(lat, 180),
          z = geoToVec3(lat + 2, 180)
        if (dot(a, b.front) > 0 && dot(z, b.front) > 0)
          line(c, [project(a), project(z)], mint, 2)
      }
      for (let lon = -180; lon < 180; lon += 30) {
        const v = geoToVec3(0, lon)
        if (dot(v, b.front) > 0.4 && l.labels) {
          const q = project(v)
          textAt(
            c,
            (lon > 0 ? '+' : '') + lon / 15,
            q[0],
            q[1],
            mint,
            10,
            'center',
          )
        }
      }
    }
    if (picks.length === 2 && l.guide) {
      const [a, z] = picks,
        ang = Math.acos(clamp(dot(a, z), -1, 1))
      if (Math.sin(ang) > 1e-7) {
        let last = a
        for (let i = 1; i <= 90; i++) {
          const u = i / 90,
            v = a.map(
              (k, j) =>
                (k * Math.sin((1 - u) * ang) + z[j] * Math.sin(u * ang)) /
                Math.sin(ang),
            ) as Vec3
          if (dot(last, b.front) > 0 && dot(v, b.front) > 0)
            line(c, [project(last), project(v)], mint, 2)
          last = v
        }
      }
    }
    if (l.guide) {
      const path = terminatorCircle(sun.lat, sun.lon),
        visible = path.filter((v) => dot(v, b.front) > 0.06)
      for (let i = 1; i < path.length; i++)
        if (dot(path[i], b.front) >= 0 && dot(path[i - 1], b.front) >= 0)
          line(c, [project(path[i - 1]), project(path[i])], amber, 1.35)
      for (const sign of [-1, 1]) {
        const pole: Vec3 = [0, sign, 0],
          tip = project(pole, 1.25)
        line(c, [project(pole), tip], '#a6c9c6', 1, [4, 3])
        if (l.labels)
          textAt(
            c,
            sign > 0 ? 'N' : 'S',
            tip[0],
            tip[1] + (sign > 0 ? -5 : 12),
            '#c6d7d5',
            11,
            'center',
          )
      }
      if (l.labels && visible.length) {
        const mid = visible.reduce((a, v) =>
          Math.abs(project(v)[1] - y + r * 0.23) <
          Math.abs(project(a)[1] - y + r * 0.23)
            ? v
            : a,
        )
        const q = project(mid),
          ex = Math.min(w - 67, x + r + 30)
        line(c, [q, [ex - 12, q[1] - 20], [ex + 24, q[1] - 20]], '#d8b47c', 0.8)
        circle(c, ...q, 2.6, amber)
        textAt(c, '晨昏线', ex + 5, q[1] - 27, amber, 11, 'center')
      }
    }
    if (l.labels) {
      const v = geoToVec3(p.lat, p.lon)
      if (dot(v, b.front) > 0.06) {
        const q = project(v)
        circle(c, ...q, 4, mint, '#183e3c')
        textAt(c, '观测点', q[0] + 8, q[1] + 4, '#d3f6e6', 11)
      }
      if (dot(dir, b.front) > 0.05) {
        const q = project(dir)
        circle(c, ...q, 3.5, amber)
        textAt(c, '直射点', q[0] - 5, q[1] + 17, amber, 10, 'right')
      }
    }
    picks.forEach((v, i) => {
      if (dot(v, b.front) > 0) {
        const q = project(v)
        circle(c, ...q, 4, '#fff')
        textAt(c, String(i + 1), q[0] + 6, q[1] - 5, 'white')
      }
    })
  }
}
