import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { starter } from '../src/catalog.ts'
import type { SavedReport } from '../src/contracts.ts'

const origin = 'https://reports.example.com'

// Use a fresh process, a random loopback port and only the test database.
// Never inherit a developer's provider credentials, production database or .env.
async function serve<T>(storage: NodeJS.ProcessEnv, run: (url: string) => Promise<T>) {
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: {
      SystemRoot: process.env.SystemRoot,
      PATH: process.env.PATH,
      PORT: '0',
      PUBLIC_URL: origin,
      ...storage,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  })
  const exit = once(child, 'exit')
  const lines = createInterface({ input: child.stdout })
  const deadline = setTimeout(() => child.kill(), 30000)
  try {
    for await (const line of lines) {
      const match = /^TokenTrim listening on http:\/\/localhost:(\d+)$/.exec(line)
      if (match) return await run('http://127.0.0.1:' + match[1])
    }
    throw new Error('Server stopped before announcing its address.')
  } finally {
    clearTimeout(deadline)
    lines.close()
    child.kill()
    await exit
  }
}

async function exercise(storage: NodeJS.ProcessEnv) {
  const key = randomUUID()
  const submit = (url: string) =>
    fetch(url + '/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ lines: [starter], committed: false }),
    })
  const saved: SavedReport = await serve(storage, async (url) => {
    const result = await submit(url)
    assert.equal(result.status, 201)
    const snapshot = await result.json()
    assert.equal(snapshot.report.annual, 15228)
    const lead = await fetch(url + '/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: snapshot.id,
        email: 'private@example.com',
        company: 'Private fixture',
        intent: 'save',
      }),
    })
    assert.equal(lead.status, 201)
    assert.deepEqual(await lead.json(), { delivery: 'disabled' })
    return snapshot
  })
  await serve(storage, async (url) => {
    const health = await fetch(url + '/api/health')
    assert.equal(health.status, 200)
    const retry = await submit(url)
    assert.equal(retry.status, 200)
    assert.deepEqual(await retry.json(), saved)
    const report = await fetch(url + '/api/reports/' + saved.id)
    assert.equal(report.status, 200)
    assert.deepEqual(await report.json(), saved)
    const page = await fetch(url + '/r/' + saved.id)
    assert.equal(page.status, 200)
    const html = await page.text()
    assert.ok(html.includes(origin + '/r/' + saved.id))
    const card = '/api/card/' + saved.id + '.png'
    assert.ok(html.includes(origin + card))
    assert.doesNotMatch(html + JSON.stringify(saved), /private@example\.com|Private fixture/)
    const image = await fetch(url + card)
    assert.equal(image.status, 200)
    assert.equal(image.headers.get('content-type'), 'image/png')
    const png = Buffer.from(await image.arrayBuffer())
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  })
}

const folder = await mkdtemp(join(tmpdir(), 'tokentrim-restart-'))
try {
  await exercise({ SQLITE_PATH: join(folder, 'reports.sqlite') })
  console.log('SQLite restart passed')
} finally {
  await rm(folder, { recursive: true, force: true })
}

const port = process.env.TEST_POSTGRES_PORT
if (process.env.GITHUB_ACTIONS === 'true') assert.ok(port, 'Missing CI PostgreSQL port')
if (port) {
  assert.ok(/^\d{1,5}$/.test(port) && +port > 0 && +port <= 65535)
  await exercise({
    DATABASE_URL: 'postgres://tokentrim:ci_only@127.0.0.1:' + port + '/tokentrim_test',
  })
  console.log('PostgreSQL restart passed')
} else {
  console.log('PostgreSQL skipped. CI supplies a disposable local service.')
}
