import { Button } from '../ui/button'
import { useState } from 'react'
import {
  detectDelimiter,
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
  let rows: Table = [],
    error = ''
  const json = source === 'json',
    delimiter =
      source === 'auto'
        ? detectDelimiter(text)
        : source === 'tsv'
          ? '\t'
          : source === 'semicolon'
            ? ';'
            : ','
  try {
    if (json) rows = readStructuredTable(text)
    else if (delimiter === ';') {
      rows = readDelimited(text, ';')
      if (!rows.length || rows.some((r) => r.length !== rows[0].length))
        throw new Error('Use the same number of cells in every row.')
    } else rows = parseTable(text, delimiter === '\t' ? 'tsv' : 'csv')
  } catch (e) {
    error = e instanceof Error ? e.message : 'Cannot read table'
    rows = []
  }
  const headers = rows[0]?.map((x, i) => (header && x ? x : 'Column ' + (i + 1))) ?? [],
    data = header ? rows.slice(1) : rows
  const output = rows.length
    ? target === 'md'
      ? markdownTable(rows, header)
      : serializeTable(rows, target)
    : ''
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
          <Field title="Source table" value={text} onChange={setText} rows={8} />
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
                    {data.slice(0, 6).map((r, i) => (
                      <tr key={i}>
                        {r.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
