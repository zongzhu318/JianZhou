import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, Play } from 'lucide-react'
import { findScene } from '../engine/catalog'
import { casesForScene, examLink, examRef } from '../engine/examBank'
import type { ExamCase, Experiment, Paper } from '../engine/exams'
import { ExamDiagram } from './ExamDiagram'

const kinds = ['全部', '高考真题', '模拟题'] as const

function ExamCard({ item, model, paper, selected, initialStep, apply }: {
  item: ExamCase
  model: Experiment
  paper: Paper
  selected: boolean
  initialStep: number
  apply: (model: Experiment) => void
}) {
  const [step, setStep] = useState(() => Math.min(initialStep, item.steps.length - 1))
  const solution = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (selected) solution.current?.scrollIntoView({ block: 'start' })
  }, [selected])
  const current = item.steps[step]
  const last = step === item.steps.length - 1
  return (
    <article className="exam-case">
      <small>{paper.kind} · {paper.title} · {item.locator}</small>
      <h3>{item.title}</h3>
      <p>{item.prompt}</p>
      <details ref={solution} open={selected || undefined}>
        <summary><BookOpen size={14} />逐步推演</summary>
          <div className="exam-solution">
            <div className="exam-step-nav" role="group" aria-label="解题步骤">
              {item.steps.map((_, i) => (
                <button key={i} aria-current={i === step ? 'step' : undefined}
                  onClick={() => setStep(i)}>第 {i + 1} 步</button>
              ))}
            </div>
            <ExamDiagram item={item} step={step} />
            <div className="exam-step-text" aria-live="polite" aria-atomic="true">
              <h4>{current.action}</h4>
              <p>{current.given}</p>
              <p className="step-result">{current.result}</p>
            </div>
            <div className="exam-step-controls">
              <button className="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
                <ChevronLeft size={14} />上一步
              </button>
              <button className="outline" disabled={last} onClick={() => setStep(step + 1)}>
                下一步<ChevronRight size={14} />
              </button>
            </div>
            {last && (
              <div className="exam-answer">
                <p className="exam-conclusion"><b>结论</b>　{item.conclusion}</p>
                <ol>{item.reasoning.map((line) => <li key={line}>{line}</li>)}</ol>
              </div>
            )}
          </div>
      </details>
      <div className="exam-demo">
        <strong>知识点场景对照</strong>
        <p>{model.observe}</p>
        <button className="outline" onClick={() => apply(model)}>
          <Play size={13} />打开知识点场景
        </button>
        {item.models.length > 1 && (
          <div className="exam-related">
            <span>同题模型</span>
            {item.models.filter((m) => m.scene !== model.scene).map((m) => (
              <a key={m.scene} href={examLink(m.scene, item, step)}>{findScene(m.scene)?.title}</a>
            ))}
          </div>
        )}
      </div>
      <a href={paper.url} target="_blank" rel="noopener noreferrer">
        核对试题出处 <ExternalLink size={12} />
      </a>
    </article>
  )
}

export function ExamCases({ scene, apply, selected, initialStep = 0 }: {
  scene: string
  apply: (model: Experiment) => void
  selected?: string
  initialStep?: number
}) {
  const [filter, setFilter] = useState<(typeof kinds)[number]>('全部')
  const rows = casesForScene(scene)
  const visible = rows.filter((r) => filter === '全部' || r.paper.kind === filter)
  if (selected) visible.sort((a, b) =>
    Number(examRef(b.item) === selected) - Number(examRef(a.item) === selected))
  return (
    <div className="exam-cases">
      <div className="exam-filters" role="group" aria-label="试题来源类型">
        {kinds.map((k) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
            {k} {rows.filter((r) => k === '全部' || r.paper.kind === k).length}
          </button>
        ))}
      </div>
      {visible.map((row) => {
        const ref = examRef(row.item)
        return <ExamCard key={ref} {...row} selected={ref === selected}
          initialStep={ref === selected ? initialStep : 0} apply={apply} />
      })}
      {!visible.length && <p className="empty">本知识点尚未收录此类试题解析。</p>}
    </div>
  )
}
