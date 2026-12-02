import { Button } from '../ui/button'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  detectDelimiter,
  asJsonRecords,
  markdownTable,
  parseTable,
  readDelimited,
  readStructuredTable,
  serializeTable,
  type Format,
  type Table,
} from './data'
import { Workbench, Field, Download } from './ui'

type Input = 'auto' | Format | 'semicolon'
type Output = Format | 'md'
const formats: Output[] = ['json', 'csv', 'tsv', 'md']
const mime = {
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  md: 'text/markdown',
}
const sample = 'Edition,Paper,Sheets\nRiver walk,Linen,24\nStudio map,Kraft,16\nNight shift,Vellum,32'
const jsonSample = JSON.stringify(
  [
    { Edition: 'River walk', Paper: 'Linen', Sheets: 24 },
    { Edition: 'Studio map', Paper: 'Kraft', Sheets: 16 },
  ],
  null,
  2,
)
export function FormatWorkbench() {
  const [source, setSource] = useState<Input>('auto'),
    [target, setTarget] = useState<Output>('json'),
    [text, setText] = useState(sample),
    [header, setHeader] = useState(true)
  const [recordOutput, setRecordOutput] = useState(false)
  const [page, setPage] = useState(0)
  const [fileStatus, setFileStatus] = useState('')
  const loading = useRef<AbortController | null>(null)
  useEffect(() => () => loading.current?.abort(), [])
  const json = source === 'json'
  const delimiter = useMemo(() => source === 'auto' ? detectDelimiter(text) : source === 'tsv' ? '\t' : source === 'semicolon' ? ';' : ',', [source, text])
  const parsed = useMemo(() => {
    try {
      const rows: Table = json ? readStructuredTable(text) : delimiter === ';' ? readDelimited(text, ';') : parseTable(text, delimiter === '\t' ? 'tsv' : 'csv')
      if (!rows.length || rows.some(row => row.length !== rows[0].length)) throw new Error('Use the same number of cells in every row.')
      return { rows, error: '' }
    } catch (failure) { return { rows: [], error: failure instanceof Error ? failure.message : 'Cannot read table.' } }
  }, [json, text, delimiter])
  const { rows } = parsed
  let error = parsed.error, output = ''
  if (rows.length) {
    try {
      output = target === 'md' ? markdownTable(rows, header) : target === 'json' && recordOutput
        ? asJsonRecords(rows, header, json ? text : undefined) : serializeTable(rows, target)
    } catch (failure) { error = (failure as Error).message }
  }
  const headers = rows[0]?.map((x, i) => header && x ? x : 'Column ' + (i + 1)) ?? []
  const data = header ? rows.slice(1) : rows
  const shownPage = Math.min(page, Math.max(0, Math.ceil(data.length / 6) - 1))

  async function importFile(file?: File) {
    loading.current?.abort()
    if (!file) return
    if (file.size > 1024 * 1024) { setFileStatus('Choose a UTF-8 file up to 1 MB.'); return }
    const controller = new AbortController()
    loading.current = controller
    const reader = file.stream().getReader(), decoder = new TextDecoder('utf-8', { fatal: true })
    const stop = () => { void reader.cancel() }
    controller.signal.addEventListener('abort', stop, { once: true })
    try {
      let content = '', size = 0
      for (;;) {
        const next = await reader.read()
        if (controller.signal.aborted) return
        if (next.done) break
        content += decoder.decode(next.value, { stream: true })
        size += next.value.length; setFileStatus('Reading ' + Math.round(size / Math.max(1, file.size) * 100) + '%')
      }
      content += decoder.decode()
      if (content.includes('\0')) throw new Error()
      const isJson = /\.json$/i.test(file.name) || /^\s*\[/.test(content)
      setSource(isJson ? 'json' : 'auto'); setRecordOutput(isJson); setText(content); setPage(0); setFileStatus(file.name)
    } catch { if (!controller.signal.aborted) setFileStatus('Could not read this UTF-8 text file.') }
    finally { controller.signal.removeEventListener('abort', stop); reader.releaseLock() }
  }
  return (
    <Workbench>
      <header className="art-lead">
        <span aria-hidden="true" className="art-symbol">
          ⇄
        </span>
        <div>
          <h2>Table converter</h2>
          <p>Paste tabular data or JSON, inspect the rows and export a file.</p>
        </div>
      </header>
      <div className="art-compare">
        <section className="art-pane" aria-label="Converter input">
          <h2>Input</h2>
          <div className="art-toolbar" role="group" aria-label="Source mode">
            {['Tabular', 'JSON'].map((v, i) => (
              <Button variant="ghost"
                key={v}
                aria-pressed={i === Number(json)}
                onClick={() => {
                  if (i !== Number(json)) {
                    loading.current?.abort(); setFileStatus(''); setPage(0)
                    setSource(i ? 'json' : 'auto')
                    setText(i ? jsonSample : sample)
                  }
                }}
              >
                {v}
              </Button>
            ))}
          </div>
          <div className="art-format-controls">
            <label>
              Read as
              <select value={source} onChange={(e) => setSource(e.target.value as Input)}>
                {[
                  ['auto', 'Auto detect'],
                  ['csv', 'CSV'],
                  ['tsv', 'TSV'],
                  ['semicolon', 'Semicolon'],
                  ['json', 'JSON'],
                ].map(([v, name]) => (
                  <option key={v} value={v}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="art-toggle">
              <input type="checkbox" checked={header} onChange={(e) => setHeader(e.target.checked)} />
              First row is a header in preview
            </label>
          </div>
          <Field title="Source table" value={text} onChange={value => { loading.current?.abort(); setText(value); setPage(0); setFileStatus('') }} rows={8} maxLength={1048576} />
          <label>Import a table<input type="file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void importFile(file) }} /></label>
          {fileStatus ? <small role="status">{fileStatus}</small> : null}
        </section>
        <section className="art-pane" aria-label="Converter output">
          <h2>Output</h2>
          <small>
            {json
              ? 'JSON records or row arrays'
              : 'Detected separator · ' + { ',': 'comma', ';': 'semicolon', '\t': 'tab' }[delimiter]}
          </small>
          <div className="art-toolbar" role="group" aria-label="Write as">
            {formats.map((format) => (
              <Button variant="ghost" key={format} aria-pressed={format === target} onClick={() => setTarget(format)}>
                {format.toUpperCase()}
              </Button>
            ))}
          </div>
          {target === 'json' ? <label>JSON output<select value={recordOutput ? 'records' : 'rows'} onChange={e => setRecordOutput(e.target.value === 'records')}><option value="rows">Row arrays</option><option value="records">Named records</option></select></label> : null}
          {error ? (
            <p role="alert" className="art-error">
              {error}
            </p>
          ) : (
            <>
              <small>
                {data.length} rows · {headers.length} columns
              </small>
              <div className="art-scroll" role="region" aria-label="Converted rows" tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      {headers.map((v, i) => (
                        <th key={i}>{v}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.slice(shownPage * 6, shownPage * 6 + 6).map((r, i) => (
                      <tr key={i}>
                        {r.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.length > 6 ? <div className="art-actions"><Button variant="ghost" disabled={shownPage === 0} onClick={() => setPage(shownPage - 1)}>Previous rows</Button>
                <small>{shownPage + 1} / {Math.ceil(data.length / 6)}</small><Button variant="ghost" disabled={(shownPage + 1) * 6 >= data.length} onClick={() => setPage(shownPage + 1)}>Next rows</Button></div> : null}
              <details>
                <summary>Converted source</summary>
                <pre aria-label="Converted table">{output}</pre>
              </details>
            </>
          )}
          <Download
            name={'workbench.' + target}
            mime={mime[target]}
            text={output}
            label={'Download .' + target}
          />
        </section>
      </div>
    </Workbench>
  )
}
