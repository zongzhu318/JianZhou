import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const bank = read('../content/exams/cases.json')
const kinds = ['高考真题', '模拟题']
const count = (cases, kind) =>
  cases.filter((c) => bank.papers[c.paper].kind === kind).length
const lines = [
  '# 考题解析知识点索引',
  '',
  `共收录 ${Object.keys(bank.papers).length} 个卷源的 ${bank.cases.length} 个解析条目，其中高考真题 ${count(bank.cases, kinds[0])} 个、模拟题 ${count(bank.cases, kinds[1])} 个。每条解析对应卷面中的一道题、一组选问或指明的选项。跨知识点题目在总数中仅计一次。`,
  '',
  '题意和推导可离线阅读。点击知识点可进入离线工作台的「考题解析」，卡片底部可联网查看题源。卷页编号沿用公开网页的编排。GAOKAO-Bench 条目提供固定版本与条目序号。模拟题包括学校或地区的模考、联考及诊断性测试，具体名称见卡片。',
  '',
]
for (const [subject, name] of Object.entries({
  A: '自然地理',
  B: '人文地理',
  C: '数学',
  D: '物理',
})) {
  const { scenes } = read('../content/' + subject + '.json')
  lines.push(
    '## ' + name,
    '',
    '| 知识点 | 高考真题 | 模拟题 |',
    '| --- | ---: | ---: |',
  )
  for (const scene of scenes) {
    const rows = bank.cases.filter((c) =>
      c.models.some((m) => m.scene === scene.id),
    )
    const link =
      '../../release/简宙-离线工作台.html#work/' + scene.id + '/exams'
    lines.push(
      `| [${scene.id} ${scene.title}](${link}) | ${count(rows, kinds[0])} | ${count(rows, kinds[1])} |`,
    )
  }
  lines.push('')
}
writeFileSync(
  new URL('../content/exams/知识点索引.md', import.meta.url),
  lines.join('\n'),
)
