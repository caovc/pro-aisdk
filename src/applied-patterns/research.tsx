import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Artifact } from '../artifact-patterns/surface'
import { pdf, saveFile } from '../artifact-patterns/files'
import { parseTable, serializeTable } from '../artifacts/data'
import type { Table } from '../artifacts/data'

export const brands = [
  { name: 'Seedworks', url: 'https://seedworks.example', purpose: 'Neighborhood seed exchange and workshops', audience: 'First-time gardeners', claim: 'Swap seeds, meet growers', colors: ['#7f5045', '#edd7b4', '#f6efe3'], tone: 'Warm, practical, welcoming', font: 'Rounded editorial sans', strength: 'Clear identity and direct workshop signup.', gap: 'The home page could explain which seeds to bring.', offer: 'Reserve a free table spot' },
  { name: 'Trailnotes', url: 'https://trailnotes.example', purpose: 'Volunteer trail maintenance crew', audience: 'New outdoor volunteers', claim: 'Get outside and help maintain trails', colors: ['#224c48', '#c4d9b0', '#eef4e9'], tone: 'Direct, outdoors-focused, supportive', font: 'Plain humanist sans', strength: 'Practical schedule and tool information.', gap: 'The signup form should clarify accessibility.', offer: 'Join an orientation' },
  { name: 'Paper Lane', url: 'https://paperlane.example', purpose: 'Community printing and publishing studio', audience: 'Small workshop teams', claim: 'Print ideas with your neighbors', colors: ['#4f3566', '#d9c5e8', '#f4ecf7'], tone: 'Curious, expressive, clear', font: 'Display serif and mono captions', strength: 'Clear entry points for studio booking.', gap: 'The site should summarize paper and ink supplies.', offer: 'Book a studio induction' },
]

export function BrandReport() {
  const [site, setSite] = useState(brands[0])
  const [tab, setTab] = useState('Overview')
  return <Artifact title="Brand research report"><div className="fwt-split fwp-ra-report">
    <aside className="fwt-box"><label>Sample organization<select value={site.name} onChange={event => setSite(brands.find(item => item.name === event.target.value) ?? brands[0])}>
      {brands.map(item => <option key={item.name}>{item.name}</option>)}</select></label><strong>{site.claim}</strong><p>{site.purpose}</p><small>{site.url}</small></aside>
    <section className="fwt-paper">
      <div className="fwt-actions">{['Overview', 'Palette', 'Type and voice'].map(view =>
        <Button variant="ghost" type="button" key={view} aria-pressed={tab === view} onClick={() => setTab(view)}>{view}</Button>)}</div>
      {tab === 'Overview' ? <><h4>{site.name} overview</h4><p>Audience · {site.audience}</p><p>{site.strength}</p></>
        : tab === 'Palette' ? <ul className="fwp-ra-palette">{site.colors.map(color => <li key={color}><span style={{ backgroundColor: color }} />{color}</li>)}</ul>
          : <><p>Typography · {site.font}</p><p>Voice · {site.tone}</p></>}
      <Button variant="outline" type="button" onClick={() => saveFile('brand-notes.md', `# ${site.name}\n\n${site.claim}\n\nAudience: ${site.audience}\n\nColors: ${site.colors.join(', ')}\n\nVoice: ${site.tone}`, 'text/markdown')}>Download brand notes</Button>
    </section>
  </div></Artifact>
}

export function CompetitorReport() {
  const [selected, setSelected] = useState(brands[1])
  const [view, setView] = useState('Positioning')
  const baseline = brands[0]
  const lines = view === 'Positioning' ? [baseline.claim, selected.claim] : view === 'Offer' ? [baseline.offer, selected.offer] : [baseline.gap, selected.gap]
  return <Artifact title="Competitor comparison">
    <label>Compare Seedworks with<select value={selected.name} onChange={event => setSelected(brands.find(item => item.name === event.target.value) ?? brands[1])}>
      {brands.slice(1).map(item => <option key={item.name}>{item.name}</option>)}</select></label>
    <div className="fwt-actions">{['Positioning', 'Offer', 'Opportunities'].map(tab =>
      <Button variant="ghost" type="button" key={tab} aria-pressed={view === tab} onClick={() => setView(tab)}>{tab}</Button>)}</div>
    <div className="fwt-split" aria-label="Compared brands">{[baseline, selected].map((item, index) =>
      <article className="fwt-box" key={item.name}><h4>{item.name}</h4><p>{lines[index]}</p><small>{item.audience}</small></article>)}</div>
    <Button variant="outline" type="button" onClick={() => saveFile('competitor-review.md', `# ${baseline.name} and ${selected.name}\n\n## ${view}\n\n- ${baseline.name}: ${lines[0]}\n- ${selected.name}: ${lines[1]}`, 'text/markdown')}>Download comparison</Button>
  </Artifact>
}

const analysisSeed: Table = [['Station', 'Visits', 'Packets'], ['Entrance', '31', '18'], ['Workshop', '22', '10'], ['Exchange table', '43', '37']]
export function DataAnalysis() {
  const [source, setSource] = useState(serializeTable(analysisSeed, 'csv'))
  const [data, setData] = useState(analysisSeed)
  const [column, setColumn] = useState(1)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const numericColumns = data[0].flatMap((name, index) => index > 0 && data.length > 1 &&
    data.slice(1).every(row => row[index].trim() && Number.isFinite(Number(row[index]))) ? [{ name, index }] : [])
  const selected = numericColumns.some(item => item.index === column) ? column : numericColumns[0]?.index
  const values = selected === undefined ? [] : data.slice(1).map(row => Number(row[selected]))
  const total = values.reduce((sum, value) => sum + value, 0)
  const max = Math.max(1, ...values.map(Math.abs))
  return <Artifact title="Data exploration desk"><div className="fwt-split fwp-ra-report">
    <form className="fwt-form" onSubmit={event => {
      event.preventDefault()
      try { setData(parseTable(source, 'csv')); setError(''); setMessage('') }
      catch (error) { setError(error instanceof Error ? error.message : 'Check the CSV.') }
    }}>
      <label>Dataset CSV<Textarea rows={5} value={source} onChange={event => setSource(event.target.value)} /></label>
      <label>Upload a CSV<input type="file" accept=".csv,text/csv" onChange={async event => {
        const file = event.target.files?.[0]
        if (file) setSource(await file.text())
      }} /></label>
      {error ? <p role="alert">{error}</p> : null}<Button type="submit" className="fwt-primary">Load dataset</Button>
    </form>
    <section className="fwt-box" aria-label="Dataset analysis">
      <h4>{data.length - 1} observations · {data[0].length} columns</h4>
      {selected === undefined ? <p>No numeric column detected.</p> : <>
        <label>Metric<select value={selected} onChange={event => { setColumn(Number(event.target.value)); setMessage('') }}>
          {numericColumns.map(item => <option value={item.index} key={item.index}>{item.name}</option>)}</select></label>
        <ul className="fwp-ra-bars">{values.map((value, index) => <li key={index}>
          <span>{data[index + 1][0]} · {value}</span><span aria-hidden="true"><i style={{ width: `${100 * Math.abs(value) / max}%` }} /></span>
        </li>)}</ul>
        <div className="fwt-actions">
          <Button variant="outline" type="button" onClick={() => setMessage(`Sum: ${total}`)}>Compute sum</Button>
          <Button variant="outline" type="button" onClick={() => setMessage(`Mean: ${(total / values.length).toFixed(2)}`)}>Compute mean</Button>
        </div><p role="status">{message}</p>
      </>}
    </section>
  </div></Artifact>
}

const markupSeed = '<title>Seedworks</title>\n<h1>Seed exchange</h1>\n<img src="seed-packets.png">\n<input id="email">\n<button></button>'
const completeMarkup = '<title>Seed exchange workshops at the library courtyard</title>\n<meta name="description" content="Reserve a table at the neighborhood seed exchange.">\n<h1>Seed exchange</h1>\n<label for="email">Email</label><input id="email">\n<img src="seed-packets.png" alt="Labeled packets of garden seeds">\n<button>Reserve a place</button>'
type Audit = 'Accessibility' | 'SEO'
function checkMarkup(markup: string, mode: Audit) {
  const template = document.createElement('template')
  template.innerHTML = markup
  const page = template.content
  if (mode === 'Accessibility') {
    const unlabeled = Array.from(page.querySelectorAll('input:not([type=hidden])')).filter(input =>
      !input.closest('label') && !input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby') &&
      (!input.id || !page.querySelector('label[for="' + CSS.escape(input.id) + '"]')),
    )
    return [
      { name: 'Image alternatives', passed: !page.querySelector('img:not([alt])'), detail: 'Set alt text for informative images.' },
      { name: 'Named buttons', passed: [...page.querySelectorAll('button')].every(button => button.textContent?.trim() || button.getAttribute('aria-label') || button.getAttribute('aria-labelledby')), detail: 'Give every button a visible name or accessible label.' },
      { name: 'Input labels', passed: !unlabeled.length, detail: 'Associate input elements with their labels.' },
      { name: 'Page heading', passed: !!page.querySelector('h1'), detail: 'Use a top-level heading that names the page.' },
    ]
  }
  return [
    { name: 'Page title', passed: (page.querySelector('title')?.textContent?.trim().length ?? 0) >= 20, detail: 'Use a descriptive page title of at least twenty characters.' },
    { name: 'Meta description', passed: !!page.querySelector('meta[name=description]')?.getAttribute('content')?.trim(), detail: 'Add a clear description of the page.' },
    { name: 'One page heading', passed: page.querySelectorAll('h1').length === 1, detail: 'Use one primary heading.' },
    { name: 'Image alternatives', passed: !page.querySelector('img:not([alt])'), detail: 'Provide text alternatives for the page imagery.' },
  ]
}

export function PageAudit({ mode }: { mode: Audit }) {
  const [markup, setMarkup] = useState(markupSeed)
  const [findings, setFindings] = useState<ReturnType<typeof checkMarkup>>()
  const score = findings && Math.round(100 * findings.filter(item => item.passed).length / findings.length)
  return <Artifact title={mode + ' page audit'}><div className="fwt-split">
    <form className="fwt-form" onSubmit={event => { event.preventDefault(); setFindings(checkMarkup(markup, mode)) }}>
      <label>Sample HTML<Textarea rows={7} value={markup} onChange={event => setMarkup(event.target.value)} /></label>
      <div className="fwt-actions"><Button variant="outline" type="button" onClick={() => setMarkup(completeMarkup)}>Load improved sample</Button>
        <Button type="submit" className="fwt-primary" disabled={!markup.trim()}>Run local audit</Button></div>
    </form>
    <section className="fwt-box" aria-label="Audit findings">{findings ? <>
      <output role="status">{score} / 100</output>
      <ul className="fwp-ra-findings">{findings.map(item => <li key={item.name}>
        <strong>{item.name}</strong> · {item.passed ? 'Pass' : 'Needs attention'}
        {!item.passed ? <p>{item.detail}</p> : null}
      </li>)}</ul>
      <Button variant="outline" type="button" onClick={() => saveFile(mode.toLowerCase() + '-audit.md', `# ${mode} audit\n\n${findings.map(item => `- ${item.name}: ${item.passed ? 'Pass' : item.detail}`).join('\n')}`, 'text/markdown')}>Download findings</Button>
    </> : <p>Run the audit to inspect individual checks.</p>}</section>
  </div></Artifact>
}

const groups = [
  { name: 'Seed saving', topics: ['Seed storage tips for small apartments', 'Sharing rare varieties locally'] },
  { name: 'Workshop planning', topics: ['Where to run a seed exchange', 'Finding a volunteer for check-in'] },
  { name: 'Garden beginners', topics: ['Choosing easy seeds', 'Questions about labeling and seed packets'] },
]
export function CommunityValidation() {
  const [selected, setSelected] = useState(groups.map(group => group.name))
  const [query, setQuery] = useState('seed exchange')
  const [matches, setMatches] = useState<typeof groups>()
  return <Artifact title="Community evidence board"><div className="fwt-split fwp-ra-report">
    <form className="fwt-form" onSubmit={event => {
      event.preventDefault()
      const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
      setMatches(groups.filter(group => selected.includes(group.name)).map(group => ({
        ...group, topics: group.topics.filter(topic => terms.some(term => topic.toLowerCase().includes(term))),
      })))
    }}>
      <h4>Select discussion collections</h4>{groups.map(group => <label className="fwt-check" key={group.name}>
        <input type="checkbox" checked={selected.includes(group.name)} onChange={event => {
          const next = event.target.checked
          setSelected(items => next ? [...items, group.name] : items.filter(item => item !== group.name))
        }} />{group.name}</label>)}
      <label>Idea keywords<Input value={query} onChange={event => setQuery(event.target.value)} /></label>
      <Button type="submit" className="fwt-primary" disabled={!query.trim() || !selected.length}>Compare discussions</Button>
    </form>
    <section className="fwt-box" aria-label="Discussion matches">{matches ? <>
      <h4>{matches.reduce((sum, item) => sum + item.topics.length, 0)} matching discussions</h4>
      {matches.map(item => <article key={item.name}><strong>{item.name}</strong>{item.topics.length
        ? <ul>{item.topics.map(topic => <li key={topic}>{topic}</li>)}</ul> : <p>No matching local topics.</p>}</article>)}
    </> : <p>Select local collections and compare their themes with your idea.</p>}</section>
  </div></Artifact>
}

export function ReportPdf({ teardown = false }: { teardown?: boolean }) {
  const [site, setSite] = useState(brands[0])
  const [focus, setFocus] = useState('Entry point and accessibility')
  const [result, setResult] = useState<{ title: string; sections: { label: string; value: string }[] }>()
  function prepare(event: FormEvent) {
    event.preventDefault()
    const sections = teardown ? [
      { label: 'Positioning', value: site.claim }, { label: 'Primary action', value: site.offer },
      { label: 'Strength', value: site.strength }, { label: 'Improvement', value: site.gap }, { label: 'Reviewer focus', value: focus.trim() },
    ] : [
      { label: 'Audience', value: site.audience }, { label: 'Brand voice', value: site.tone },
      { label: 'Typography', value: site.font }, { label: 'Color palette', value: site.colors.join(', ') },
    ]
    setResult({ title: site.name + (teardown ? ' landing-page review' : ' brand kit'), sections })
  }
  return <Artifact title={teardown ? 'Landing-page report' : 'Brand kit report'}><div className="fwt-split fwp-ra-report">
    <form className="fwt-form" onSubmit={prepare}><label>Sample site<select value={site.name} onChange={event => setSite(brands.find(item => item.name === event.target.value) ?? brands[0])}>
      {brands.map(item => <option key={item.name}>{item.name}</option>)}</select></label>
      {teardown ? <label>Reviewer focus<Textarea rows={3} value={focus} onChange={event => setFocus(event.target.value)} /></label> : <p>{site.url}</p>}
      <Button type="submit" className="fwt-primary">Build PDF preview</Button>
    </form>
    <section className="fwt-paper" aria-label="Report preview">{result ? <>
      <h4>{result.title}</h4>{result.sections.map(section => <div key={section.label}><strong>{section.label}</strong><p>{section.value}</p></div>)}
      <Button variant="outline" type="button" onClick={() => saveFile('fieldwork-report.pdf', pdf(result.title, result.sections.map(section => section.label + '\n' + section.value).join('\n\n')))}>Download PDF</Button>
    </> : <p>Build the report to inspect its printable pages.</p>}</section>
  </div></Artifact>
}
