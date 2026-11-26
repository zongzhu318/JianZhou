import { useMemo, useState } from 'react'
import katex from 'katex'
import { ArrowLeft, ArrowRight, Search } from 'lucide-react'
import entries from '../../content/math-proofs.json'
import { proofFigure, type ProofPoint } from '../math-core/proofFigures'

type Entry = (typeof entries)[number]
const kinds = ['公式', '定理', '公理']

function Equation({ tex }: { tex: string }) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        output: 'mathml',
        displayMode: true,
        trust: false,
      }),
    [tex],
  )
  return (
    <div
      className="proof-equation"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function ProofDiagram({ proof, step }: { proof: Entry; step: number }) {
  const figure = useMemo(() => proofFigure(proof.model!), [proof])
  const [angle, setAngle] = useState(32)
  const yaw = (angle * Math.PI) / 180,
    pitch = 0.43
  const project = ([x, y, z = 0]: ProofPoint) =>
    figure.spatial
      ? [
          x * Math.cos(yaw) - y * Math.sin(yaw),
          (x * Math.sin(yaw) + y * Math.cos(yaw)) * Math.sin(pitch) -
            z * Math.cos(pitch),
        ]
      : [x, -y]
  const all = figure.layers.flat().flatMap((shape) => shape.points.map(project))
  const xs = all.map((p) => p[0]),
    ys = all.map((p) => p[1])
  const xmin = Math.min(...xs),
    xmax = Math.max(...xs),
    ymin = Math.min(...ys),
    ymax = Math.max(...ys)
  const scale = Math.min(
    350 / Math.max(0.2, xmax - xmin),
    142 / Math.max(0.2, ymax - ymin),
  )
  function position(point: ProofPoint) {
    const [x, y] = project(point)
    return [
      205 + (x - (xmin + xmax) / 2) * scale,
      93 + (y - (ymin + ymax) / 2) * scale,
    ]
  }
  const visible = figure.layers
    .slice(0, step + 1)
    .flatMap((layer, i) => layer.map((shape) => ({ shape, i })))
  return (
    <figure className="proof-diagram">
      <svg
        viewBox="0 0 410 190"
        role="img"
        aria-label={proof.title + '，' + proof.steps[step].title}
      >
        {(['face', 'line', 'point'] as const).map((kind) =>
          visible
            .filter((m) => m.shape.kind === kind)
            .map(({ shape, i }, j) => {
              const points = shape.points.map(position)
              const color = i === step ? '#126a50' : '#5a7582'
              if (shape.kind === 'point') {
                const [x, y] = points[0]
                return (
                  <g key={kind + j} fill={color}>
                    <circle cx={x} cy={y} r="3.2" />
                    <text x={x + 5} y={y - 6}>
                      {shape.label}
                    </text>
                  </g>
                )
              }
              const Tag = shape.kind === 'face' ? 'polygon' : 'polyline'
              return (
                <Tag
                  key={kind + j}
                  points={points.join(' ')}
                  stroke={color}
                  strokeWidth={i === step ? 2.3 : 1.4}
                  fill={shape.kind === 'face' ? color : 'none'}
                  fillOpacity=".13"
                  strokeDasharray={shape.dashed ? '4 4' : undefined}
                />
              )
            }),
        )}
      </svg>
      <figcaption>
        {figure.spatial ? '三维模型' : '平面图'} · {proof.steps[step].title}
      </figcaption>
      {figure.spatial && (
        <label>
          旋转视角{' '}
          <input
            type="range"
            aria-label="旋转证明模型"
            min="-180"
            max="180"
            value={angle}
            onChange={(e) => setAngle(+e.target.value)}
          />
          <output>{angle}°</output>
        </label>
      )}
    </figure>
  )
}

function ProofReader({ proof }: { proof: Entry }) {
  const [step, setStep] = useState(0)
  const current = proof.steps[step]
  return (
    <article className="proof-reader">
      <header>
        <small>
          {proof.scene} · {proof.kind}
        </small>
        <h3>{proof.title}</h3>
      </header>
      <p className="proof-condition">
        <b>适用条件</b>
        {proof.condition}
      </p>
      <Equation tex={proof.claim} />
      <h4>{proof.kind === '公理' ? '公理说明与应用' : '逐步推导'}</h4>
      <div className="proof-navigation">
        <button
          className="outline"
          disabled={step === 0}
          onClick={() => setStep(step - 1)}
        >
          <ArrowLeft />
          上一步
        </button>
        <span aria-live="polite">
          第 {step + 1} / {proof.steps.length} 步
        </span>
        <button
          className="outline"
          disabled={step === proof.steps.length - 1}
          onClick={() => setStep(step + 1)}
        >
          下一步
          <ArrowRight />
        </button>
      </div>
      <section className="proof-current" aria-live="polite">
        <h4>{current.title}</h4>
        <p>{current.reason}</p>
        <Equation tex={current.math} />
      </section>
      {proof.model && <ProofDiagram proof={proof} step={step} />}
      <details className="proof-all">
        <summary>
          查看完整{proof.kind === '公理' ? '说明' : '推导'}（
          {proof.steps.length} 步）
        </summary>
        <ol>
          {proof.steps.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
              >
                {s.title}
              </button>
              <p>{s.reason}</p>
              <Equation tex={s.math} />
            </li>
          ))}
        </ol>
      </details>
    </article>
  )
}

export function MathProofs({ scene, all }: { scene: string; all: boolean }) {
  const [scope, setScope] = useState(all ? 'all' : 'scene'),
    [kind, setKind] = useState(''),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState('')
  const filtered = entries.filter(
    (p) =>
      (scope === 'all' || p.scene === scene) &&
      (!kind || p.kind === kind) &&
      query
        .trim()
        .split(/\s+/)
        .every((word) =>
          [p.title, p.condition, p.scene, p.kind]
            .join(' ')
            .toLowerCase()
            .includes(word.toLowerCase()),
        ),
  )
  const proof = filtered.find((p) => p.title === selected) ?? filtered[0]
  return (
    <section className="guide-body math-proofs" aria-label="数学公式与证明">
      <div className="proof-filters">
        <label>
          范围
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="scene">本场景</option>
            <option value="all">全部高中数学</option>
          </select>
        </label>
        <label>
          类型
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">全部类型</option>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="search">
          <Search />
          <input
            aria-label="搜索数学推导"
            placeholder="搜索名称或条件"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {proof ? (
        <>
          <label className="proof-picker">
            推导条目（{filtered.length}）
            <select
              value={proof.title}
              onChange={(e) => setSelected(e.target.value)}
            >
              {filtered.map((p) => (
                <option key={p.title}>{p.title}</option>
              ))}
            </select>
          </label>
          <ProofReader key={proof.title} proof={proof} />
        </>
      ) : (
        <p role="status">没有匹配的条目，可调整范围、类型或搜索词。</p>
      )}
    </section>
  )
}
