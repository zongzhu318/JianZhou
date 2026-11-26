import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as geo from '../packages/geo-core/index.ts'
import { lunarSystem, yearDays, siderealMonth, synodicMonth } from '../packages/geo-core/lunar.ts'
import * as phys from '../packages/phys-core/index.ts'
import { cubeSection, sampleCurve } from '../packages/math-core/index.ts'
import { physicsFigure } from '../packages/phys-core/figures.ts'
import { mathFigure } from '../packages/math-core/figures.ts'
import { validatePack } from '../packages/schema/index.ts'
import { advance, seek } from '../packages/engine/clock.ts'
const packs = 'ABCD'
  .split('')
  .map((k) =>
    JSON.parse(
      readFileSync(
        new URL('../content/' + k + '.json', import.meta.url),
        'utf8',
      ),
    ),
  )
const near = (a, b, eps = 1e-8) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`)
test('课程字段、唯一 ID、合法时间点和参数默认值', () => {
  assert.equal(packs.flatMap(validatePack).length, 142)
})
test('拒绝未知字段、引擎版本、越界题目及重复编号', () => {
  for (const bad of [
    (p) => (p.extra = 1),
    (p) => (p.engineRange = '2.x'),
    (p) => (p.scenes[1].id = p.scenes[0].id),
    (p) => (p.scenes[0].params[0].value = 999),
    (p) => (p.scenes[0].quiz[0].answer = 9),
    (p) => (p.scenes[0].stages = [null]),
  ]) {
    const p = structuredClone(packs[0])
    bad(p)
    assert.throws(() => validatePack(p))
  }
})
test('球面方位与往返，极点、日界线、两点距离', () => {
  assert.deepEqual(geo.geoToVec3(0, 0), [0, 0, 1])
  for (const lat of [-90, -60, 0, 39.9, 90])
    for (const lon of [-180, -20, 0, 116.4, 180]) {
      const q = geo.vec3ToGeo(geo.geoToVec3(lat, lon))
      near(q.lat, lat)
      near(q.lon, lon)
    }
  near(
    geo.distance(geo.geoToVec3(0, 0), geo.geoToVec3(0, 90)),
    (Math.PI * 6371) / 2,
  )
})
test('日地月相对位置给出朔望、上下弦和季节', () => {
  near(synodicMonth, 29.53, 0.01)
  for (const [quarter, phase, fraction] of [
    [0, '朔月', 0], [1, '上弦月', 0.5], [2, '望月', 1],
    [3, '下弦月', 0.5], [4, '朔月', 0],
  ]) {
    const state = lunarSystem(quarter * synodicMonth / 4, 0)
    assert.equal(state.phase, phase)
    near(state.illuminated, fraction)
  }
  near(lunarSystem(yearDays/4).declination, 23.44)
  near(lunarSystem(3*yearDays/4).declination, -23.44)
  near(lunarSystem(siderealMonth).moon[0], -1)
  assert.match(lunarSystem(0).alignment, /日食条件/)
  assert.match(lunarSystem(synodicMonth/2, 0).alignment, /月食条件/)
  assert.equal(lunarSystem(synodicMonth, 10).alignment, '未达到近共线条件')
})
test('二分二至、正午太阳高度、极昼极夜和晨昏线大圆', () => {
  for (const [day, d] of [
    [81, 0],
    [172, 23.44],
    [263, 0],
    [355, -23.44],
  ])
    near(geo.solarDeclination(day), d, 0.3)
  for (const day of [1, 81, 172, 263, 355]) {
    const p = geo.subsolarPoint(12, day)
    near(p.lon, 0)
    const v = geo.geoToVec3(p.lat, p.lon)
    for (const lat of [-90, -30, 0, 35, 90])
      near(geo.solarAltitude(lat, 0, 12, day), 90 - Math.abs(lat - p.lat), 1e-5)
    for (const q of geo.terminatorCircle(p.lat, 0)) near(geo.dot(v, q), 0)
    near(geo.dayLength(0, day), 12)
  }
  near(geo.dayLength(90, 172), 24)
  near(geo.dayLength(-90, 172), 0)
  near(geo.dayLength(90, 81), 12)
})
test('时间进位和理论时区边界', () => {
  assert.deepEqual(geo.localTime(120, 16), { hour: 0, day: 1 })
  assert.deepEqual(geo.zoneTime(-180, 5), { hour: 17, day: -1 })
  assert.deepEqual(geo.zoneTime(180, 5), { hour: 17, day: 0 })
  assert.equal(geo.zoneTime(-7.5, 12).hour, 11)
})
test('连续曲线在渐近线处断开', () => {
  for (const [fn, poles] of [
    [(x) => 1 / x, [0]],
    [Math.tan, [-Math.PI / 2, Math.PI / 2]],
  ]) {
    const seg = sampleCurve(fn, -3, 3, 211, poles)
    assert.equal(seg.length, poles.length + 1)
    for (const s of seg)
      for (const p of poles) assert.ok(!(s[0][0] < p && s.at(-1)[0] > p))
  }
})
test('截面边界去重且同向有序，无自交', () => {
  for (const [h, n] of [
    [0, 1],
    [0.2, 3],
    [1, 3],
    [1.5, 6],
    [2, 3],
    [2.5, 3],
    [3, 1],
    [4, 0],
  ]) {
    const p = cubeSection(h)
    assert.equal(p.length, n)
    for (const v of p)
      near(
        v.reduce((a, b) => a + b, 0),
        h,
      )
    if (n > 2) {
      let sign = 0
      for (let i = 0; i < n; i++) {
        const [a, b, c] = [p[i], p[(i + 1) % n], p[(i + 2) % n]]
        const cross =
          (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if (!sign) sign = Math.sign(cross)
        assert.equal(Math.sign(cross), sign)
      }
    }
  }
})
test('运动学、能量动量、叉积方向、开普勒与光学', () => {
  assert.deepEqual(phys.motion(2, 1, 2), { x: 6, v: 4 })
  assert.deepEqual(phys.brake(4, 2, 8), { x: 4, v: 0 })
  for (const e of [0, 0.5, 1]) {
    const [v, w] = phys.collision(1, 2, 3, -1, e)
    near(v + 2 * w, 1)
    near(w - v, 4 * e)
    if (e === 1) near(v * v + 2 * w * w, 11)
  }
  near(phys.pendulumPeriod(4) / phys.pendulumPeriod(1), 2)
  assert.ok(phys.magneticForceY(-1, 1, 1) > 0)
  assert.ok(phys.magneticForceY(1, 1, 1) < 0)
  near(phys.orbit(0.5, 0, 2)[0], 1)
  near(phys.orbit(0.5, Math.PI, 2)[0], -3)
  assert.equal(phys.refraction(1.5, 1, 60), null)
  near(phys.refraction(1, 1.5, 0), 0)
  assert.equal(phys.lens(2, 2), Infinity)
  near(phys.lens(2, 4), 4)
  near(phys.lens(2, 1), -2)
})
test('固定步长、起止边界、按绝对时间回放', () => {
  const c = packs[0].scenes[1].clock
  near(seek(c, 12.03), 12.05)
  near(seek(c, -1), 0)
  near(advance(c, 12, 20, 2), 24)
  near(advance(c, 12, 2, 2), 16)
})
for (const s of packs
  .flatMap((p) => p.scenes)
  .filter((s) => s.view === 'model')) {
  test(s.id + ' ' + s.title + ' 参数边界及确定性', () => {
    for (const side of ['min', 'value', 'max'])
      for (const t of [0, 5, 10]) {
        const [a, b] = s.params.map((p) => p[side])
        const fn = s.id[0] === 'C' ? mathFigure : physicsFigure
        const f = fn(s.id, a, b, t)
        assert.ok(f.traces.length > 0 && f.readings.length > 0)
        assert.deepEqual(f, fn(s.id, a, b, t))
        assert.ok(
          f.traces
            .flatMap((s) => s.points)
            .every((p) => p.every(Number.isFinite)),
        )
      }
  })
}
test('六类题型与数值容差、空答案、重复多选', async () => {
  const { grade } = await import('../packages/engine/grading.ts')
  const qq = packs[0].scenes.flatMap((s) => s.quiz),
    find = (k) => qq.find((q) => q.kind === k)
  assert.equal(grade(find('number'), '10010'), true)
  assert.equal(grade(find('number'), ''), false)
  assert.equal(grade(find('number'), 'Infinity'), false)
  assert.equal(grade(find('multi'), [1, 0]), true)
  assert.equal(grade(find('multi'), [1, 1]), false)
  assert.equal(grade(find('match'), [1, 2, 0]), true)
  assert.equal(grade(find('sort'), [0, 1, 2]), false)
  assert.equal(grade(find('judgment'), 0), true)
})
test('春分赤道日出方位正东、正午天顶无唯一定义', () => {
  near(geo.solarAzimuth(0, 0, 6, 81), 90)
  assert.equal(geo.solarAzimuth(0, 0, 12, 81), null)
})
test('仿真共速后无相对滑移，质心直线运动', async () => {
  const { slideSimulation } =
    await import('../packages/phys-core/simulation.ts')
  const v = slideSimulation(4, 0.3, 10)
  near((v.at(-1).board + v.at(-1).block) / 2, 20)
  near(v.at(-1).board - v.at(-2).board, v.at(-1).block - v.at(-2).block)
})
test('变体含正切渐近线、弹簧周期及吸收跃迁', () => {
  const f = mathFigure('C-06', 1, 1, 5, 2)
  assert.equal(f.traces.length, 5)
  const spring = physicsFigure('D-19', 1, 2, 0, 1)
  near(Number(spring.readings[0][1].split(' ')[0]), 2 * Math.PI, 0.001)
  assert.equal(physicsFigure('D-41', 2, 4, 0).readings[0][1], '吸收光子')
})
test('课程表达式只接受数值运算、指定变量和三角函数', async () => {
  const { parseExpression } = await import('../packages/math-core/expression.ts')
  near(parseExpression('a*(x-b)^2')(3,2,1),8)
  near(parseExpression('sin(x)+cos(x)')(0,0,0),1)
  for(const source of ['x=2','foo(x)','[1,2]','x.y','u+1']) assert.throws(()=>parseExpression(source))
})
