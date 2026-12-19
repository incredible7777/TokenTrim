import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X, ArrowUpRight, Clock3, Inbox } from 'lucide-react'
import openai from '@lobehub/icons-static-svg/icons/openai.svg'
import anthropic from '@lobehub/icons-static-svg/icons/claude-color.svg'
import google from '@lobehub/icons-static-svg/icons/gemini-color.svg'
import mistral from '@lobehub/icons-static-svg/icons/mistral-color.svg'
import deepseek from '@lobehub/icons-static-svg/icons/deepseek-color.svg'
import together from '@lobehub/icons-static-svg/icons/together-color.svg'
import { catalog, providers, sources, checked, type Provider, type Workload } from './catalog'
import type { SavedReport } from './contracts'
import { money } from './engine'

export const icons: Record<Provider, string> = {
  OpenAI: openai,
  Anthropic: anthropic,
  Google: google,
  Mistral: mistral,
  DeepSeek: deepseek,
  'Together AI': together,
}
export function Logo({ provider }: { provider: Provider }) {
  return <img src={icons[provider]} width="20" height="20" alt="" />
}
export const dateFormat = (date: string) =>
  new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
export async function request<T>(path: string, data?: unknown, key?: string): Promise<T> {
  let response
  try {
    response = await fetch('/api/' + path, {
      method: data ? 'POST' : 'GET',
      signal: AbortSignal.timeout(18000),
      headers: data
        ? { 'Content-Type': 'application/json', ...(key && { 'Idempotency-Key': key }) }
        : {},
      body: data ? JSON.stringify(data) : undefined,
    })
  } catch {
    throw new Error('Unable to reach the server. Check your connection.')
  }
  const json = await response.json().catch(() => {
    throw new Error('The server response was incomplete. Please try again.')
  })
  if (!json || typeof json !== 'object') throw new Error('The server response was incomplete.')
  if (!response.ok) throw new Error(json.error || 'Something went wrong. Please try again.')
  return json
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function write(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    /* Private browsing can disable storage. */
  }
}
type Recent = Pick<SavedReport, 'created' | 'id'> & { annual: number; name: string }
const key = 'tt-history-v1'
function remember({ id, created, report }: SavedReport) {
  const name = report.results.map((line) => line.current.name).join(', ')
  write(
    key,
    [
      { id, created, annual: report.annual, name },
      ...read<Recent[]>(key, []).filter((r) => r.id !== id),
    ].slice(0, 25),
  )
}

const pendingKey = 'tt-pending-save-v1'
let pending: { fingerprint: string; key: string } | null = null

// Remember only the last unconfirmed save in this tab, including across reloads.
export async function saveReport(lines: Workload[], committed: boolean) {
  const input = { lines, committed }
  const bytes = new TextEncoder().encode(JSON.stringify([location.pathname, input]))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const fingerprint = btoa(String.fromCharCode(...new Uint8Array(digest)))
  if (!pending) {
    try {
      pending = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null')
    } catch {
      // In private browsing the in-memory key still covers retries on this page.
    }
  }
  if (pending?.fingerprint !== fingerprint || typeof pending.key !== 'string') {
    pending = { fingerprint, key: crypto.randomUUID() }
    try {
      sessionStorage.setItem(pendingKey, JSON.stringify(pending))
    } catch {
      /* Storage may be disabled. */
    }
  }
  const result = await request<SavedReport>('reports', input, pending.key)
  remember(result)
  pending = null
  try {
    sessionStorage.removeItem(pendingKey)
  } catch {
    /* Storage may be disabled. */
  }
  location.assign('/r/' + result.id)
}
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-labelledby="dialog-title"
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <div className="row dialog-title">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export const panels = { prices: 'Model pricing', guide: 'How it works', history: 'My reports' }
export type Panel = keyof typeof panels
export function PanelContent({ panel, close }: { panel: Panel; close: () => void }) {
  const history = read<Recent[]>(key, [])
  return (
    <Dialog wide={panel === 'prices'} title={panels[panel]} close={close}>
      {panel === 'prices' ? (
        <>
          <p>
            USD per million text tokens · Checked {dateFormat(checked)}. Select a provider to view
            its source.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Input</th>
                  <th>Output</th>
                  <th>Cache read</th>
                  <th>Batch</th>
                </tr>
              </thead>
              {providers.map((provider) => (
                <tbody key={provider}>
                  <tr>
                    <th colSpan={5}>
                      <a href={sources[provider]} target="_blank" rel="noreferrer">
                        <Logo provider={provider} />
                        {provider}
                        <ArrowUpRight size={14} />
                      </a>
                    </th>
                  </tr>
                  {catalog
                    .filter((m) => m.provider === provider)
                    .map((m) => (
                      <tr key={m.id}>
                        <td>
                          {m.name}
                          {m.legacy ? ' (legacy)' : ''}
                        </td>
                        <td>${m.input}</td>
                        <td>${m.output}</td>
                        <td>{m.read === null ? '—' : '$' + m.read}</td>
                        <td>{m.batch ? '50% off' : '—'}</td>
                      </tr>
                    ))}
                </tbody>
              ))}
            </table>
          </div>
          <p>
            DeepSeek uses peak pricing. Cache writes use the input rate, except for Claude and GPT-6
            models at 1.25×. Dashes indicate no discount modeled.
          </p>
        </>
      ) : panel === 'guide' ? (
        <div className="guide">
          <h3>1. Describe your traffic</h3>
          <p>
            Add a workload per model and task. Use average counts from your API usage logs,
            including billed reasoning tokens. AI can estimate missing values for you to review.
          </p>
          <h3>2. Compare eligible models</h3>
          <p>
            We multiply volume by list rates, then compare switching with routing easier calls. Task
            tiers are judgments based on provider guidance. Test your own examples before switching.
          </p>
          <h3>3. Apply discounts once</h3>
          <p>
            We price repeated prefixes on the selected models. For requests that can wait, we take
            the better of caching and batch. A hypothetical Meterline commitment can take 20% off
            the balance.
          </p>
          <h3>Who sees my data?</h3>
          <p>
            Drafts stay in this browser. AI descriptions go to OpenAI when enabled. Calculating
            creates an unlisted public link with models, usage and savings. Contact details are
            private and optional.
          </p>
        </div>
      ) : (
        <>
          <p>
            Recent reports created in this browser. Anyone with a link can view the workload and
            savings.
          </p>
          {history.length ? (
            history.map((r) => (
              <a className="recent row" key={r.id} href={'/r/' + r.id}>
                <span>
                  <strong>{r.name}</strong>
                  <small>
                    <Clock3 size={13} /> {dateFormat(r.created)}
                  </small>
                </span>
                <b>{money(r.annual)}/yr</b>
                <ArrowUpRight size={18} />
              </a>
            ))
          ) : (
            <div className="empty">
              <Inbox />
              <h3>No reports yet</h3>
              <p>Calculate savings to see your first report here.</p>
              <button onClick={close} className="primary">
                Back to calculator
              </button>
            </div>
          )}
        </>
      )}
    </Dialog>
  )
}

export function Wave() {
  return (
    <svg viewBox="0 0 400 155" className="wave" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="wave-color" x1="0" x2="1" y1=".2" y2=".5">
          <stop stopColor="#0cb888" />
          <stop offset=".32" stopColor="#55fbd1" />
          <stop offset=".62" stopColor="#19ca99" />
          <stop offset="1" stopColor="#77ffbc" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#wave-color)" strokeWidth=".78">
        {Array.from({ length: 48 }, (_, i) => (
          <path
            key={i}
            opacity={0.86 - i * 0.013}
            d={`M-5 ${61 + i * 1.42} C75 ${-5 + i * 3.55} 122 ${136 - i * 1.9} 211 ${73 + i * 0.82} S302 ${-12 + i * 2.45} 410 ${46 - i * 0.96}`}
          />
        ))}
      </g>
    </svg>
  )
}
