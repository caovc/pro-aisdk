import { useState } from 'react'
import inventory from '../docs/inventory.json'

const statuses = [...new Set(inventory.entries.map(item => item.status))]
const accessLevels = [...new Set(inventory.entries.map(item => item.access))]
const handoff = 'https://github.com/caovc/pro-aisdk/blob/main/docs/COVERAGE.md'

function Filter({ label, options, value, change }: {
  label: string; options: string[]; value: string; change: (value: string) => void
}) {
  return <label>{label}<select value={value} onChange={event => change(event.target.value)}>
    <option value="">All</option>{options.map(option => <option key={option}>{option}</option>)}
  </select></label>
}

export default function ProjectNotes() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [access, setAccess] = useState('')
  const term = search.trim().toLowerCase()
  const items = inventory.entries.filter(item =>
    (!category || item.group === category) && (!status || item.status === status) &&
    (!access || item.access === access) && [item.label, item.section, ...item.localIds]
      .some(value => value?.toLowerCase().includes(term)))
  return <main className="ledger">
    <h1>Coverage ledger</h1>
    <p>Observed on {inventory.observed}. Search by reference, topic or local demo ID. Expand a status to see what still needs work.</p>
    <a href={handoff}>Read the handoff ↗</a>
    <div className="filters">
      <label>Find a reference<input type="search" value={search} onChange={event => setSearch(event.target.value)}/></label>
      <Filter label="Category" value={category} change={setCategory} options={['block','component','template']}/>
      <Filter label="Access" value={access} change={setAccess} options={accessLevels}/>
      <Filter label="Status" value={status} change={setStatus} options={statuses}/>
    </div>
    <p role="status">{items.length} references</p>
    <div className="ledger-scroll"><table><thead><tr>
      <th>Public reference</th><th>Access</th><th>Status &amp; remaining work</th><th>Local examples</th>
    </tr></thead><tbody>{items.map(item => <tr key={item.url}>
      <td><a href={item.url}>{item.label}</a></td><td>{item.access}</td>
      <td><details><summary>{item.status}</summary>
        <p>{item.remaining || 'Choose this entry from the public catalog, implement the workflow and record its acceptance checks.'}</p>
      </details></td>
      <td>{item.localIds.map(id => <a key={id} href={'#' + id}>{id} </a>)}</td>
    </tr>)}</tbody></table></div>
  </main>
}
