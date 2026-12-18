import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import pg from 'pg'
import type { SavedReport } from '../src/contracts.ts'

type Value = string | number
export async function openDatabase(url = process.env.DATABASE_URL, file = 'data/tokentrim.sqlite') {
  const pool = url
    ? new pg.Pool({
        connectionString: url,
        max: 5,
        connectionTimeoutMillis: 6000,
        query_timeout: 6000,
      })
    : null
  // The pool replaces disconnected idle clients. Keep the process alive during a DB restart.
  pool?.on('error', () => console.warn('Lost an idle PostgreSQL connection.'))
  if (!pool && file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = pool ? null : new DatabaseSync(file)
  db?.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;')
  async function query(sql: string, params: Value[] = []): Promise<Record<string, unknown>[]> {
    if (pool) {
      let index = 0
      return (
        await pool.query(
          sql.replace(/\?/g, () => '$' + ++index),
          params,
        )
      ).rows
    }
    return db!.prepare(sql).all(...params)
  }
  await query('CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, snapshot TEXT NOT NULL)')
  await query(
    'CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY, report_id TEXT NOT NULL REFERENCES reports(id), email TEXT NOT NULL, company TEXT, job_role TEXT, band TEXT, intent TEXT NOT NULL, created TEXT NOT NULL, delivery TEXT NOT NULL)',
  )
  await query(
    'CREATE TABLE IF NOT EXISTS quotas(bucket TEXT PRIMARY KEY, used INTEGER NOT NULL, expires BIGINT NOT NULL)',
  )
  return {
    async checkReports() {
      await query('SELECT 1 FROM reports LIMIT 1')
    },
    async save(snapshot: SavedReport) {
      // Let the primary key choose a single winner even across app instances.
      const inserted = await query(
        'INSERT INTO reports(id,snapshot) VALUES (?,?) ON CONFLICT(id) DO NOTHING RETURNING id',
        [snapshot.id, JSON.stringify(snapshot)],
      )
      return inserted.length === 1
    },
    async get(id: string): Promise<SavedReport | undefined> {
      const [row] = await query('SELECT snapshot FROM reports WHERE id=?', [id])
      if (row) return JSON.parse(String(row.snapshot))
    },
    async capture(
      id: string,
      data: {
        id: string
        email: string
        company?: string
        role?: string
        band?: string
        intent: string
      },
    ) {
      await query("INSERT INTO leads VALUES (?,?,?,?,?,?,?,?,'saved')", [
        id,
        data.id,
        data.email,
        data.company ?? '',
        data.role ?? '',
        data.band ?? '',
        data.intent,
        new Date().toISOString(),
      ])
    },
    async delivery(id: string, status: string) {
      await query('UPDATE leads SET delivery=? WHERE id=?', [status, id])
    },
    // Admission and reservation are one statement, even across multiple Node instances.
    async reserve(key: string, limit: number, period: number, now = Date.now()) {
      const slot = Math.floor(now / period)
      const bucket = key + ':' + slot
      const rows = await query(
        'INSERT INTO quotas(bucket,used,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET used=quotas.used+1 WHERE quotas.used < ? RETURNING used',
        [bucket, (slot + 1) * period, limit],
      )
      if (Math.random() < 0.01) await query('DELETE FROM quotas WHERE expires < ?', [now])
      return rows.length === 1
    },
    async close() {
      db?.close()
      await pool?.end()
    },
  }
}
export type Database = Awaited<ReturnType<typeof openDatabase>>
