import { catalog, model, levels, type Workload, type Model, type Task } from './catalog.ts'

export const money = (n: number) =>
  n > 0 && n < 0.005 ? '<$0.01' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const integer = (n: number) => n.toLocaleString('en-US')
export const splits: Record<Task, [number, string]> = {
  chat: [30, 'Routine FAQs can follow a short script.'],
  extract: [60, 'Most labels have obvious examples.'],
  summary: [40, 'Short updates need little synthesis.'],
  code: [15, 'Boilerplate is easier to check than new logic.'],
  rag: [25, 'Direct lookups can use a single passage.'],
  agent: [10, 'Only simple, isolated steps are routed.'],
}
export const levers = {
  switching: 'Model switch',
  routing: 'Smart routing',
  cache: 'Prompt caching',
  batch: 'Batch processing',
  commit: 'Committed capacity',
}
export type Lever = keyof typeof levers
export const leverKeys = Object.keys(levers) as Lever[]

export function baseline(w: Workload, m = model(w.model)) {
  const input = (w.input * m.input * w.requests) / 1e6,
    output = (w.output * m.output * w.requests) / 1e6
  return { input, output, total: input + output }
}

// Cold starts belong to the immediate stream only. A batched request cannot warm it.
const coldCalls = 2
const maxHitShare = 0.9
const saturatedAt = Math.round(coldCalls / (1 - maxHitShare))

export function price(w: Workload, m: Model, share = 1) {
  const count = w.requests * share
  const list = baseline(w, m).total * share
  const prefix = Math.floor((w.input * w.prefix) / 100)
  const fullPrice = (w.input * m.input + w.output * m.output) / 1e6
  const eligible = m.batch ? (count * w.batch) / 100 : 0
  function scenario(delayed: number) {
    const immediate = count - delayed
    const hits = Math.max(0, Math.min(immediate * maxHitShare, immediate - coldCalls))
    const writes = immediate - hits
    const cache =
      m.read === null || prefix < m.minimum
        ? 0
        : (Math.max(0, hits * (m.input - m.read) - writes * (m.write - m.input)) * prefix) / 1e6
    const batch = fullPrice * 0.5 * delayed
    return { list, cache, batch, total: list - cache - batch }
  }
  // Savings are piecewise linear. Check both endpoints and the 90% hit-rate bend.
  const plans = [scenario(0)]
  if (eligible > 0) plans.push(scenario(eligible))
  if (count > saturatedAt && count - eligible < saturatedAt)
    plans.push(scenario(count - saturatedAt))
  return plans.reduce((best, plan) => (plan.total < best.total ? plan : best))
}
function analyze(w: Workload, committed: boolean) {
  const current = model(w.model)
  const base = baseline(w)
  const floor = levels[w.quality]
  const rated = catalog.filter((m) => !m.legacy && m.grades[w.task] >= floor)
  const options = rated
    .map((m) => ({ model: m, ...price(w, m) }))
    .sort((a, b) => a.total - b.total || Number(b.model === current) - Number(a.model === current))
  const original = price(w, current)
  // Keeping the incumbent is always allowed. Do not claim it qualifies for a higher target.
  const best = options.find((o) => o.list <= base.total && o.total < original.total)
  let selected = best?.model ?? current
  let plan = best ?? original
  let route: Model | undefined
  const [split, reason] = splits[w.task]
  if (w.quality === 'balanced' && current.grades[w.task] >= floor) {
    const easy = catalog
      .filter((m) => !m.legacy && m.grades[w.task] === 1)
      .map((m) => ({ m, ...price(w, m, split / 100) }))
      .sort((a, b) => a.total - b.total)[0]
    const rest = price(w, current, 1 - split / 100)
    if (easy && easy.total + rest.total < plan.total && easy.list + rest.list < base.total) {
      route = easy.m
      selected = current
      plan = {
        list: rest.list + easy.list,
        cache: rest.cache + easy.cache,
        batch: rest.batch + easy.batch,
        total: rest.total + easy.total,
      }
    }
  }
  const change = Math.max(0, base.total - plan.list)
  const commit = committed ? plan.total * 0.2 : 0
  const savings = {
    switching: route ? 0 : change,
    routing: route ? change : 0,
    cache: plan.cache,
    batch: plan.batch,
    commit,
  }
  const optimized = plan.total - commit
  return {
    workload: w,
    current,
    selected,
    base,
    options: options.slice(0, 3),
    route,
    split,
    reason,
    savings,
    optimized,
    saved: base.total - optimized,
    original,
    belowTarget: selected.grades[w.task] < floor,
  }
}
export function calculate(lines: Workload[], committed = false) {
  const results = lines.map((w) => analyze(w, committed))
  const total = (amount: (r: (typeof results)[number]) => number) =>
    results.reduce((sum, r) => sum + amount(r), 0)
  const current = total((r) => r.base.total)
  const optimized = total((r) => r.optimized)
  const saved = current - optimized
  return {
    results,
    current,
    optimized,
    saved,
    annual: saved * 12,
    committed,
    levers: Object.fromEntries(
      leverKeys.map((key) => [key, total((r) => r.savings[key])]),
    ) as Record<Lever, number>,
  }
}
export type Report = ReturnType<typeof calculate>
