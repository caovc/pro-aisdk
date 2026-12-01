import { useState } from 'react'
import { parseTable, serializeTable, type Format } from './data'
import { Workbench, Field, Download } from './ui'
const formats: Format[] = ['csv','tsv','json']
const mime = {csv: 'text/csv', tsv: 'text/tab-separated-values', json: 'application/json'}

function FormatMenu({value,setValue,title}: {value: Format,setValue: (v: Format) => void,title: string}) {
  return <label>{title}<select value={value} onChange={e => setValue(e.target.value as Format)}>{formats.map(f => <option key={f} value={f}>{f.toUpperCase()}</option>)}</select></label>
}

export function FormatWorkbench() {
  const [source,setSource] = useState<Format>('csv')
  const [target,setTarget] = useState<Format>('json')
  const [text,setText] = useState('Workstream,Owner\nDiscovery,Ari\nDelivery,Flor')
  let output = ''
  let error = ''
  try { output = serializeTable(parseTable(text,source), target) } catch (e) { error = e instanceof Error ? e.message : 'Could not parse table.' }
  return <Workbench><div className="art-row"><FormatMenu title="Read as" value={source} setValue={setSource}/><FormatMenu title="Write as" value={target} setValue={setTarget}/></div>
    <Field title="Source table" value={text} onChange={setText}/>
    {error ? <p role="status">{error}</p> : <pre aria-label="Converted table">{output}</pre>}
    <Download label={'Download .' + target} name={'workbench.' + target} text={output} mime={mime[target]}/>
  </Workbench>
}
