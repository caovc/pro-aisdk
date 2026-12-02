import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Format } from '../artifacts/data'
import { Download } from '../artifacts/ui'
import {
  acceptContacts, checkMapping, contactFields, mapContacts, readSheet,
  resolveDuplicates, reviewContacts, sampleSheet, sampleText, suggestMapping,
} from './import-data'
import type { ContactField, ContactRow, DuplicatePolicy, Mapping, Sheet } from './import-data'
import { SavedContacts } from './SavedContacts'
import { Badge } from '../ui/badge'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { fetchSource, readFileSource, type Codec, type FileSource } from './file-source'
import workbookUrl from './contacts-workbook.xlsx?url'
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

export function FileImport({ onImport, initialValue = '', initialFormat = 'csv', onDirty }: {
  onImport: (sheet: Sheet) => void
  initialValue?: string
  initialFormat?: Format
  onDirty?: () => void
}) {
  const id = useId()
  const [text, setText] = useState(initialValue)
  const [format, setFormat] = useState(initialFormat)
  const [fileName, setFileName] = useState('')
  const [fileStatus, setFileStatus] = useState('')
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const revision = useRef(0)
  const [source, setSource] = useState<FileSource>()
  const [tab, setTab] = useState(0)
  const [codec, setCodec] = useState<Codec>('auto')
  const [address, setAddress] = useState('')
  const lastInput = useRef<File | string>(undefined)
  const lastFile = useRef<File>(undefined)
  const [failed, setFailed] = useState(false)
  const download = useRef<AbortController>(undefined)
  useEffect(() => () => { revision.current++; download.current?.abort() }, [])

  const { sheet, error } = useMemo(() => {
    if (!text.trim()) return {}
    try {
      return { sheet: readSheet(text, format) }
    } catch (exception) {
      return { error: exception instanceof Error ? exception.message : 'The input could not be read.' }
    }
  }, [text, format])

  async function loadFile(input: File | string, selectedCodec: Codec = codec, isSample = false) {
    download.current?.abort()
    const epoch = ++revision.current
    const controller = new AbortController()
    download.current = controller
    const timeout = setTimeout(() => controller.abort(), 18000)
    lastInput.current = input
    lastFile.current = undefined
    setText(''); setSource(undefined); setFileName(''); setFailed(false); setReading(true); setFileStatus('Reading file…'); onDirty?.()
    try {
      let file: File
      if (typeof input !== 'string') file = input
      else if (isSample) {
        const res = await fetch(input, { signal: controller.signal }); if (!res.ok) throw new Error('Sample workbook unavailable.')
        file = new File([await res.blob()], 'contacts-workbook.xlsx')
      } else file = await fetchSource(input, controller.signal)
      if (revision.current !== epoch) return
      lastFile.current = file
      const next = await readFileSource(file, selectedCodec)
      if (revision.current !== epoch) return
      lastFile.current = file
      setSource(next); setTab(0); setText(next.tabs[0].text); setFormat(next.format); setFileName(file.name)
      setFileStatus(`Loaded ${file.name}`)
    } catch (err) {
      if (revision.current === epoch) { setFailed(true); setFileStatus(controller.signal.aborted ? 'Download timed out.' : err instanceof Error ? err.message : 'The file could not be read.') }
    } finally { clearTimeout(timeout); if (revision.current === epoch) setReading(false) }
  }

  function onDropped(files: FileList) {
    if (files.length === 1) void loadFile(files[0])
    else {
      revision.current += 1
      setReading(false)
      download.current?.abort(); lastInput.current = undefined; setText(''); setSource(undefined); setFailed(true); onDirty?.(); setFileStatus('Choose one file at a time.')
    }
  }

  function replaceInput(value: string) {
    revision.current += 1
    setReading(false)
    download.current?.abort(); lastInput.current = undefined; lastFile.current = undefined; setSource(undefined); setFailed(false); onDirty?.()
    setText(value)
    setFileName('')
    setFileStatus('')
  }

  return (
    <form className="imp-panel imp-stack" aria-label="File import" onSubmit={(event) => {
      event.preventDefault()
      if (sheet && !reading) onImport(sheet)
    }}>
      <div className="imp-sample-switch" role="group" aria-label="Import examples">
        <Button variant="outline" size="sm" onClick={() => { replaceInput(sampleText); setFormat('csv') }}>Sample CSV</Button>
        <Button variant="outline" size="sm" onClick={() => void loadFile(workbookUrl, codec, true)}>Sample workbook</Button>
        <Button variant="ghost" size="sm" onClick={() => replaceInput('')}>Empty table</Button>
      </div>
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
          accept=".csv,.tsv,.json,.xlsx"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) void loadFile(file)
            event.currentTarget.value = ''
          }}
        />
        <small>CSV, TSV, JSON or Excel (.xlsx) · up to 1 MB</small>
        <p role="status" className={failed ? 'imp-error' : undefined}>{fileStatus}</p>
        {(failed || error) && lastInput.current && <Button size="sm" variant="outline" onClick={() => { const prior = lastInput.current; if (prior) void loadFile(prior, codec, prior === workbookUrl) }}>Retry source</Button>}
      </div>

      <details className="imp-source-editor"><summary>Import from URL</summary>
        <div className="imp-row"><Input type="url" aria-label="HTTPS file URL" placeholder="https://…" value={address} onChange={event => setAddress(event.currentTarget.value)} />
          <Button size="sm" variant="outline" disabled={!address.trim() || reading} onClick={() => void loadFile(address.trim())}>Load URL</Button></div></details>
      {source?.kind === 'XLSX' && <label className="imp-field">Worksheet <NativeSelect aria-label="Worksheet" size="sm" value={tab} onChange={event => {
        const selected = Number(event.currentTarget.value); setTab(selected); setText(source.tabs[selected].text); onDirty?.()
      }}>{source.tabs.map((item, index) => <NativeSelectOption key={index} value={index}>{item.name}</NativeSelectOption>)}</NativeSelect></label>}
      {(source?.encoding || failed && lastFile.current && !lastFile.current.name.toLowerCase().endsWith('.xlsx')) && <label className="imp-row">Character encoding <NativeSelect aria-label="Character encoding" size="sm" value={codec} onChange={event => {
        const next = event.currentTarget.value as Codec; setCodec(next); if (lastFile.current) void loadFile(lastFile.current, next)
      }}><NativeSelectOption value="auto">Automatic{source?.encoding ? ' · ' + source.encoding : ''}</NativeSelectOption>
        {['utf-8','windows-1252','utf-16le'].map(item => <NativeSelectOption key={item} value={item}>{item}</NativeSelectOption>)}</NativeSelect></label>}

      {sheet ? (
        <section className="imp-stack imp-section" aria-label="Imported table">
          <div className="imp-row imp-between">
            <strong>{fileName || (text === sampleText ? 'field-contacts.csv' : 'Table preview')}</strong><Badge variant="secondary">{source?.kind ?? format.toUpperCase()}</Badge>
          </div>
          <SheetPreview sheet={sheet} />
        </section>
      ) : null}
      <details className="imp-source-editor" open={!initialValue}>
        <summary>Edit source text</summary>
        <div className="imp-stack">
          <label htmlFor={`${id}-format`}>Table format</label>
          <NativeSelect size="sm" id={`${id}-format`} value={format} onChange={(event) => {
            revision.current += 1
            setReading(false)
            onDirty?.(); setSource(undefined); setFileStatus('')
            setFormat(event.currentTarget.value as Format)
          }}>
            {formats.map((item) => <NativeSelectOption key={item} value={item}>{item.toUpperCase()}</NativeSelectOption>)}
          </NativeSelect>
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

export function ColumnMapper({ sheet, onMap, onDirty }: {
  sheet: Sheet
  onMap: (rows: ContactRow[]) => void
  onDirty?: () => void
}) {
  const id = useId()
  const [mapping, setMapping] = useState<Mapping>(() => suggestMapping(sheet.headers, sheet.rows))
  const prefsKey = 'fieldwork:contact-mapping:' + JSON.stringify(sheet.headers)
  const [presetNotice, setPresetNotice] = useState('')
  function update(value: Mapping) { setMapping(value); onDirty?.() }
  const suggestions = suggestMapping(sheet.headers, sheet.rows)
  const error = checkMapping(mapping, sheet.headers)
  const preview = error ? null : mapContacts(sheet, mapping)

  return (
    <form className="imp-panel imp-stack" aria-label="Column mapping" onSubmit={(event) => {
      event.preventDefault()
      if (preview) onMap(preview)
    }}>
      <div className="imp-row imp-between">
        <strong>Match source columns</strong>
        <Button variant="outline" type="button" onClick={() => update(suggestMapping(sheet.headers, sheet.rows))}>Use suggestions</Button>
      </div>
      <p className="imp-muted">Suggestions use column names and email values. Review required fields before applying.</p>
      <details className="imp-source-editor"><summary>Mapping preset</summary><div className="imp-row">
        <Button size="sm" variant="outline" disabled={!!error} onClick={() => {
          try { localStorage.setItem(prefsKey, JSON.stringify(mapping)); setPresetNotice('Mapping saved for these headers.') } catch { setPresetNotice('Browser storage unavailable.') }
        }}>Save mapping preset</Button>
        <Button size="sm" variant="outline" onClick={() => {
          try { const value = JSON.parse(localStorage.getItem(prefsKey) || 'null')
            if (!value || !contactFields.every(field => typeof value[field.id] === 'string') || checkMapping(value, sheet.headers)) { setPresetNotice('No valid preset for these headers.'); return }
            update(value); setPresetNotice('Saved mapping applied.')
          } catch { setPresetNotice('Could not load this preset.') }
        }}>Restore mapping preset</Button><output>{presetNotice}</output></div></details>
      <div className="imp-mapping-list">
        {contactFields.map((field) => (
          <div className="imp-map-row" key={field.id}>
            <label htmlFor={`${id}-${field.id}`}>{field.label}{field.required ? ' (required)' : ' (optional)'}</label>
            <NativeSelect size="sm"
              id={`${id}-${field.id}`}
              value={mapping[field.id]}
              onChange={(event) => update({ ...mapping, [field.id]: event.currentTarget.value })}
            >
              <NativeSelectOption value="">No source column</NativeSelectOption>
              {sheet.headers.map((header) => <NativeSelectOption key={header}>{header}</NativeSelectOption>)}
            </NativeSelect>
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

export function ImportReview({ initialRows, onAccept, onDirty }: {
  initialRows: ContactRow[]
  onDirty?: () => void
  onAccept: (rows: ReturnType<typeof acceptContacts>) => void
}) {
  const [contacts, setContacts] = useState(initialRows)
  const [issuesOnly, setIssuesOnly] = useState(false)
  const [policy, setPolicy] = useState<DuplicatePolicy>('merge')
  const reviewed = reviewContacts(contacts)
  const shown = issuesOnly ? reviewed.filter((entry) => entry.issues.length) : reviewed
  const errorCount = reviewed.filter((entry) => entry.issues.length).length
  const includedCount = contacts.filter((contact) => contact.included).length

  function changeField(row: number, field: ContactField, value: string) {
    onDirty?.(); setContacts((previous) => previous.map((contact) => contact.row === row ? { ...contact, [field]: value } : contact))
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
      <details className="imp-source-editor"><summary>Resolve duplicate addresses</summary><div className="imp-row">
        <label>Duplicate strategy <NativeSelect aria-label="Duplicate strategy" size="sm" value={policy} onChange={event => setPolicy(event.currentTarget.value as DuplicatePolicy)}>
          <NativeSelectOption value="merge">Merge details into first row</NativeSelectOption><NativeSelectOption value="first">Keep first row</NativeSelectOption><NativeSelectOption value="last">Keep last row</NativeSelectOption>
        </NativeSelect></label><Button variant="outline" size="sm" onClick={() => { setContacts(resolveDuplicates(contacts, policy)); onDirty?.() }}>Apply duplicate strategy</Button>
      </div></details>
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
                      const checked = event.currentTarget.checked; onDirty?.()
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
      <FileImport initialValue={sampleText} onDirty={() => { setSource(undefined); setMapped(undefined); setAccepted(undefined) }} onImport={(next) => {
        setSource((previous) => ({ sheet: next, revision: (previous?.revision ?? 0) + 1 }))
        setMapped(undefined)
        setAccepted(undefined)
      }} />
      {source ? <ColumnMapper key={source.revision} sheet={source.sheet} onDirty={() => { setMapped(undefined); setAccepted(undefined) }} onMap={(rows) => {
        setMapped((previous) => ({ rows, revision: (previous?.revision ?? 0) + 1 }))
        setAccepted(undefined)
      }} /> : null}
      {mapped ? <ImportReview key={mapped.revision} initialRows={mapped.rows} onAccept={setAccepted} onDirty={() => setAccepted(undefined)} /> : null}
      {accepted ? <ExportAccepted rows={accepted} /> : null}
      <SavedContacts accepted={accepted} />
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
      <ImportReview initialRows={mapContacts(sampleSheet, suggestMapping(sampleSheet.headers))} onAccept={setAccepted} onDirty={() => setAccepted(undefined)} />
      {accepted ? <ExportAccepted rows={accepted} /> : null}
      <SavedContacts accepted={accepted} />
    </div>
  )
}
