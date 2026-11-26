import { parseExpression } from '../math-core/expression.ts'
import type { Timeline } from '../engine/clock.ts'
export type Subject = 'A' | 'B' | 'C' | 'D'
export type Param = {
  choices?: string[]
  key: string
  label: string
  min: number
  max: number
  step: number
  value: number
  unit: string
}
export type Params = Record<string, number>
export type Quiz = {
  kind?: 'number' | 'multi' | 'judgment' | 'match' | 'sort'
  indices?: number[]
  items?: string[]
  value?: number
  tolerance?: number
  unit?: string
  prompt: string
  options: string[]
  answer: number
  explain: string
}
export type Scene = {
  formula?: string
  expression?: string
  id: string
  title: string
  chapter: string
  view: 'earth' | 'astronomy' | 'atlas' | 'sequence' | 'case' | 'solid' | 'model'
  summary: string
  params: Param[]
  clock: Timeline
  pitfalls: string[]
  quiz: Quiz[]
  stages?: [string, string][]
  links?: { to: string; label: string; carry: Record<string, string> }[]
  presets?: { label: string; params: Params; time: number }[]
}
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error('课程包校验失败 · ' + msg)
}
function obj(
  v: unknown,
  required: string[],
  optional: string[] = [],
): asserts v is Record<string, unknown> {
  check(v && typeof v === 'object' && !Array.isArray(v), '应为对象')
  check(
    required.every((k) => Object.hasOwn(v, k)) &&
      Object.keys(v).every((k) => required.includes(k) || optional.includes(k)),
    '字段缺失或未知',
  )
}
const str = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0
const finite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v)
const list = (v: unknown): v is unknown[] => Array.isArray(v) && v.length > 0
export function validatePack(input: unknown): Scene[] {
  obj(input, ['schemaVersion', 'engineRange', 'subject', 'scenes'])
  check(input.schemaVersion === 1 && input.engineRange === '1.x', '版本不兼容')
  check(
    str(input.subject) &&
      ['A', 'B', 'C', 'D'].includes(input.subject) &&
      list(input.scenes),
    '学科或场景列表',
  )
  const ids = new Set<string>()
  for (const s of input.scenes) {
    obj(
      s,
      [
        'id',
        'title',
        'chapter',
        'view',
        'summary',
        'params',
        'clock',
        'pitfalls',
        'quiz',
      ],
      ['stages', 'presets', 'links', 'formula', 'expression'],
    )
    check(
      str(s.id) &&
        new RegExp('^' + input.subject + '-[0-9]{2}$').test(s.id) &&
        !ids.has(s.id),
      '场景编号重复或无效',
    )
    ids.add(s.id)
    check(
      [s.title, s.chapter, s.summary].every(str) &&
        ['earth', 'astronomy', 'atlas', 'sequence', 'case', 'solid', 'model'].includes(
          String(s.view),
        ),
      '场景类型与描述',
    )
    check(Array.isArray(s.params), '参数列表')
    const keys = new Set<string>()
    for (const p of s.params) {
      obj(
        p,
        ['key', 'label', 'min', 'max', 'step', 'value', 'unit'],
        ['choices'],
      )
      if (p.choices !== undefined)
        check(
          list(p.choices) &&
            p.choices.every(str) &&
            p.min === 0 &&
            p.max === p.choices.length - 1 &&
            p.step === 1,
          '参数选项',
        )
      check(
        str(p.key) &&
          ['a', 'b', 'lat', 'lon', 'utc', 'day', 'tilt', 'e', 'mode'].includes(
            p.key,
          ) &&
          !keys.has(p.key) &&
          str(p.label) &&
          typeof p.unit === 'string',
        '参数键或名称',
      )
      keys.add(p.key)
      check(
        finite(p.min) &&
          finite(p.max) &&
          finite(p.step) &&
          finite(p.value) &&
          p.min <= p.value &&
          p.value <= p.max &&
          p.step > 0,
        '参数范围',
      )
    }
    const c = s.clock
    obj(c, ['min', 'max', 'step', 'speed', 'unit', 'markers'])
    check(
      finite(c.min) &&
        finite(c.max) &&
        c.max > c.min &&
        finite(c.step) &&
        c.step > 0 &&
        finite(c.speed) &&
        c.speed > 0 &&
        str(c.unit),
      '时间轴范围',
    )
    check(
      Array.isArray(c.markers) &&
        c.markers.every(
          (m) =>
            Array.isArray(m) &&
            m.length === 2 &&
            finite(m[0]) &&
            m[0] >= Number(c.min) &&
            m[0] <= Number(c.max) &&
            str(m[1]),
        ),
      '时间标记',
    )
    check(
      list(s.pitfalls) && s.pitfalls.every(str) && list(s.quiz),
      '易错点与练习',
    )
    for (const q of s.quiz) {
      obj(
        q,
        ['prompt', 'options', 'answer', 'explain'],
        ['kind', 'indices', 'items', 'value', 'tolerance', 'unit'],
      )
      check(
        str(q.prompt) &&
          str(q.explain) &&
          Array.isArray(q.options) &&
          q.options.every(str) &&
          finite(q.answer),
        '题目格式',
      )
      const opts = q.options
      if (q.kind === 'number')
        check(
          finite(q.value) &&
            finite(q.tolerance) &&
            q.tolerance >= 0 &&
            typeof q.unit === 'string',
          '数值答案',
        )
      else {
        check(
          opts.length >= 2 &&
            Number.isInteger(q.answer) &&
            q.answer >= 0 &&
            q.answer < opts.length,
          '选项',
        )
        if (q.kind === 'multi' || q.kind === 'match' || q.kind === 'sort') {
          check(
            list(q.indices) &&
              q.indices.every(
                (v) =>
                  Number.isInteger(v) &&
                  Number(v) >= 0 &&
                  Number(v) < opts.length,
              ),
            '答案索引',
          )
          if (q.kind !== 'multi')
            check(
              list(q.items) &&
                q.items.every(str) &&
                q.items.length === q.indices.length,
              '配对题干',
            )
        } else check(q.kind === undefined || q.kind === 'judgment', '题型')
      }
    }
    if (s.expression !== undefined) {
      check(str(s.expression) && s.expression.length <= 160, '表达式')
      parseExpression(s.expression)
    }
    if (s.formula !== undefined)
      check(str(s.formula) && s.formula.length <= 240, '公式')
    if (s.links !== undefined) {
      check(list(s.links), '关联场景')
      for (const link of s.links) {
        obj(link, ['to', 'label', 'carry'])
        check(str(link.to) && str(link.label), '关联目标')
        obj(
          link.carry,
          [],
          ['a', 'b', 'lat', 'lon', 'utc', 'day', 'tilt', 'e', 'mode'],
        )
        check(
          Object.values(link.carry).every((key) => str(key) && keys.has(key)),
          '关联参数',
        )
      }
    }
    if (s.presets !== undefined) {
      check(list(s.presets), '课堂预设')
      for (const v of s.presets) {
        obj(v, ['label', 'params', 'time'])
        obj(v.params, [], [...keys])
        check(
          str(v.label) && finite(v.time) && v.time >= c.min && v.time <= c.max,
          '预设时刻',
        )
        for (const [key, n] of Object.entries(v.params)) {
          const p = (s.params as Param[]).find((p) => p.key === key)!
          check(finite(n) && n >= p.min && n <= p.max, '预设参数')
        }
      }
    }
    if (s.view === 'case' || s.view === 'sequence' || s.stages)
      check(
        list(s.stages) &&
          s.stages.length === 3 &&
          s.stages.every(
            (row) => Array.isArray(row) && row.length === 2 && row.every(str),
          ),
        '知识节点',
      )
  }
  return input.scenes as Scene[]
}
