import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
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
      viewport: { width: 1200, height: 840 },
    }),
    dev = await page.context().newCDPSession(page)
  const specs = 'ABCD'
    .split('')
    .flatMap(
      (k) =>
        JSON.parse(
          readFileSync(
            new URL('../content/' + k + '.json', import.meta.url),
            'utf8',
          ),
        ).scenes,
    )
  const ids = [
    'A-02',
    'C-30',
    'A-23',
    'D-31',
    'A-05',
    'D-24',
    'A-07',
    'B-11',
    'C-06',
    'D-35',
  ]
  const route = async (id) => {
    await page.evaluate((id) => (location.hash = 'work/' + id), id)
    await page
      .getByRole('heading', {
        name: specs.find((s) => s.id === id).title,
        exact: true,
      })
      .first()
      .waitFor()
    await page.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(ok)),
        ),
    )
  }
  await page.goto(
    process.env.APP_URL ??
      new URL('../release/简宙-离线工作台.html', import.meta.url).href,
  )
  const measure = async () => {
    await dev.send('HeapProfiler.collectGarbage')
    return (await dev.send('Runtime.getHeapUsage')).usedSize
  }
  for (const id of ids) await route(id)
  await route('A-02')
  const original = await page
    .locator('.stage canvas')
    .evaluate((c) => c.toDataURL())
  const before = await measure()
  for (let i = 0; i < 20; i++) await route(ids[(i + 1) % ids.length])
  await route('A-02')
  const after = await measure(),
    ratio = (after - before) / before
  assert.ok(ratio < 0.1, 'JS heap 增长 ' + (100 * ratio).toFixed(1) + '%')
  const diff = await page.locator('.stage canvas').evaluate(async (c, uri) => {
    const img = new Image()
    img.src = uri
    await img.decode()
    const v = document.createElement('canvas')
    v.width = c.width
    v.height = c.height
    const ctx = v.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const a = ctx.getImageData(0, 0, v.width, v.height).data,
      b = c.getContext('2d').getImageData(0, 0, v.width, v.height).data
    let changed = 0
    for (let i = 0; i < a.length; i += 4)
      if ([0, 1, 2, 3].some((k) => Math.abs(a[i + k] - b[i + k]) > 1)) changed++
    return changed / (a.length / 4)
  }, original)
  assert.ok(diff <= 0.005, '同参数回放像素差异超限')
  console.log(
    JSON.stringify({
      switches: 20,
      heapBefore: before,
      heapAfter: after,
      growthPercent: +(ratio * 100).toFixed(2),
      pixelDifferencePercent: diff * 100,
    }),
  )
} finally {
  await browser.close()
}
