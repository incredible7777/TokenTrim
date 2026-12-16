import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog, model, qualityKeys, starter, taskKeys, levels } from '../src/catalog.ts'
import { baseline, calculate, price } from '../src/engine.ts'

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' differs from ' + expected)
}
test('current spend charges input and output separately per million', () => {
  assert.deepEqual(baseline(starter), { input: 600, output: 750, total: 1350 })
})
test('no cache credit below minimum or with only one request', () => {
  assert.equal(price({ ...starter, prefix: 50 }, model('gpt-6.2-sol')).cache, 0)
  assert.equal(price({ ...starter, requests: 1 }, model('sonnet-5.5')).cache, 0)
})
test('cache includes cold writes at Anthropic five-minute rates', () => {
  const p = price({ ...starter, batch: 0 }, model('sonnet-5.5'))
  near(p.cache, (150000 * 1200 * (2 - (0.1 * 0.9 + 2.5 * 0.1))) / 1e6)
})
test('batch replaces caching on delayed calls, never discounts one token twice', () => {
  const p = price(starter, model('gpt-6.2-sol'))
  near(p.batch, 135)
  near(p.cache, (120000 * 1200 * (2 - 0.09 - 0.25)) / 1e6)
  near(p.total, 1350 - p.batch - p.cache)
})
test('a stronger cache benefit wins even on fully deferrable traffic', () => {
  const p = price({ ...starter, batch: 100, prefix: 100, output: 10 }, model('sonnet-5.5'))
  assert.equal(p.batch, 0)
  assert.ok(p.cache > p.list / 2)
})
test('no unsupported batch or cache credit', () => {
  assert.equal(price(starter, model('deepseek-flash')).batch, 0)
  assert.equal(price(starter, model('qwen3.5-9b')).cache, 0)
})
test('switch reprices the new model and excludes the old cache savings', () => {
  const r = calculate([starter])
  assert.equal(r.results[0].selected.id, 'mistral-small-4')
  assert.deepEqual(r.levers, { switching: 1260, routing: 0, cache: 0, batch: 9, commit: 0 })
  near(r.annual, 15228)
})
test('routing keeps hard calls on the incumbent with no simultaneous switch', () => {
  const r = calculate([{ ...starter, model: 'mistral-small-4' }])
  near(r.levers.routing, 0.3 * (90 - 37.5))
  assert.equal(r.levers.switching, 0)
  assert.equal(r.results[0].route?.id, 'ministral-3b')
})
test('commitment applies exactly once after all other levers on every line', () => {
  const r = calculate([starter, starter], true)
  near(r.optimized, 81 * 2 * 0.8)
  near(r.levers.commit, 81 * 2 * 0.2)
  near(r.annual, (2700 - r.optimized) * 12)
})
test('already efficient workloads report zero', () => {
  const r = calculate([{ ...starter, quality: 'budget', model: 'ministral-3b', batch: 0 }])
  assert.equal(r.saved, 0)
})
test('all task and quality combinations conserve money and respect tiers', () => {
  for (const current of catalog)
    for (const quality of qualityKeys)
      for (const task of taskKeys) {
        const r = calculate([{ ...starter, model: current.id, task, quality }], true)
        const line = r.results[0]
        assert.ok(r.optimized >= 0 && r.saved >= 0)
        near(
          Object.values(r.levers).reduce((sum, x) => sum + x, 0),
          r.saved,
        )
        assert.equal(line.options.length, 3)
        assert.ok(
          line.options.every((o) => o.model.grades[task] >= levels[quality] && !o.model.legacy),
        )
        if (line.selected !== current) assert.ok(line.selected.grades[task] >= levels[quality])
        if (quality === 'frontier') assert.equal(line.route, undefined)
      }
})

test('batched calls cannot warm a single immediate request', () => {
  const p = price({ ...starter, requests: 10, batch: 90 }, model(starter.model))
  assert.equal(p.cache, 0)
  near(p.batch, 0.0405)
  near(p.total, 0.0495)
})

test('the best mixed plan can leave twenty immediate calls at the hit-rate cap', () => {
  const w = { ...starter, requests: 30, input: 2000, output: 300, prefix: 100, batch: 50 }
  const m = model(starter.model)
  const p = price(w, m)
  // 18 reads at $0.10, two writes at $2.50 and ten half-price deferred calls.
  near(p.cache, ((40 - 18 * 0.1 - 2 * 2.5) * 2000) / 1e6)
  near(p.batch, 10 * 0.007 * 0.5)
  // Independently price every possible split of the 15 eligible calls.
  for (let deferred = 0; deferred <= 15; deferred++) {
    const immediate = 30 - deferred
    const reads = Math.min(immediate - 2, immediate * 0.9)
    const input = (reads * 0.1 + (immediate - reads) * 2.5) * 2000 / 1e6
    const cost = input + immediate * 0.003 + deferred * 0.0035
    assert.ok(p.total <= cost + 1e-10)
  }
})
