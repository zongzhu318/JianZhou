import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import katex from 'katex'
import { proofFigure } from '../packages/math-core/proofFigures.ts'
import { validateExams } from '../packages/engine/exams.ts'
import { validatePack } from '../packages/schema/index.ts'
const args = process.argv.slice(2),
  files = args.length
    ? args
    : ['A', 'B', 'C', 'D'].map((k) => 'content/' + k + '.json')
const scenes = files.flatMap((path) =>
  validatePack(JSON.parse(readFileSync(path, 'utf8'))),
)
console.log(
  `通过校验 · ${files.length} 个课程包 · ${scenes.length} 个主场景 · ${scenes.reduce((v, s) => v + (s.presets?.length ?? 0), 0)} 个课堂预设 · ${scenes.reduce((v, s) => v + s.quiz.length, 0)} 道练习`,
)

if (!args.length) {
  const proofs = JSON.parse(readFileSync('content/math-proofs.json', 'utf8'))
  const mathScenes = scenes.filter(scene => scene.id.startsWith('C-')).map(scene => scene.id)
  const proofTitles = new Set()
  for (const proof of proofs) {
    assert.ok(mathScenes.includes(proof.scene) && !proofTitles.has(proof.title), proof.title)
    proofTitles.add(proof.title)
    assert.ok(['公式', '定理', '公理'].includes(proof.kind) && proof.condition.trim() && proof.title.trim())
    assert.ok(proof.steps.length >= 3, proof.title)
    for (const step of proof.steps) assert.ok(step.title.trim() && step.reason.trim(), proof.title)
    for (const math of [proof.claim, ...proof.steps.map(step => step.math)]) {
      assert.ok(math.trim(), proof.title)
      katex.renderToString(math, { output: 'mathml', throwOnError: true, strict: 'error', trust: false })
    }
    if (proof.model) {
      const figure = proofFigure(proof.model)
      assert.equal(figure.layers.length, proof.steps.length, proof.title)
      for (const layer of figure.layers) assert.ok(layer?.length, proof.title)
    }
  }
  assert.deepEqual(new Set(proofs.map(p => p.scene)), new Set(mathScenes))
  console.log(`数学推导 · ${proofs.length} 个条目 · ${proofs.reduce((n,p) => n+p.steps.length,0)} 步 · ${proofs.filter(p => p.model).length} 个分步图形`)
  const { books, topics } = JSON.parse(readFileSync('content/textbooks.json', 'utf8'))
  const titles = new Set()
  const cited = new Set()
  for (const topic of topics) {
    const scene = scenes.find((s) => s.id === topic.scene)
    assert.ok(scene && !titles.has(topic.title), topic.title)
    titles.add(topic.title)
    for (const field of ['title', 'explanation', 'question', 'answer'])
      assert.ok(topic[field]?.trim(), topic.scene + ' ' + field)
    assert.ok(topic.sources.length > 0, topic.title)
    const subject = { A: '地理', B: '地理', C: '数学', D: '物理' }[scene.id[0]]
    for (const { book, page, section } of topic.sources) {
      const source = books[book]
      assert.ok(source?.edition && source.volume && section.trim(), topic.title)
      assert.equal(source.subject, subject)
      const url = new URL(source.pages[page])
      assert.ok(url.protocol === 'https:' && url.hostname.endsWith('.ykt.cbern.com.cn'))
      assert.ok(url.pathname.includes('/' + book + '.t/') && url.pathname.endsWith('/' + page + '.jpg'))
      cited.add(book)
    }
  }
  assert.equal(cited.size, Object.keys(books).length)
  console.log(`教材补充 · ${topics.length} 个知识点 · ${cited.size} 册教材 · ${new Set(topics.map((x) => x.scene)).size} 个关联场景`)
  const bank = validateExams(
    JSON.parse(readFileSync('content/exams/cases.json', 'utf8')),
    scenes,
  )
  const covered = new Set(
    bank.cases.flatMap((item) => item.models.map((model) => model.scene)),
  )
  console.log(
    `考题解析 · ${bank.cases.length} 个选问 · ${Object.keys(bank.papers).length} 份题源 · 覆盖 ${covered.size}/${scenes.length} 个知识点`,
  )
}
