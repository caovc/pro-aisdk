import { Input } from '../ui/input'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useState } from 'react'
import { lake } from '../image-interactions/photo'
import { Choice, Controls, Display, Download, Status, copyText } from './common'
import lunch from './chickpea-lunch.webp'

const snippets = {
  Extract: [
    { file: 'extract.ts', text: 'import { parseNotes } from "./steps"\n\nexport async function extract(text: string) {\n  const notes = await parseNotes(text)\n  return notes.filter(note => note.ready)\n}' },
    { file: 'steps.ts', text: 'export async function parseNotes(input: string) {\n  return input.split("\\n").map(text => ({\n    text,\n    ready: text.trim().length > 0\n  }))\n}' },
  ],
  Review: [
    { file: 'review.ts', text: 'import { prepareReview } from "./steps"\n\nexport async function review(notes: string[]) {\n  const draft = await prepareReview(notes)\n  return { draft, needsApproval: true }\n}' },
    { file: 'steps.ts', text: 'export async function prepareReview(notes: string[]) {\n  return notes.map((text, index) => ({\n    id: index + 1,\n    text\n  }))\n}' },
  ],
  Synchronize: [
    { file: 'sync.ts', text: 'import { deduplicate } from "./steps"\n\nexport async function sync(routes: string[]) {\n  return deduplicate(routes).sort()\n}' },
    { file: 'steps.ts', text: 'export function deduplicate(items: string[]) {\n  const clean = items.map(item => item.trim())\n  return [...new Set(clean.filter(Boolean))]\n}' },
  ],
}

export function FeatureCode() {
  const [variant, setVariant] = useState<keyof typeof snippets>('Extract')
  const [notice, setNotice] = useState('')
  return <Display title="Build a workflow" className="fwd-marketing">
    <p>Explore how a workflow stays readable when its steps are small.</p>
    <Controls label="Workflow variants">{(['Extract', 'Review', 'Synchronize'] as const).map(item =>
      <Button variant="outline" size="sm" key={item} type="button" aria-pressed={variant === item} onClick={() => { setVariant(item); setNotice('') }}>{item}</Button>)}</Controls>
    <div className="fwd-marketing-grid fwd-grid-two">{snippets[variant].map(snippet => <article key={snippet.file} className="fwd-card">
      <div className="fwi-controls fwi-spread"><strong>{snippet.file}</strong><Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(snippet.text))}>Copy {snippet.file}</Button></div>
      <pre className="fwd-code"><code>{snippet.text}</code></pre></article>)}</div>
    <Status>{notice}</Status>
  </Display>
}

const featureCards = [
  { title: 'Organize field notes', detail: 'Group the latest observations, review the source excerpts, and export a clear handoff.', img: lake, destination: 'research-report', shade: 'normal' },
  { title: 'Guide a crew', detail: 'Build an itinerary with timed stops and share a copy of the route notes.', img: lake, destination: 'claude-map-itinerary-tool', shade: 'cool' },
  { title: 'Plan a shared meal', detail: 'Scale ingredients for your group and follow the preparation steps one at a time.', img: lunch, destination: 'claude-recipe-tool', shade: 'normal' },
]

export function FeatureGrid() {
  const [selected, setSelected] = useState(0)
  const current = featureCards[selected]
  return <Display title="Tools for a field team" className="fwd-marketing">
    <p>Choose a workflow to see what it can do.</p>
    <div className="fwd-marketing-grid">{featureCards.map((feature, index) => <Button variant="outline" size="sm" key={feature.title} type="button" className="fwd-vignette"
      aria-pressed={selected === index} onClick={() => setSelected(index)}><strong>{feature.title}</strong>
      <img src={feature.img} alt="" data-shade={feature.shade} /></Button>)}</div>
    <Card size="sm" className="fwd-card" aria-label="Selected workflow"><strong>{current.title}</strong><p>{current.detail}</p><a href={'#' + current.destination}>Open workflow</a></Card>
  </Display>
}

const startCode = 'export function stageCrew(notes: string[]) {\n  return notes.filter(note => note.trim()).map((text, i) => ({ id: i + 1, text }))\n}'
export function Bento() {
  const [notice, setNotice] = useState('')
  const [details, setDetails] = useState(false)
  return <Display title="Start with Fieldwork" className="fwd-marketing">
    <div className="fwd-marketing-grid fwd-bento">
      <article className="fwd-card"><h4>Download setup</h4><p>Save this local workflow manifest as a starter.</p>
        <Download file="fieldwork-starter.json" content={JSON.stringify({ name: 'crew-brief', steps: ['organize notes', 'draft brief', 'review with a lead'] }, null, 2)} mime="application/json" label="Download starter" /></article>
      <article className="fwd-card"><h4>Registry source</h4><p>Inspect a public package and verify the installation plan.</p><a href="#free-basics-generate-text">Open registry example</a></article>
      <article className="fwd-card"><h4>Copy a starter step</h4><pre className="fwd-code">{startCode}</pre><Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(startCode))}>Copy starter</Button></article>
      <article className="fwd-card fwd-span-two"><h4>Try a live preview</h4><p>Open a sandboxed example and interact with its approval card.</p><a href="#live-preview">Open the preview</a></article>
      <article className="fwd-card"><h4>Choose a model</h4><Button variant="outline" size="sm" type="button" aria-expanded={details} onClick={() => setDetails(!details)}>{details ? 'Hide model criteria' : 'Show model criteria'}</Button>
        {details && <p>Compare per-token cost, context window, tools and modalities for your workflow.</p>}
        <a href="#marketing-model-comparison-table-1">Open model table</a></article>
    </div><Status>{notice}</Status>
  </Display>
}

const integrations = [
  { id: 'library', title: 'Trail library', group: 'Sources', purpose: 'Reads approved field notes and tracks the latest source revision.', x: 50, y: 13 },
  { id: 'dispatch', title: 'Dispatch queue', group: 'Operations', purpose: 'Records handoffs and lets crews review pending work.', x: 78, y: 32 },
  { id: 'sensors', title: 'Station sensors', group: 'Sources', purpose: 'Summarizes weather sensor readings for the current shift.', x: 79, y: 68 },
  { id: 'charts', title: 'Chart renderer', group: 'Outputs', purpose: 'Turns tabular counts and times into charts.', x: 50, y: 87 },
  { id: 'messages', title: 'Crew messages', group: 'Operations', purpose: 'Prepares editable communication drafts for review.', x: 21, y: 68 },
  { id: 'files', title: 'Document export', group: 'Outputs', purpose: 'Builds downloadable briefs in text or PDF format.', x: 21, y: 32 },
] as const

export function IntegrationList() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All groups')
  const [active, setActive] = useState<string>()
  const [connections, setConnections] = useState<string[]>([])
  const shown = integrations.filter(item => (filter === 'All groups' || filter === item.group) &&
    `${item.title} ${item.purpose}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <Display title="Integration directory" className="fwd-marketing">
    <Controls label="Integration filters"><label className="fwd-field">Find integrations<Input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
      <Choice label="Group" value={filter} options={['All groups', 'Sources', 'Operations', 'Outputs']} onChange={setFilter} /></Controls>
    <ul className="fwd-integrations" aria-label="Integrations">{shown.map(item => <li key={item.id} className="fwd-card">
      <Button variant="outline" size="sm" type="button" aria-expanded={active === item.id} onClick={() => setActive(active === item.id ? undefined : item.id)}>
        <span className="fwd-integration-glyph" aria-hidden="true">{item.title[0]}</span><strong>{item.title}</strong><small>{item.group}</small></Button>
      <p>{item.purpose}</p>
      {active === item.id && <Controls label={`${item.title} setup`}><Button variant="outline" size="sm" type="button" aria-pressed={connections.includes(item.id)}
        onClick={() => setConnections(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])}>
        {connections.includes(item.id) ? 'Remove from workspace' : 'Add to workspace'}</Button><small>{connections.includes(item.id) ? 'Added locally' : 'Available'}</small></Controls>}
    </li>)}</ul>
    {!shown.length && <p role="status">No matching integrations.</p>}
  </Display>
}

export function IntegrationCircle() {
  const [selected, setSelected] = useState<string>(integrations[0].id)
  const current = integrations.find(item => item.id === selected) ?? integrations[0]
  return <Display title="Workflow connections" className="fwd-marketing">
    <div className="fwd-connection-map" aria-label="Integration map">
      <div className="fwd-hub">Workflow</div>
      {integrations.map(item => <i aria-hidden="true" key={item.id} className="fwd-edge" style={{ left: '50%', top: '50%',
        width: Math.hypot(item.x - 50, item.y - 50) + '%', transform: `rotate(${Math.atan2(item.y - 50, item.x - 50)}rad)` }} />)}
      {integrations.map(item => <Button variant="outline" size="sm" key={item.id} type="button" aria-pressed={item.id === selected} onClick={() => setSelected(item.id)}
        style={{ left: item.x + '%', top: item.y + '%' }}>{item.title}</Button>)}
    </div>
    <Card size="sm" className="fwd-card" aria-label="Connection details"><small>{current.group}</small><strong>{current.title}</strong><p>{current.purpose}</p></Card>
  </Display>
}

const modelData = [
  { name: 'Cedar Swift', provider: 'Cedar', type: 'Fast', context: 48, price: .24, score: 80, reasoning: false, vision: true, tools: true },
  { name: 'Cedar Deep', provider: 'Cedar', type: 'Reasoning', context: 144, price: 1.6, score: 95, reasoning: true, vision: false, tools: true },
  { name: 'Harbor Sight', provider: 'Harbor', type: 'Vision', context: 128, price: .8, score: 88, reasoning: false, vision: true, tools: true },
  { name: 'Harbor Scout', provider: 'Harbor', type: 'Fast', context: 32, price: .14, score: 76, reasoning: false, vision: false, tools: true },
  { name: 'Summit Peak', provider: 'Summit', type: 'Reasoning', context: 256, price: 2.4, score: 97, reasoning: true, vision: true, tools: true },
  { name: 'Summit Vista', provider: 'Summit', type: 'Vision', context: 80, price: .48, score: 84, reasoning: false, vision: true, tools: false },
]
const cost = (value: number) => '$' + value.toFixed(2)

export function ModelCards() {
  const [provider, setProvider] = useState('All providers')
  const [category, setCategory] = useState('All categories')
  const [sort, setSort] = useState('Score')
  const [selected, setSelected] = useState<string>()
  const models = modelData.filter(model => (provider === 'All providers' || model.provider === provider) && (category === 'All categories' || model.type === category))
    .sort((left, right) => sort === 'Price' ? left.price - right.price : sort === 'Context' ? right.context - left.context : right.score - left.score)
  const picked = models.find(model => model.name === selected)
  return <Display title="Explore sample models" className="fwd-marketing">
    <Controls label="Model card filters"><Choice label="Provider" value={provider} options={['All providers', 'Cedar', 'Harbor', 'Summit']} onChange={setProvider} />
      <Choice label="Category" value={category} options={['All categories', 'Fast', 'Reasoning', 'Vision']} onChange={setCategory} />
      <Choice label="Sort by" value={sort} options={['Score', 'Price', 'Context']} onChange={setSort} /></Controls>
    <p className="fwd-small" role="status">{models.length} illustrative models</p>
    <div className="fwd-marketing-grid" aria-label="Model cards">{models.map(model => <article className="fwd-card" key={model.name}>
      <small>{model.provider} · {model.type}</small><h4>{model.name}</h4><p>{model.context}K context · {cost(model.price)} / 1M tokens</p>
      <Button variant="outline" size="sm" type="button" aria-pressed={picked?.name === model.name} onClick={() => setSelected(model.name)}>Select {model.name}</Button></article>)}</div>
    {picked && <p className="fwd-small">Selected {picked.name}. Score {picked.score} from the sample evaluation.</p>}
  </Display>
}

export function ModelTable() {
  const [query, setQuery] = useState('')
  const [shortlist, setShortlist] = useState<string[]>([])
  const [only, setOnly] = useState(false)
  const [descending, setDescending] = useState(true)
  const visible = modelData.filter(model => (!only || shortlist.includes(model.name)) && `${model.name} ${model.provider}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => descending ? b.score - a.score : a.score - b.score)
  return <Display title="Compare model capabilities" className="fwd-marketing">
    <Controls label="Comparison filters"><label className="fwd-field">Filter models<Input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
      <Button variant="outline" size="sm" type="button" aria-pressed={only} onClick={() => setOnly(!only)}>Shortlist only ({shortlist.length})</Button></Controls>
    <div className="fwd-table-wrap"><table><thead><tr>{['Shortlist', 'Model', 'Provider', 'Reasoning', 'Vision', 'Tools', 'Context', 'Price'].map(label => <th scope="col" key={label}>{label}</th>)}
      <th scope="col" aria-sort={descending ? 'descending' : 'ascending'}><Button variant="outline" size="sm" type="button" onClick={() => setDescending(!descending)}>Score</Button></th></tr></thead>
      <tbody>{visible.map(model => <tr key={model.name}><td><input type="checkbox" aria-label={`Shortlist ${model.name}`} checked={shortlist.includes(model.name)} onChange={event => {
        const checked = event.currentTarget.checked; setShortlist(current => checked ? [...current, model.name] : current.filter(name => name !== model.name))
      }} /></td><th scope="row">{model.name}</th><td>{model.provider}</td><td>{model.reasoning ? 'Yes' : '—'}</td><td>{model.vision ? 'Yes' : '—'}</td><td>{model.tools ? 'Yes' : '—'}</td><td>{model.context}K</td><td>{cost(model.price)}</td>
        <td><meter min="0" max="100" value={model.score} aria-label={model.name + ' score'} />{model.score}</td></tr>)}</tbody></table></div>
    <p className="fwd-small" role="status">{visible.length} illustrative rows · price per million input tokens</p>
  </Display>
}

const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
function NumericField({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  return <label className="fwd-field">{label}<Input type="number" min="0" max={max} value={value} onChange={event => {
    const next = Number(event.currentTarget.value)
    if (Number.isFinite(next)) onChange(Math.max(0, Math.min(max, next)))
  }} /></label>
}

export function RoiCalculator() {
  const [tasks, setTasks] = useState(600)
  const [minutes, setMinutes] = useState(15)
  const [rate, setRate] = useState(44)
  const [automation, setAutomation] = useState(65)
  const hours = tasks * minutes / 60
  const saved = hours * automation / 100
  const savings = saved * rate
  return <Display title="Estimate time saved" className="fwd-marketing fwd-roi">
    <Card size="sm" className="fwd-card fwd-roi-top"><small>Estimated annual savings</small><output aria-label="Estimated annual savings">{wholeDollars.format(savings * 12)}</output>
      <span>{wholeDollars.format(savings)} monthly savings</span></Card>
    <div className="fwd-marketing-grid">
      <NumericField label="Tasks per month" value={tasks} max={100000} onChange={setTasks} /><NumericField label="Minutes per task" value={minutes} max={1200} onChange={setMinutes} />
      <NumericField label="Hourly cost" value={rate} max={10000} onChange={setRate} />
    </div>
    <label className="fwd-range">Automation rate<input type="range" min="0" max="100" value={automation}
      aria-valuetext={`${automation}% automated`} onChange={event => setAutomation(Number(event.currentTarget.value))} /><span>{automation}%</span></label>
    <div className="fwd-metrics"><div><strong>{hours.toFixed(1)} h</strong><small>Current monthly hours</small></div><div><strong>{saved.toFixed(1)} h</strong><small>Monthly hours saved</small></div><div><strong>{wholeDollars.format((hours - saved) * rate)}</strong><small>Remaining monthly labor</small></div></div>
    <div className="fwd-roi-compare" aria-label="Monthly cost comparison"><div><p><span>Current monthly labor</span><strong>{wholeDollars.format(hours * rate)}</strong></p>
      <meter min="0" max={Math.max(1, hours * rate)} value={hours * rate} aria-label="Current monthly labor" /></div>
      <div><p><span>After automation</span><strong>{wholeDollars.format((hours - saved) * rate)}</strong></p>
      <meter min="0" max={Math.max(1, hours * rate)} value={(hours - saved) * rate} aria-label="Monthly labor after automation" /></div></div>
  </Display>
}
