import Papa from 'papaparse'
import { catalog, starter, type Workload } from './catalog.ts'
import { limits, maxLines, type Review } from './contracts.ts'

// One month of aggregate usage. Aggregate raw totals before rounding per-call averages.
export function importUsage(text: string): Review {
  const { data, errors } = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (k) => k.trim().toLowerCase().replace(/ /g, '_'),
  })
  if (errors.length || !data.length) throw new Error('Check the CSV headers and row lengths.')
  const groups = new Map<string, { requests: number; input: number; output: number }>()
  for (const [i, row] of data.entries()) {
    const name = (row.model || row.snapshot_id || '')
      .trim()
      .toLowerCase()
      .replace(/-\d{4}-?\d{2}-?\d{2}$/, '')
    const match = catalog.find(
      (m) =>
        m.id === name ||
        m.name.toLowerCase() === name ||
        'claude-' + m.id.replace('.', '-') === name ||
        'claude-' + m.id === name,
    )
    if (!match)
      throw new Error(
        'Unknown model on row ' + (i + 2) + '. Check Model pricing for supported names.',
      )
    const requests = Number(row.num_model_requests ?? row.requests ?? row.n_requests)
    const input = Number(row.input_tokens ?? row.prompt_tokens ?? row.n_context_tokens_total)
    const output = Number(
      row.output_tokens ?? row.completion_tokens ?? row.n_generated_tokens_total,
    )
    if (
      ![requests, input, output].every((v) => Number.isSafeInteger(v) && v >= 0) ||
      (!requests && (input || output))
    )
      throw new Error('Invalid request or token totals on row ' + (i + 2) + '.')
    if (!requests) continue
    const totals = groups.get(match.id) ?? { requests: 0, input: 0, output: 0 }
    groups.set(match.id, {
      requests: totals.requests + requests,
      input: totals.input + input,
      output: totals.output + output,
    })
  }
  if (!groups.size || groups.size > maxLines)
    throw new Error('Select a month with one to eight models.')
  const lines: Workload[] = Array.from(groups, ([model, v]) => ({
    ...starter,
    model,
    requests: v.requests,
    input: Math.round(v.input / v.requests),
    output: Math.round(v.output / v.requests),
    prefix: 0,
    batch: 0,
  }))
  if (
    lines.some(
      (l) =>
        l.requests > limits.requests ||
        l.input > limits.input ||
        l.output > limits.output ||
        !l.input ||
        !l.output,
    )
  )
    throw new Error('Usage exceeds supported limits or has empty token counts.')
  return { lines, inferred: lines.map(() => ['task', 'quality', 'prefix', 'batch']) }
}
