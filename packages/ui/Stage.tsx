import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
} from 'react'
import { Minus, Plus, RotateCcw, Move, ScanLine } from 'lucide-react'
import type { SavedView } from '../engine/storage'
import type { Scene, Params } from '../schema'
import { logEvent } from '../engine/diagnostics'
import type { WorldGlobe } from '../adapters/worldGlobe'
import type { drawLunarSystem } from '../adapters/lunarSystem'
import type { EarthRenderer } from '../adapters/earth'
import {
  homeCamera,
  geoMetrics,
  type Camera,
  type Layers,
  type Readout,
} from '../adapters/earthInfo'
import type { MotionRenderer } from '../adapters/motion'
const motionScenes = new Set([
  'D-01',
  'D-03',
  'D-04',
  'D-11',
  'D-12',
  'D-13',
  'D-19',
  'D-39',
])
import {
  terrainScenes,
  atmosphereScenes,
  spacePhysics,
  landscape,
  spatialPhysics,
} from '../adapters/landscape'
import { detailLabel, earthDetail } from '../adapters/earthDetail'
import { solid } from '../adapters/solid'
import { plot } from '../adapters/plot'
import { geography } from '../adapters/geography'
import { parseExpression } from '../math-core/expression'
import { curve } from '../math-core/figures'
import { mathFigure } from '../math-core/figures'
import { physicsFigure } from '../phys-core/figures'
import { geoToVec3, type Vec3, clamp } from '../geo-core'
export type StageHandle = {
  resetView: () => void
  state: () => SavedView
  capture: (scale?: number, transparent?: boolean) => HTMLCanvasElement
}
type Props = {
  saved?: SavedView
  scene: Scene
  p: Params
  t: number
  l: Layers
  onRead: (r: Readout) => void
  onPick: (lat: number, lon: number) => void
}
export const Stage = forwardRef<StageHandle, Props>(function Stage(props, ref) {
  const { scene, p, t, l, onRead, onPick } = props,
    canvas = useRef<HTMLCanvasElement>(null),
    globe = useRef<WorldGlobe | null>(null),
    lunar = useRef<typeof drawLunarSystem | null>(null),
    earth = useRef<EarthRenderer | null>(null)
  const [size, setSize] = useState([720, 380]),
    [cam, setCam] = useState<Camera>(() => props.saved?.cam ?? homeCamera()),
    [picks, setPicks] = useState<Vec3[]>(props.saved?.picks ?? [])
  const quality = useRef({
    dpr: Math.min(2, window.devicePixelRatio || 1),
    slow: 0,
    last: 0,
  })
  useEffect(() => {
    logEvent(scene.id, '进入场景', p)
  }, [scene.id])
  const pointer = useRef<{ x: number; y: number; cam: Camera } | null>(null)
  const isEarth = scene.view === 'earth',
    atlas = scene.view === 'atlas',
    astronomy = scene.view === 'astronomy',
    maxZoom = atlas ? 16 : 2.1,
    thematic = atmosphereScenes.has(scene.id),
    terrain = terrainScenes.has(scene.id),
    spatial = spacePhysics.has(scene.id)
  const motion = motionScenes.has(scene.id),
    animation = useRef<MotionRenderer | null>(null)
  const [atlasRevision, refreshAtlas] = useState(0)
  const [ready, setReady] = useState(
      !isEarth && !thematic && !motion && !atlas && !astronomy,
    ),
    [error, setError] = useState('')
  if (error) throw Error(error)
  const [detail, setDetail] = useState(props.saved?.detail ?? false),
    is3D =
      atlas ||
      astronomy ||
      ((isEarth || thematic || terrain || spatial) && !detail) ||
      scene.view === 'solid'
  useLayoutEffect(() => {
    let active = true
    async function mount() {
      if (atlas) {
        const { WorldGlobe } = await import('../adapters/worldGlobe')
        if (!active) return
        const renderer = await WorldGlobe.create(() => {
          if (active) refreshAtlas((v) => v + 1)
        })
        if (active) globe.current = renderer
        else renderer.dispose()
      }
      if (astronomy) {
        const module = await import('../adapters/lunarSystem')
        if (active) lunar.current = module.drawLunarSystem
      }
      if (isEarth || thematic) {
        const { EarthRenderer } = await import('../adapters/earth')
        if (active) earth.current = new EarthRenderer()
      }
      if (motion) {
        const { MotionRenderer } = await import('../adapters/motion')
        if (active) animation.current = new MotionRenderer()
      }
      if (active) setReady(true)
    }
    mount().catch((e) => {
      if (active) setError(String(e))
    })
    const box = canvas.current!.parentElement!,
      resize = () => {
        const { width, height } = box.getBoundingClientRect()
        setSize([Math.max(1, width), Math.max(1, height)])
      }
    const obs = new ResizeObserver(resize)
    obs.observe(box)
    resize()
    return () => {
      active = false
      obs.disconnect()
      globe.current?.dispose()
      globe.current = null
      lunar.current = null
      earth.current?.dispose()
      earth.current = null
      animation.current?.dispose()
      animation.current = null
    }
  }, [isEarth, thematic, motion, atlas, astronomy])
  const previousCenter = useRef([p.lat, p.lon])
  useLayoutEffect(() => {
    if (!atlas) return
    const [lat, lon] = previousCenter.current
    if (lat !== p.lat || lon !== p.lon) {
      previousCenter.current = [p.lat, p.lon]
      setCam(homeCamera())
      setPicks([])
    }
  }, [atlas, p.lat, p.lon])
  function draw(target: HTMLCanvasElement, ratio: number, transparent = false) {
    const [w, h] = size
    if (target.width !== Math.round(w * ratio))
      target.width = Math.round(w * ratio)
    if (target.height !== Math.round(h * ratio))
      target.height = Math.round(h * ratio)
    const c = target.getContext('2d')!
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, w, h)
    if (atlas && globe.current)
      return globe.current.draw(c, w, h, p, t, l, cam, picks, transparent)
    if (astronomy && lunar.current)
      return lunar.current(c, w, h, t, p.tilt, cam, l, transparent)
    let readings: Readout = []
    if (isEarth && detail)
      readings = earthDetail(c, w, h, scene, p, t, l, cam, transparent)
    else if (isEarth && earth.current) {
      earth.current.draw(c, w, h, scene, p, t, l, cam, picks, transparent)
      readings = geoMetrics(scene, p, t, picks)
    }
    if (spatial && !detail)
      readings = spatialPhysics(c, w, h, scene, p, t, cam, l, transparent)
    else if (scene.view === 'model') {
      const f =
        scene.id[0] === 'C'
          ? mathFigure(scene.id, p.a, p.b, t, p.mode)
          : physicsFigure(scene.id, p.a, p.b, t, p.mode)
      if (scene.expression) {
        const fn = parseExpression(scene.expression)
        f.traces = curve(
          scene.expression,
          (x) => fn(x, p.a, p.b ?? 0),
          -5,
          5,
          undefined,
          scene.id === 'C-03' ? [0] : [],
        )
      }
      if (motion && !detail && animation.current)
        animation.current.draw(c, w, h, scene.id, p, t, l, cam, transparent)
      else plot(c, w, h, f, l, cam, transparent)
      readings = f.readings
    }
    if (scene.view === 'solid')
      readings = solid(
        c,
        w,
        h,
        scene.id,
        p.a,
        p.b,
        t,
        cam,
        l,
        transparent,
        p.mode,
      )
    if (thematic && !detail && earth.current) {
      earth.current.draw(c, w, h, scene, p, t, l, cam, [], transparent)
      readings = [
        ['当前环节', scene.stages![Math.round(t)][0]],
        ['视图', '球面示意'],
      ]
    } else if (terrain && !detail)
      readings = landscape(c, w, h, scene, t, cam, l, transparent)
    else if (scene.view === 'sequence')
      readings = geography(c, w, h, scene, t, l, transparent)
    return readings
  }
  useLayoutEffect(() => {
    if (canvas.current && ready) {
      const q = quality.current,
        now = performance.now(),
        dt = now - q.last
      q.last = now
      q.slow = dt > 33.4 && dt < 200 ? q.slow + dt : 0
      if (q.slow >= 3000 && q.dpr > 1) {
        q.dpr = 1
        logEvent(scene.id, '降低像素比', p, Math.round(1000 / dt) + ' FPS')
      }
      onRead(draw(canvas.current, q.dpr))
      const displayRatio = Math.min(2, window.devicePixelRatio || 1)
      if (atlas && q.dpr < displayRatio) {
        // Movement can use reduced resolution. Restore fine map detail when the view settles.
        const timer = window.setTimeout(() => {
          if (canvas.current) onRead(draw(canvas.current, displayRatio))
        }, 200)
        return () => window.clearTimeout(timer)
      }
    }
  }, [scene, p, t, l, cam, picks, size, onRead, detail, ready, atlasRevision])
  useImperativeHandle(ref, () => ({
    resetView() {
      setCam(homeCamera())
      setPicks([])
    },
    state: () => ({ cam, detail, picks }),
    capture(scale = 2, transparent = false) {
      const cv = document.createElement('canvas')
      draw(cv, scale, transparent)
      return cv
    },
  }))
  useEffect(() => {
    const cv = canvas.current!
    function wheel(e: WheelEvent) {
      if (scene.view === 'sequence' && !is3D) return
      e.preventDefault()
      const k = e.deltaY < 0 ? 1.1 : 1 / 1.1
      const box = cv.getBoundingClientRect(),
        px = e.clientX - box.left - box.width / 2,
        py = e.clientY - box.top - box.height / 2
      setCam((v) => {
        const zoom = clamp(v.zoom * k, 0.55, maxZoom),
          ratio = zoom / v.zoom
        return {
          ...v,
          zoom,
          ...(scene.view === 'model' || detail
            ? {
                yaw: px + (v.yaw - px) * ratio,
                pitch: py + (v.pitch - py) * ratio,
              }
            : {}),
        }
      })
    }
    cv.addEventListener('wheel', wheel, { passive: false })
    return () => cv.removeEventListener('wheel', wheel)
  }, [scene.view, detail, maxZoom])
  return (
    <div className="stage">
      <canvas
        data-ready={ready}
        ref={canvas}
        aria-label={scene.title + '交互示意图'}
        onPointerDown={(e) => {
          pointer.current = { x: e.clientX, y: e.clientY, cam }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const base = pointer.current
          if (!base || (scene.view === 'sequence' && !is3D)) return
          const dx = e.clientX - base.x,
            dy = e.clientY - base.y
          if (Math.abs(dx) + Math.abs(dy) < 3) return
          const dragScale = atlas ? 1 / base.cam.zoom : 1
          setCam({
            ...base.cam,
            yaw: base.cam.yaw + (is3D ? -dx * 0.38 * dragScale : dx),
            pitch: is3D
              ? clamp(
                  base.cam.pitch + dy * 0.35 * dragScale,
                  atlas ? -89.9 - p.lat : -85,
                  atlas ? 89.9 - p.lat : 65,
                )
              : base.cam.pitch + dy,
          })
        }}
        onPointerCancel={() => (pointer.current = null)}
        onPointerUp={(e) => {
          const base = pointer.current
          pointer.current = null
          if (
            !base ||
            (!isEarth && !atlas) ||
            detail ||
            Math.hypot(e.clientX - base.x, e.clientY - base.y) > 4
          )
            return
          const box = e.currentTarget.getBoundingClientRect(),
            pos = (atlas ? globe.current : earth.current)?.pick(
              e.clientX - box.left,
              e.clientY - box.top,
            )
          if (pos) {
            if (atlas) {
              setPicks([geoToVec3(pos.lat, pos.lon)])
              return
            }
            onPick(pos.lat, pos.lon)
            if (scene.id === 'A-01')
              setPicks((old) => [
                ...(old.length === 1 ? old : []),
                geoToVec3(pos.lat, pos.lon),
              ])
          }
        }}
      />
      <div className="hud top">
        <span>
          <i />
          {atlas
            ? '世界地形地球仪'
            : astronomy
              ? '日地月轨道视图'
              : (isEarth && !detail) || (thematic && !detail)
                ? '地球观测视图'
                : isEarth && detail
                  ? '定量对照图'
                  : is3D
                    ? '空间几何视图'
                    : scene.view === 'sequence'
                      ? '过程示意图'
                      : '模型视图'}
        </span>
        <em>
          {(isEarth && !detail) || (thematic && !detail)
            ? 'EARTH VIEW'
            : is3D
              ? 'SPATIAL VIEW'
              : 'MODEL VIEW'}
        </em>
      </div>
      {isEarth || thematic || terrain || spatial || motion ? (
        <div className="view-modes">
          {[
            isEarth || thematic ? '地球' : motion ? '运动演示' : '空间视图',
            isEarth
              ? detailLabel(scene.id)
              : spatial || motion
                ? '解析图'
                : '过程图',
          ].map((m, i) => (
            <button
              key={m}
              className={detail === Boolean(i) ? 'selected-mode' : ''}
              onClick={() => {
                setDetail(Boolean(i))
                setCam(homeCamera())
              }}
            >
              {m}
            </button>
          ))}
        </div>
      ) : (
        <div className="hud id">
          <ScanLine size={14} />
          {scene.id}
        </div>
      )}
      <div className="hud bottom">
        <Move size={13} />
        {atlas
          ? '点选读数 · 拖动旋转 · 滚轮缩放'
          : is3D
            ? '拖动旋转 · 滚轮缩放'
            : scene.view === 'sequence'
              ? '点击时间节点切换环节'
              : '拖动画布 · 滚轮缩放'}
      </div>
      {(scene.view !== 'sequence' || is3D) && (
        <div className="view-tools">
          {atlas && (
            <output aria-label="地图缩放倍数">
              {Number(cam.zoom.toFixed(1))}×
            </output>
          )}
          <button
            disabled={atlas && cam.zoom <= 0.55}
            title="缩小视图"
            onClick={() =>
              setCam((v) => ({
                ...v,
                zoom: clamp(v.zoom / 1.15, 0.55, maxZoom),
              }))
            }
          >
            <Minus />
          </button>
          <button
            disabled={atlas && cam.zoom >= maxZoom}
            title="放大视图"
            onClick={() =>
              setCam((v) => ({
                ...v,
                zoom: clamp(v.zoom * 1.15, 0.55, maxZoom),
              }))
            }
          >
            <Plus />
          </button>
          <button
            title="重置视角"
            onClick={() => {
              setCam(homeCamera())
              if (atlas) setPicks([])
            }}
          >
            <RotateCcw />
          </button>
        </div>
      )}
    </div>
  )
})
