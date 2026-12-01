import { useId, useState, type ReactNode } from 'react'
import { routeRequest, scorecard, judgeCandidates, verifyOutput, detectLoop, tagEmail, matchEntities, queryTable } from './rules'
import './decision.css'

function Sheet({ children }: { children: ReactNode }) {
  return <div className="decision-sheet">{children}</div>
}

function Panel({ title, children, tone }: { title: string; children: ReactNode; tone?: 'caution' | 'success' }) {
  return <section className="decision-panel" data-tone={tone} aria-label={title}>
    <h2>{title}</h2>{children}
  </section>
}

function Scale({ label, value, set, min = 0, max = 100 }: {
  label: string; value: number; set: (value: number) => void; min?: number; max?: number
}) {
  return <label>{label} · {value}<input aria-label={label} type="range" min={min} max={max} value={value} onChange={(event) => set(event.currentTarget.valueAsNumber)} /></label>
}

const routeSamples = [
  ['Parcel update', 'Please check the parcel tracking and delivery date.'],
  ['Billing question', 'The invoice has a duplicate charge. Please check the payment.'],
  ['Ambiguous', 'Can you help with a parcel payment?'],
] as const

export function ConfidenceRouter() {
  const [request, setRequest] = useState<string>(routeSamples[0][1])
  const [threshold, setThreshold] = useState(60)
  const result = routeRequest(request, threshold)

  return <Sheet>
    <Panel title="Request">
      <label>Incoming request<textarea value={request} onChange={(event) => setRequest(event.currentTarget.value)} /></label>
      <div className="decision-actions" role="group" aria-label="Example requests">
        {routeSamples.map(([title, sample]) => <button key={title} type="button" aria-pressed={request === sample} onClick={() => setRequest(sample)}>{title}</button>)}
      </div>
      <Scale label="Minimum routing score" value={threshold} set={setThreshold} />
    </Panel>
    <Panel title="Routing decision" tone={result.desk === 'Manual review' ? 'caution' : 'success'}>
      <output><b>{result.desk}</b> · evidence score {result.score}/100</output>
      <ul className="decision-cards">
        {result.ranked.map((rank) => <li key={rank.desk} data-active={rank.desk === result.desk}>
          <strong>{rank.desk}</strong><small>{rank.hits.join(', ') || 'No vocabulary matches'}</small>
        </li>)}
      </ul>
    </Panel>
  </Sheet>
}

const dimensions = ['Grounding', 'Clarity', 'Coverage']
export function CompositeScorecard() {
  const [scores, setScores] = useState([76, 88, 64])
  const [weights, setWeights] = useState([3, 1, 2])
  const change = (list: number[], index: number, value: number) => list.map((item, position) => position === index ? value : item)
  const value = scorecard(scores.map((score, index) => ({ value: score, weight: weights[index] })))
  const totalWeight = weights.reduce((total, weight) => total + weight, 0)

  return <Sheet>
    <div className="decision-split">
      <Panel title="Adjust criteria">
        {dimensions.map((dimension, index) => <fieldset key={dimension}><legend>{dimension}</legend>
          <Scale label={dimension + ' score'} value={scores[index]} set={(next) => setScores(change(scores, index, next))} />
          <Scale label={dimension + ' weight'} value={weights[index]} max={5} set={(next) => setWeights(change(weights, index, next))} />
        </fieldset>)}
      </Panel>
      <Panel title="Weighted scorecard">
        <output>{value === null ? 'Choose at least one positive weight.' : 'Weighted assessment · ' + value + ' / 100'}</output>
        <ul className="decision-meters">
          {dimensions.map((dimension, index) => <li key={dimension}>
            <div><strong>{dimension}</strong><small>{scores[index]} / 100 · {totalWeight ? Math.round(weights[index] * 100 / totalWeight) : 0}% weight</small></div>
            <meter min={0} max={100} value={scores[index]} aria-label={dimension + ' score'} />
          </li>)}
        </ul>
      </Panel>
    </div>
  </Sheet>
}

export function CandidateJudge() {
  const [brief, setBrief] = useState('fold paper corners')
  const [drafts, setDrafts] = useState('Fold the paper corners.\nCut the paper into squares.\nFold corners.')
  const ranked = judgeCandidates(brief, drafts.split('\n'))

  return <Sheet>
    <Panel title="Evaluation inputs">
      <label>Required terms<input value={brief} onChange={(event) => setBrief(event.currentTarget.value)} /></label>
      <label>Candidate responses · one per line<textarea rows={3} value={drafts} onChange={(event) => setDrafts(event.currentTarget.value)} /></label>
    </Panel>
    <Panel title="Ranked answers">
      {ranked.length ? <ol className="decision-cards">
        {ranked.map((candidate, index) => <li key={candidate.index} data-active={index === 0}>
          <span className="decision-label">Rank {index + 1} · {candidate.score}/100</span>
          <strong>{candidate.text}</strong>
          <small>{candidate.matched} of {candidate.total} required terms</small>
        </li>)}
      </ol> : <p>Add a candidate response to evaluate it.</p>}
      <small>The local judge weighs coverage more heavily than brevity. Equal scores retain input order.</small>
    </Panel>
  </Sheet>
}

export function OutputVerifier() {
  const [json, setJson] = useState('{\n  "answer": "The studio opens at noon.",\n  "confidence": 0.9,\n  "sources": ["R3"]\n}')
  const [allowed, setAllowed] = useState('R1, R2')
  const issues = verifyOutput(json, allowed.split(',').map((source) => source.trim()).filter(Boolean))

  return <Sheet>
    <Panel title="Response to check">
      <label>Available source IDs<input value={allowed} onChange={(event) => setAllowed(event.currentTarget.value)} /></label>
      <label>Assistant response JSON<textarea className="decision-json" rows={6} value={json} onChange={(event) => setJson(event.currentTarget.value)} /></label>
    </Panel>
    <Panel title="Verification" tone={issues.length ? 'caution' : 'success'}>
      <output>{issues.length ? 'Response needs repair' : 'Schema and references passed'}</output>
      {issues.length ? <ul className="decision-issues">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : null}
    </Panel>
  </Sheet>
}

export function LoopBreaker() {
  const [log, setLog] = useState('search atlas\nread atlas')
  const [next, setNext] = useState('search atlas')
  const [budget, setBudget] = useState(6)
  const calls = log.split('\n')
  const result = detectLoop(calls, budget)

  return <Sheet>
    <Panel title="Run trace">
      <label>Tool call trace · one invocation per line<textarea rows={3} value={log} onChange={(event) => setLog(event.currentTarget.value)} /></label>
      <Scale label="Step budget" min={1} max={20} value={budget} set={setBudget} />
      <form onSubmit={(event) => {
        event.preventDefault()
        if (result.action === 'Continue' && next.trim()) setLog((previous) => [previous.trim(), next.trim()].filter(Boolean).join('\n'))
      }}>
        <label>Next tool and arguments<input value={next} onChange={(event) => setNext(event.currentTarget.value)} /></label>
        <button disabled={result.action === 'Pause' || !next.trim()}>Append call</button>
      </form>
    </Panel>
    <Panel title="Run decision" tone={result.action === 'Pause' ? 'caution' : 'success'}>
      <output><b>{result.action}</b> · {result.reason}</output>
      <progress value={Math.min(budget, calls.filter((call) => call.trim()).length)} max={budget} aria-label="Consumed step budget" />
      {result.cycle.length ? <p>Repeated sequence · {result.cycle.join(' → ')}</p> : null}
    </Panel>
  </Sheet>
}

const inbox = [
  { subject: 'Invoice correction', body: 'Please review the duplicate charge today.' },
  { subject: 'Change workshop appointment', body: 'Could we reschedule the meeting for next week?' },
  { subject: 'Print queue error', body: 'The latest job failed and the queue is stuck.' },
] as const

export function EmailTags() {
  const [subject, setSubject] = useState<string>(inbox[0].subject)
  const [body, setBody] = useState<string>(inbox[0].body)
  const tags = tagEmail(subject, body)

  return <Sheet>
    <div className="decision-split">
      <Panel title="Sample inbox">
        <div className="decision-inbox">
          {inbox.map((message) => <button type="button" key={message.subject} aria-pressed={subject === message.subject && body === message.body} onClick={() => {
            setSubject(message.subject)
            setBody(message.body)
          }}><strong>{message.subject}</strong><small>{message.body}</small></button>)}
        </div>
      </Panel>
      <Panel title="Message and tags">
        <label>Subject<input value={subject} onChange={(event) => setSubject(event.currentTarget.value)} /></label>
        <label>Email body<textarea rows={3} value={body} onChange={(event) => setBody(event.currentTarget.value)} /></label>
        <output>{tags.length ? tags.map((item) => item.tag).join(' · ') : 'Unclassified'}</output>
        <ul className="decision-rows">{tags.map((item) => <li key={item.tag}><b>{item.tag}</b><small>Matched {item.evidence.join(', ')} · weight {item.weight}</small></li>)}</ul>
      </Panel>
    </div>
  </Sheet>
}

export function EntityResolution() {
  const [records, setRecords] = useState('East Café\nCafe East\nEastern Cafe\nWest Bindery')
  const [threshold, setThreshold] = useState(65)
  const pairs = matchEntities(records.split('\n'), threshold)

  return <Sheet>
    <div className="decision-split">
      <Panel title="Source records">
        <label>Organization names · one per line<textarea rows={5} value={records} onChange={(event) => setRecords(event.currentTarget.value)} /></label>
        <Scale label="Minimum similarity" min={1} value={threshold} set={setThreshold} />
      </Panel>
      <Panel title="Matching candidates">
        <output>{pairs.length} candidate {pairs.length === 1 ? 'pair' : 'pairs'} for review</output>
        <ul className="decision-rows">{pairs.map((pair, index) => <li key={index}>
          <strong>{pair.left} ↔ {pair.right}</strong><span className="decision-label">{pair.similarity}%</span>
        </li>)}</ul>
        <small>Scores measure overlap between normalized character trigrams.</small>
      </Panel>
    </div>
  </Sheet>
}

export function TableQuery() {
  const [site, setSite] = useState('All')
  const [minimum, setMinimum] = useState(0)
  const [order, setOrder] = useState<'quantity' | 'value'>('value')
  const result = queryTable(site, minimum, order)
  const id = useId()

  return <Sheet>
    <Panel title="Stock query">
      <div className="decision-split">
        <div className="decision-field"><label htmlFor={`${id}-site`}>Site</label>
          <select id={`${id}-site`} value={site} onChange={(event) => setSite(event.currentTarget.value)}>
            {['All', 'North', 'South', 'West'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div className="decision-field"><label htmlFor={`${id}-sort`}>Sort by</label>
          <select id={`${id}-sort`} value={order} onChange={(event) => setOrder(event.currentTarget.value as typeof order)}>
            <option value="value">Stock value</option><option value="quantity">Unit count</option>
          </select>
        </div>
      </div>
      <Scale label="Minimum units" max={40} value={minimum} set={setMinimum} />
    </Panel>
    <Panel title="Inventory results">
      <output>{result.rows.length} rows · total stock value ${result.total}</output>
      <div className="decision-scroll" tabIndex={0} role="region" aria-label="Stock rows">
        <table><thead><tr>{['Item', 'Site', 'Units', 'Value'].map((item) => <th scope="col" key={item}>{item}</th>)}</tr></thead>
          <tbody>{result.rows.map((row) => <tr key={row.item}><td>{row.item}</td><td>{row.site}</td><td>{row.quantity}</td><td>${row.value}</td></tr>)}</tbody>
        </table>
      </div>
      {result.rows.length ? null : <p>No stock matches these filters.</p>}
    </Panel>
  </Sheet>
}
