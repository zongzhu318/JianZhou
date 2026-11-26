import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { proofFigure } from '../packages/math-core/proofFigures.ts'
const proofs = JSON.parse(readFileSync(new URL('../content/math-proofs.json', import.meta.url)))
test('分步证明的图层与证明逐步对应，空间坐标可投影', () => {
  let plane = false, space = false
  for (const proof of proofs.filter(p => p.model)) {
    const { layers, spatial } = proofFigure(proof.model)
    space ||= spatial
    plane ||= !spatial
    assert.equal(layers.length, proof.steps.length, proof.title)
    for (const layer of layers) {
      assert.ok(layer?.length, proof.title)
      for (const mark of layer) {
        assert.ok(mark.points.length >= ({point:1, line:2, face:3})[mark.kind])
        for (const position of mark.points) {
          assert.equal(position.length, spatial ? 3 : 2, proof.title)
          assert.ok(position.every(Number.isFinite))
        }
      }
    }
  }
  assert.ok(plane && space)
  assert.throws(() => proofFigure('missing'), /未知推导图/)
})
