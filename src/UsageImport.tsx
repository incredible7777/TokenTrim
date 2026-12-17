import { useState } from 'react'
import { ArrowRight, Download, FileSpreadsheet } from 'lucide-react'
import { model } from './catalog'
import type { Review } from './contracts'
import type { UsagePreview } from './csv'
import { integer, money } from './engine'
import { Dialog, Logo } from './ui'

type Props = { close: () => void; apply: (draft: Review) => void }

export function UsageImport({ close, apply }: Props) {
  const [preview, setPreview] = useState<UsagePreview>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  async function upload(file: File) {
    setPreview(undefined)
    setError('')
    setReading(true)
    try {
      if (file.size > 1_000_000) throw new Error('Choose a CSV up to 1 MB.')
      const { importUsage } = await import('./csv')
      setPreview(importUsage(await file.text()))
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setReading(false)
    }
  }
  return (
    <Dialog title="Import monthly usage" close={close}>
      <p>
        Choose one month of usage with model, request count, input tokens and output tokens. Rows
        for the same model are combined.
      </p>
      <div className="row">
        <label className="secondary csv-picker">
          <FileSpreadsheet size={16} />
          {reading ? 'Reading…' : preview ? 'Change file' : 'Choose CSV'}
          <input
            aria-label="Upload usage CSV"
            type="file"
            accept=".csv,text/csv"
            disabled={reading}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void upload(file)
              e.target.value = ''
            }}
          />
        </label>
        <a className="text-button" href="/usage-example.csv" download>
          <Download size={15} />
          Sample CSV
        </a>
      </div>
      <small>Up to 1 MB. Your file stays in this browser.</small>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {preview && (
        <>
          <section className="csv-summary" aria-label="Usage preview">
            <h3 aria-live="polite">
              {integer(preview.lines.reduce((total, w) => total + w.requests, 0))} monthly requests
            </h3>
            {preview.lines.map((line) => {
              const m = model(line.model)
              return (
                <div key={line.model}>
                  <div className="row">
                    <strong>
                      <Logo provider={m.provider} />
                      {m.name}
                    </strong>
                    <span>{integer(line.requests)} calls</span>
                  </div>
                  <small>
                    {integer(line.input)} input · {integer(line.output)} output tokens per call
                  </small>
                </div>
              )
            })}
            <div>
              <div className="row">
                Monthly cost at list prices
                <strong>{money(preview.fromTotals)}</strong>
              </div>
              {money(preview.fromTotals) !== money(preview.fromAverages) && (
                <small>
                  Rounding to whole tokens per call changes the calculator estimate to{' '}
                  <b>{money(preview.fromAverages)}</b>.
                </small>
              )}
            </div>
          </section>
          <p>
            Importing will replace the current draft. Review the rounded averages and task settings
            before calculating.
          </p>
          <div className="actions">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={() => apply({ lines: preview.lines, inferred: preview.inferred })}
            >
              Import and review <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
