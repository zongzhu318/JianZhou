import { useState } from 'react'
import { NotebookPen, Printer, ArrowUpRight, Trash2 } from 'lucide-react'
import { findScene } from '../engine/catalog'
import type { History, Note } from '../engine/storage'
export function Records({
  h,
  open,
  remove,
  review,
}: {
  review: (id: string, index: number) => void
  h: History
  open: (id: string, n?: Note) => void
  remove: (id: string) => void
}) {
  const [tab, setTab] = useState('场景笔记'),
    [selected, setSelected] = useState<string[]>([]),
    [del, setDel] = useState('')
  const latest = new Map(h.attempts.map((a) => [a.scene + '#' + a.index, a])),
    mistakes = [...latest.values()].filter((a) => !a.correct)
  return (
    <>
      <div className="page-title">
        <div className="kicker">
          <NotebookPen />
          本地学习档案
        </div>
        <h1>学习记录</h1>
        <p>回看课堂笔记、复习错题，或从上次的场景继续。</p>
      </div>
      <div className="record-stats">
        {[
          [h.visited.length, '已浏览场景'],
          [h.notes.length, '场景笔记'],
          [mistakes.length, '待复习错题'],
        ].map(([v, k]) => (
          <div key={k}>
            <b>{v}</b>
            <span>{k}</span>
          </div>
        ))}
      </div>
      <div className="mini-tabs">
        {['场景笔记', '错题本', '浏览历史'].map((k) => (
          <button
            className={tab === k ? 'active' : ''}
            key={k}
            onClick={() => setTab(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {tab === '场景笔记' && (
        <>
          {h.notes.length > 0 && (
            <button
              className="outline print-action"
              onClick={() => window.print()}
            >
              <Printer />
              {selected.length
                ? '打印所选 ' + selected.length + ' 条'
                : '打印全部笔记'}{' '}
              / 存为 PDF
            </button>
          )}
          <div className="notes-list">
            {h.notes.map((n) => (
              <article
                className={
                  'stored-note ' +
                  (selected.length && !selected.includes(n.id)
                    ? 'skip-print'
                    : '')
                }
                key={n.id}
              >
                <img src={n.image} alt="保存时的场景截图" />
                <div>
                  <small>
                    {new Date(n.date).toLocaleString('zh-CN')} · {n.scene}
                  </small>
                  <h3>{findScene(n.scene)?.title}</h3>
                  <p>{n.text}</p>
                  <small>
                    {findScene(n.scene)
                      ?.params.map(
                        (p) => p.label + ' ' + n.params[p.key] + p.unit,
                      )
                      .join(' · ')}{' '}
                    · t={Number(n.time.toFixed(2))}{' '}
                    {findScene(n.scene)?.clock.unit}
                  </small>
                  <footer>
                    <button onClick={() => open(n.scene, n)}>
                      恢复场景 <ArrowUpRight />
                    </button>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.includes(n.id)}
                        onChange={() =>
                          setSelected((old) =>
                            old.includes(n.id)
                              ? old.filter((k) => k !== n.id)
                              : [...old, n.id],
                          )
                        }
                      />
                      选择打印
                    </label>
                    <button
                      title="删除笔记"
                      onClick={() => {
                        if (del === n.id) {
                          remove(n.id)
                          setDel('')
                        } else setDel(n.id)
                      }}
                    >
                      <Trash2 />
                      {del === n.id ? '确认删除' : ''}
                    </button>
                  </footer>
                </div>
              </article>
            ))}
          </div>
          {!h.notes.length && (
            <div className="empty">
              尚无笔记。在工作台的「场景笔记」中保存当前画面和观察。
            </div>
          )}
        </>
      )}
      {tab === '错题本' &&
        (mistakes.length ? (
          mistakes.map((a) => (
            <button
              className="record-row"
              key={a.scene + a.index}
              onClick={() => review(a.scene, a.index)}
            >
              <span>
                <small>{findScene(a.scene)?.title}</small>
                <b>{findScene(a.scene)?.quiz[a.index].prompt}</b>
              </span>
              <ArrowUpRight />
            </button>
          ))
        ) : (
          <div className="empty">暂无待复习的错题。</div>
        ))}
      {tab === '浏览历史' &&
        [...h.visited].reverse().map((id) => (
          <button key={id} className="record-row" onClick={() => open(id)}>
            <span>
              {id}　{findScene(id)?.title}
            </span>
            <ArrowUpRight />
          </button>
        ))}
    </>
  )
}
