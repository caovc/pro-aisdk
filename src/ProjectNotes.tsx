import { NativeSelect } from './ui/native-select'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { useState } from 'react'
import inventory from '../docs/inventory.json'
import visualReview from '../docs/visual-review.json'
import composition from '../docs/reui-composition.json'
import './ledger.css'

const primitivesById = new Map(composition.entries.map(row => [row.id, row]))
const reviewsById = new Map(visualReview.entries.map(row => [row.localId, row]))
const docs = 'https://github.com/caovc/pro-aisdk/blob/main/docs/'
const entries = inventory.entries
const statuses = [...new Set(['verified', 'partial', 'open', 'source-only', ...entries.map(item => item.status)])]
const accessLevels = [...new Set(entries.map(item => item.access))]
const searchText = new Map(entries.map(item => [item.url, [
  item.label, item.section, ...item.localIds, item.remaining,
  ...item.localIds.flatMap(id => {
    const review = reviewsById.get(id)
    return review?.publicReferences.some(ref => ref.detail === item.url && ref.relation === 'primary')
      ? [review.evidence, review.remaining] : []
  }),
].filter(Boolean).join(' ').toLowerCase()]))
const handoff = docs + 'COVERAGE.md'
const names: Record<string,string> = {
  block: 'Block', component: 'Component', template: 'Template',
  verified: 'Verified', free: 'Free', pro: 'Pro', 'premium-bundle': 'Premium bundle', paid: 'Paid',
  'outside-free-filter': 'Outside free filter', partial: 'Partial', 'source-only': 'Source only', open: 'Open',
}
const meanings: Record<string,string> = {
  verified: 'Public component behavior and licensed source delivery passed acceptance.',
  partial: 'A local demonstration is available.',
  'source-only': 'Licensed source is available. Runtime validation is pending.',
  open: 'Implementation and acceptance checks are pending.',
}
const counts = Object.fromEntries(statuses.map(key=>[key,entries.filter(item=>item.status===key).length]))
const pretty = (key: string) => names[key] ?? key
const date = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(inventory.observed+'T12:00:00Z'))

function Filter({ label, options, value, change }: {
  label: string; options: string[]; value: string; change: (value: string) => void
}) {
  return <label>{label}<NativeSelect aria-label={label} value={value} onChange={event => change(event.target.value)}>
    <option value="">All</option>{options.map(option => <option value={option} key={option}>{pretty(option)}</option>)}
  </NativeSelect></label>
}

export default function ProjectNotes() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [access, setAccess] = useState('')
  const term = search.trim().toLowerCase()
  const items = entries.filter(item =>
    (!category || item.group === category) && (!status || item.status === status) &&
    (!access || item.access === access) && searchText.get(item.url)?.includes(term))
  const filtered = Boolean(term || category || status || access)

  function resetFilters() {
    setSearch('')
    setCategory('')
    setStatus('')
    setAccess('')
  }
  return <main className="coverage-ledger">
    <header className="ledger-heading"><div><h1>Coverage ledger</h1>
      <p>Track implementation progress across the public catalog. Open a status to see the remaining work.</p></div>
      <div className="ledger-docs"><a className="ledger-handoff" href={docs + 'VISUAL-REVIEW.md'}>Visual review · {visualReview.entries.length} entries ↗</a>
        <a className="ledger-handoff" href="https://github.com/caovc/pro-aisdk/blob/main/AGENTS.md">ReUI architecture rules ↗</a>
        <a className="ledger-handoff" href={docs + 'REUI-MIGRATION.md'}>ReUI migration ↗</a>
        <a className="ledger-handoff" href={docs + 'EARLY-BLOCKS.md'}>First 51 Blocks ↗</a>
        <a className="ledger-handoff" href={docs + 'visual/maps-graphs-workspaces.md'}>Maps and workspace checks ↗</a>
        <a className="ledger-handoff" href={handoff}>Implementation handoff ↗</a></div>
    </header>
    <section className="ledger-stats" aria-label="Inventory totals">
      <div><span>Public references</span><strong>{entries.length}</strong></div>
      {statuses.map(key=><div key={key}><span><i aria-hidden="true" data-tone={key}/>{pretty(key)}</span><strong>{counts[key]}</strong></div>)}
    </section>
    <div className="ledger-tools">
      <label>Find a reference<Input type="search" placeholder="Name, ID, evidence or remaining work" value={search} onChange={event => setSearch(event.target.value)}/></label>
      <Filter label="Category" value={category} change={setCategory} options={['block','component','template']}/>
      <Filter label="Access" value={access} change={setAccess} options={accessLevels}/>
      <Filter label="Status" value={status} change={setStatus} options={statuses}/>
    </div>
    <div className="ledger-metadata"><div><span role="status">{items.length} {items.length===1?'reference':'references'}</span>
      {filtered && <Button variant="outline" onClick={resetFilters}>Clear filters</Button>}</div><span>Observed <time dateTime={inventory.observed}>{date}</time></span></div>
    {items.length > 0 ? <table className="coverage-table" role="table"><thead role="rowgroup"><tr role="row">
      <th scope="col">Public reference</th><th scope="col">Access</th><th scope="col">Status &amp; remaining work</th><th scope="col">Local examples</th>
    </tr></thead><tbody role="rowgroup">{items.map(item => <tr role="row" key={item.url}>
      <th scope="row"><a className="ledger-reference" href={item.url}>{item.label} <span className="ledger-arrow" aria-hidden="true"/></a>
        <small>{[pretty(item.group),item.section].filter(Boolean).join(' / ')}</small></th>
      <td><span className="ledger-column-label" aria-hidden="true">Access</span>{pretty(item.access)}</td>
      <td><span className="ledger-column-label" aria-hidden="true">Status</span><details><summary><i data-tone={item.status} aria-hidden="true"/>{pretty(item.status)}</summary>
        <p>{meanings[item.status]} {item.remaining && <span lang="zh-CN">{item.remaining}</span>}</p>
        {'acceptance' in item && item.acceptance && <p><a href={'https://github.com/caovc/pro-aisdk/blob/' + item.acceptance.commit + '/' + item.acceptance.test}>Acceptance test · {item.acceptance.localIds.join(', ')} · {item.acceptance.commit} ↗</a></p>}
        {'localChecks' in item && item.localChecks && Object.entries(item.localChecks).map(([id, check]) => check && <p key={id}><a href={'https://github.com/caovc/pro-aisdk/blob/' + check.revision + '/' + check.script}>Browser test · {id} ↗</a></p>)}
        {item.localIds.map(id => {
          const observed = primitivesById.get(id)
          return observed && <section key={'reui-' + id} className="ledger-review"><strong>ReUI · {id}</strong>
            <p>Desktop · {observed.slots.join(', ')}</p>
            <p>390px · {observed.mobileSlots.join(', ')}</p></section>
        })}
        {item.localIds.map(id => {
          const review = reviewsById.get(id)
          const mapping = review?.publicReferences.find(ref => ref.detail === item.url)
          if (!review || !mapping) return null
          const primary = mapping.relation === 'primary'
          return <section className="ledger-review" key={id}><strong>{primary ? 'Visual check' : 'Shared workflow'} · {review.title}</strong>
            <p>{review.evidence}</p>
            {primary && 'visualDifference' in review && typeof review.visualDifference === 'string' && <p><b>Visual difference</b> · <span lang="zh-CN">{review.visualDifference}</span></p>}
            <p><b>Remaining</b> · {mapping && 'scopeReview' in mapping && typeof mapping.scopeReview === 'string' ? mapping.scopeReview : primary ? review.remaining : item.remaining}</p>
            <a href={docs + review.notesFile}>Comparison notes ↗</a>
            {'browserCheck' in review && review.browserCheck && <a href={'https://github.com/caovc/pro-aisdk/blob/' + review.browserCheck.revision + '/' + review.browserCheck.script}>Browser test · {review.browserCheck.revision} ↗</a>}
          </section>
        })}
      </details></td>
      <td><span className="ledger-column-label" aria-hidden="true">Examples</span>
        {item.localIds.length > 0 ? <ul>{item.localIds.map(id => <li key={id}><a href={'#'+id}>{id}</a></li>)}</ul> : <span className="ledger-none" aria-label="No local examples">—</span>}</td>
    </tr>)}</tbody></table> : <div className="ledger-empty"><h2>No matching references</h2><p>Try another search term or clear the active filters.</p></div>}
  </main>
}
