import { z } from 'zod'
import { catalog, taskKeys, qualityKeys } from '../src/catalog.ts'
import { bands, limits, maxDescription, maxLines } from '../src/contracts.ts'

const count = (max: number) => z.int().min(1).max(max)
const percent = z.int().min(0).max(100)
export const workload = z.strictObject({
  model: z.enum(catalog.map((m) => m.id)),
  requests: count(limits.requests),
  input: count(limits.input),
  output: count(limits.output),
  task: z.enum(taskKeys),
  quality: z.enum(qualityKeys),
  prefix: percent,
  batch: percent,
})
export const reportInput = z.strictObject({
  lines: z.array(workload).min(1).max(maxLines),
  committed: z.boolean(),
})
export const description = z.strictObject({ text: z.string().trim().min(8).max(maxDescription) })
export const extraction = z.strictObject({
  lines: z.array(workload.extend({ inferred: z.array(workload.keyof()).max(8) })).max(maxLines),
})
export const reportId = z.string().regex(/^[0-9a-f]{32}$/)
export const saveKey = z.uuidv4().optional()
export const lead = z.strictObject({
  id: reportId,
  email: z.email().max(254),
  company: z.string().trim().max(100).optional(),
  role: z.string().trim().max(80).optional(),
  band: z.enum(bands).optional(),
  intent: z.enum(['save', 'alerts', 'call']),
})
