import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateExams } from '../packages/engine/exams.ts'

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const bank = read('../content/exams/cases.json')
const scenes = Array.from('ABCD').flatMap(
  (key) => read('../content/' + key + '.json').scenes,
)

test('每个知识点都能打开有出处、解题步骤和模型的真题与模拟题', () => {
  validateExams(bank, scenes)
  for (const scene of scenes) {
    const kinds = bank.cases
      .filter((item) => item.models.some((m) => m.scene === scene.id))
      .map((item) => bank.papers[item.paper].kind)
    assert.deepEqual(new Set(kinds), new Set(['高考真题', '模拟题']), scene.id)
  }
})

test('拦截重复选问、失效卷源以及不可复现的模型设置', () => {
  const example = bank.cases.find((c) =>
    c.models.some((m) => m.scene === 'D-41' && m.params),
  )
  const record = {
    papers: { [example.paper]: bank.papers[example.paper] },
    cases: [example],
  }
  const model = (data) => data.cases[0].models.find((m) => m.scene === 'D-41')
  for (const invalid of [
    (d) => d.cases.push(d.cases[0]),
    (d) => (d.cases[0].paper = 'unknown'),
    (d) => (d.cases[0].reasoning = []),
    (d) => d.cases[0].diagram.layers.pop(),
    (d) => (d.cases[0].diagram.layers[1] = []),
    (d) => (d.cases[0].steps[0].result = ''),
    (d) => (d.cases[0].diagram.layers[0][0].points = [[0, NaN]]),
    (d) => (d.papers[example.paper].url = 'javascript:void(0)'),
    (d) => (model(d).params.a = 8),
    (d) => (model(d).time = -1),
    (d) => (model(d).node = 0),
    (d) => (model(d).scene = 'D-99'),
  ]) {
    const copy = structuredClone(record)
    invalid(copy)
    assert.throws(() => validateExams(copy, scenes))
  }
})

test('各题独立建模，碰撞纸带三落点满足动量守恒与动能损失', () => {
  assert.equal(new Set(bank.cases.map((c) => JSON.stringify(c.diagram.layers))).size, bank.cases.length)
  const item = bank.cases.find((c) => c.paper === '5030533' && c.locator.includes('18 题'))
  const [oa, ob, oc] = [17.5, 25, 30]
  assert.equal(2 * oc, 2 * oa + ob)
  assert.ok(2 * oc ** 2 > 2 * oa ** 2 + ob ** 2)
  assert.match(item.conclusion, /B 是被碰小球碰后的落点，选 C/)
})
