import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Check,
  FolderOpen,
  HardDrive,
  LayoutDashboard,
  LibraryBig,
  Menu,
  MonitorPlay,
  NotebookText,
  PanelLeftClose,
  PanelLeftOpen,
  PanelTop,
} from 'lucide-react'
import { scenes, subjects, group, findScene } from '../engine/catalog'
import {
  loadHistory,
  saveHistory,
  type History,
  type Note,
} from '../engine/storage'
import { Workbench } from '../ui/Workbench'
import { Library, icons } from '../ui/Library'
import { Records } from '../ui/Records'
import type { Subject, Params } from '../schema'
import { logEvent } from '../engine/diagnostics'
import notices from './notices'
import './style.css'
type Page = 'work' | 'library' | 'records'
function parseRoute(h: History) {
  const [path, query] = location.hash.slice(1).split('?')
  const [page, id, tab] = path.split('/')
  const params = new URLSearchParams(query)
  const step = Number(params.get('step'))
  return {
    page: (page === 'library' || page === 'records' ? page : 'work') as Page,
    id: findScene(id) ? id : h.last,
    proofsFirst: page === 'work' && tab === 'proofs' && findScene(id)?.id[0] === 'C'
      ? (params.get('scope') === 'all' ? 'all' as const : 'scene' as const) : undefined,
    exam:
      page === 'work' && tab === 'exams'
        ? (params.get('ref') ?? '')
        : undefined,
    examStep: Number.isSafeInteger(step) && step > 0 ? step - 1 : 0,
    filter: ['A', 'B', 'C', 'D'].includes(id) ? id : 'all',
  }
}
class Boundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' }
  static getDerivedStateFromError(e: Error) {
    return { error: e.message }
  }
  componentDidCatch(e: Error) {
    logEvent(location.hash, '渲染异常', undefined, e.stack?.slice(0, 1800))
  }
  render() {
    return this.state.error ? (
      <main>
        <h1>场景载入失败</h1>
        <p>{this.state.error}</p>
        <button
          onClick={() => {
            location.hash = 'work/A-02'
            location.reload()
          }}
        >
          返回地球运动
        </button>
      </main>
    ) : (
      this.props.children
    )
  }
}
function App() {
  const [history, setHistory] = useState(loadHistory),
    historyRef = useRef(history),
    [route, setRoute] = useState(() => parseRoute(history)),
    [restore, setRestore] = useState<Note>(),
    [carry, setCarry] = useState<Params>(),
    [openNo, setOpenNo] = useState(0)
  const [quizFirst, setQuizFirst] = useState<number>(),
    [drawer, setDrawer] = useState(false),
    [classroom, setClassroom] = useState(false),
    [collapsed, collapse] = useState(false),
    [toast, setToast] = useState(''),
    [about, setAbout] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(),
    content = useRef<HTMLElement>(null)
  const s = findScene(route.id) ?? findScene(history.last)!,
    active = group(s),
    chapter = scenes.filter(
      (v) => v.chapter === s.chapter && group(v) === active,
    )
  function notify(msg: string) {
    setToast(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(''), 3000)
  }
  function change(fn: (v: History) => History) {
    const latest = loadHistory(),
      next = fn(latest)
    try {
      saveHistory(next)
      setHistory(next)
      historyRef.current = next
      return true
    } catch {
      notify('本地存储写入失败，请检查剩余空间')
      return false
    }
  }
  const visit = (id: string) =>
    change((v) => ({
      ...v,
      last: id,
      visited: [...v.visited.filter((k) => k !== id), id],
    }))
  function navigate(page: Page, id: string = route.id, filter = 'all') {
    const hash =
      page === 'work'
        ? 'work/' + id
        : page === 'library'
          ? 'library/' + filter
          : 'records'
    window.history.pushState(null, '', '#' + hash)
    setRoute({ page, id, filter, proofsFirst: undefined, exam: undefined, examStep: 0 })
    setDrawer(false)
    content.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }
  function open(id: string, n?: Note, patch?: Params, question?: number) {
    setCarry(patch)
    setQuizFirst(question)
    setRestore(n)
    setOpenNo((k) => k + 1)
    visit(id)
    navigate('work', id)
  }
  useEffect(() => {
    if (route.page === 'work') visit(s.id)
    function pop() {
      const next = parseRoute(historyRef.current)
      setRoute(next)
      if (next.page === 'work') visit(next.id)
      setRestore(undefined)
      setCarry(undefined)
      setQuizFirst(undefined)
      setOpenNo((k) => k + 1)
      setDrawer(false)
    }
    function sync(e: StorageEvent) {
      if (e.key === 'jianzhou.workbench.v1') {
        const h = loadHistory()
        historyRef.current = h
        setHistory(h)
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setClassroom(false)
        setDrawer(false)
        setAbout(false)
      }
    }
    window.addEventListener('hashchange', pop)
    window.addEventListener('storage', sync)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('hashchange', pop)
      window.removeEventListener('storage', sync)
      window.removeEventListener('keydown', escape)
      clearTimeout(timer.current)
    }
  }, [])
  const pageTitle =
    route.page === 'work'
      ? '场景工作台'
      : route.page === 'library'
        ? '课程库'
        : '学习记录'
  return (
    <div
      className={
        'shell ' +
        (classroom ? 'classroom ' : '') +
        (drawer ? 'drawer-open ' : '') +
        (collapsed ? 'collapsed' : '')
      }
    >
      {drawer && (
        <button
          className="scrim"
          aria-label="关闭导航"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('work', s.id)}>
          <img src="/mark.svg" alt="" />
          <span>
            简宙<small>SCIENCE STUDIO</small>
          </span>
        </button>
        <div className="side-scroll">
          <div className="side-section">
            <h5>教学空间</h5>
            {[
              [LayoutDashboard, '场景工作台', 'work'],
              [LibraryBig, '课程库', 'library'],
              [NotebookText, '学习记录', 'records'],
            ].map(([I, title, page]) => {
              const Icon = I as typeof BookOpen
              return (
                <button
                  key={String(page)}
                  className={
                    'nav-item ' + (route.page === page ? 'active' : '')
                  }
                  onClick={() => navigate(page as Page)}
                >
                  <Icon />
                  {String(title)}
                  {route.page === page && <i />}
                </button>
              )
            })}
          </div>
          <div className="side-section subjects">
            <h5>学科模块</h5>
            {(Object.keys(subjects) as Subject[]).map((k) => {
              const I = icons[k]
              return (
                <button
                  key={k}
                  className={
                    'nav-item ' +
                    ((route.page === 'work' && k === active) ||
                    (route.page === 'library' && k === route.filter)
                      ? 'current'
                      : '')
                  }
                  onClick={() => navigate('library', s.id, k)}
                >
                  <span className={'subject-icon tone' + k}>
                    <I />
                  </span>
                  {subjects[k]}
                  <small>{scenes.filter((s) => group(s) === k).length}</small>
                </button>
              )
            })}
          </div>
          {route.page === 'work' && (
            <div className="side-section current-chapter">
              <h5>当前专题</h5>
              <div className="chapter-label">
                <FolderOpen />
                {s.chapter}
                <ChevronDown />
              </div>
              {chapter.map((v) => (
                <button
                  className={'lesson-link ' + (v.id === s.id ? 'active' : '')}
                  key={v.id}
                  onClick={() => open(v.id)}
                >
                  <i />
                  {v.title}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="side-foot">
          <span className="offline-icon">
            <HardDrive />
          </span>
          <button
            className="local-info"
            title="查看版本与素材来源"
            onClick={() => setAbout(true)}
          >
            <b>本地工作空间</b>
            <small>
              <i />
              离线可用
            </small>
          </button>
          <button
            className="subtle-icon"
            title="收起侧栏"
            onClick={() => {
              collapse(true)
              setDrawer(false)
            }}
          >
            <PanelLeftClose />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div>
            <button
              className="mobile-menu subtle-icon"
              aria-label="展开导航"
              onClick={() => {
                collapse(false)
                setDrawer(!drawer)
              }}
            >
              <Menu />
            </button>
            {collapsed && !classroom && (
              <button
                className="subtle-icon"
                aria-label="展开侧栏"
                onClick={() => collapse(false)}
              >
                <PanelLeftOpen />
              </button>
            )}
            <span className="crumb-root">
              <PanelTop />
              教学空间
            </span>
            <ChevronRight />
            <b>{pageTitle}</b>
          </div>
          <div>
            <span className="online">
              <i />
              离线就绪
            </span>
            <span className="top-sep" />
            <button
              className="class-btn"
              onClick={() => setClassroom(!classroom)}
            >
              <MonitorPlay />
              {classroom ? '退出课堂' : '课堂模式'}
            </button>
          </div>
        </header>
        <main ref={content}>
          <div className="page-content">
            {route.page === 'work' ? (
              <Workbench
                key={s.id + '/' + openNo}
                s={s}
                h={history}
                open={open}
                change={change}
                notify={notify}
                restore={restore}
                carry={carry}
                quizFirst={quizFirst}
                proofsFirst={route.proofsFirst}
                exam={route.exam}
                examStep={route.examStep}
              />
            ) : route.page === 'library' ? (
              <Library
                key={route.filter}
                initial={route.filter}
                stars={history.stars}
                open={open}
              />
            ) : (
              <Records
                h={history}
                review={(id, i) => open(id, undefined, undefined, i)}
                open={open}
                remove={(id) =>
                  change((v) => ({
                    ...v,
                    notes: v.notes.filter((n) => n.id !== id),
                  }))
                }
              />
            )}
          </div>
        </main>
      </div>
      {about && (
        <div className="overlay">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="本地工作空间"
            className="modal about"
          >
            <h2>本地工作空间</h2>
            <p>简宙 0.1.0 · 课程引擎 1.x</p>
            <p>
              内置 {scenes.length} 个场景，学习记录保存在当前设备。海岸线采用
              Natural Earth 公共领域数据。
            </p>
            <details>
              <summary>第三方组件与许可</summary>
              <pre>{notices}</pre>
            </details>
            <button
              autoFocus
              className="primary"
              onClick={() => setAbout(false)}
            >
              关闭
            </button>
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <App />
  </Boundary>,
)
