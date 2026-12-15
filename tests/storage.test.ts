import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from '../server/database.ts'
import { dailyLimit } from '../server/api.ts'
import { starter, checked } from '../src/catalog.ts'
import { calculate } from '../src/engine.ts'
import { socialCard } from '../server/card.ts'

test('global spend quota admits only 100 reservations and resets at UTC midnight', async () => {
  const db = await openDatabase('', ':memory:')
  const day = 86400000
  const results = await Promise.all(
    Array.from({ length: 150 }, () => db.reserve('global-ai', dailyLimit, day, day - 1)),
  )
  assert.equal(results.filter(Boolean).length, 100)
  assert.equal(await db.reserve('global-ai', dailyLimit, day, day), true)
  await db.close()
})
test('private lead and delivery updates never change public snapshot or PNG', async () => {
  const db = await openDatabase('', ':memory:')
  const snapshot = {
    id: 'a'.repeat(32),
    created: new Date().toISOString(),
    checked,
    report: calculate([starter]),
  }
  await db.save(snapshot)
  await db.capture('private', {
    id: snapshot.id,
    email: 'test@example.com',
    company: 'private ltd',
    intent: 'save',
  })
  await db.delivery('private', 'failed')
  assert.deepEqual(JSON.stringify(await db.get(snapshot.id)), JSON.stringify(snapshot))
  assert.equal(await db.get('unknown'), undefined)
  const png = socialCard(snapshot)
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
  await db.close()
})
