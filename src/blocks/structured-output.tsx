import { Textarea } from '../ui/textarea'
import { Card } from '../ui/card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { defaultSchema, extractRecords, intakeSample, readSchema } from './intake'

export function StructuredOutput() {
  const inputId = useId()
  const [input, setInput] = useState(intakeSample)
  const [schema, setSchema] = useState(defaultSchema)
  const [attempted, setAttempted] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [schemaOpen, setSchemaOpen] = useState(false)
  const { fields, errors: schemaErrors } = readSchema(schema)
  const result = attempted && !schemaErrors.length ? extractRecords(input, fields) : null
  const records = result?.records ?? []
  const json = JSON.stringify(records.length === 1 ? records[0] : records, null, 2)

  function reset() {
    setInput(intakeSample)
    setSchema(defaultSchema)
    setAttempted(false)
    setCopyStatus('')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(json)
      setCopyStatus('JSON copied')
    } catch {
      setCopyStatus('Clipboard unavailable. Select the JSON to copy it.')
    }
  }

  return <Card role="region" className="fw-block fwb-record-workbench" aria-label="Structured output demo">
    <header className="fwb-head"><h3>Intake record</h3><Badge variant="secondary">Local parser</Badge></header>
    <div className="fwb-body fwb-record-layout">
      <form className="fwb-form fwb-first" onSubmit={event => { event.preventDefault(); setAttempted(true); setCopyStatus('') }}>
        <label htmlFor={inputId}>Intake notes</label>
        <Textarea id={inputId} rows={5} maxLength={16000} value={input} aria-invalid={result?.errors.length ? true : undefined}
          onChange={event => { setInput(event.target.value); setCopyStatus('') }} />
        <p className="fwb-meta">Use labeled lines and separate records with a blank line.</p>
        <div className="fwb-actions"><Button type="submit" className="fwb-primary" disabled={!!schemaErrors.length}>Extract record</Button><Button type="button" onClick={reset}>Reset sample</Button></div>
        <Button type="button" className="fwb-schema-button" aria-expanded={schemaOpen} onClick={() => setSchemaOpen(!schemaOpen)}>{schemaOpen ? 'Hide expected fields' : 'Show expected fields'}</Button>
        {schemaOpen && <div className="fwb-evidence">
          <label htmlFor={inputId + '-schema'}>Field schema</label><Textarea id={inputId + '-schema'} rows={4} maxLength={2000} value={schema} onChange={event => { setSchema(event.target.value); setCopyStatus('') }}/>
          <p className="fwb-meta">Use text, number, boolean, or choices separated by |.</p>
          <dl className="fwb-schema">{fields.map(field => <div key={field.name}><dt>{field.name}</dt>
            <dd>{field.type === 'choice' ? new Intl.ListFormat('en-GB', {type:'disjunction'}).format(field.values) : 'Required ' + field.type}</dd></div>)}</dl>
        </div>}
        {!!schemaErrors.length && <div role="alert">{schemaErrors.join(' ')}</div>}
      </form>
      <section className="fwb-record-result" aria-label="Record preview">
        <h4>Record preview</h4>
        {!!result?.errors.length && <div role="alert" className="fwb-error"><ul>{result.errors.map((err,i) => <li key={i}>{err}</li>)}</ul></div>}
        {records.length > 0 ? <div className="fwb-log">
          {records.map((record,i) => <article key={i} className="fwb-message"><strong>{String(record[fields[0].name])}</strong>
            <dl className="fwb-intake-fields">{fields.slice(1).map(field => <div key={field.name}><dt>{field.name}</dt><dd>{String(record[field.name])}</dd></div>)}</dl></article>)}
          <details className="fwb-evidence"><summary>Validated JSON</summary><pre className="fwb-code">{json}</pre></details>
          <div className="fwb-actions"><Button type="button" onClick={copy}>Copy JSON</Button><span role="status" className="fwb-meta">{copyStatus}</span></div>
        </div> : !result?.errors.length && <p className="fwb-meta">Extract the notes to preview the validated records.</p>}
      </section>
    </div>
  </Card>
}
