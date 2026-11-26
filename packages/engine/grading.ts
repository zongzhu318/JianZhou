import type { Quiz } from '../schema/index.ts'
export type ResponseValue = number | string | number[]
export function grade(q: Quiz, answer: ResponseValue) {
  if (q.kind === 'number')
    return (
      typeof answer === 'string' &&
      answer.trim() !== '' &&
      Number.isFinite(Number(answer)) &&
      Math.abs(Number(answer) - q.value!) <= q.tolerance! + 1e-10
    )
  if (q.indices) {
    if (!Array.isArray(answer) || answer.length !== q.indices.length)
      return false
    if (q.kind === 'multi')
      return (
        new Set(answer).size === answer.length &&
        q.indices.every((i) => answer.includes(i))
      )
    return q.indices.every((v, i) => answer[i] === v)
  }
  return q.answer === answer
}
