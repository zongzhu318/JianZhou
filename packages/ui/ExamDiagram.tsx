import { useId } from 'react'
import type { DiagramMark, ExamCase } from '../engine/exams'

function Mark({ mark, arrowId }: { mark: DiagramMark; arrowId: string }) {
  const { shape, points } = mark
  const [x, y] = points[0]
  switch (shape) {
    case 'label':
      return <text x={x} y={y} textAnchor="middle">{mark.text}</text>
    case 'dot':
      return <circle cx={x} cy={y} r={3.5} fill="currentColor" />
    case 'ellipse':
      return <ellipse cx={x} cy={y} rx={points[1][0]} ry={points[1][1]} />
    case 'arrow':
    case 'line':
      return (
        <line x1={x} y1={y} x2={points[1][0]} y2={points[1][1]}
          markerEnd={shape === 'arrow' ? 'url(#' + arrowId + ')' : undefined} />
      )
    case 'area':
      return <polygon points={points.join(' ')} fill="currentColor" fillOpacity=".12" />
    case 'path':
      return <polyline points={points.join(' ')} />
  }
}

export function ExamDiagram({ item, step }: { item: ExamCase; step: number }) {
  const id = useId()
  return (
    <figure className="exam-diagram">
      <figcaption>{item.diagram.title}</figcaption>
      <svg viewBox="-12 -4 528 214" role="img"
        aria-label={item.diagram.title + ' · ' + item.steps[step].result}>
        <defs>
          <marker id={id} markerWidth="6" markerHeight="6" refX="5.5" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6 Z" fill="context-stroke" />
          </marker>
        </defs>
        {item.diagram.layers.slice(0, step + 1).map((marks, index) => (
          <g key={index} className={index === step ? 'current-layer' : 'past-layer'}
            data-layer={index + 1} fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round">
            {marks.map((mark, i) => <Mark key={i} mark={mark} arrowId={id} />)}
          </g>
        ))}
      </svg>
    </figure>
  )
}
