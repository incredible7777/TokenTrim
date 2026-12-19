import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  Copy,
  Database,
  Link2,
  Mail,
  PhoneCall,
  Share2,
  TrendingDown,
} from 'lucide-react'
import { checked, tasks, qualities, tiers } from './catalog'
import { bands, type SavedReport } from './contracts'
import { integer, leverKeys, levers, money, type Report } from './engine'
import { dateFormat, Dialog, Logo, saveReport, request, Wave, write, type Panel } from './ui'

type Intent = 'save' | 'alerts' | 'call'
const titles = {
  save: 'Save report',
  alerts: 'Get price drop alerts',
  call: 'Request a Meterline call',
}
function Lead({ id, intent, close }: { id: string; intent: Intent; close: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ delivery: string; booking?: string }>()
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (!data.band) delete data.band
    try {
      setDone(await request('leads', { id, intent, ...data }))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog title={titles[intent]} close={close}>
      {done ? (
        <div className="guide">
          <h3>
            <Check size={19} />
            {intent === 'call'
              ? 'Call request saved'
              : intent === 'alerts'
                ? 'Alert signup saved'
                : 'Report saved'}
          </h3>
          <p>
            {done.delivery === 'sent'
              ? 'Your report link was sent to your email.'
              : done.delivery === 'disabled'
                ? 'Email delivery is disabled on this server. Bookmark this link to reopen the report.'
                : 'Email delivery failed or reached its limit. Bookmark the link below.'}
          </p>
          {intent === 'call' && !done.booking && (
            <p>Your interest has been recorded. No meeting has been booked.</p>
          )}
          {done.booking && (
            <a href={done.booking} target="_blank" rel="noreferrer" className="primary">
              Pick a time <ArrowUpRight size={16} />
            </a>
          )}
          <a className="url" href={location.href}>
            {location.href}
          </a>
        </div>
      ) : (
        <form className="lead" onSubmit={send}>
          <p>
            {intent === 'alerts'
              ? 'Join the notification list for price drops on this stack.'
              : intent === 'call'
                ? 'Share your details so Meterline can follow up about committed capacity.'
                : 'Save this report with your email and get a link to return to it.'}{' '}
            Contact details stay private.
          </p>
          <label>
            Email
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@company.com"
            />
          </label>
          <details>
            <summary>Company details (optional)</summary>
            <label>
              Company
              <input name="company" maxLength={100} autoComplete="organization" />
            </label>
            <label>
              Role
              <input name="role" maxLength={80} autoComplete="organization-title" />
            </label>
            <label>
              Monthly LLM spend
              <select name="band">
                <option value="">Choose a range</option>
                {bands.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
          </details>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Saving…' : titles[intent]}
            <ArrowRight size={17} />
          </button>
        </form>
      )}
    </Dialog>
  )
}
function Share({ close }: { close: () => void }) {
  const [status, setStatus] = useState('')
  const link = useRef<HTMLInputElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href)
      setStatus('Link copied')
    } catch {
      link.current?.focus()
      link.current?.select()
      setStatus('Link selected. Use Ctrl+C or Command+C to copy it.')
    }
  }
  return (
    <Dialog title="Share report" close={close}>
      <p>
        Anyone with this link can see the models, volumes and savings. Your email, company and
        original description remain private.
      </p>
      <input
        ref={link}
        aria-label="Public link"
        value={location.href}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <button className="primary" onClick={copy}>
        <Copy size={16} />
        Copy link
      </button>
      <p role="status">{status}</p>
    </Dialog>
  )
}
function WorkloadResult({ line, index }: { line: Report['results'][number]; index: number }) {
  const {
    current,
    selected,
    route,
    workload: w,
    saved,
    options,
    original,
    base,
    belowTarget,
    split,
    reason,
  } = line
  const changed = selected.id !== current.id
  const description = route
    ? 'Route the easiest ' +
      split +
      '% of requests to ' +
      route.name +
      ' and keep the rest on ' +
      current.name +
      '. ' +
      reason
    : changed
      ? selected.name +
        ' meets the estimated ' +
        tiers[selected.grades[w.task]].toLowerCase() +
        ' tier for ' +
        tasks[w.task].toLowerCase() +
        ' at a lower cost.'
      : belowTarget
        ? 'No cheaper plan meets your target. The existing model also falls below our estimated quality floor.'
        : saved > 0.004
          ? 'Keep the current model and apply the available discounts.'
          : 'Your setup is already efficient at these volumes and rates.'
  return (
    <section className="panel result-line" aria-labelledby={'workload-' + index}>
      <div className="row">
        <h3 tabIndex={-1} id={'workload-' + index}>
          Workload {index + 1} <span>·</span> {tasks[w.task]}
        </h3>
        <strong className="positive">{money(saved)} saved / mo</strong>
      </div>
      <div className="comparison">
        <div>
          <small>Current</small>
          <h3>
            <Logo provider={current.provider} />
            {current.name}
          </h3>
          {money(base.total)} / mo
        </div>
        <ArrowRight size={20} />
        <div>
          <small>Recommended</small>
          <h3>
            <Logo provider={selected.provider} />
            {selected.name}
            {route ? ' + ' + route.name : ''}
          </h3>
          {money(line.optimized)} / mo
        </div>
      </div>
      <p>{description}</p>
      <div className="volume">
        {integer(w.requests)} requests / mo · {integer(w.input)} in · {integer(w.output)} out ·{' '}
        {w.prefix}% repeated · {w.batch}% batch eligible · {qualities[w.quality]}
      </div>
      <details open={index === 0}>
        <summary aria-label={'Top 3 model options for workload ' + (index + 1)}>
          Top 3 model options <ChevronDown size={16} />
        </summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Quality</th>
                <th>Per month</th>
                <th>Trade-off</th>
              </tr>
            </thead>
            <tbody>
              {options.map((o) => (
                <tr key={o.model.id}>
                  <td>
                    <strong>{o.model.name}</strong>
                    <small>
                      {o.model.provider} · ${o.model.input} in / ${o.model.output} out
                    </small>
                  </td>
                  <td>{tiers[o.model.grades[w.task]]}</td>
                  <td>{money(o.total)}</td>
                  <td>{o.model.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          Rates per million tokens. Monthly estimates include caching and batch, before routing or
          commitment. Test representative prompts before switching.
        </small>
      </details>
      <details>
        <summary aria-label={'See the math for workload ' + (index + 1)}>
          See the math <ChevronDown size={16} />
        </summary>
        <p>
          {integer(w.requests)} × ({integer(w.input)} × ${current.input} + {integer(w.output)} × $
          {current.output}) ÷ 1,000,000 = {money(base.total)}
        </p>
        <p>
          Keeping {current.name} alone could save {money(original.cache)} with caching and{' '}
          {money(original.batch)} with batch. These estimates are alternatives to the plan below.
        </p>
        {leverKeys.map((k) => (
          <div key={k} className="row math">
            <span>{levers[k]}</span>
            <strong>−{money(line.savings[k])}</strong>
          </div>
        ))}
        <p>
          {w.quality === 'balanced'
            ? 'Routing scenario: ' + split + '% easy requests. ' + reason
            : 'Routing down a tier is disabled for this quality target.'}{' '}
          Results use unrounded values.
        </p>
      </details>
    </section>
  )
}
function Highlight({ label, value }: { label: string; value: number }) {
  const amount = money(value)
  return (
    <div>
      <span>{label}</span>
      <strong style={{ '--characters': amount.length } as CSSProperties}>{amount}</strong>
    </div>
  )
}

function WorkloadPicker({ results }: Pick<Report, 'results'>) {
  function jump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const id = new FormData(event.currentTarget).get('destination')
    const heading = document.getElementById(String(id))
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
  }
  return (
    <form className="workload-picker" onSubmit={jump}>
      <label htmlFor="destination">Jump to workload</label>
      <select name="destination" id="destination">
        {results.map(({ workload, current }, index) => (
          <option key={index} value={'workload-' + index}>
            {index + 1} · {tasks[workload.task]} · {current.name}
          </option>
        ))}
      </select>
      <button className="secondary">
        Go <ArrowRight size={16} />
      </button>
    </form>
  )
}

type ViewProps = {
  report: Report
  edit: () => void
  toggle: () => void
  show: (p: Panel) => void
  busy: boolean
  saved?: SavedReport
}
export function ReportView({ report, edit, toggle, show, busy, saved }: ViewProps) {
  const [dialog, setDialog] = useState<Intent | 'share' | null>(null)
  const { current, optimized, annual, committed, results } = report
  const high = report.saved > 1000,
    low = report.saved < 50
  const headline = low
    ? 'Your stack is already lean'
    : high
      ? 'Plan your rollout with Meterline'
      : 'Committed capacity'
  const commitment = committed ? report.levers.commit : optimized * 0.2
  return (
    <>
      <div className="report-top row">
        <button onClick={edit} className="back" disabled={busy}>
          <ArrowLeft size={17} />
          Edit workloads
        </button>
        {saved && (
          <div className="actions">
            <button className="secondary" onClick={() => setDialog('share')}>
              <Share2 size={16} />
              Share
            </button>
            <button className="primary" onClick={() => setDialog('save')}>
              <Mail size={17} />
              Save report
            </button>
          </div>
        )}
      </div>
      <div className="row report-heading">
        <h1>Cost savings report</h1>
        <button className="price-note" onClick={() => show('prices')}>
          <Database size={15} />
          Prices as of {dateFormat(saved?.checked ?? checked)}
        </button>
      </div>
      <section
        className={'summary highlights' + (money(current).length > 10 ? ' large-values' : '')}
      >
        <Wave />
        <Highlight label="Current monthly spend" value={current} />
        <Highlight label="Optimized monthly spend" value={optimized} />
        <Highlight label="Potential annual savings" value={annual} />
      </section>
      <div className="report-middle">
        <section className="panel levers">
          <div className="row">
            <h2>Savings breakdown</h2>
            <b>
              <TrendingDown size={15} />
              {((100 * report.saved) / current).toFixed(1)}% less
            </b>
          </div>
          <p>{money(report.saved)} total savings per month</p>
          {leverKeys
            .filter((k) => committed || k !== 'commit')
            .map((k) => (
              <div key={k} className="bar-row">
                <span>{levers[k]}</span>
                <div>
                  <i
                    style={{
                      width: report.saved ? (report.levers[k] / report.saved) * 100 + '%' : '0%',
                    }}
                  />
                </div>
                <strong>{money(report.levers[k])}</strong>
              </div>
            ))}
        </section>
        <section className={'panel capacity ' + (high ? 'high' : '')}>
          <h2>{headline}</h2>
          {low && (
            <p>There’s less than $50 a month to recover. We’d avoid a migration for cost alone.</p>
          )}
          <p>
            Meterline’s assumed 20% discount on remaining spend{' '}
            {committed ? 'accounts for ' : 'could save another '}
            <strong>{money(commitment)} per month</strong>.
          </p>
          <label className="toggle">
            <input
              type="checkbox"
              role="switch"
              checked={committed}
              disabled={busy}
              onChange={toggle}
            />
            Include committed capacity
          </label>
          {saved && (high || low) && (
            <button className="primary" onClick={() => setDialog(high ? 'call' : 'alerts')}>
              {high ? (
                <>
                  <PhoneCall size={16} />
                  Talk to Meterline
                </>
              ) : (
                <>
                  <Bell size={16} />
                  Tell me when prices drop
                </>
              )}
            </button>
          )}
          {!low && !high && (
            <button className="text-button" onClick={() => show('guide')}>
              How discounts work <ArrowUpRight size={16} />
            </button>
          )}
        </section>
      </div>
      <details className="assumptions panel">
        <summary>
          How we calculated savings <ChevronDown size={16} />
        </summary>
        <p>
          We compare one full switch against routing easy requests while keeping the rest on your
          model. Routing is considered only for balanced quality. Next we apply cache rates to the
          selected traffic, assuming up to 90% hits after two cold requests per stream, subject to
          prefix minimums and write charges.
        </p>
        <p>
          We compare caching alone with batching eligible calls. Only calls left outside the batch
          can warm the cache or earn a cache discount. We apply optional committed capacity last. We
          use standard text rates, DeepSeek peak rates and a constant monthly volume for 12 months.
          Tier estimates are judgments, not quality guarantees.
        </p>
      </details>
      <h2 className="section-heading">Workload recommendations</h2>
      {results.length > 1 && <WorkloadPicker results={results} />}
      {results.map((r, i) => (
        <WorkloadResult key={i} index={i} line={r} />
      ))}
      {saved && (
        <button className="secondary link-again" onClick={() => setDialog('share')}>
          <Link2 size={17} />
          Share this report
        </button>
      )}
      {dialog === 'share' ? (
        <Share close={() => setDialog(null)} />
      ) : dialog && saved ? (
        <Lead id={saved.id} intent={dialog} close={() => setDialog(null)} />
      ) : null}
    </>
  )
}
export function Results({ id, show }: { id: string; show: (p: Panel) => void }) {
  const [saved, setSaved] = useState<SavedReport>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    request<SavedReport>('reports/' + id)
      .then(setSaved)
      .catch((e) => setError(e.message))
  }, [id, attempt])
  if (!saved)
    return (
      <div className="empty">
        {error ? (
          <>
            <h2 role="alert">{error}</h2>
            <p>
              <button
                className="secondary"
                onClick={() => {
                  setError('')
                  setAttempt(attempt + 1)
                }}
              >
                Retry opening report
              </button>
            </p>
            <a href="/">Return to calculator</a>
          </>
        ) : (
          <p role="status">Opening report…</p>
        )}
      </div>
    )
  const { report } = saved
  const lines = report.results.map((r) => r.workload)
  function edit() {
    write('tt-draft-v1', { lines, inferred: lines.map(() => []) })
    write('tt-review', false)
    location.assign('/')
  }
  async function toggle() {
    setBusy(true)
    try {
      await saveReport(lines, !report.committed)
    } catch (error) {
      setError((error as Error).message)
      setBusy(false)
      window.scrollTo(0, 0)
    }
  }
  return (
    <>
      {error && (
        <p role="alert" className="notice">
          {error} Your original report is unchanged.{' '}
          <button onClick={toggle} disabled={busy}>
            {busy ? 'Saving…' : 'Retry saving'}
          </button>
        </p>
      )}
      <ReportView {...{ report, saved, show, busy, toggle, edit }} />
    </>
  )
}
