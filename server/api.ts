import { Router, type RequestHandler } from 'express'
import { createHash, randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { checked } from '../src/catalog.ts'
import { calculate } from '../src/engine.ts'
import type { Database } from './database.ts'
import { description, reportInput, reportId, lead, saveKey } from './validation.ts'
import { extract, NoWorkload } from './intake.ts'
import { socialCard } from './card.ts'

const hour = 3600_000
export const dailyLimit = 100 // reserve $0.05 per attempt, including failures
const randomId = () => randomUUID().replaceAll('-', '')

export function api(db: Database, origin: string, env: NodeJS.ProcessEnv = process.env) {
  const router = Router()
  const limit =
    (group: string, requests: number): RequestHandler =>
    async (req, res, next) => {
      const ip = createHash('sha256')
        .update(req.ip ?? 'unknown')
        .digest('hex')
      if (!(await db.reserve(group + ':' + ip, requests, hour))) {
        res.status(429).json({ error: 'Hourly limit reached. Please try again next hour.' })
        return
      }
      next()
    }
  router.get('/health', async (_req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      await db.checkReports()
      res.json({ ok: true })
    } catch {
      res.status(503).json({ ok: false })
    }
  })
  router.post('/reports', limit('report', 90), async (req, res) => {
    const parsed = reportInput.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Check all workload fields.' })
    const key = saveKey.safeParse(req.get('Idempotency-Key'))
    if (!key.success) return res.status(400).json({ error: 'Invalid report save key.' })
    // One random key per save. The public ID never exposes the retry key.
    const id = key.data
      ? createHash('sha256')
          .update('report:' + key.data.toLowerCase())
          .digest('hex')
          .slice(0, 32)
      : randomId()
    const snapshot = {
      id,
      created: new Date().toISOString(),
      checked,
      report: calculate(parsed.data.lines, parsed.data.committed),
    }
    if (await db.save(snapshot)) return res.status(201).json(snapshot)
    const existing = await db.get(id)
    if (!existing) return res.status(503).json({ error: 'Please retry saving the report.' })
    const original = existing.report.results.map((line) => line.workload)
    if (
      !key.data ||
      existing.report.committed !== parsed.data.committed ||
      !isDeepStrictEqual(original, parsed.data.lines)
    ) {
      return res.status(409).json({ error: 'This save key belongs to a different report.' })
    }
    res.json(existing)
  })
  router.get('/reports/:id', async (req, res) => {
    const id = reportId.safeParse(req.params.id)
    const result = id.success && (await db.get(id.data))
    if (!result)
      return res.status(404).json({ error: 'Report unavailable. Check the link and try again.' })
    res.json(result)
  })
  router.get('/card/:id.png', limit('image', 180), async (req, res) => {
    const id = reportId.safeParse(req.params.id)
    const result = id.success && (await db.get(id.data))
    if (!result) return res.sendStatus(404)
    res
      .type('png')
      .set('Cache-Control', 'public, max-age=86400, immutable')
      .send(socialCard(result))
  })
  router.post('/intake', limit('intake', 6), async (req, res) => {
    const parsed = description.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Enter 8 to 1,500 characters.' })
    if (!env.OPENAI_API_KEY)
      return res.status(503).json({ error: 'AI intake is turned off on this server.' })
    if (!(await db.reserve('global-ai', dailyLimit, 24 * hour)))
      return res
        .status(429)
        .json({ error: 'The daily AI budget is used up. It resets at 00:00 UTC.' })
    try {
      res.json(await extract(parsed.data.text, env.OPENAI_API_KEY))
    } catch (error) {
      if (error instanceof NoWorkload) return res.status(422).json({ error: error.message })
      res.status(502).json({ error: 'AI couldn’t return a valid workload in time.' })
    }
  })
  router.post('/leads', limit('lead', 5), async (req, res) => {
    const parsed = lead.safeParse(req.body)
    if (!parsed.success)
      return res.status(400).json({ error: 'Check your email and contact details.' })
    const data = parsed.data
    if (!(await db.get(data.id))) return res.status(404).json({ error: 'Report not found.' })
    const id = randomId()
    await db.capture(id, data)
    let delivery = 'disabled'
    if (env.RESEND_API_KEY && env.EMAIL_FROM) {
      delivery = 'failed'
      const emailHash = createHash('sha256').update(data.email.toLowerCase()).digest('hex')
      if (
        (await db.reserve('recipient:' + emailHash, 3, 24 * hour)) &&
        (await db.reserve('mail', 90, 24 * hour))
      ) {
        try {
          const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            redirect: 'error',
            signal: AbortSignal.timeout(8000),
            headers: {
              Authorization: 'Bearer ' + env.RESEND_API_KEY,
              'Content-Type': 'application/json',
              'Idempotency-Key': id,
            },
            body: JSON.stringify({
              from: env.EMAIL_FROM,
              to: [data.email],
              subject: 'Your TokenTrim cost report',
              text:
                'Here is your LLM cost report: ' +
                origin +
                '/r/' +
                data.id +
                '\n\nAnyone with this link can see the workloads and savings. Contact details stay private.\n\nIf you did not request this email, please ignore it.',
            }),
          })
          if (response.ok) delivery = 'sent'
        } catch {
          /* The private lead remains saved if the mail provider is unavailable. */
        }
      }
    }
    await db.delivery(id, delivery)
    const booking =
      data.intent === 'call' && env.BOOKING_URL?.startsWith('https://')
        ? env.BOOKING_URL
        : undefined
    res.status(201).json({ delivery, booking })
  })
  router.use((_req, res) => {
    res.status(404).json({ error: 'Unknown route.' })
  })
  return router
}
