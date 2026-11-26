import { useState, useEffect, useCallback, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Camera as CameraIcon,
  CircleHelp,
  Download,
  Focus,
  Layers3,
  Lightbulb,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Activity,
  TriangleAlert,
  X,
  ArrowUpRight,
} from 'lucide-react'
import type { History, Note } from '../engine/storage'
import { exportPNG } from '../engine/storage'
import { defaults, group, scenes, startTime, subjects } from '../engine/catalog'
import type { Scene, Params } from '../schema'
import { advance, seek } from '../engine/clock'
import { earthTimeLabel, earthTimeZones, zoneLabel } from '../engine/earthTime'
import { Stage, type StageHandle } from './Stage'
import { hour, type Layers, type Readout } from '../adapters/earthInfo'
import katex from 'katex'
import { Question } from './Question'
import { casesForScene, examRef } from '../engine/examBank'
import { ExamCases } from './ExamCases'
import type { Experiment } from '../engine/exams'
import { CaseStudy } from './CaseStudy'
import { MathProofs } from './MathProofs'
import { TextbookTopics } from './TextbookTopics'
type Props = {
  s: Scene
  h: History
  change: (fn: (v: History) => History) => boolean
  open: (id: string, n?: Note, carry?: Params) => void
  notify: (s: string) => void
  restore?: Note
  carry?: Params
  exam?: string
  examStep?: number
  proofsFirst?: 'all' | 'scene'
  quizFirst?: number
}
const baseLayers: Layers = { grid: true, guide: true, labels: true }
function Switch({
  label,
  on,
  toggle,
}: {
  label: string
  on: boolean
  toggle: () => void
}) {
  return (
    <button
      className="switch-row"
      role="switch"
      aria-checked={on}
      onClick={toggle}
    >
      <span>{label}</span>
      <i className={'switch ' + (on ? 'on' : '')}>
        <i />
      </i>
    </button>
  )
}
function caseImage(s: Scene, visible: string) {
  const cv = document.createElement('canvas')
  cv.width = 1200
  const c = cv.getContext('2d')!,
    lines: string[] = []
  c.font = '24px sans-serif'
  for (const paragraph of visible.split('\n').filter(Boolean)) {
    let line = ''
    for (const char of paragraph) {
      if (c.measureText(line + char).width > 1080) {
        lines.push(line)
        line = ''
      }
      line += char
    }
    if (line) lines.push(line)
  }
  cv.height = 170 + lines.length * 39
  c.fillStyle = '#142832'
  c.fillRect(0, 0, cv.width, cv.height)
  c.fillStyle = '#96dfc1'
  c.font = '22px sans-serif'
  c.fillText(s.id + '  /  ' + s.chapter, 55, 50)
  c.fillStyle = 'white'
  c.font = 'bold 38px sans-serif'
  c.fillText(s.title, 55, 111)
  c.fillStyle = '#deece8'
  c.font = '24px sans-serif'
  lines.forEach((v, i) => c.fillText(v, 55, 166 + 39 * i))
  return cv
}
export function Workbench({
  s,
  h,
  change,
  open,
  notify,
  restore,
  carry,
  quizFirst,
  proofsFirst,
  exam,
  examStep,
}: Props) {
  const initialModel = exam
    ? casesForScene(s.id).find((row) => examRef(row.item) === exam)?.model
    : undefined
  const [p, setP] = useState<Params>(() => ({
      ...defaults(s),
      ...carry,
      ...restore?.params,
      ...initialModel?.params,
    })),
    [t, setT] = useState(() =>
      seek(s.clock, initialModel?.time ?? restore?.time ?? startTime(s)),
    ),
    [playing, play] = useState(false),
    [rate, setRate] = useState(1)
  const [layers, setLayers] = useState(restore?.layers ?? baseLayers),
    [readings, setReadings] = useState<Readout>([]),
    [tab, setTab] = useState(
      exam !== undefined
        ? '考题解析'
        : quizFirst !== undefined
          ? '随堂练习'
          : proofsFirst ? '公式与证明' : '教学要点',
    )
  const [note, setNote] = useState(''),
    [exporting, setExport] = useState(false),
    [scale, setScale] = useState(2),
    [transparent, setTransparent] = useState(false)
  const [examRevision, setExamRevision] = useState(0)
  const [caseDemo, setCaseDemo] = useState<
    { node: number; revision: number } | undefined
  >(
    initialModel && s.view === 'case'
      ? { node: initialModel.node ?? 0, revision: 0 }
      : undefined,
  )
  const demoBox = useRef<HTMLDivElement>(null)
  function applyExam(model: Experiment) {
    setExamRevision((n) => n + 1)
    setP({ ...defaults(s), ...model.params })
    setLayers(baseLayers)
    jump(model.time ?? startTime(s))
    if (s.view === 'case')
      setCaseDemo((prev) => ({
        node: model.node ?? 0,
        revision: (prev?.revision ?? 0) + 1,
      }))
    demoBox.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    notify('已载入考题对应的教学演示')
  }
  const caseBox = useRef<HTMLDivElement>(null)
  const stage = useRef<StageHandle>(null),
    time = useRef(t)
  time.current = t
  const isCase = s.view === 'case',
    isEarth = s.view === 'earth',
    fav = h.stars.includes(s.id)
  useEffect(() => {
    if (proofsFirst) document.querySelector('.guide-card')?.scrollIntoView({ block: 'start' })
    if (quizFirst !== undefined)
      document
        .querySelectorAll('.quiz')
        [quizFirst]?.scrollIntoView({ block: 'center' })
  }, [quizFirst, proofsFirst])
  const read = useCallback(
    (v: Readout) =>
      setReadings((old) =>
        JSON.stringify(old) === JSON.stringify(v) ? old : v,
      ),
    [],
  )
  const start = useCallback(() => {
    if (time.current >= s.clock.max) setT(s.clock.min)
    play((v) => !v)
  }, [s.clock])
  function jump(n: number) {
    play(false)
    setT(seek(s.clock, n))
  }
  useEffect(() => {
    if (!playing) return
    const origin = time.current,
      began = performance.now()
    let token = 0
    const frame = (now: number) => {
      const next = advance(s.clock, origin, (now - began) / 1000, rate)
      setT(next)
      if (next >= s.clock.max) play(false)
      else token = requestAnimationFrame(frame)
    }
    token = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(token)
  }, [playing, rate, s.clock])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        isCase ||
        exporting ||
        e.code !== 'Space' ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,button,select,textarea,[contenteditable]'))
      )
        return
      e.preventDefault()
      start()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [start, isCase, exporting])
  useEffect(() => {
    if (!exporting) return
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') setExport(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [exporting])
  const snapshot = (n: number, alpha = false) =>
    isCase
      ? caseImage(s, caseBox.current?.innerText ?? s.summary)
      : stage.current!.capture(n, alpha)
  function saveNote() {
    if (!note.trim()) return
    const cv = snapshot(1),
      small = document.createElement('canvas')
    small.width = Math.min(720, cv.width)
    small.height = Math.round((cv.height * small.width) / cv.width)
    small.getContext('2d')!.drawImage(cv, 0, 0, small.width, small.height)
    const data: Note = {
      scene: s.id,
      id: crypto.randomUUID(),
      image: small.toDataURL('image/jpeg', 0.76),
      date: new Date().toISOString(),
      text: note.trim(),
      params: { ...p },
      layers: { ...layers },
      view: stage.current?.state(),
      time: t,
    }
    if (change((old) => ({ ...old, notes: [data, ...old.notes] }))) {
      setNote('')
      notify('笔记与当前画面已保存')
    }
  }
  const zone = h.earthTimeZone ?? 0
  const timeLabel = isEarth
    ? s.clock.unit === '日'
      ? earthTimeLabel(p.utc, zone, t)
      : earthTimeLabel(t, zone)
    : s.clock.unit === 'h'
      ? hour(t)
      : s.clock.unit === '日'
        ? '第 ' + Number(t.toFixed(2)) + ' 日'
        : s.clock.unit === '步'
          ? '第 ' + (1 + Math.round(t)) + ' 步'
          : s.clock.unit === '°'
            ? Number(t.toFixed(1)) + '°'
            : t.toFixed(2) + ' s'
  const siblings = scenes.filter((v) => group(v) === group(s)),
    index = siblings.findIndex((v) => v.id === s.id)
  return (
    <>
      <div className="lesson-head">
        <div className="kicker">
          <span className="subject-tag">
            <i />
            {subjects[group(s)]}
          </span>
          <span className="code">{s.id}</span>
          <span className="divider" />
          <span>{s.chapter}</span>
        </div>
        <div className="headline">
          <h1>{s.title}</h1>
          <div className="scene-nav">
            <button
              aria-label="上一场景"
              disabled={index === 0}
              onClick={() => open(siblings[index - 1].id)}
            >
              <ArrowLeft />
            </button>
            <button
              aria-label="下一场景"
              disabled={index === siblings.length - 1}
              onClick={() => open(siblings[index + 1].id)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
        <p>{s.summary}</p>
      </div>
      <div className="work-grid">
        <div className="main-column" ref={demoBox}>
          {isCase ? (
            <div ref={caseBox}>
              <CaseStudy s={s} notify={notify} demo={caseDemo} />
            </div>
          ) : (
            <section className="simulation">
              <div className="card-bar">
                <div>
                  <span className="card-icon">
                    <Focus />
                  </span>
                  <h2>场景演示</h2>
                </div>
                <span className="render-tag">
                  {isEarth || ['solid', 'atlas', 'astronomy'].includes(s.view)
                    ? '3D 空间'
                    : s.view === 'sequence'
                      ? '过程演示'
                      : '2D 模型'}
                </span>
              </div>
              <Stage
                key={s.id + '-' + examRevision}
                ref={stage}
                saved={examRevision ? undefined : restore?.view}
                scene={s}
                p={p}
                t={t}
                l={layers}
                onRead={read}
                onPick={(lat, lon) =>
                  setP((old) => ({
                    ...old,
                    lat: Number(lat.toFixed(1)),
                    lon: Number(lon.toFixed(1)),
                  }))
                }
              />
              {s.id === 'D-10' && p.mode === 1 && (
                <div className="sim-warning">
                  仿真模式 ·
                  固定步长产生数值误差，仅作定性演示。可在模型选择中切回解析解。
                </div>
              )}
              <div className="time-panel">
                <div className="time-head">
                  <span>
                    <Timer size={16} />
                    {s.view === 'atlas' ? '旋转角度' : '时间轴'}
                  </span>
                  <div className="time-display">
                    {isEarth && (
                      <label>
                        时区
                        <select
                          aria-label="时间轴时区"
                          value={zone}
                          onChange={(e) => {
                            const offset = Number(e.target.value)
                            change((old) => ({ ...old, earthTimeZone: offset }))
                          }}
                        >
                          {earthTimeZones.map((offset) => (
                            <option key={offset} value={offset}>
                              {zoneLabel(offset)}
                              {offset === 8 ? ' 北京时间' : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <strong>{timeLabel}</strong>
                  </div>
                </div>
                <input
                  className="timeline"
                  aria-label="场景时间"
                  aria-valuetext={
                    isEarth ? zoneLabel(zone) + ' ' + timeLabel : undefined
                  }
                  type="range"
                  min={s.clock.min}
                  max={s.clock.max}
                  step={s.clock.step}
                  value={t}
                  onChange={(e) => jump(+e.target.value)}
                  style={
                    {
                      '--progress':
                        ((t - s.clock.min) / (s.clock.max - s.clock.min)) *
                          100 +
                        '%',
                    } as React.CSSProperties
                  }
                />
                <div className="ticks">
                  {s.clock.markers.map(([v, label]) => {
                    const hourly = isEarth && s.clock.unit === 'h'
                    const tick = hourly
                      ? earthTimeLabel(v, zone)
                      : s.clock.unit === 's'
                        ? v + ' s'
                        : label
                    return (
                      <button
                        key={v}
                        title={hourly ? zoneLabel(zone) + ' ' + tick : label}
                        onClick={() => jump(v)}
                      >
                        {tick}
                      </button>
                    )
                  })}
                </div>
                <div className="transport">
                  <button className="play" onClick={start}>
                    {playing ? <Pause /> : <Play />}
                    {playing ? '暂停' : '播放'}
                  </button>
                  <button
                    className="icon-btn"
                    title="后退一步"
                    onClick={() => jump(t - s.clock.step)}
                  >
                    <SkipBack />
                  </button>
                  <button
                    className="icon-btn"
                    title="前进一步"
                    onClick={() => jump(t + s.clock.step)}
                  >
                    <SkipForward />
                  </button>
                  <i />
                  <label>
                    倍速{' '}
                    <select
                      aria-label="播放倍速"
                      value={rate}
                      onChange={(e) => setRate(+e.target.value)}
                    >
                      {[0.1, 0.5, 1, 2, 5, 10].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="restart" onClick={() => jump(s.clock.min)}>
                    <RotateCcw />
                    回到起点
                  </button>
                </div>
              </div>
            </section>
          )}
          <section className="guide-card">
            <div className="guide-tabs">
              {[
                [BookOpen, '教学要点'],
                ...(group(s) === 'C' ? [[Lightbulb, '公式与证明']] : []),
                [CircleHelp, '随堂练习'],
                [BookOpen, '考题解析'],
                [NotebookPen, '场景笔记'],
              ].map(([I, m]) => {
                const Icon = I as typeof BookOpen
                return (
                  <button
                    key={String(m)}
                    className={tab === m ? 'active' : ''}
                    onClick={() => setTab(String(m))}
                  >
                    <Icon />
                    {String(m)}
                  </button>
                )
              })}
            </div>
            {tab === '教学要点' && (
              <div className="guide-body">
                {s.formula && (
                  <div
                    className="formula"
                    aria-label="模型公式"
                    dangerouslySetInnerHTML={{
                      __html: katex.renderToString(s.formula, {
                        output: 'mathml',
                        trust: false,
                        throwOnError: false,
                        maxExpand: 80,
                      }),
                    }}
                  />
                )}
                <div className="guide-title">
                  <Lightbulb />
                  观察任务
                </div>
                <p>
                  {isEarth
                    ? '改变观测位置，再对照时间轴与右侧读数，记录光照或时间的变化。'
                    : s.summary}
                </p>
                {s.view === 'sequence' && (
                  <p className="feedback">
                    {s.stages![Math.round(t)].join(' · ')}
                  </p>
                )}
                <div className="pitfall">
                  <TriangleAlert />
                  <div>
                    <b>易错提醒</b>
                    <p>{s.pitfalls.join('　')}</p>
                  </div>
                </div>
                <TextbookTopics scene={s.id} />
                {s.links?.map((link) => (
                  <button
                    key={link.to}
                    className="text-link"
                    onClick={() => {
                      const target = scenes.find((v) => v.id === link.to)!
                      const patch = Object.fromEntries(
                        Object.entries(link.carry).map(([key, from]) => {
                          const def = target.params.find((v) => v.key === key)!
                          return [
                            key,
                            Math.max(def.min, Math.min(def.max, p[from])),
                          ]
                        }),
                      )
                      open(link.to, undefined, patch)
                    }}
                  >
                    {link.label}
                    <ArrowUpRight />
                  </button>
                ))}
              </div>
            )}
            {tab === '公式与证明' && <MathProofs scene={s.id} all={proofsFirst === 'all'} />}
            {tab === '考题解析' && (
              <ExamCases
                scene={s.id}
                selected={exam}
                initialStep={examStep}
                apply={applyExam}
              />
            )}
            {tab === '随堂练习' && (
              <div className="guide-body">
                {s.quiz.map((q, i) => (
                  <Question
                    key={i}
                    q={q}
                    index={i}
                    total={s.quiz.length}
                    submit={(choice, correct) =>
                      change((old) => ({
                        ...old,
                        attempts: [
                          ...old.attempts,
                          {
                            scene: s.id,
                            index: i,
                            choice,
                            correct,
                            date: new Date().toISOString(),
                          },
                        ],
                      }))
                    }
                  />
                ))}
              </div>
            )}
            {tab === '场景笔记' && (
              <div className="guide-body">
                <label htmlFor="note">记录当前场景的观察与结论</label>
                <textarea
                  id="note"
                  maxLength={8000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="写下你的观察…"
                />
                <button
                  className="primary"
                  disabled={!note.trim() || (!isCase && !readings.length)}
                  onClick={saveNote}
                >
                  <NotebookPen />
                  保存笔记与画面
                </button>
              </div>
            )}
          </section>
        </div>
        <aside className="inspector">
          {!isCase && (
            <section className="control-card">
              <div className="card-bar">
                <div>
                  <SlidersHorizontal />
                  <h2>场景控制</h2>
                </div>
                <button
                  className="subtle-icon"
                  title="恢复默认参数和图层"
                  onClick={() => {
                    if (s.view === 'atlas') stage.current?.resetView()
                    setP(defaults(s))
                    setLayers(baseLayers)
                    jump(startTime(s))
                    notify('已恢复场景默认值')
                  }}
                >
                  <RotateCcw />
                </button>
              </div>
              {!!s.params.length && (
                <div className="control-block">
                  <h4>模型参数</h4>
                  {s.presets && (
                    <select
                      className="presets"
                      aria-label="课堂预设"
                      value=""
                      onChange={(e) => {
                        const v = s.presets![+e.target.value]
                        if (s.view === 'atlas') stage.current?.resetView()
                        setP({ ...defaults(s), ...v.params })
                        jump(v.time)
                        notify('已应用「' + v.label + '」')
                      }}
                    >
                      <option value="" disabled>
                        选择课堂预设
                      </option>
                      {s.presets.map((v, i) => (
                        <option key={v.label} value={i}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {s.params.map((par) =>
                    par.choices ? (
                      <label className="param" key={par.key}>
                        {par.label}
                        <select
                          className="presets"
                          aria-label={par.label}
                          value={p[par.key]}
                          onChange={(e) =>
                            setP((old) => ({
                              ...old,
                              [par.key]: +e.target.value,
                            }))
                          }
                        >
                          {par.choices.map((v, i) => (
                            <option key={i} value={i}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <label className="param" key={par.key}>
                        <span>
                          {par.label}
                          <strong>
                            {Number(
                              p[par.key].toFixed(par.step < 0.01 ? 3 : 2),
                            )}
                            <small>{par.unit}</small>
                          </strong>
                        </span>
                        <input
                          aria-label={par.label}
                          type="range"
                          min={par.min}
                          max={par.max}
                          step={par.step}
                          value={p[par.key]}
                          onChange={(e) =>
                            setP((old) => ({
                              ...old,
                              [par.key]: +e.target.value,
                            }))
                          }
                          style={
                            {
                              '--progress':
                                ((p[par.key] - par.min) /
                                  (par.max - par.min || 1)) *
                                  100 +
                                '%',
                            } as React.CSSProperties
                          }
                        />
                        <em>
                          <small>
                            {par.min}
                            {par.unit}
                          </small>
                          <small>
                            {par.max}
                            {par.unit}
                          </small>
                        </em>
                      </label>
                    ),
                  )}
                </div>
              )}
              <div className="control-block layers">
                <h4>
                  <Layers3 />
                  图层显示
                </h4>
                {(['grid', 'guide', 'labels'] as const).map((key, i) => (
                  <Switch
                    key={key}
                    label={
                      (s.view === 'atlas'
                        ? ['国界与国名', '主要河流', '地形起伏']
                        : s.view === 'astronomy'
                          ? ['公转轨道', '天体连线', '天体名称']
                          : isEarth
                            ? ['经纬网格', '晨昏线与光线', '地理标注']
                            : ['参考网格', '辅助标记', '文字标注'])[i]
                    }
                    on={layers[key]}
                    toggle={() => setLayers((v) => ({ ...v, [key]: !v[key] }))}
                  />
                ))}
              </div>
            </section>
          )}
          {!isCase && (
            <section className="read-card">
              <div className="card-bar">
                <div>
                  <Activity />
                  <h2>观测数据</h2>
                </div>
                <i className="live-dot" />
              </div>
              <dl>
                {readings.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="utilities">
            <button
              disabled={!isCase && !readings.length}
              onClick={() => {
                play(false)
                setExport(true)
              }}
            >
              <CameraIcon />
              导出截图
              <Download />
            </button>
            <button
              onClick={() =>
                change((old) => ({
                  ...old,
                  stars: fav
                    ? old.stars.filter((id) => id !== s.id)
                    : [...old.stars, s.id],
                }))
              }
            >
              {fav ? <BookmarkCheck /> : <Bookmark />}
              {fav ? '已收藏场景' : '收藏场景'}
            </button>
          </section>
        </aside>
      </div>
      {exporting && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setExport(false)
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="导出场景截图"
          >
            <div className="card-bar">
              <div>
                <CameraIcon />
                <h2>导出场景截图</h2>
              </div>
              <button
                autoFocus
                className="icon-btn"
                aria-label="关闭"
                onClick={() => setExport(false)}
              >
                <X />
              </button>
            </div>
            <p>
              {s.title} · {s.id} · {timeLabel} {isEarth && zoneLabel(zone)}
            </p>
            {!isCase && (
              <>
                <label>
                  输出倍率{' '}
                  <select
                    value={scale}
                    onChange={(e) => setScale(+e.target.value)}
                  >
                    <option value={2}>2×</option>
                    <option value={3}>3×</option>
                  </select>
                </label>
                <Switch
                  label="透明背景"
                  on={transparent}
                  toggle={() => setTransparent(!transparent)}
                />
              </>
            )}
            <button
              className="primary"
              onClick={async () => {
                try {
                  const saved = await exportPNG(
                    snapshot(scale, transparent),
                    s.id + '-' + s.title + '.png',
                  )
                  if (saved) notify('场景截图已导出')
                  setExport(false)
                } catch {
                  notify('导出失败，请检查可用空间和保存位置')
                }
              }}
            >
              <Download />
              保存 PNG
            </button>
          </section>
        </div>
      )}
    </>
  )
}
