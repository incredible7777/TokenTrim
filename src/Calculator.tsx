import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  FlaskConical,
  Layers,
  LockKeyhole,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Database,
  LoaderCircle,
  ArrowUpRight,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react'
import {
  catalog,
  model,
  examples,
  starter,
  providers,
  qualityKeys,
  qualities,
  taskKeys,
  tasks,
  checked,
  type Provider,
  type Workload,
} from './catalog'
import { limits, maxDescription, maxLines, type Review, type SavedReport } from './contracts'
import { baseline, integer, money, calculate } from './engine'
import { dateFormat, Dialog, Logo, read, remember, request, Wave, write, type Panel } from './ui'
import { ReportView } from './Results'

const initial: Review = { lines: [starter], inferred: [[]] }
const draftKey = 'tt-draft-v1'
type Field = keyof Workload
type Count = keyof typeof limits
const fieldLabels = {
  requests: 'Requests / month',
  input: 'Input tokens / req',
  output: 'Output tokens / req',
  prefix: 'Repeated prefix',
  batch: 'Batch eligible',
}
const hints = {
  input: 'Average input tokens per request, including system instructions and shared context.',
  output: 'Average billed output tokens per request, including any reasoning tokens.',
  prefix:
    'Share of input tokens that is identical at the start of many requests. Longer prefixes may qualify for caching.',
  batch: 'Share of requests that can wait up to 24 hours for a response.',
}

function Hint({ label, text }: { label: string; text: string }) {
  return (
    <span className="hint" tabIndex={0} aria-label={label + ' help'} role="note">
      <CircleHelp size={14} />
      <span role="tooltip">{text}</span>
    </span>
  )
}
function CountInput({
  field,
  value,
  set,
}: {
  field: Count
  value: number
  set: (v: number) => void
}) {
  const [focused, focus] = useState(false)
  const invalid = value < 1 || value > limits[field]
  return (
    <>
      <input
        aria-label={fieldLabels[field]}
        inputMode="numeric"
        aria-invalid={invalid}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        value={value ? (focused ? String(value) : integer(value)) : ''}
        onChange={(e) => {
          const raw = e.target.value.replace(/[ ,]/g, '')
          if (/^\d{0,12}$/.test(raw)) set(Number(raw))
        }}
      />
      {invalid && <small className="error-text">Enter 1 to {integer(limits[field])}</small>}
    </>
  )
}
function Select({
  label,
  value,
  items,
  set,
  icon,
}: {
  label: string
  value: string
  items: string[][]
  set: (s: string) => void
  icon?: ReactNode
}) {
  return (
    <div className={'select ' + (icon ? 'has-icon' : '')}>
      {icon}
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {items.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
function LineEditor({
  index,
  line,
  inferred,
  change,
  copy,
  remove,
}: {
  index: number
  line: Workload
  inferred: Field[]
  change: (field: Field, value: string | number) => void
  copy?: () => void
  remove?: () => void
}) {
  const provider = model(line.model).provider
  const label = (title: string, field?: Field, hint?: string) => (
    <span className="label">
      {title}
      {hint && <Hint label={title} text={hint} />}
      {field && inferred.includes(field) && <span className="inferred">Inferred</span>}
    </span>
  )
  return (
    <section className="workload">
      <div className="row line-title">
        <h2>
          <span className="stack">
            <Layers size={18} />
          </span>
          Workload {index + 1}
        </h2>
        <div className="actions">
          <button
            type="button"
            className="icon"
            title="Duplicate workload"
            aria-label={'Duplicate workload ' + (index + 1)}
            disabled={!copy}
            onClick={copy}
          >
            <Copy size={17} />
          </button>
          {remove && (
            <button
              type="button"
              className="icon"
              aria-label={'Remove workload ' + (index + 1)}
              title="Remove workload"
              onClick={remove}
            >
              <Trash2 size={17} />
            </button>
          )}
        </div>
      </div>
      <div className="fields">
        <div>
          {label('Provider')}
          <Select
            label="Provider"
            icon={<Logo provider={provider} />}
            items={providers.map((p) => [p, p])}
            value={provider}
            set={(v) => change('model', catalog.find((m) => m.provider === (v as Provider))!.id)}
          />
        </div>
        <div>
          {label('Model', 'model')}
          <Select
            label="Model"
            items={catalog
              .filter((m) => m.provider === provider)
              .map((m) => [m.id, m.name + (m.legacy ? ' (legacy)' : '')])}
            value={line.model}
            set={(v) => change('model', v)}
          />
        </div>
      </div>
      <div className="fields counts">
        {(Object.keys(limits) as Count[]).map((k) => (
          <div key={k}>
            {label(fieldLabels[k], k, k === 'requests' ? undefined : hints[k])}
            <CountInput field={k} value={line[k]} set={(v) => change(k, v)} />
          </div>
        ))}
      </div>
      <div className="fields">
        <div>
          {label('Task type', 'task')}
          <Select
            label="Task type"
            icon={<MessageSquareText size={17} />}
            items={taskKeys.map((k) => [k, tasks[k]])}
            value={line.task}
            set={(v) => change('task', v)}
          />
        </div>
        <div>
          {label('Quality requirement', 'quality')}
          <Select
            label="Quality requirement"
            icon={<ShieldCheck size={18} />}
            items={qualityKeys.map((k) => [k, qualities[k]])}
            value={line.quality}
            set={(v) => change('quality', v)}
          />
        </div>
      </div>
      <div className="fields ranges">
        {(['prefix', 'batch'] as const).map((k) => (
          <div key={k}>
            <div className="row">
              {label(fieldLabels[k], k, hints[k])}
              <output>{line[k]}%</output>
            </div>
            <input
              type="range"
              aria-label={fieldLabels[k]}
              aria-valuetext={line[k] + ' percent'}
              min={0}
              max={100}
              value={line[k]}
              style={{ backgroundSize: line[k] + '% 100%' }}
              onChange={(e) => change(k, Number(e.target.value))}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
export function Calculator({ show }: { show: (panel: Panel) => void }) {
  const [draft, setDraft] = useState(() => read(draftKey, initial))
  const { lines, inferred } = draft
  const [ai, setAi] = useState(false)
  const [review, setReview] = useState(() => read('tt-review', false))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [text, setText] = useState(() => read('tt-description', ''))
  const [modal, setModal] = useState<'examples' | 'reset' | 'csv' | null>(null)
  const [csvError, setCsvError] = useState('')
  async function upload(file?: File) {
    if (!file) return
    try {
      if (file.size > 1_000_000) throw new Error('Please choose a CSV smaller than 1 MB.')
      const { importUsage } = await import('./csv')
      setDraft(importUsage(await file.text()))
      setReview(true)
      setAi(false)
      setMessage('')
      setModal(null)
    } catch (error) {
      setCsvError((error as Error).message)
    }
  }
  const [fallback, setFallback] = useState<ReturnType<typeof calculate> | null>(null)
  useEffect(() => {
    write(draftKey, draft)
    write('tt-review', review)
    write('tt-description', text)
  }, [draft, review, text])
  function load(next: Workload[]) {
    setDraft({ lines: next, inferred: next.map(() => []) })
    setModal(null)
    setReview(false)
    setAi(false)
    setMessage('')
    setText('')
  }
  function change(i: number, key: Field, value: string | number) {
    setDraft({
      lines: lines.map((l, j) => (i === j ? { ...l, [key]: value } : l)),
      inferred: inferred.map((fields, j) => (i === j ? fields.filter((f) => f !== key) : fields)),
    })
  }
  function append(from?: number) {
    setDraft({
      lines: [...lines, from === undefined ? { ...starter } : lines[from]],
      inferred: [...inferred, from === undefined ? [] : inferred[from]],
    })
    requestAnimationFrame(() =>
      document
        .querySelector('.workload:last-of-type')
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    )
  }
  async function intake() {
    setBusy(true)
    setMessage('')
    try {
      const result = await request<Review>('intake', { text })
      setDraft(result)
      setReview(true)
    } catch (error) {
      setMessage((error as Error).message + ' Use the manual form below. Your draft is unchanged.')
    } finally {
      setBusy(false)
      setAi(false)
    }
  }
  async function submit(committed = false) {
    setBusy(true)
    setMessage('')
    try {
      const result = await request<SavedReport>('reports', { lines, committed })
      remember(result)
      location.assign('/r/' + result.id)
    } catch (error) {
      setFallback(calculate(lines, committed))
      setMessage(
        (error as Error).message +
          ' Your local estimate is available, but sharing and email need a saved report.',
      )
      setBusy(false)
      window.scrollTo(0, 0)
    }
  }
  if (fallback)
    return (
      <>
        <p className="notice" role="alert">
          {message}{' '}
          <button onClick={() => submit(fallback.committed)} disabled={busy}>
            Retry saving
          </button>
        </p>
        <ReportView
          report={fallback}
          edit={() => {
            setFallback(null)
            setMessage('')
          }}
          show={show}
          toggle={() => submit(!fallback.committed)}
          busy={busy}
        />
      </>
    )
  const valid = lines.every((w) =>
    (Object.keys(limits) as Count[]).every((k) => w[k] >= 1 && w[k] <= limits[k]),
  )
  const preview = !ai && !review && valid
  const totals = preview ? lines.map((l) => baseline(l)) : []
  const input = totals.reduce((sum, b) => sum + b.input, 0),
    output = totals.reduce((sum, b) => sum + b.output, 0)
  const total = input + output
  const amount = money(total)
  return (
    <>
      <div className="intro row">
        <div>
          <h1>LLM cost optimizer</h1>
          <p>Estimate your API spend and find ways to save across models and providers.</p>
        </div>
        <div className="actions tools">
          <button
            className="secondary example"
            disabled={busy}
            onClick={() => {
              setCsvError('')
              setModal('csv')
            }}
          >
            <Database size={15} />
            Import CSV
          </button>
          <button
            className="secondary example"
            disabled={busy}
            onClick={() => setModal('examples')}
          >
            <FlaskConical size={16} />
            Load example
            <ChevronDown size={15} />
          </button>
        </div>
      </div>
      <div className="workspace">
        <div className="panel editor">
          <div className="row tabs">
            <button
              className={!ai ? 'active' : ''}
              disabled={busy}
              aria-pressed={!ai}
              onClick={() => setAi(false)}
            >
              <SlidersHorizontal size={17} />
              Manual entry
            </button>
            <button
              className={ai ? 'active' : ''}
              disabled={busy}
              aria-pressed={ai}
              onClick={() => {
                setAi(true)
                setMessage('')
              }}
            >
              <Sparkles size={17} />
              Describe with AI
            </button>
            <button className="reset" disabled={busy} onClick={() => setModal('reset')}>
              <RotateCcw size={15} />
              Reset
            </button>
          </div>
          {ai ? (
            <form
              className="intake"
              onSubmit={(e) => {
                e.preventDefault()
                void intake()
              }}
            >
              <h2>Describe your workload</h2>
              <p>
                Include the model, task, volume and any repeated context. We’ll estimate missing
                fields for you to check.
              </p>
              <textarea
                autoFocus
                aria-label="Workload description"
                placeholder="We run a support bot on GPT-4o with 40k chats per month, a long system prompt, and a nightly job tagging 200k tickets…"
                minLength={8}
                maxLength={maxDescription}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="row">
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setText(
                      'We run a support bot on GPT-4o with 40k chats per month, a long system prompt and a nightly job tagging 200k tickets.',
                    )
                  }
                >
                  Use sample text
                </button>
                <small>
                  {text.length} / {maxDescription}
                </small>
              </div>
              <button className="primary" disabled={busy || text.trim().length < 8}>
                {busy ? <LoaderCircle className="spin" /> : <Sparkles size={17} />}
                {busy ? 'Reading description…' : 'Extract workloads'}
              </button>
              <small>
                Extraction replaces the current lines. Text goes to OpenAI if enabled. Leave out
                secrets and customer data.
              </small>
            </form>
          ) : (
            <div className="lines">
              {message && (
                <p className="notice" role="alert">
                  {message}
                </p>
              )}
              {review && (
                <p className="notice review" role="status">
                  Review the extracted fields, especially those marked Inferred. Confirm before
                  estimating costs.
                </p>
              )}
              {lines.map((line, i) => (
                <LineEditor
                  key={i}
                  line={line}
                  index={i}
                  inferred={inferred[i]}
                  change={(key, value) => change(i, key, value)}
                  copy={lines.length < maxLines ? () => append(i) : undefined}
                  remove={
                    lines.length > 1
                      ? () =>
                          setDraft({
                            lines: lines.filter((_, j) => j !== i),
                            inferred: inferred.filter((_, j) => j !== i),
                          })
                      : undefined
                  }
                />
              ))}
              <button
                className="add"
                disabled={lines.length >= maxLines || busy}
                onClick={() => append()}
              >
                <Plus size={18} />
                {lines.length >= maxLines ? '8 workload limit reached' : 'Add workload'}
              </button>
            </div>
          )}
        </div>
        <aside>
          <div className="summary">
            <div className="row">
              <h2>Current monthly spend</h2>
              {preview && (
                <span className="live">
                  <i />
                  Live
                </span>
              )}
            </div>
            <div
              aria-live="polite"
              className={
                'amount ' + (amount.length > 13 ? 'tiny' : amount.length > 10 ? 'small' : '')
              }
            >
              {preview ? amount : '—'}
              {preview && <span>/mo</span>}
            </div>
            <div className="annual">
              {preview
                ? money(total * 12) + ' per year'
                : ai
                  ? 'Describe your workload to get started'
                  : review
                    ? 'Waiting for your review'
                    : 'Check the highlighted values'}
            </div>
            <Wave />
            <div className="breakdown">
              <div className="row">
                <span>
                  <i />
                  Input tokens
                </span>
                <strong>{preview ? money(input) : '—'}</strong>
              </div>
              <div className="row">
                <span>
                  <i />
                  Output tokens
                </span>
                <strong>{preview ? money(output) : '—'}</strong>
              </div>
              <div className={'meter ' + (preview ? '' : 'muted')}>
                <div style={{ width: preview ? (100 * input) / total + '%' : '0%' }} />
              </div>
            </div>
            <button
              className="primary"
              disabled={!valid || busy || ai}
              onClick={() => (review ? setReview(false) : submit())}
            >
              {busy && !ai ? (
                <>
                  <LoaderCircle className="spin" />
                  Calculating…
                </>
              ) : review && !ai ? (
                <>
                  <Check size={19} />
                  Confirm workloads
                </>
              ) : (
                <>
                  Calculate savings
                  <ArrowRight size={19} />
                </>
              )}
            </button>
            <small>
              <LockKeyhole size={13} />
              No sign-up · Creates an unlisted link
            </small>
          </div>
          <button className="price-note" onClick={() => show('prices')}>
            <Database size={15} />
            Pricing updated {dateFormat(checked)}
            <ArrowUpRight size={15} />
          </button>
        </aside>
      </div>
      {modal === 'examples' && (
        <Dialog title="Load an example" close={() => setModal(null)}>
          <p>Choose a starting point. This will replace your current draft.</p>
          {Object.entries(examples).map(([name, lines]) => (
            <button key={name} className="recent row" onClick={() => load(lines)}>
              <span>
                <strong>{name}</strong>
                <small>{lines.map((l) => model(l.model).name).join(' + ')}</small>
              </span>
              <ArrowRight size={19} />
            </button>
          ))}
        </Dialog>
      )}
      {modal === 'csv' && (
        <Dialog title="Import monthly usage" close={() => setModal(null)}>
          <p>
            Choose one month of OpenAI usage grouped by model. We’ll total requests and calculate
            average token counts. This replaces your draft for review.
          </p>
          <p>Use columns model, num_model_requests, input_tokens and output_tokens.</p>
          <a className="text-button" href="/usage-example.csv" download>
            Download sample CSV
          </a>
          <input
            aria-label="Upload usage CSV"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              void upload(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <small>Up to 1 MB. Your file stays in your browser.</small>
          {csvError && (
            <p role="alert" className="notice">
              {csvError}
            </p>
          )}
        </Dialog>
      )}
      {modal === 'reset' && (
        <Dialog title="Reset calculator?" close={() => setModal(null)}>
          <p>
            Restore the default workload and clear your draft. Your reports will stay available.
          </p>
          <div className="actions">
            <button className="secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button className="primary" onClick={() => load(initial.lines)}>
              Reset
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
