import type { Params, Scene } from '../schema/index.ts'

export type Paper = { title: string; kind: '高考真题' | '模拟题'; url: string }
export type Experiment = {
  scene: string
  observe: string
  params?: Params
  time?: number
  node?: number
}
export type DiagramMark = {
  shape: 'line' | 'arrow' | 'path' | 'area' | 'ellipse' | 'dot' | 'label'
  points: [number, number][]
  text?: string
}
type SolutionStep = { given: string; action: string; result: string }
export type ExamCase = {
  paper: string
  locator: string
  title: string
  prompt: string
  reasoning: string[]
  conclusion: string
  models: Experiment[]
  steps: SolutionStep[]
  diagram: { title: string; layers: DiagramMark[][] }
}
export type ExamCollection = {
  papers: Record<string, Paper>
  cases: ExamCase[]
}

export function validateExams(input: unknown, scenes: Scene[]): ExamCollection {
  const data = input as ExamCollection
  if (!data || !data.papers || !Array.isArray(data.cases)) throw Error('考题库结构无效')
  const byId = new Map(scenes.map((s) => [s.id, s]))
  const refs = new Set<string>()
  const used = new Set<string>()
  const nonempty = (s: unknown) => typeof s === 'string' && !!s.trim()
  for (const [id, paper] of Object.entries(data.papers)) {
    if (
      !nonempty(paper.title) ||
      !['高考真题', '模拟题'].includes(paper.kind) ||
      !/^https:\/\//.test(paper.url)
    )
      throw Error('试卷出处无效 ' + id)
  }
  for (const item of data.cases) {
    const ref = item.paper + ' ' + item.locator
    if (
      !Object.hasOwn(data.papers, item.paper) ||
      refs.has(ref) ||
      ![item.locator, item.title, item.prompt, item.conclusion].every(
        nonempty,
      ) ||
      !item.reasoning.length ||
      !item.reasoning.every(nonempty) ||
      !item.models.length
    )
      throw Error('考题解析无效 ' + ref)
    refs.add(ref)
    used.add(item.paper)
    if (
      !Array.isArray(item.steps) || item.steps.length < 2 ||
      !item.steps.every((s) => [s.given, s.action, s.result].every(nonempty)) ||
      !nonempty(item.diagram?.title) || item.diagram.layers.length !== item.steps.length
    ) throw Error('题目模型与解题步骤不匹配 ' + ref)
    const sizes = { line: 2, arrow: 2, ellipse: 2, label: 1, dot: 1 }
    for (const layer of item.diagram.layers) {
      if (!Array.isArray(layer) || !layer.length) throw Error('空的解题图层 ' + ref)
      for (const mark of layer) {
        const { shape, points } = mark
        if (
          !Array.isArray(points) ||
          !(shape === 'path' ? points.length >= 2 : shape === 'area' ? points.length >= 3 :
            Object.hasOwn(sizes, shape) && points.length === sizes[shape]) ||
          !points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) ||
          (shape === 'ellipse' && points[1].some((v) => v <= 0)) ||
          (shape === 'label' && !nonempty(mark.text))
        ) throw Error('题目模型图元无效 ' + ref)
      }
    }
    const seen = new Set<string>()
    for (const m of item.models) {
      const scene = byId.get(m.scene)
      if (!scene || seen.has(m.scene) || !nonempty(m.observe))
        throw Error('考题关联场景无效 ' + ref)
      seen.add(m.scene)
      if (
        m.time !== undefined &&
        (!Number.isFinite(m.time) ||
          m.time < scene.clock.min ||
          m.time > scene.clock.max)
      )
        throw Error('演示时刻越界 ' + ref)
      if (
        m.node !== undefined &&
        (scene.view !== 'case' ||
          !Number.isInteger(m.node) ||
          m.node < 0 ||
          m.node >= scene.stages!.length)
      )
        throw Error('案例知识节点无效 ' + ref)
      for (const [key, v] of Object.entries(m.params ?? {})) {
        const p = scene.params.find((p) => p.key === key)
        if (!p || !Number.isFinite(v) || v < p.min || v > p.max)
          throw Error('考题演示参数越界 ' + ref + ' ' + key)
      }
    }
  }
  if (used.size !== Object.keys(data.papers).length)
    throw Error('存在未使用的卷源')
  return data
}
