import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
const executablePath =
  process.env.CHROME_PATH ??
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : undefined)
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
  })
  const errors = [],
    remote = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const url =
    process.env.APP_URL ??
    new URL('../release/简宙-离线工作台.html', import.meta.url).href
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (
      ['http:', 'https:'].includes(u.protocol) &&
      u.origin !== new URL(url).origin
    ) {
      remote.push(u.href)
      return route.abort()
    }
    return route.continue()
  })
  await page.goto(url)
  await page
    .getByRole('heading', { name: '自转与昼夜交替', exact: true })
    .waitFor()
  await page.locator('.read-card dd').first().waitFor()
  await page.screenshot({ path: join(tmpdir(), 'jianzhou-workbench.png') })
  const time = page.getByRole('slider', { name: '场景时间' })
  await page.getByTitle('前进一步').click()
  assert.equal(await time.inputValue(), '12.05')
  await page.getByTitle('后退一步').click()
  assert.equal(await time.inputValue(), '12')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await page.waitForTimeout(250)
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  assert.ok(+(await time.inputValue()) > 12)
  await page.getByRole('switch', { name: '经纬网格' }).click()
  assert.equal(
    await page
      .getByRole('switch', { name: '经纬网格' })
      .getAttribute('aria-checked'),
    'false',
  )
  await page.getByRole('button', { name: '导出截图' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '保存 PNG' }).click()
  assert.match((await download).suggestedFilename(), /A-02.*png/)
  await page.getByRole('button', { name: '随堂练习' }).click()
  await page.locator('.choices button').first().click()
  await page.getByRole('button', { name: '场景笔记', exact: true }).click()
  await page.getByLabel('记录当前场景的观察与结论').fill('回退时读数可复现。')
  await page.getByRole('button', { name: '保存笔记与画面' }).click()
  await page.getByRole('button', { name: '学习记录', exact: true }).click()
  await page.getByText('回退时读数可复现。').waitFor()
  await page.reload()
  await page.getByText('回退时读数可复现。').waitFor()
  await page.getByRole('button', { name: '恢复场景' }).click()
  await page.getByRole('button', { name: '课程库', exact: true }).click()
  await page.getByLabel('搜索课程').fill('B-11')
  await page.locator('.catalog>button').click()
  for (const [i, k] of ['市场', '交通', '地价'].entries()) {
    await page.locator('.pool button').filter({ hasText: k }).click()
    await page.locator('.slots button').nth(i).click()
  }
  await page.getByRole('button', { name: '核对框架' }).click()
  assert.equal(await page.locator('.slots .right').count(), 3)
  const all = 'ABCD'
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
  for (const s of all) {
    await page.evaluate((id) => (location.hash = 'work/' + id), s.id)
    await page.locator('h1').filter({ hasText: s.title }).waitFor()
    if (s.view !== 'case') {
      await page.locator('.read-card dd').first().waitFor()
      assert.ok(
        await page.locator('.stage canvas').evaluate((e) => e.width > 0),
      )
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => (location.hash = 'work/A-02'))
  await page.locator('.stage canvas').waitFor()
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(remote, [])
  console.log(
    all.length + ' scenes · playback · layers · PNG · quiz · notes/reload · factor matching · mobile layout · no external requests: PASS',
  )
} finally {
  await browser.close()
}
