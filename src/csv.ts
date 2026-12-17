import Papa from 'papaparse'
import { catalog, starter, type Workload } from './catalog.ts'
import { limits, maxLines, type Review } from './contracts.ts'
import { baseline } from './engine.ts'

export type UsagePreview = Review & { fromTotals: number; fromAverages: number }

const headings = {
  model: ['model', 'snapshot_id'],
  requests: ['num_model_requests', 'requests', 'n_requests'],
  input: ['input_tokens', 'prompt_tokens', 'n_context_tokens_total'],
  output: ['output_tokens', 'completion_tokens', 'n_generated_tokens_total'],
}

function count(raw: string, field: string, row: number) {
  const text = raw.trim()
  const value = Number(text.replaceAll(',', ''))
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text) || !Number.isSafeInteger(value))
    throw new Error(
      `Check ${field} on row ${row}. Enter a whole number, including 0 for zero usage.`,
    )
  return value
}

// One month of aggregate usage. Aggregate raw totals before rounding per-call averages.
export function importUsage(text: string): UsagePreview {
  const { data, errors } = Papa.parse<string[]>(text, {
    skipEmptyLines: 'greedy',
  })
  if (errors.length || data.length < 2) throw new Error('Check the CSV headers and row lengths.')
  const header = data[0].map((k) => k.trim().toLowerCase().replace(/\s+/g, '_'))
  function column(aliases: string[]) {
    const indexes = header.flatMap((h, i) => (aliases.includes(h) ? [i] : []))
    if (!indexes.length) throw new Error('Missing column ' + aliases[0] + '. Check the sample CSV.')
    if (indexes.length > 1)
      throw new Error('Multiple columns for ' + aliases[0] + '. Keep just one.')
    return indexes[0]
  }
  const modelIndex = column(headings.model)
  const requestsIndex = column(headings.requests)
  const inputIndex = column(headings.input)
  const outputIndex = column(headings.output)
  const groups = new Map<string, { requests: number; input: number; output: number }>()
  for (const [i, row] of data.slice(1).entries()) {
    if (row.length !== header.length)
      throw new Error('Check the number of columns on row ' + (i + 2) + '.')
    const requests = count(row[requestsIndex], header[requestsIndex], i + 2)
    const input = count(row[inputIndex], header[inputIndex], i + 2)
    const output = count(row[outputIndex], header[outputIndex], i + 2)
    if (!requests && (input || output))
      throw new Error('Tokens with no requests on row ' + (i + 2) + '.')
    if (!requests) continue
    const name = row[modelIndex]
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
  let fromTotals = 0
  let fromAverages = 0
  for (const line of lines) {
    const totals = groups.get(line.model)!
    // Price the whole month's tokens once, before rounding per-call counts.
    fromTotals += baseline({
      ...line,
      input: totals.input,
      output: totals.output,
      requests: 1,
    }).total
    fromAverages += baseline(line).total
  }
  return {
    lines,
    inferred: lines.map(() => ['task', 'quality', 'prefix', 'batch']),
    fromTotals,
    fromAverages,
  }
}
