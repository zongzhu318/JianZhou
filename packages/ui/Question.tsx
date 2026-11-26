import { useState } from 'react'
import type { Quiz } from '../schema'
import { grade, type ResponseValue } from '../engine/grading'
const names = {
  multi: '多项选择',
  judgment: '判断',
  number: '数值填空',
  match: '配对连线',
  sort: '拖拽归类',
}
export function Question({
  q,
  index,
  total,
  submit,
}: {
  q: Quiz
  index: number
  total: number
  submit: (value: ResponseValue, correct: boolean) => boolean
}) {
  const [draft, setDraft] = useState<ResponseValue>(
      q.items ? q.items.map(() => -1) : q.kind === 'multi' ? [] : '',
    ),
    [checked, check] = useState<boolean | null>(null)
  function edit(v: ResponseValue) {
    setDraft(v)
    check(null)
  }
  function send(v: ResponseValue) {
    const ok = grade(q, v)
    if (submit(v, ok)) {
      setDraft(v)
      check(ok)
    }
  }
  function assign(i: number, j: number) {
    const a = [...(draft as number[])]
    a[i] = j
    edit(a)
  }
  const mapped = q.kind === 'match' || q.kind === 'sort',
    complex = q.kind === 'number' || q.kind === 'multi' || mapped
  return (
    <div className="quiz">
      <small>
        {q.kind ? names[q.kind] : '单项选择'} · {index + 1} / {total}
      </small>
      <h3>{q.prompt}</h3>
      {q.kind === 'number' ? (
        <label className="number-answer">
          <input
            type="number"
            step="any"
            value={String(draft)}
            aria-label="数值答案"
            onChange={(e) => edit(e.target.value)}
          />
          {q.unit}
        </label>
      ) : mapped ? (
        <>
          <div className="pool">
            {q.items!.map((item, i) => (
              <button
                draggable
                key={item}
                onDragStart={(e) =>
                  e.dataTransfer.setData('text/plain', String(i))
                }
              >
                {item}
              </button>
            ))}
          </div>
          {q.kind === 'sort' && (
            <div className="slots">
              {q.options.map((cat, j) => (
                <div
                  key={cat}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const v = e.dataTransfer.getData('text/plain'),
                      i = Number(v)
                    if (
                      v &&
                      Number.isInteger(i) &&
                      i >= 0 &&
                      i < q.items!.length
                    )
                      assign(i, j)
                  }}
                >
                  <b>{cat}</b>
                  <small>
                    {q
                      .items!.filter((_, i) => (draft as number[])[i] === j)
                      .join('、') || '拖到此处'}
                  </small>
                </div>
              ))}
            </div>
          )}
          <div className="mapping">
            {q.items!.map((item, i) => (
              <label key={item}>
                {item}
                <span>⟶</span>
                <select
                  aria-label={item + '对应项'}
                  value={(draft as number[])[i]}
                  onChange={(e) => assign(i, +e.target.value)}
                >
                  <option value={-1}>选择对应项</option>
                  {q.options.map((v, j) => (
                    <option key={j} value={j}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      ) : (
        <div className="choices">
          {q.options.map((opt, j) => (
            <button
              key={j}
              className={
                q.kind === 'multi'
                  ? (draft as number[]).includes(j)
                    ? 'selected'
                    : ''
                  : draft === j
                    ? checked
                      ? 'right'
                      : 'wrong'
                    : ''
              }
              onClick={() => {
                if (q.kind === 'multi') {
                  const a = draft as number[]
                  edit(a.includes(j) ? a.filter((v) => v !== j) : [...a, j])
                } else send(j)
              }}
            >
              {String.fromCharCode(65 + j)}　{opt}
            </button>
          ))}
        </div>
      )}
      {complex && (
        <button
          className="outline answer-submit"
          disabled={
            draft === '' ||
            (Array.isArray(draft) && (!draft.length || draft.includes(-1)))
          }
          onClick={() => send(draft)}
        >
          提交答案
        </button>
      )}
      {checked !== null && (
        <p className={'feedback ' + (checked ? '' : 'mistake')}>
          {checked ? '回答正确' : '已记入错题本'} · {q.explain}
        </p>
      )}
    </div>
  )
}
