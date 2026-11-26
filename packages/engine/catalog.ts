import A from '../../content/A.json'
import B from '../../content/B.json'
import C from '../../content/C.json'
import D from '../../content/D.json'
import { validatePack, type Scene, type Subject } from '../schema'
export const scenes = [A, B, C, D].flatMap(validatePack)
export const subjects: Record<Subject, string> = {
  A: '自然地理',
  B: '人文地理',
  C: '数学',
  D: '物理',
}
export const group = (s: Scene) => s.id[0] as Subject
export const defaults = (s: Scene) =>
  Object.fromEntries(s.params.map((p) => [p.key, p.value]))
export const startTime = (s: Scene) =>
  s.view === 'astronomy'
    ? 5
    : s.clock.unit === 'h'
      ? 12
      : s.clock.unit === '日'
        ? 172
        : s.clock.min
export const findScene = (id: string) => scenes.find((s) => s.id === id)

for (const s of scenes)
  for (const link of s.links ?? []) {
    const target = findScene(link.to)
    if (
      !target ||
      !Object.keys(link.carry).every((key) =>
        target.params.some((p) => p.key === key),
      )
    )
      throw Error('课程链接无效：' + s.id)
  }
