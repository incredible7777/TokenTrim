import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import { api } from '../server/api.ts'
import { openDatabase } from '../server/database.ts'
import { starter } from '../src/catalog.ts'

test('readiness accepts empty storage and fails privately when it goes offline', async (t) => {
  const db = await openDatabase('', ':memory:')
  const app = express().use('/api', api(db, 'http://localhost', {}))
  const server = app.listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port + '/api/health'
  const ready = await fetch(url)
  assert.equal(ready.status, 200)
  assert.equal(ready.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await ready.json(), { ok: true })
  await db.close()
  const offline = await fetch(url)
  assert.equal(offline.status, 503)
  assert.equal(offline.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await offline.json(), { ok: false })
})

test('HTTP flow validates simulated AI, handles provider errors and keeps leads private', async (t) => {
  const db = await openDatabase('', ':memory:')
  const app = express()
  const env: NodeJS.ProcessEnv = {}
  const base = 'https://reports.example.com'
  app.use(express.json(), api(db, base, env))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.close()
    await db.close()
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port
  const localFetch = globalThis.fetch
  const post = (path: string, data: unknown) =>
    localFetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  const prompt = { text: 'A chatbot with 150k monthly requests.' }
  assert.equal((await post('/intake', prompt)).status, 503)
  env.OPENAI_API_KEY = 'test-only'
  env.RESEND_API_KEY = 'test-only'
  env.EMAIL_FROM = 'sender@example.com'
  const sent: string[] = []
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (target: string, init: RequestInit) => {
    if (target === 'https://api.resend.com/emails') {
      sent.push(String(init.body))
      return Response.json({ id: 'mail' })
    }
    assert.equal(target, 'https://api.openai.com/v1/responses')
    calls++
    if (calls === 3) throw new Error('timeout')
    const text = JSON.stringify({
      lines: calls === 4 ? [] : calls === 1 ? [{ ...starter, inferred: ['output'] }] : [{}],
    })
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
    })
  })
  const response = await post('/intake', prompt)
  assert.deepEqual(await response.json(), { lines: [starter], inferred: [['output']] })
  assert.equal((await post('/intake', prompt)).status, 502)
  assert.equal((await post('/intake', prompt)).status, 502)
  const empty = await post('/intake', { text: 'What does a token cost?' })
  assert.equal(empty.status, 422)
  assert.deepEqual(await empty.json(), { error: 'Describe a task and how often it runs.' })
  const save = await post('/reports', { lines: [starter], committed: false })
  assert.equal(save.status, 201)
  const snapshot = await save.json()
  const contact = {
    id: snapshot.id,
    email: 'guest@example.com',
    company: 'Private company',
    intent: 'save',
  }
  const delivery = await post('/leads', contact)
  assert.deepEqual(await delivery.json(), { delivery: 'sent' })
  assert.ok(sent[0].includes(base + '/r/' + snapshot.id))
  const shared = await localFetch(url + '/reports/' + snapshot.id)
  assert.deepEqual(await shared.json(), snapshot)
  assert.ok(!JSON.stringify(snapshot).includes(contact.email))
  assert.ok(!JSON.stringify(snapshot).includes(contact.company))
  for (let i = 0; i < 4; i++) await post('/leads', contact)
  assert.equal((await post('/leads', contact)).status, 429)
  assert.equal(sent.length, 3)
})
