import { lazy, Suspense } from 'react'
const KnowledgeChart = lazy(() =>
  import('./KnowledgeChart').then((m) => ({ default: m.KnowledgeChart })),
)
import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  GripVertical,
  BookOpen,
  GitBranch,
  Columns3,
  Layers3,
  Workflow,
  ChartColumn,
} from 'lucide-react'
import type { Scene } from '../schema'
export function CaseStudy({
  s,
  notify,
  demo,
}: {
  s: Scene
  demo?: { node: number; revision: number }
  notify: (v: string) => void
}) {
  const [mode, setMode] = useState('答题框架'),
    [slots, setSlots] = useState<(number | null)[]>([null, null, null]),
    [selected, setSelected] = useState<number | null>(null)
  const [tested, setTested] = useState(false),
    [card, setCard] = useState(0),
    [flip, setFlip] = useState(false),
    [node, setNode] = useState(0)
  useEffect(() => {
    if (demo) {
      setMode('导图')
      setNode(demo.node)
    }
  }, [demo])
  const stages = s.stages!,
    order = [2, 0, 1],
    isLocation =
      ['农业', '工业'].includes(s.chapter) && !['B-13', 'B-19'].includes(s.id)
  const names = isLocation
    ? ['主导因素', '配套条件', '限制因素']
    : ['线索一', '线索二', '线索三']
  const cards = [
    ...stages.map(([k, v]) => [k + '怎样影响本案例？', v]),
    ...stages.map(([k, v]) => [v + '。对应哪个要点？', k]),
    [s.quiz[0].prompt, s.quiz[0].options[s.quiz[0].answer]],
  ]
  const answer = stages.map(([key, v]) => key + '方面，' + v + '。').join('')
  function put(slot: number, id: number) {
    if (!Number.isInteger(id) || id < 0 || id > 2) return
    setSlots((old) =>
      old.map((v, i) => (i === slot ? id : v === id ? null : v)),
    )
    setSelected(null)
    setTested(false)
  }
  const stats =
    s.id === 'B-01'
      ? ([
          ['出生率', 18],
          ['死亡率', 7],
          ['自然增长率', 11],
        ] as const)
      : s.id === 'B-06'
        ? ([
            ['初期', 22],
            ['中期', 55],
            ['后期', 82],
          ] as const)
        : null
  return (
    <div className="case-card">
      <div className="section-title">
        <Workflow />
        <h3>案例研习</h3>
        <span>{s.chapter}</span>
      </div>
      <div className="mini-tabs">
        {[
          [Workflow, '答题框架'],
          [GitBranch, '导图'],
          [Columns3, '对照表'],
          [Layers3, '知识卡'],
          ...(stats ? [[ChartColumn, '图表']] : []),
        ].map(([I, m]) => {
          const Icon = I as typeof Workflow
          return (
            <button
              className={mode === m ? 'active' : ''}
              key={String(m)}
              onClick={() => setMode(String(m))}
            >
              <Icon size={14} />
              {String(m)}
            </button>
          )
        })}
      </div>
      {mode === '答题框架' && (
        <>
          <p>{s.summary}</p>
          <small>拖动因素到对应位置，也可以先点击因素，再点击槽位。</small>
          <div className="pool">
            {order.map((i) => (
              <button
                key={i}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData('text/plain', String(i))
                }
                onClick={() => setSelected(i)}
                className={selected === i ? 'selected' : ''}
              >
                <GripVertical size={13} />
                {stages[i][0]}
              </button>
            ))}
          </div>
          <div className="slots">
            {names.map((name, i) => (
              <button
                key={i}
                className={tested ? (slots[i] === i ? 'right' : 'wrong') : ''}
                onClick={() =>
                  selected !== null
                    ? put(i, selected)
                    : (setSelected(slots[i]),
                      setSlots((old) =>
                        old.map((v, j) => (i === j ? null : v)),
                      ),
                      setTested(false))
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  const v = e.dataTransfer.getData('text/plain')
                  if (v !== '') put(i, Number(v))
                }}
              >
                <strong>{name}</strong>
                <span>
                  {slots[i] === null ? '放入因素' : stages[slots[i]!][0]}
                </span>
                <small>{stages[i][1]}</small>
                {tested && (
                  <em>
                    {slots[i] === i
                      ? '匹配正确'
                      : '应选「' + stages[i][0] + '」'}
                  </em>
                )}
              </button>
            ))}
          </div>
          <button className="primary" onClick={() => setTested(true)}>
            <Check />
            核对框架
          </button>
          {tested && slots.every((v, i) => v === i) && (
            <div className="feedback">
              {answer}
              <button
                onClick={() =>
                  navigator.clipboard.writeText(answer).then(
                    () => notify('已复制答题框架'),
                    () => notify('复制不可用，可选中文字复制'),
                  )
                }
              >
                <Copy />
                复制
              </button>
            </div>
          )}
        </>
      )}
      {mode === '导图' && (
        <div className="mind">
          <b>{s.title}</b>
          <div>
            {stages.map(([k], i) => (
              <button
                className={node === i ? 'selected' : ''}
                key={k}
                onClick={() => setNode(i)}
              >
                {k}
              </button>
            ))}
          </div>
          <p>{stages[node][1]}</p>
        </div>
      )}
      {mode === '对照表' && (
        <table>
          <thead>
            <tr>
              <th>要点</th>
              <th>案例依据</th>
            </tr>
          </thead>
          <tbody>
            {stages.map(([k, v]) => (
              <tr key={k}>
                <th>{k}</th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {mode === '知识卡' && (
        <>
          <button className="flash" onClick={() => setFlip(!flip)}>
            <BookOpen />
            <small>
              第 {card + 1} / {cards.length} 张 · 点击翻面
            </small>
            <b>{cards[card][flip ? 1 : 0]}</b>
          </button>
          <button
            className="outline"
            onClick={() => {
              setCard((card + 1) % cards.length)
              setFlip(false)
            }}
          >
            下一张
          </button>
        </>
      )}
      {mode === '图表' && stats && (
        <div className="stat-bars">
          <small>
            {s.id === 'B-01'
              ? '本案例 · 千分率（‰）'
              : '城镇人口比重示例（%，教学假设数据）'}
          </small>
          <Suspense fallback={<p>正在绘制统计图…</p>}>
            <KnowledgeChart rows={stats} node={node} choose={setNode} />
          </Suspense>
          {stats.map(([k, v], i) => (
            <button key={k} onClick={() => setNode(i)}>
              <b>{k}</b>
              {v}
            </button>
          ))}
          <p>
            {s.id === 'B-01'
              ? ['单位人口中的出生数', '单位人口中的死亡数', '出生率减死亡率'][
                  node
                ]
              : stages[node][1]}
          </p>
        </div>
      )}
    </div>
  )
}
