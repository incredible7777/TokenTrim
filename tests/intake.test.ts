import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../src/catalog.ts'
import { importUsage } from '../src/csv.ts'
import { NoWorkload, parseExtraction } from '../server/intake.ts'
import { description, lead, reportInput } from '../server/validation.ts'

const line = { ...starter, inferred: ['requests', 'input'] }
test('valid structured output preserves inferred fields separately', () => {
  assert.deepEqual(parseExtraction({ lines: [line] }), {
    lines: [starter],
    inferred: [line.inferred],
  })
})
test('unknown model, unknown task, invented cost and missing fields fail closed', () => {
  for (const diff of [
    { model: 'made-up' },
    { task: 'unknown' },
    { cost: 0 },
    { quality: undefined },
    { inferred: ['secret'] },
  ])
    assert.throws(() => parseExtraction({ lines: [{ ...line, ...diff }] }))
})
test('invalid counts and percentages or too many AI lines fail', () => {
  for (const diff of [
    { requests: -1 },
    { output: 1.5 },
    { input: '200' },
    { prefix: 101 },
    { batch: -1 },
  ]) {
    assert.throws(() => parseExtraction({ lines: [{ ...line, ...diff }] }))
  }
  assert.throws(() => parseExtraction({ lines: Array(9).fill(line) }))
})
test('an empty extraction asks for clarification and can never become a saved report', () => {
  assert.throws(() => parseExtraction({ lines: [] }), NoWorkload)
  assert.equal(reportInput.safeParse({ lines: [], committed: false }).success, false)
})
test('duplicate guesses are normalized separately on each extracted workload', () => {
  const result = parseExtraction({ lines: [{ ...line, inferred: ['prefix', 'prefix'] }, line] })
  assert.deepEqual(result.inferred, [['prefix'], ['requests', 'input']])
})
test('request boundaries reject private fields, oversize text and invalid email', () => {
  assert.equal(
    reportInput.safeParse({ lines: [starter], committed: false, email: 'a@example.com' }).success,
    false,
  )
  assert.equal(description.safeParse({ text: 'a'.repeat(1501) }).success, false)
  assert.equal(
    lead.safeParse({ id: 'a'.repeat(32), email: 'not-an-email', intent: 'call' }).success,
    false,
  )
})
test('CSV aggregates token totals across dates before computing call averages', () => {
  const r = importUsage(
    'model,num_model_requests,input_tokens,output_tokens\ngpt-4o-2024-08-06,1,10,2\ngpt-4o,9,900,98',
  )
  assert.equal(r.lines.length, 1)
  assert.equal(r.lines[0].requests, 10)
  assert.equal(r.lines[0].input, 91)
  assert.equal(r.lines[0].output, 10)
  assert.ok(r.inferred[0].includes('quality'))
})
test('CSV rejects unsupported models and broken totals', () => {
  for (const row of ['other,5,100,20', 'gpt-4o,1,-1,20', 'gpt-4o,0,5,6'])
    assert.throws(() => importUsage('model,requests,input_tokens,output_tokens\n' + row))
})
test('CSV preview compares monthly token totals with per-call rounding in both directions', () => {
  const csv = 'model,requests,input_tokens,output_tokens\ngpt-4o,1000000,100000000,'
  const up = importUsage(csv + '1500000')
  assert.equal(up.fromTotals, 265)
  assert.equal(up.fromAverages, 270)
  const down = importUsage(csv + '1400000')
  assert.equal(down.fromTotals, 264)
  assert.equal(down.fromAverages, 260)
})
test('CSV preview adds distinct model prices after combining rows for the same model', () => {
  const preview = importUsage(
    'model,requests,input_tokens,output_tokens\ngpt-4o,500000,50000000,750000\ngpt-4o,500000,50000000,250000\ngpt-6.2-sol,50000,110000000,25000000',
  )
  assert.equal(preview.fromTotals, 730)
  assert.equal(preview.fromAverages, 730)
})
test('blank or malformed counts cannot silently lower a combined average', () => {
  for (const input of ['', ' ', '0x10', '2e4', '"1,50"', '1.25']) {
    assert.throws(
      () =>
        importUsage(
          'model,requests,input_tokens,output_tokens\ngpt-4o,10,1000,100\ngpt-4o,10,' +
            input +
            ',100',
        ),
      /input_tokens on row 3/,
    )
  }
})
test('CSV accepts quoted thousands, dated snapshots, extra columns and zero activity', () => {
  const review = importUsage(
    '\ufeffModel,Requests,Input Tokens,Output Tokens,project\r\n,0,0,0,unused\r\ngpt-4o-2024-08-06,"2,000","5,000,000","200,000",sample',
  )
  assert.equal(review.lines.length, 1)
  assert.deepEqual(review.lines[0], {
    ...starter,
    model: 'gpt-4o',
    requests: 2000,
    input: 2500,
    output: 100,
    prefix: 0,
    batch: 0,
  })
})
test('CSV rejects duplicate, ambiguous and missing columns before aggregation', () => {
  for (const header of [
    'model,requests,requests,input_tokens,output_tokens',
    'model,requests,n_requests,input_tokens,output_tokens',
  ])
    assert.throws(() => importUsage(header + '\ngpt-4o,1,2,3,4'), /Multiple columns/)
  assert.throws(
    () => importUsage('model,requests,input_tokens\ngpt-4o,2,100'),
    /Missing column output_tokens/,
  )
})
