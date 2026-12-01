import { useState } from 'react'
import inventory from '../docs/inventory.json'
const groups = ['block','component','template']
const issues = [...new Set(inventory.entries.map(item=>item.status))]
export default function ProjectNotes() {
  const [search,setSearch] = useState('')
  const [category,setCategory] = useState('')
  const [status,setStatus] = useState('')
  const items = inventory.entries.filter(item=>(!category || item.group===category) && (!status || item.status===status) && item.label.toLowerCase().includes(search.trim().toLowerCase()))
  return <main className="ledger"><h1>Coverage ledger</h1><p>Observed on {inventory.observed}. A local demo link marks a related implementation. Open the handoff for tested behavior and outstanding features.</p><a href="https://github.com/caovc/pro-aisdk/blob/main/docs/COVERAGE.md">Read the handoff ↗</a>
  <div className="filters"><label>Find a reference<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{groups.map(g=><option key={g}>{g}</option>)}</select></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{issues.map(s=><option key={s}>{s}</option>)}</select></label></div>
  <p role="status">{items.length} references</p><div className="ledger-scroll"><table><thead><tr><th>Public reference</th><th>Access</th><th>Status</th><th>Local examples</th></tr></thead><tbody>{items.map(item=><tr key={item.url}><td><a href={item.url}>{item.label}</a></td><td>{item.access}</td><td>{item.status}</td><td>{(item.localIds as string[]).map(id=><a key={id} href={'#'+id}>{id} </a>)}</td></tr>)}</tbody></table></div></main>
}
