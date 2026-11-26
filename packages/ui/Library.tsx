import { useState } from 'react'
import {
  Search,
  ArrowUpRight,
  Star,
  Globe2,
  Network,
  FunctionSquare,
  Atom,
  Layers3,
} from 'lucide-react'
import { group, scenes, subjects } from '../engine/catalog'
import type { Subject } from '../schema'
import { books, bookLabel, topicsForScene } from '../engine/textbooks'
export const icons = { A: Globe2, B: Network, C: FunctionSquare, D: Atom }
export function Library({
  initial,
  stars,
  open,
}: {
  initial: string
  stars: string[]
  open: (id: string) => void
}) {
  const [subject, setSubject] = useState(initial),
    [query, setQuery] = useState(''),
    [only, setOnly] = useState(false),
    [chapter, setChapter] = useState(''),
    [edition, setEdition] = useState('')
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const matches = (value: string) => words.every((word) => value.toLowerCase().includes(word))
  const subjectScenes = scenes.filter((s) => subject === 'all' || group(s) === subject)
  const editions = new Set(subjectScenes.flatMap((s) =>
    topicsForScene(s.id).flatMap((topic) => topic.sources.map((ref) => books[ref.book].edition)),
  ))
  const filtered = subjectScenes.flatMap((s) => {
    if ((chapter && s.chapter !== chapter) || (only && !stars.includes(s.id))) return []
    const description = [s.id, s.title, s.chapter, s.summary].join(' ')
    const topics = topicsForScene(s.id).filter((topic) => topic.sources.some((ref) =>
      (!edition || books[ref.book].edition === edition) &&
      matches([description, topic.title, topic.explanation, bookLabel(ref.book), ref.section].join(' ')),
    ))
    return topics.length || (!edition && matches(description)) ? [{ s, topics }] : []
  })
  return (
    <>
      <div className="page-title">
        <div className="kicker">
          <Layers3 />
          离线课程资源
        </div>
        <h1>课程库</h1>
        <p>按学科、专题或场景编号查找课堂演示。</p>
      </div>
      <div className="library-tools">
        <label className="search">
          <Search size={17} />
          <input
            placeholder="搜索知识点、教材版本或场景编号"
            aria-label="搜索课程"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          className={'outline ' + (only ? 'selected' : '')}
          onClick={() => setOnly(!only)}
        >
          <Star />
          已收藏
        </button>
      </div>
      <div className="subject-tabs">
        {['all', 'A', 'B', 'C', 'D'].map((k) => (
          <button
            key={k}
            className={k === subject ? 'active' : ''}
            onClick={() => {
              setSubject(k)
              setChapter('')
              setEdition('')
            }}
          >
            {k === 'all' ? '全部学科' : subjects[k as Subject]}
          </button>
        ))}
        <select
          value={chapter}
          aria-label="筛选专题"
          onChange={(e) => setChapter(e.target.value)}
        >
          <option value="">全部专题</option>
          {[
            ...new Set(
              scenes
                .filter((s) => subject === 'all' || group(s) === subject)
                .map((s) => s.chapter),
            ),
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={edition} aria-label="筛选教材版本" onChange={(e) => setEdition(e.target.value)}>
          <option value="">全部教材版本</option>
          {[...editions].sort((a, b) => a.localeCompare(b, 'zh-CN')).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      {subject === 'C' && <a className="text-link" href="#work/C-01/proofs?scope=all">查阅数学公式、定理与公理 <ArrowUpRight size={14}/></a>}
      <div className="result-count">{filtered.length} 个场景</div>
      <div className="catalog">
        {filtered.map(({ s, topics }) => {
          const I = icons[group(s)]
          return (
            <button key={s.id} onClick={() => open(s.id)}>
              <div className={'tile-icon tone' + group(s)}>
                <I />
              </div>
              <small>
                {s.id} · {s.chapter}
              </small>
              <h3>{s.title}</h3>
              <p>{s.summary}</p>
              {topics.length > 0 && (
                <p className="topic-match">教材补充 · {topics.map((topic) => topic.title).join('、')}</p>
              )}
              <ArrowUpRight className="link-arrow" />
            </button>
          )
        })}
      </div>
      {!filtered.length && (
        <div className="empty">没有匹配的场景，可调整筛选条件。</div>
      )}
    </>
  )
}
