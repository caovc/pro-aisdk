import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useId, useMemo, useRef, useState } from 'react'
import type { Format } from '../artifacts/data'
import { Download } from '../artifacts/ui'
import {
  acceptContacts, checkMapping, contactFields, mapContacts, maxImportBytes, readSheet,
  reviewContacts, sampleSheet, sampleText, suggestMapping,
} from './import-data'
import type { ContactField, ContactRow, Mapping, Sheet } from './import-data'
import './imports.css'

const formats = ['csv', 'tsv', 'json'] as const

export function SheetPreview({ sheet, label = 'Source preview', limit = 8 }: {
  sheet: Sheet; label?: string; limit?: number
}) {
  return (
    <div className="imp-stack">
      <div className="imp-scroll" tabIndex={0} role="region" aria-label={label}>
        <table className="imp-table">
          <caption className="imp-visually-hidden">{label}</caption>
          <thead>
            <tr><th scope="col">Row</th>{sheet.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
          </thead>
          <tbody>
            {sheet.rows.slice(0, limit).map(({ row, cells }) => (
              <tr key={row}>
                <th scope="row">{row}</th>
                {cells.map((value, index) => <td key={sheet.headers[index]}>{value || <span className="imp-muted">Empty</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>{sheet.rows.length} rows · {sheet.headers.length} columns{sheet.rows.length > limit ? ` · first ${limit} shown` : ''}</small>
    </div>
  )
}

export function FileImport({ onImport, initialValue = '', initialFormat = 'csv' }: {
  onImport: (sheet: Sheet) => void
  initialValue?: string
  initialFormat?: Format
}) {
  const id = useId()
  const [text, setText] = useState(initialValue)
  const [format, setFormat] = useState(initialFormat)
  const [fileName, setFileName] = useState('')
  const [fileStatus, setFileStatus] = useState('')
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const revision = useRef(0)

  const { sheet, error } = useMemo(() => {
    if (!text.trim()) return {}
    try {
      return { sheet: readSheet(text, format) }
    } catch (exception) {
      return { error: exception instanceof Error ? exception.message : 'The input could not be read.' }
    }
  }, [text, format])

  async function loadFile(file: File) {
    const active = ++revision.current
    const extension = file.name.split('.').at(-1)?.toLowerCase()
    const fileFormat = formats.find((item) => extension === item)

    if (!fileFormat) {
      setReading(false)
      setFileStatus('Choose a .csv, .tsv, or .json file.')
      return
    }
    if (file.size > maxImportBytes) {
      setReading(false)
      setFileStatus('Choose a file below 1 MB.')
      return
    }
    setReading(true)
    setFileStatus('Reading file…')
    try {
      const content = await file.text()
      if (revision.current !== active) return
      setText(content)
      setFormat(fileFormat)
      setFileName(file.name)
      setFileStatus(`Loaded ${file.name}`)
    } catch {
      if (revision.current === active) setFileStatus('The file could not be read.')
    } finally {
      if (revision.current === active) setReading(false)
    }
  }

  function onDropped(files: FileList) {
    if (files.length === 1) void loadFile(files[0])
    else {
      revision.current += 1
      setReading(false)
      setFileStatus('Choose one file at a time.')
    }
  }

  function replaceInput(value: string) {
    revision.current += 1
    setReading(false)
    setText(value)
    setFileName('')
    setFileStatus('')
  }

  return (
    <form className="imp-panel imp-stack" aria-label="File import" onSubmit={(event) => {
      event.preventDefault()
      if (sheet && !reading) onImport(sheet)
    }}>
      <div
        className="imp-drop"
        data-dragging={dragging}
        onDragOver={(event) => {
          if (!Array.from(event.dataTransfer.types).includes('Files')) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return
          event.preventDefault()
          setDragging(false)
          onDropped(event.dataTransfer.files)
        }}
      >
        <label htmlFor={`${id}-file`}>Choose or drop a table file</label>
        <input
          id={`${id}-file`}
          type="file"
          accept=".csv,.tsv,.json"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) void loadFile(file)
            event.currentTarget.value = ''
          }}
        />
        <small>CSV, TSV, or JSON arrays of string cells · up to 1 MB</small>
        <p role="status">{fileStatus}</p>
      </div>

      {sheet ? (
        <section className="imp-stack imp-section" aria-label="Imported table">
          <div className="imp-row imp-between">
            <strong>{fileName || 'Table preview'}</strong><span className="imp-status">{format.toUpperCase()}</span>
          </div>
          <SheetPreview sheet={sheet} />
        </section>
      ) : null}
      <details className="imp-source-editor" open={!initialValue}>
        <summary>Edit source text</summary>
        <div className="imp-stack">
          <label htmlFor={`${id}-format`}>Table format</label>
          <select id={`${id}-format`} value={format} onChange={(event) => {
            revision.current += 1
            setReading(false)
            setFileStatus('')
            setFormat(event.currentTarget.value as Format)
          }}>
            {formats.map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}
          </select>
          <label htmlFor={`${id}-text`}>{fileName ? `Table text from ${fileName}` : 'Paste table text'}</label>
          <Textarea
            id={`${id}-text`}
            value={text}
            rows={5}
            aria-invalid={!!error}
            aria-describedby={`${id}-help`}
            onChange={(event) => replaceInput(event.currentTarget.value)}
          />
          <small id={`${id}-help`}>The first row supplies column names.</small>
        </div>
      </details>
      {error ? <p role="alert" className="imp-error">{error}</p> : null}
      <Button type="submit" className="imp-primary" disabled={!sheet || reading}>Use these rows</Button>
    </form>
  )
}

export function ColumnMapper({ sheet, onMap }: {
  sheet: Sheet
  onMap: (rows: ContactRow[]) => void
}) {
  const id = useId()
  const [mapping, setMapping] = useState<Mapping>(() => suggestMapping(sheet.headers))
  const suggestions = suggestMapping(sheet.headers)
  const error = checkMapping(mapping, sheet.headers)
  const preview = error ? null : mapContacts(sheet, mapping)

  return (
    <form className="imp-panel imp-stack" aria-label="Column mapping" onSubmit={(event) => {
      event.preventDefault()
      if (preview) onMap(preview)
    }}>
      <div className="imp-row imp-between">
        <strong>Match source columns</strong>
        <Button variant="outline" type="button" onClick={() => setMapping(suggestMapping(sheet.headers))}>Use suggestions</Button>
      </div>
      <p className="imp-muted">Suggestions use source headers. Review required fields before applying.</p>
      <div className="imp-mapping-list">
        {contactFields.map((field) => (
          <div className="imp-map-row" key={field.id}>
            <label htmlFor={`${id}-${field.id}`}>{field.label}{field.required ? ' (required)' : ' (optional)'}</label>
            <select
              id={`${id}-${field.id}`}
              value={mapping[field.id]}
              onChange={(event) => setMapping({ ...mapping, [field.id]: event.currentTarget.value })}
            >
              <option value="">No source column</option>
              {sheet.headers.map((header) => <option key={header}>{header}</option>)}
            </select>
            <span className="imp-status" data-state={mapping[field.id] && mapping[field.id] === suggestions[field.id] ? 'generated' : undefined}>
              {mapping[field.id] ? (mapping[field.id] === suggestions[field.id] ? 'Suggested' : 'Selected') : (field.required ? 'Required' : 'Skipped')}
            </span>
          </div>
        ))}
      </div>
      {error ? <p role="status" className="imp-error">{error}</p> : null}
      {preview ? (
        <SheetPreview
          label="Mapped preview"
          limit={3}
          sheet={{
            headers: contactFields.map((field) => field.label),
            rows: preview.map((contact) => ({ row: contact.row, cells: contactFields.map((field) => contact[field.id]) })),
          }}
        />
      ) : null}
      <Button type="submit" className="imp-primary" disabled={!preview}>Apply mapping</Button>
    </form>
  )
}

export function ImportReview({ initialRows, onAccept }: {
  initialRows: ContactRow[]
  onAccept: (rows: ReturnType<typeof acceptContacts>) => void
}) {
  const [contacts, setContacts] = useState(initialRows)
  const [issuesOnly, setIssuesOnly] = useState(false)
  const reviewed = reviewContacts(contacts)
  const shown = issuesOnly ? reviewed.filter((entry) => entry.issues.length) : reviewed
  const errorCount = reviewed.filter((entry) => entry.issues.length).length
  const includedCount = contacts.filter((contact) => contact.included).length

  function changeField(row: number, field: ContactField, value: string) {
    setContacts((previous) => previous.map((contact) => contact.row === row ? { ...contact, [field]: value } : contact))
  }

  return (
    <div className="imp-panel imp-stack">
      <div className="imp-row imp-between">
        <strong>Review contact rows</strong>
        <label className="imp-check"><input type="checkbox" checked={issuesOnly} onChange={(event) => setIssuesOnly(event.currentTarget.checked)} />Issues only</label>
      </div>
      <p className="imp-muted" role="status">{includedCount} included · {errorCount} {errorCount === 1 ? 'row' : 'rows'} with issues</p>
      <dl className="imp-review-counts">
        <div><dt>Ready</dt><dd>{includedCount - errorCount}</dd></div>
        <div><dt>Needs attention</dt><dd>{errorCount}</dd></div>
        <div><dt>Duplicates</dt><dd>{reviewed.filter(({ issues }) => issues.some((issue) => issue.startsWith('Duplicates'))).length}</dd></div>
        <div><dt>Excluded</dt><dd>{contacts.length - includedCount}</dd></div>
      </dl>
      <div className="imp-scroll" tabIndex={0} role="region" aria-label="Editable rows">
        <table className="imp-table imp-edit-table">
          <caption className="imp-visually-hidden">Editable contacts before import</caption>
          <thead><tr><th scope="col">Row</th><th scope="col">Include</th><th scope="col">Review</th>{contactFields.map((field) => <th scope="col" key={field.id}>{field.label}</th>)}</tr></thead>
          <tbody>
            {shown.map(({ contact, issues }) => (
              <tr key={contact.row}>
                <th scope="row">{contact.row}</th>
                <td>
                  <input
                    type="checkbox"
                    checked={contact.included}
                    aria-label={`Include row ${contact.row}`}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked
                      setContacts((previous) => previous.map((item) => item.row === contact.row ? { ...item, included: checked } : item))
                    }}
                  />
                </td>
                <td className={`imp-review-status ${issues.length ? 'imp-error' : 'imp-muted'}`}>{issues.length ? issues.join(' ') : contact.included ? 'Ready' : 'Excluded'}</td>
                {contactFields.map((field) => (
                  <td key={field.id}>
                    <Input
                      type="text"
                      aria-label={`${field.label} for row ${contact.row}`}
                      value={contact[field.id]}
                      onChange={(event) => changeField(contact.row, field.id, event.currentTarget.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length ? null : <p>No rows match the filter.</p>}
      <Button variant="outline"
        className="imp-primary"
        type="button"
        disabled={errorCount > 0 || includedCount === 0}
        onClick={() => onAccept(acceptContacts(contacts))}
      >Accept included rows</Button>
    </div>
  )
}

function ExportAccepted({ rows, label = 'Accepted contacts' }: { rows: ReturnType<typeof acceptContacts>; label?: string }) {
  return (
    <div className="imp-panel imp-stack imp-result">
      <p role="status">{label} · {rows.length} {rows.length === 1 ? 'row' : 'rows'}</p>
      <Download label="Download contacts JSON" name="contacts.json" mime="application/json" text={JSON.stringify(rows, null, 2)} />
    </div>
  )
}

export function FileImportDemo() {
  const [source, setSource] = useState<{ sheet: Sheet; revision: number }>()
  const [mapped, setMapped] = useState<{ rows: ContactRow[]; revision: number }>()
  const [accepted, setAccepted] = useState<ReturnType<typeof acceptContacts>>()

  return (
    <div className="imp-stack">
      <FileImport initialValue={sampleText} onImport={(next) => {
        setSource((previous) => ({ sheet: next, revision: (previous?.revision ?? 0) + 1 }))
        setMapped(undefined)
        setAccepted(undefined)
      }} />
      {source ? <ColumnMapper key={source.revision} sheet={source.sheet} onMap={(rows) => {
        setMapped((previous) => ({ rows, revision: (previous?.revision ?? 0) + 1 }))
        setAccepted(undefined)
      }} /> : null}
      {mapped ? <ImportReview key={mapped.revision} initialRows={mapped.rows} onAccept={setAccepted} /> : null}
      {accepted ? <ExportAccepted rows={accepted} /> : null}
    </div>
  )
}

export function ColumnMapperDemo() {
  const [mapped, setMapped] = useState<ContactRow[]>()
  return (
    <div className="imp-stack">
      <ColumnMapper sheet={sampleSheet} onMap={setMapped} />
      {mapped ? <p role="status">Applied mapping to {mapped.length} source rows.</p> : null}
    </div>
  )
}

export function ImportReviewDemo() {
  const [accepted, setAccepted] = useState<ReturnType<typeof acceptContacts>>()
  return (
    <div className="imp-stack">
      <ImportReview initialRows={mapContacts(sampleSheet, suggestMapping(sampleSheet.headers))} onAccept={setAccepted} />
      {accepted ? <ExportAccepted rows={accepted} /> : null}
    </div>
  )
}
