import { useId, useState } from 'react'
import { parseTable, serializeTable, type Format, type Table } from './data'
import { Workbench, Field, Download } from './ui'

const formats: Format[] = ['csv', 'tsv', 'json']
const mime = { csv: 'text/csv', tsv: 'text/tab-separated-values', json: 'application/json' }

function FormatMenu({ value, setValue, title }: { value: Format; setValue: (value: Format) => void; title: string }) {
  const id = useId()
  return <div className="art-field">
    <label htmlFor={id}>{title}</label>
    <select id={id} value={value} onChange={(event) => setValue(event.currentTarget.value as Format)}>
      {formats.map((format) => <option key={format} value={format}>{format.toUpperCase()}</option>)}
    </select>
  </div>
}

export function FormatWorkbench() {
  const [source, setSource] = useState<Format>('csv')
  const [target, setTarget] = useState<Format>('json')
  const [text, setText] = useState('Workstream,Owner\nDiscovery,Ari\nDelivery,Flor')
  const [header, setHeader] = useState(true)
  let rows: Table = []
  let error = ''
  try {
    rows = parseTable(text, source)
  } catch (exception) {
    error = exception instanceof Error ? exception.message : 'Could not parse table.'
  }
  const headers = rows[0]?.map((value, index) => header && value ? value : `Column ${index + 1}`) ?? []
  const data = header ? rows.slice(1) : rows
  const output = rows.length ? serializeTable(rows, target) : ''

  return <Workbench>
    <div className="art-compare">
      <section className="art-pane" aria-label="Converter input">
        <h2>Input</h2>
        <FormatMenu title="Read as" value={source} setValue={setSource} />
        <Field title="Source table" value={text} onChange={setText} rows={7} />
        <label className="art-toggle"><input type="checkbox" checked={header} onChange={(event) => setHeader(event.currentTarget.checked)} />First row is a header in preview</label>
      </section>
      <section className="art-pane" aria-label="Converter output">
        <h2>Output</h2>
        <FormatMenu title="Write as" value={target} setValue={setTarget} />
        {error ? <p role="status" className="art-error">{error}</p> : <>
          <small>{data.length} rows · {headers.length} columns{data.length > 6 ? ' · first 6 shown' : ''}</small>
          <div className="art-scroll" tabIndex={0} role="region" aria-label="Converted rows">
            <table><thead><tr>{headers.map((value, index) => <th key={index} scope="col">{value}</th>)}</tr></thead>
              <tbody>{data.slice(0, 6).map((row, index) => <tr key={index}>{row.map((value, column) => <td key={column}>{value}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <details><summary>Converted source</summary><pre aria-label="Converted table">{output}</pre></details>
        </>}
        <Download label={'Download .' + target} name={'workbench.' + target} text={output} mime={mime[target]} />
      </section>
    </div>
  </Workbench>
}
