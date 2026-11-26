import bank from '../../content/exams/cases.json'
import { scenes } from './catalog'
import { validateExams, type ExamCase } from './exams'

export const examBank = validateExams(bank, scenes)
export function examRef(item: ExamCase) {
  return item.paper + '/' + item.locator
}
export function examLink(scene: string, item?: ExamCase, step = 0) {
  const query = new URLSearchParams()
  if (item) {
    query.set('ref', examRef(item))
    if (step > 0) query.set('step', String(step + 1))
  }
  return (
    '#work/' +
    scene +
    '/exams' +
    (item ? '?' + query : '')
  )
}
export function casesForScene(scene: string) {
  return examBank.cases.flatMap((item) => {
    const model = item.models.find((m) => m.scene === scene)
    return model ? [{ item, model, paper: examBank.papers[item.paper] }] : []
  })
}
