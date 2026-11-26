import { chromium } from 'playwright-core'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const update = process.argv.includes('--update'),
  root = new URL('./snapshots/' + process.platform + '/', import.meta.url)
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
    viewport: { width: 1200, height: 820 },
    deviceScaleFactor: 1,
  })
  await page.goto(
    new URL('../release/简宙-离线工作台.html', import.meta.url).href,
  )
  if (update) await mkdir(root, { recursive: true })
  let total = 0,
    worst = 0
  for (const k of 'ABCD') {
    const pack = JSON.parse(
      await readFile(
        new URL('../content/' + k + '.json', import.meta.url),
        'utf8',
      ),
    )
    for (const s of pack.scenes) {
      await page.evaluate((id) => (location.hash = 'work/' + id), s.id)
      await page
        .locator('.lesson-head .code')
        .filter({ hasText: s.id })
        .waitFor()
      if (s.view !== 'case')
        await page.locator('canvas[data-ready=true]').waitFor()
      const loc = page.locator(s.view === 'case' ? '.case-card' : '.stage')
      const img = await loc.screenshot({ animations: 'disabled' }),
        path = new URL(s.id + '.png', root)
      if (update) await writeFile(path, img)
      else {
        const base = await readFile(path)
        const difference = await page.evaluate(
          async ([a, b]) => {
            async function pixels(uri) {
              const image = new Image()
              image.src = 'data:image/png;base64,' + uri
              await image.decode()
              const cv = document.createElement('canvas')
              cv.width = image.width
              cv.height = image.height
              const ctx = cv.getContext('2d')
              ctx.drawImage(image, 0, 0)
              return ctx.getImageData(0, 0, cv.width, cv.height).data
            }
            const [x, y] = await Promise.all([pixels(a), pixels(b)])
            if (x.length !== y.length) return 1
            let d = 0
            for (let i = 0; i < x.length; i += 4)
              if ([0, 1, 2, 3].some((k) => Math.abs(x[i + k] - y[i + k]) > 2))
                d++
            return d / (x.length / 4)
          },
          [base.toString('base64'), img.toString('base64')],
        )
        worst = Math.max(worst, difference)
        assert.ok(difference <= 0.005, s.id + ' 像素差异 ' + difference)
      }
      total++
    }
  }
  console.log(
    total +
      ' 个场景 · ' +
      (update
        ? '已生成固定视口快照'
        : '与基线比对通过，最大像素差异 ' + (worst * 100).toFixed(3) + '%'),
  )
} finally {
  await browser.close()
}
