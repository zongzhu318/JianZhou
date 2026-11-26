import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const chrome =
  process.env.CHROME_PATH ??
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : undefined)
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
      viewport: { width: 1400, height: 900 },
    }),
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const url =
    process.env.APP_URL ??
    new URL('../release/简宙-离线工作台.html', import.meta.url).href
  await page.goto(url)
  async function open(id) {
    await page.evaluate((id) => (location.hash = 'work/' + id), id)
    await page.locator('.lesson-head .code').filter({ hasText: id }).waitFor()
  }
  const quiz = async (id) => {
    await open(id)
    await page.getByRole('button', { name: '随堂练习', exact: true }).click()
    return page.locator('.quiz').last()
  }
  const sourceRequests = []
  page.on('request', (request) => {
    if (
      /^https?:/.test(request.url()) &&
      new URL(request.url()).origin !== new URL(url).origin
    )
      sourceRequests.push(request.url())
  })
  await page.evaluate(() => (location.hash = 'work/C-30/proofs'))
  const proofs = page.getByRole('region', { name: '数学公式与证明' })
  await proofs.getByRole('heading', { name: '立方体顶角截面的面积' }).waitFor()
  const figure = proofs.locator('.proof-diagram svg')
  const firstFigure = await figure.innerHTML()
  assert.ok(await proofs.getByRole('button', { name: '上一步' }).isDisabled())
  await proofs.getByRole('button', { name: '下一步' }).click()
  assert.notEqual(await figure.innerHTML(), firstFigure)
  await proofs.getByRole('button', { name: '上一步' }).click()
  assert.equal(await figure.innerHTML(), firstFigure)
  await proofs.getByLabel('旋转证明模型').press('ArrowRight')
  assert.notEqual(await figure.innerHTML(), firstFigure)
  await proofs.locator('summary').click()
  assert.equal(await proofs.locator('.proof-all li').count(), 3)
  await proofs.getByRole('button', { name: '利用三边相等求面积' }).click()
  assert.ok(await proofs.getByRole('button', { name: '下一步' }).isDisabled())
  await proofs.getByLabel('范围').selectOption('all')
  await proofs.getByLabel('类型').selectOption('公理')
  await proofs.getByLabel('搜索数学推导').fill('不共线')
  await proofs.getByRole('heading', { name: '公理说明与应用' }).waitFor()
  assert.equal(await proofs.locator('.proof-picker option').count(), 1)
  await proofs.getByLabel('搜索数学推导').fill('未收录的检索词')
  await proofs.getByRole('status').filter({hasText:'没有匹配'}).waitFor()
  await page.evaluate(() => (location.hash = 'library/C'))
  await page.getByRole('link', {name:'查阅数学公式、定理与公理'}).click()
  assert.equal(await proofs.getByLabel('范围').inputValue(), 'all')
  await proofs.getByLabel('搜索数学推导').fill('余弦定理')
  await proofs.getByRole('heading', {name:'余弦定理',exact:true}).waitFor()
  await proofs.getByRole('button', { name: '下一步' }).click()
  assert.match(await proofs.locator('figcaption').innerText(), /分解对边的位移/)
  await page.evaluate(() => (location.hash = 'library/C'))
  await page.getByLabel('筛选教材版本').selectOption('人教A版')
  await page.getByLabel('搜索课程').fill('复数')
  const result = page.locator('.catalog > button')
  assert.equal(await result.count(), 1)
  await result.filter({ hasText: '复数与复平面' }).click()
  const topic = page.locator('.textbook-topics article').filter({ hasText: '复数与复平面' })
  await topic.getByText('查看解析', { exact: true }).click()
  assert.match(await topic.innerText(), /复数的模为 5/)
  await topic.getByText(/对照教材目录/).click()
  assert.equal(await topic.getByRole('link').count(), 2)
  assert.match(await topic.getByRole('link').first().getAttribute('href'), /\.ykt\.cbern\.com\.cn\//)
  await open('D-41')
  await page.getByRole('button', { name: '考题解析', exact: true }).click()
  await page.getByRole('button', { name: /模拟题 [0-9]/ }).click()
  const exam = page
    .locator('.exam-case')
    .filter({
      has: page.getByRole('heading', {
        name: '从氢原子跃迁一直算到金属逸出功',
      }),
    })
  await exam.locator('summary').click()
  const panels = exam.locator('.exam-diagram g[data-layer]')
  const nextStep = exam.getByRole('button', { name: '下一步', exact: true })
  const diagramBox = await exam.locator('.exam-diagram svg').boundingBox()
  assert.ok(diagramBox.height >= 180 && diagramBox.width / diagramBox.height < 2.5)
  assert.equal(await panels.count(), 1)
  assert.equal(await exam.locator('.exam-conclusion').count(), 0)
  assert.match(await exam.locator('.step-result').innerText(), /−0.85/)
  await nextStep.click()
  assert.equal(await panels.count(), 2)
  assert.match(await exam.locator('.step-result').innerText(), /2.55 eV/)
  await nextStep.click()
  assert.equal(await panels.count(), 3)
  assert.match(await exam.locator('.exam-conclusion').innerText(), /0.45 eV/)
  assert.ok(await nextStep.isDisabled())
  await exam.getByRole('button', { name: '上一步', exact: true }).click()
  assert.equal(await panels.count(), 2)
  assert.equal(await exam.locator('.exam-conclusion').count(), 0)
  assert.match(
    await exam.getByRole('link', { name: '核对试题出处' }).getAttribute('href'),
    /paper-5034423/,
  )
  await exam.getByRole('button', { name: '打开知识点场景' }).click()
  assert.equal(
    await page.getByLabel('初能级', { exact: true }).inputValue(),
    '4',
  )
  assert.equal(
    await page.getByLabel('目标能级', { exact: true }).inputValue(),
    '2',
  )
  await page.getByRole('button', { name: '播放', exact: true }).waitFor()
  await exam.getByRole('link', { name: '光电效应', exact: true }).click()
  await page.locator('.lesson-head .code').filter({ hasText: 'D-40' }).waitFor()
  assert.equal(
    await page.locator('.exam-case h3').first().innerText(),
    '从氢原子跃迁一直算到金属逸出功',
  )
  await page.reload()
  await page.locator('.exam-case details[open]').first().waitFor()
  const restored = page.locator('.exam-case').first()
  assert.equal(await restored.locator('[aria-current="step"]').innerText(), '第 2 步')
  assert.equal(await restored.locator('g[data-layer]').count(), 2)
  assert.equal(
    await page.getByLabel('逸出功', { exact: true }).inputValue(),
    '1',
  )
  await open('B-14')
  await page.getByRole('button', { name: '考题解析', exact: true }).click()
  await page.getByRole('button', { name: /高考真题 [0-9]/ }).click()
  await page
    .locator('.exam-case')
    .first()
    .getByRole('button', { name: '打开知识点场景' })
    .click()
  await page
    .locator('.case-card button.selected')
    .filter({ hasText: '饲料' })
    .waitFor()
  await open('A-03')
  await page.getByRole('button', { name: '考题解析', exact: true }).click()
  await page
    .locator('.exam-case')
    .filter({ hasText: '天舟发射时' })
    .getByRole('button', { name: '打开知识点场景' })
    .click()
  assert.equal(
    await page.getByLabel('场景时间', { exact: true }).inputValue(),
    '0.25',
  )
  assert.deepEqual(sourceRequests, [])
  const zone = page.getByLabel('时间轴时区')
  const timeDisplay = page.locator('.time-head strong')
  const timeline = page.getByLabel('场景时间', { exact: true })
  await zone.selectOption('8')
  assert.equal(await timeDisplay.innerText(), '08:15')
  assert.equal(await timeline.inputValue(), '0.25')
  await page.locator('.ticks button').filter({ hasText: '次日 02:00' }).click()
  assert.equal(await timeline.inputValue(), '18')
  assert.equal(await timeDisplay.innerText(), '次日 02:00')
  await zone.selectOption('-3.5')
  await page.getByRole('button', { name: '回到起点' }).click()
  assert.equal(await timeDisplay.innerText(), '前日 20:30')
  await open('A-05')
  await page.reload()
  assert.equal(await zone.inputValue(), '-3.5')
  assert.equal(await timeDisplay.innerText(), '第 172 日 · 04:30')
  await page.getByRole('slider', { name: '世界时 UTC' }).press('Home')
  await timeline.press('Home')
  assert.equal(await timeDisplay.innerText(), '上年第 365 日 · 20:30')
  await zone.selectOption('0')
  assert.equal(await timeDisplay.innerText(), '第 1 日 · 00:00')
  let q = await quiz('A-01')
  await q.getByLabel('数值答案').fill('10008')
  await q.getByRole('button', { name: '提交答案' }).click()
  await q.getByText(/回答正确/).waitFor()
  q = await quiz('A-02')
  await q.locator('.choices button').nth(0).click()
  await q.locator('.choices button').nth(1).click()
  await q.getByText('提交答案').click()
  await q.getByText(/回答正确/).waitFor()
  q = await quiz('A-05')
  for (const [i, j] of [1, 2, 0].entries())
    await q.locator('select').nth(i).selectOption(String(j))
  await q.getByText('提交答案').click()
  await q.getByText(/回答正确/).waitFor()
  q = await quiz('A-07')
  for (const [i, j] of [2, 0, 1].entries())
    await q
      .locator('.pool button')
      .nth(i)
      .dragTo(q.locator('.slots>div').nth(j))
  await q.getByText('提交答案').click()
  await q.getByText(/回答正确/).waitFor()
  await open('A-05')
  await page.getByRole('button', { name: '公转轨道', exact: true }).click()
  await page.getByRole('slider', { name: '轨道离心率' }).focus()
  await page.keyboard.press('End')
  await page.getByRole('button', { name: '对照开普勒轨道' }).click()
  assert.equal(
    await page
      .getByRole('slider', { name: '离心率', exact: true })
      .inputValue(),
    '0.8',
  )
  await open('C-06')
  await page.getByLabel('课堂预设').selectOption('0')
  assert.equal(await page.getByLabel('模型选择').inputValue(), '2')
  await open('D-10')
  await page.getByLabel('模型选择').selectOption('1')
  await page.locator('.sim-warning').waitFor()
  await open('B-01')
  await page.getByRole('button', { name: '图表', exact: true }).click()
  await page.locator('.stat-bars canvas').waitFor()
  await open('D-11')
  await page.locator('canvas[data-ready=true]').waitFor()
  await page.getByRole('button', { name: '解析图', exact: true }).click()
  await page.getByRole('button', { name: '运动演示', exact: true }).click()
  const first = await page
    .locator('.stage canvas')
    .evaluate((c) => c.toDataURL())
  await page.getByRole('button', { name: '5 s', exact: true }).click()
  const next = await page
    .locator('.stage canvas')
    .evaluate((c) => c.toDataURL())
  assert.notEqual(first, next)
  await open('A-35')
  await page.getByRole('button', { name: '朔月', exact: true }).click()
  const readings = page.locator('.read-card')
  await readings.getByText('0.0%', { exact: true }).waitFor()
  await page.getByLabel('课堂预设').selectOption({ label: '望月' })
  assert.match(await readings.innerText(), /望月/)
  assert.match(await readings.innerText(), /(?:99\.\d|100\.0)%/)
  await open('A-36')
  const globe = page.locator('.stage canvas[data-ready=true]')
  await globe.waitFor()
  await readings.getByText('大渡河', { exact: true }).waitFor()
  const original = await globe.evaluate(c => c.toDataURL())
  const width = await globe.evaluate(c => c.clientWidth)
  const height = await globe.evaluate(c => c.clientHeight)
  const magnification = page.getByLabel('地图缩放倍数')
  const zoomIn = page.getByTitle('放大视图')
  for (let i = 0; i < 20; i++) await zoomIn.click()
  assert.equal(await magnification.textContent(), '16×')
  assert.ok(await zoomIn.isDisabled())
  const fullDetail = page.locator('canvas[data-atlas-detail="16k"]')
  await fullDetail.waitFor()
  const withRelief = await globe.evaluate(c => c.toDataURL())
  await page.getByRole('switch', { name: '地形起伏' }).click()
  await fullDetail.waitFor()
  assert.notEqual(await globe.evaluate(c => c.toDataURL()), withRelief)
  await page.getByRole('switch', { name: '地形起伏' }).click()
  await fullDetail.waitFor()
  await globe.hover()
  await page.mouse.wheel(0, 100)
  await page.waitForFunction(() => document.querySelector('output[aria-label="地图缩放倍数"]').textContent === '14.5×')
  await page.mouse.wheel(0, -100)
  await page.waitForFunction(() => document.querySelector('output[aria-label="地图缩放倍数"]').textContent === '16×')
  await globe.click({ position: { x: width/2, y: height*.49 } })
  assert.match(await readings.innerText(), /中华人民共和国/)
  await page.getByTitle('重置视角').click()
  assert.equal(await magnification.textContent(), '1×')
  await globe.click({ position: { x: width/2, y: height*.49 } })
  assert.match(await readings.innerText(), /中华人民共和国/)
  await globe.click({ position: { x: width/2+height*.1, y: height*.49 } })
  assert.doesNotMatch(await readings.innerText(), /29.0°N · 102.0°E/)
  await page.getByLabel('课堂预设').selectOption({ label: '亚马孙流域' })
  await readings.getByText('巴西', { exact: true }).waitFor()
  for (const layer of ['国界与国名', '主要河流', '地形起伏']) {
    const before = await globe.evaluate(c => c.toDataURL())
    await page.getByRole('switch', { name: layer }).click()
    assert.notEqual(await globe.evaluate(c => c.toDataURL()), before)
  }
  await page.getByTitle('恢复默认参数和图层').click()
  await readings.getByText('大渡河', { exact: true }).waitFor()
  assert.equal(await globe.evaluate(c => c.toDataURL()), original)
  await page.getByRole('button', { name: '半圈', exact: true }).click()
  assert.match(await readings.innerText(), /78.0°W/)
  assert.deepEqual(sourceRequests, [])
  const fallback = await browser.newContext()
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.includes('webgl')) return null
      return get.call(this, type, ...args)
    }
  })
  const f = await fallback.newPage()
  await f.goto(url)
  await f.locator('.read-card dd').first().waitFor()
  assert.ok(
    await f
      .locator('.stage canvas')
      .evaluate(
        (cv) =>
          cv.getContext('2d').getImageData(cv.width / 2, cv.height / 2, 1, 1)
            .data[3] === 255,
      ),
  )
  await f.evaluate(() => location.hash = 'work/A-36')
  await f.locator('.read-card').getByText('软件球面投影').waitFor()
  assert.match(await f.locator('.read-card').innerText(), /大渡河/)
  for (let i=0; i<20; i++) await f.getByTitle('放大视图').click()
  await f.locator('canvas[data-atlas-detail="16k"]').waitFor()
  await fallback.close()
  assert.deepEqual(errors, [])
  console.log(
    '数值、多选、连线、拖拽、跨场景传参、预设、仿真、图表、运动演示、无 WebGL 降级：通过',
  )
} finally {
  await browser.close()
}
