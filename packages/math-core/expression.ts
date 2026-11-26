import {
  create,
  parseDependencies,
  addDependencies,
  subtractDependencies,
  multiplyDependencies,
  divideDependencies,
  powDependencies,
  sinDependencies,
  cosDependencies,
  tanDependencies,
  unaryMinusDependencies,
  unaryPlusDependencies,
} from 'mathjs/number'
const math = create({
  parseDependencies,
  addDependencies,
  subtractDependencies,
  multiplyDependencies,
  divideDependencies,
  powDependencies,
  sinDependencies,
  cosDependencies,
  tanDependencies,
  unaryMinusDependencies,
  unaryPlusDependencies,
})
const cache = new Map<string, (x: number, a: number, b: number) => number>()
export function parseExpression(source: string) {
  const hit = cache.get(source)
  if (hit) return hit
  if (source.length > 160) throw Error('表达式过长')
  const node = math.parse!(source),
    symbols = new Set(['x', 'a', 'b', 'sin', 'cos', 'tan'])
  node.traverse((child) => {
    if (
      ![
        'OperatorNode',
        'ConstantNode',
        'FunctionNode',
        'SymbolNode',
        'ParenthesisNode',
      ].includes(child.type)
    )
      throw Error('课程表达式包含未知节点')
    if (
      child.type === 'SymbolNode' &&
      !symbols.has((child as { name?: string }).name ?? '')
    )
      throw Error('未知变量')
    if (
      child.type === 'FunctionNode' &&
      !['sin', 'cos', 'tan'].includes((child as { name?: string }).name ?? '')
    )
      throw Error('未知函数')
    if (
      child.type === 'OperatorNode' &&
      !['+', '-', '*', '/', '^'].includes((child as { op?: string }).op ?? '')
    )
      throw Error('未知运算符')
    if (
      child.type === 'ConstantNode' &&
      typeof (child as { value?: unknown }).value !== 'number'
    )
      throw Error('仅接受数值常量')
  })
  const compiled = node.compile(),
    evaluate = (x: number, a: number, b: number) =>
      Number(compiled.evaluate({ x, a, b }))
  cache.set(source, evaluate)
  return evaluate
}
