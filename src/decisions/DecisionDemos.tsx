import { EvidenceSearch } from './evidence-search'
import { assessClaim, evidenceBook, factSheet, relevantFacts, type Fact } from './evidence'
import { MerchantStatement, VendorQuery } from './finance-demos'
import { NativeSelect } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useId, useState, type ReactNode } from 'react'
import { routeRequest, scorecard, assessReleaseNote, judgeCandidates, verifyOutput, detectLoop, tagEmail, matchEntities, queryTable } from './rules'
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
  ['Access issue', 'The login screen rejected my password after the invite.'],
  ['Ambiguous', 'Can you help with a parcel payment?'],
] as const
const routeDesks = ['Logistics', 'Accounts', 'Access', 'Manual review']

export function ConfidenceRouter() {
  const [request, setRequest] = useState<string>(routeSamples[0][1])
  const [threshold, setThreshold] = useState(60)
  const [submitted, setSubmitted] = useState<Array<{id: number; message: string; desk: string; score: number}>>([])
  const result = routeRequest(request, threshold)

  return <Sheet>
    <Panel title="Request">
      <form onSubmit={(event) => {
        event.preventDefault()
        if (!request.trim()) return
        setSubmitted((items) => [...items, { id: items.length, message: request.trim(), desk: result.desk, score: result.score }])
      }}>
        <label>Incoming request<Textarea value={request} onChange={(event) => setRequest(event.currentTarget.value)} /></label>
        <div className="decision-actions" role="group" aria-label="Example requests">
          {routeSamples.map(([title, sample]) => <Button variant="ghost" key={title} type="button" aria-pressed={request === sample} onClick={() => setRequest(sample)}>{title}</Button>)}
        </div>
        <Scale label="Minimum routing score" value={threshold} set={setThreshold} />
        <Button type="submit" className="decision-primary" disabled={!request.trim()}>Route request</Button>
      </form>
    </Panel>
    <Panel title="Routing decision" tone={result.desk === 'Manual review' ? 'caution' : 'success'}>
      <output><b>{result.desk}</b> · evidence score {result.score}/100</output>
      <ul className="decision-cards">
        {result.ranked.map((rank) => <li key={rank.desk} data-active={rank.desk === result.desk}>
          <strong>{rank.desk}</strong><small>{rank.hits.join(', ') || 'No vocabulary matches'}</small>
        </li>)}
      </ul>
    </Panel>
    <Panel title="Destination inboxes">
      <div className="decision-lanes">
        {routeDesks.map((desk) => {
          const items = submitted.filter((item) => item.desk === desk)
          return <section key={desk} aria-label={desk + ' inbox'}>
            <div><h3>{desk}</h3><span aria-label={items.length + ' messages'}>{items.length}</span></div>
            {items.length ? <ol>
              {items.map((item) => <li key={item.id}><p>{item.message}</p><small>Evidence score {item.score}/100</small></li>)}
            </ol> : <small>{desk === 'Manual review' ? 'Tied or weak signals arrive here.' : 'No requests yet.'}</small>}
          </section>
        })}
      </div>
    </Panel>
  </Sheet>
}

const dimensions = ['Grounding', 'Clarity', 'Coverage']
const noteSamples = [
  ['Release plan', 'Adds an index to the export table so operators can track request latency. Rollout behind a flag after the load test. Rollback restores the previous route.'],
  ['One line', 'Updates export settings.'],
  ['Partial plan', 'Fixes the export endpoint to help operators on the legacy route. No rollout date yet.'],
] as const
export function CompositeScorecard() {
  const [note, setNote] = useState<string>(noteSamples[0][1])
  const [scores, setScores] = useState(() => assessReleaseNote(noteSamples[0][1]))
  const [weights, setWeights] = useState([3, 1, 2])
  const change = (list: number[], index: number, value: number) => list.map((item, position) => position === index ? value : item)
  const value = scorecard(scores.map((score, index) => ({ value: score, weight: weights[index] })))
  const totalWeight = weights.reduce((total, weight) => total + weight, 0)

  return <Sheet>
    <div className="decision-split">
      <Panel title="Release note">
        <form onSubmit={(event) => {
          event.preventDefault()
          setScores(assessReleaseNote(note))
        }}>
          <label>Draft release note<Textarea rows={4} value={note} onChange={(event) => setNote(event.currentTarget.value)} /></label>
          <div className="decision-actions" role="group" aria-label="Example release notes">
            {noteSamples.map(([title, sample]) => <Button variant="ghost" key={title} type="button" aria-pressed={note === sample} onClick={() => setNote(sample)}>{title}</Button>)}
          </div>
          <Button type="submit" className="decision-primary" disabled={!note.trim()}>Assess note</Button>
        </form>
        <details className="decision-details">
          <summary>Adjust criteria</summary>
          <div>
            {dimensions.map((dimension, index) => <fieldset key={dimension}><legend>{dimension}</legend>
              <Scale label={dimension + ' score'} value={scores[index]} set={(next) => setScores(change(scores, index, next))} />
              <Scale label={dimension + ' weight'} value={weights[index]} max={5} set={(next) => setWeights(change(weights, index, next))} />
            </fieldset>)}
          </div>
        </details>
      </Panel>
      <Panel title="Weighted scorecard" tone={value === null || value < 70 ? 'caution' : 'success'}>
        <ul className="decision-meters">
          {dimensions.map((dimension, index) => <li key={dimension}>
            <div><strong>{dimension}</strong><small>{scores[index]} / 100 · {totalWeight ? Math.round(weights[index] * 100 / totalWeight) : 0}% weight</small></div>
            <meter min={0} max={100} value={scores[index]} aria-label={dimension + ' score'} />
          </li>)}
        </ul>
        <output>{value === null ? 'Choose at least one positive weight.' : `${value >= 70 ? 'Pass' : 'Needs review'} · ${value} / 100`}</output>
        <small>Passes at 70. The draft assessment checks vocabulary for technical details, impact, and release safeguards.</small>
      </Panel>
    </div>
  </Sheet>
}

const judgeSamples = [
  { name: 'Paper model', question: 'How do I begin folding the paper model?', terms: 'fold paper corners', drafts: 'Fold the paper corners.\nCut the paper into squares.\nFold corners.' },
  { name: 'Archive scan', question: 'What settings should I use for an archive scan?', terms: 'scan grayscale resolution', drafts: 'Scan in grayscale at a resolution of 600 dpi.\nUse grayscale for the scan.\nSave a copy in the archive.' },
  { name: 'Tie', question: 'What comes in the field kit?', terms: 'paper pencil', drafts: 'Paper and pencil.\nPencil and paper.\nA heavy case.' },
] as const

export function CandidateJudge() {
  const [question, setQuestion] = useState<string>(judgeSamples[0].question)
  const [brief, setBrief] = useState<string>(judgeSamples[0].terms)
  const [drafts, setDrafts] = useState<string>(judgeSamples[0].drafts)
  const ranked = judgeCandidates(brief, drafts.split('\n'))

  return <Sheet>
    <Panel title="Evaluation inputs">
      <label>User question<Input value={question} onChange={(event) => setQuestion(event.currentTarget.value)} /></label>
      <div className="decision-actions" role="group" aria-label="Example questions">
        {judgeSamples.map((sample) => <Button variant="ghost" key={sample.name} type="button" aria-pressed={question === sample.question} onClick={() => {
          setQuestion(sample.question)
          setBrief(sample.terms)
          setDrafts(sample.drafts)
        }}>{sample.name}</Button>)}
      </div>
      <details className="decision-details">
        <summary>Edit rubric and candidate responses</summary>
        <div>
          <label>Required terms<Input value={brief} onChange={(event) => setBrief(event.currentTarget.value)} /></label>
          <label>Candidate responses · one per line<Textarea rows={3} value={drafts} onChange={(event) => setDrafts(event.currentTarget.value)} /></label>
        </div>
      </details>
    </Panel>
    <Panel title="Ranked answers">
      {question.trim() ? <p className="decision-context">{question}</p> : null}
      {ranked.length ? <ol className="decision-cards" aria-label="Candidate rankings">
        {ranked.map((candidate, index) => <li key={candidate.index} data-active={index === 0}>
          <span className="decision-label">{index === 0 ? 'Winner' : `Rank ${index + 1}`} · {candidate.score}/100</span>
          <strong>{candidate.text}</strong>
          <small>Draft {candidate.index + 1} · {candidate.matched} of {candidate.total} required terms</small>
        </li>)}
      </ol> : <p>Add a candidate response to evaluate it.</p>}
      <small>The local judge weighs coverage more heavily than brevity. Equal scores retain input order.</small>
    </Panel>
  </Sheet>
}

const verifierSamples = [
  { name: 'Opening hours', question: 'When does the studio open?', answer: 'The studio opens at noon.', source: 'R1' },
  { name: 'Booking cutoff', question: 'When do reservations close?', answer: 'Reservations close at 4:30 PM.', source: 'R2' },
] as const

function answerJSON(answer: string, confidence: number, source: string) {
  return JSON.stringify({ answer, confidence, sources: [source] }, null, 2)
}

export function OutputVerifier() {
  const [question, setQuestion] = useState<string>(verifierSamples[0].question)
  const [json, setJson] = useState(answerJSON(verifierSamples[0].answer, 0.97, 'R1'))
  const [allowed, setAllowed] = useState('R1, R2')
  const [retried, setRetried] = useState(false)
  const [sourceText,setSourceText] = useState(factSheet)
  let facts: Fact[] = [], sourceError = ''
  try { facts = evidenceBook(sourceText) } catch(error) { sourceError = error instanceof Error ? error.message : 'Invalid reference library.' }
  const catalog = allowed.split(',').map((source) => source.trim()).filter(Boolean)
  const issues = verifyOutput(json, catalog)
  const checked = issues.length ? undefined : JSON.parse(json) as { answer: string; confidence: number; sources: string[] }
  const sample = relevantFacts(question,facts.filter(f => catalog.includes(f.id))).find(item => item.coverage >= .75)?.fact
  const supported = checked && assessClaim(question,checked.answer,checked.sources,facts)
  const confidence = checked?.confidence
  const display = !!supported && confidence !== undefined && confidence >= 0.9
  const canRetry = !!sample && !display && !retried
  const selectSample = (preset: typeof verifierSamples[number], valid: boolean) => {
    setQuestion(preset.question)
    setJson(answerJSON(preset.answer, valid ? 0.96 : 0.9, valid ? preset.source : 'R3'))
    setRetried(false)
  }

  return <Sheet>
    <Panel title="Response to check">
      <label>User question<Input value={question} onChange={(event) => { setQuestion(event.currentTarget.value); setRetried(false) }} /></label>
      <div className="decision-actions" role="group" aria-label="Example responses">
        <Button variant="outline" type="button" onClick={() => selectSample(verifierSamples[0], false)}>Missing source</Button>
        <Button variant="outline" type="button" onClick={() => selectSample(verifierSamples[1], true)}>Booking cutoff</Button>
        <Button variant="outline" type="button" onClick={() => { setJson(answerJSON(verifierSamples[0].answer, 0.62, 'R1')); setQuestion(verifierSamples[0].question); setRetried(false) }}>Low confidence</Button>
      </div>
      <details className="decision-details">
        <summary>Edit response JSON and source IDs</summary>
        <div>
          <label>Available source IDs<Input value={allowed} onChange={(event) => { setAllowed(event.currentTarget.value); setRetried(false) }} /></label>
          <label>Reference library CSV<Textarea aria-label="Reference library CSV" rows={4} value={sourceText} onChange={event => {setSourceText(event.target.value);setRetried(false)}}/></label>
          {sourceError && <p role="alert">{sourceError}</p>}
          <label>Assistant response JSON<Textarea className="decision-json" rows={6} value={json} onChange={(event) => { setJson(event.currentTarget.value); setRetried(false) }} /></label>
        </div>
      </details>
    </Panel>
    <Panel title="Verification" tone={display ? 'success' : 'caution'}>
      <output>{display ? 'Ready to show' : issues.length ? 'Response needs repair' : 'Response withheld'}{retried ? ' · revised draft' : ''}</output>
      {display && checked ? <p className="decision-context">{checked.answer} <small>{checked.sources.join(', ')}</small></p> : null}
      {confidence !== undefined ? <div className="decision-meter">
        <div><strong>Declared confidence</strong><small>{Math.round(confidence * 100)}% · need 90%</small></div>
        <meter min={0} max={1} low={0.9} high={1} optimum={1} value={confidence} aria-label="Declared confidence" />
      </div> : null}
      {checked && !supported && <p role="status">The cited text does not support this answer to the question.</p>}
      {supported && display && <details className="decision-details"><summary>Check supporting passage</summary><blockquote>{supported.answer}<cite>{supported.id} · {supported.question}</cite></blockquote></details>}
      {issues.length ? <ul className="decision-issues">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : null}
      {canRetry && sample ? <Button variant="outline" type="button" className="decision-primary" onClick={() => {
        setJson(answerJSON(sample.answer, 0.96, sample.id))
        setRetried(true)
      }}>Try source-backed draft</Button> : null}
      <small>A displayed answer must pass the confidence gate and match a relevant passage from its cited sources.</small>
    </Panel>
  </Sheet>
}

const traceSamples = [
  { name: 'Working trace', task: 'Find afternoon access hours', calls: ['catalog.search hours', 'document.read visitor-hours', 'record.answer Afternoon access runs from 1 to 5.'] },
  { name: 'Repeating lookup', task: 'Find directions to the records desk', calls: ['catalog.search directions', 'document.read directions', 'catalog.search directions', 'document.read directions'] },
  { name: 'Exhausted budget', task: 'Find the off-site archive schedule', calls: ['catalog.search archive', 'document.read desk-hours', 'document.read volunteer-guide', 'document.read loan-rules', 'document.read visitor-hours', 'record.answer Call the archive manager for its schedule.'] },
] as const

function TraceEditor() {
  const [sample, setSample] = useState(0)
  const [log, setLog] = useState('catalog.search hours\ndocument.read visitor-hours')
  const [next, setNext] = useState('catalog.search hours')
  const [budget, setBudget] = useState(6)
  const calls = log.split('\n').map((call) => call.trim()).filter(Boolean)
  const result = detectLoop(calls, budget)
  const completed = calls.at(-1)?.match(/^record\.answer (.+)$/)?.[1]
  const stopped = !!completed || result.action === 'Pause'
  const selectTrace = (index: number) => {
    setSample(index)
    setLog('')
    setNext(traceSamples[index].calls[0])
  }
  const runTrace = () => {
    const trace: string[] = []
    const fixture = traceSamples[sample].calls
    for (const call of fixture) {
      trace.push(call)
      if (call.startsWith('record.answer ') || detectLoop(trace, budget).action === 'Pause') break
    }
    setLog(trace.join('\n'))
    setNext(fixture[trace.length] ?? fixture[0])
  }

  return <>
    <Panel title="Run trace">
      <p className="decision-context">{traceSamples[sample].task}</p>
      <div className="decision-actions" role="group" aria-label="Trace examples">
        {traceSamples.map((item, index) => <Button variant="ghost" key={item.name} type="button" aria-pressed={sample === index} onClick={() => selectTrace(index)}>{item.name}</Button>)}
      </div>
      <Scale label="Step budget" min={1} max={20} value={budget} set={setBudget} />
      <div className="decision-actions">
        <Button variant="outline" type="button" className="decision-primary" onClick={runTrace}>Run example trace</Button>
        <Button variant="outline" type="button" disabled={!log} onClick={() => selectTrace(sample)}>Clear trace</Button>
      </div>
      <details className="decision-details">
        <summary>Edit or append tool calls</summary>
        <div>
          <label>Tool call trace · one invocation per line<Textarea rows={3} value={log} onChange={(event) => setLog(event.currentTarget.value)} /></label>
          <form onSubmit={(event) => {
            event.preventDefault()
            if (!stopped && next.trim()) setLog((previous) => [previous.trim(), next.trim()].filter(Boolean).join('\n'))
          }}>
            <label>Next tool and arguments<Input value={next} onChange={(event) => setNext(event.currentTarget.value)} /></label>
            <Button type="submit" disabled={stopped || !next.trim()}>Append call</Button>
          </form>
        </div>
      </details>
    </Panel>
    <Panel title="Run decision" tone={!completed && result.action === 'Pause' ? 'caution' : 'success'}>
      <output>{completed ? 'Stopped · task complete' : <><b>{result.action}</b> · {result.reason}</>}</output>
      {completed ? <p className="decision-context">{completed}</p> : null}
      <div className="decision-meter">
        <div><strong>Steps used</strong><small>{calls.length} / {budget}</small></div>
        <progress value={Math.min(budget, calls.length)} max={budget} aria-label="Consumed step budget" />
      </div>
      {result.cycle.length ? <p>Repeated sequence · {result.cycle.join(' → ')}</p> : null}
      {calls.length ? <ol className="decision-trace" aria-label="Executed calls">{calls.map((call, index) => <li key={index}>{call}</li>)}</ol> : null}
    </Panel>
  </>
}

const inbox = [
  { sender: 'Mira Park', time: '09:40', subject: 'Invoice correction', body: 'Please review the duplicate charge today.' },
  { sender: 'Sana Brown', time: '09:12', subject: 'Change workshop appointment', body: 'Could we reschedule the meeting for next week?' },
  { sender: 'Ira Singh', time: '08:51', subject: 'Print queue error', body: 'The latest job failed and the queue is stuck.' },
  { sender: 'Nico Diaz', time: 'Yesterday', subject: 'Receipt for the bindery', body: 'The payment landed this morning.' },
  { sender: 'Dock Studio', time: 'Yesterday', subject: 'Fall reading list', body: 'Here are the essays from our last open studio.' },
]
const tagFilters = ['Billing', 'Scheduling', 'Support', 'Urgent', 'Unclassified']

export function EmailTags() {
  const [messages, setMessages] = useState(inbox)
  const [selected, setSelected] = useState(0)
  const [tagged, setTagged] = useState(false)
  const [filter, setFilter] = useState('All')
  const current = messages[selected]
  const tags = tagEmail(current.subject, current.body)
  const taggedMessages = messages.map((message, index) => ({...message, index, tags: tagged ? tagEmail(message.subject, message.body) : []}))
  const matches = taggedMessages.filter((message) => {
    if (filter === 'All') return true
    if (filter === 'Unclassified') return !message.tags.length
    return message.tags.some((tag) => tag.tag === filter)
  })
  const setMessage = (field: 'subject' | 'body', value: string) => {
    setMessages((items) => items.map((item, index) => index === selected ? { ...item, [field]: value } : item))
  }

  return <Sheet>
    <div className="decision-split">
      <Panel title="Sample inbox">
        <div className="decision-actions" role="group" aria-label="Inbox tag filters">
          {['All', ...tagFilters].map((tag) => <Button variant="ghost" key={tag} type="button" disabled={!tagged && tag !== 'All'} aria-pressed={filter === tag} onClick={() => setFilter(tag)}>{tag}</Button>)}
        </div>
        <Button variant="outline" type="button" className="decision-primary" disabled={tagged} onClick={() => setTagged(true)}>Tag inbox</Button>
        {tagged ? <small role="status">{matches.length} of {messages.length} messages</small> : null}
        <div className="decision-inbox">
          {matches.map((message) => <Button variant="ghost" type="button" className="decision-mail" key={message.index} aria-pressed={selected === message.index} onClick={() => setSelected(message.index)}>
            <span aria-hidden className="decision-avatar">{message.sender.split(' ').map((part) => part[0]).join('')}</span>
            <span className="decision-mail-content">
              <span className="decision-mail-meta"><b>{message.sender}</b><small>{message.time}</small></span>
              <strong>{message.subject || '(No subject)'}</strong><small>{message.body}</small>
              {tagged ? <span className="decision-chips">{message.tags.length ? message.tags.map((tag) => <span key={tag.tag}>{tag.tag}</span>) : <span>Unclassified</span>}</span> : null}
            </span>
          </Button>)}
          {!matches.length ? <p className="decision-empty">No messages carry this tag.</p> : null}
        </div>
      </Panel>
      <Panel title="Message and tags">
        <p className="decision-context">From {current.sender} <small>{current.time}</small></p>
        <label>Subject<Input value={current.subject} onChange={(event) => setMessage('subject', event.currentTarget.value)} /></label>
        <label>Email body<Textarea rows={3} value={current.body} onChange={(event) => setMessage('body', event.currentTarget.value)} /></label>
        <output>{tags.length ? tags.map((item) => item.tag).join(' · ') : 'Unclassified'}</output>
        <ul className="decision-rows">{tags.map((item) => <li key={item.tag}><b>{item.tag}</b><small>Matched {item.evidence.join(', ')} · weight {item.weight}</small></li>)}</ul>
      </Panel>
    </div>
  </Sheet>
}

function OrganizationMatching() {
  const [records, setRecords] = useState('East Café\nCafe East\nEastern Cafe\nWest Bindery')
  const [directory, setDirectory] = useState('East Cafe\nWest Bindery\nRiverside Press')
  const [threshold, setThreshold] = useState(65)
  const [sourceOnly, setSourceOnly] = useState(false)
  const [pairs, setPairs] = useState<ReturnType<typeof matchEntities>>([])
  const [reviewed, setReviewed] = useState<Record<string, 'Linked' | 'Skipped'>>({})
  const [compared, setCompared] = useState(false)
  const rows = [...new Set(records.split('\n').map((row) => row.trim()).filter(Boolean))]
  const reference = [...new Set(directory.split('\n').map((row) => row.trim()).filter(Boolean))]
  const matches = Object.values(reviewed).filter((status) => status === 'Linked').length
  const reset = () => {
    setPairs([])
    setReviewed({})
    setCompared(false)
  }
  const compare = () => {
    setPairs(matchEntities(rows, threshold, sourceOnly ? undefined : reference))
    setReviewed({})
    setCompared(true)
  }

  return <>
    <div className="decision-split">
      <Panel title="Source records">
        <ol className="decision-rows decision-records">{rows.map((row) => <li key={row}>{row}</li>)}</ol>
        <details className="decision-details">
          <summary>Edit source records</summary>
          <div><label>Organization names · one per line<Textarea rows={5} value={records} onChange={(event) => { setRecords(event.currentTarget.value); reset() }} /></label></div>
        </details>
        <Scale label="Minimum similarity" min={1} value={threshold} set={(value) => { setThreshold(value); reset() }} />
        <div className="decision-actions">
          <Button variant="ghost" type="button" aria-pressed={sourceOnly} onClick={() => { setSourceOnly((value) => !value); reset() }}>Compare source duplicates</Button>
          <Button variant="outline" type="button" className="decision-primary" disabled={sourceOnly ? rows.length < 2 : !rows.length || !reference.length} onClick={compare}>Find matches</Button>
        </div>
      </Panel>
      <Panel title="Organization directory">
        <ul className="decision-rows decision-records">{reference.map((row) => <li key={row}>{row}</li>)}</ul>
        <details className="decision-details">
          <summary>Edit organization directory</summary>
          <div><label>Directory names · one per line<Textarea rows={4} value={directory} onChange={(event) => { setDirectory(event.currentTarget.value); reset() }} /></label></div>
        </details>
        <small>Compare incoming spellings with the directory before linking a record.</small>
      </Panel>
    </div>
    <Panel title="Matching candidates">
      {compared ? <output>{pairs.length} candidate {pairs.length === 1 ? 'pair' : 'pairs'} · {matches} linked</output> : <p className="decision-empty">Run the comparison to review proposed links.</p>}
      {pairs.length ? <ul className="decision-rows decision-pairs">{pairs.map((pair) => {
        const key = JSON.stringify([pair.left, pair.right])
        const state = reviewed[key]
        const existingLink = pairs.some((candidate) => candidate.left === pair.left && reviewed[JSON.stringify([candidate.left, candidate.right])] === 'Linked')
        return <li key={key}>
          <div><strong>{pair.left} ↔ {pair.right}</strong><small className="decision-label">{pair.similarity}% similarity{state ? ` · ${state}` : ''}</small></div>
          <div className="decision-actions">
            {state ? <Button variant="outline" type="button" onClick={() => setReviewed(({ [key]: _, ...remaining }) => remaining)}>Undo</Button> : <>
              <Button variant="outline" type="button" disabled={existingLink} onClick={() => setReviewed((items) => ({...items, [key]: 'Linked'}))}>Link</Button>
              <Button variant="outline" type="button" onClick={() => setReviewed((items) => ({...items, [key]: 'Skipped'}))}>Skip</Button>
            </>}
          </div>
        </li>
      })}</ul> : null}
      {compared && !pairs.length ? <p className="decision-empty">No records reach this similarity threshold.</p> : null}
      <small>Scores measure overlap between normalized character trigrams.</small>
    </Panel>
  </>
}

function StockQuery() {
  const [site, setSite] = useState('All')
  const [minimum, setMinimum] = useState(0)
  const [phrase, setPhrase] = useState('')
  const [showOtherRows, setShowOtherRows] = useState(false)
  const [order, setOrder] = useState<'quantity' | 'value'>('value')
  const result = queryTable(site, minimum, order, phrase)
  const shown = showOtherRows ? queryTable('All', 0, order).rows : result.rows
  const matched = new Set(result.rows.map((row) => row.item))
  const id = useId()

  return <>
    <Panel title="Stock query">
      <label>Item or site phrase<Input value={phrase} onChange={(event) => setPhrase(event.currentTarget.value)} placeholder="Try paper or north" /></label>
      <div className="decision-actions" role="group" aria-label="Example phrases">
        {['Paper', 'South', 'West notebook'].map((sample) => <Button variant="ghost" key={sample} type="button" aria-pressed={phrase === sample} onClick={() => setPhrase(sample)}>{sample}</Button>)}
      </div>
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
      <div className="decision-actions">
        <Button variant="ghost" type="button" aria-pressed={showOtherRows} onClick={() => setShowOtherRows((show) => !show)}>Show nonmatches</Button>
        <Button variant="outline" type="button" disabled={!phrase && site === 'All' && minimum === 0 && order === 'value' && !showOtherRows} onClick={() => { setPhrase(''); setSite('All'); setMinimum(0); setOrder('value'); setShowOtherRows(false) }}>Reset query</Button>
      </div>
    </Panel>
    <Panel title="Inventory results">
      <output>{result.rows.length} {result.rows.length === 1 ? 'row' : 'rows'} · total stock value ${result.total}</output>
      <div className="decision-scroll" tabIndex={0} role="region" aria-label="Stock rows">
        <table><thead><tr>{['Item', 'Site', 'Units', 'Value'].map((item) => <th scope="col" key={item}>{item}</th>)}</tr></thead>
          <tbody>{shown.map((row) => <tr key={row.item} data-matches={matched.has(row.item)}><td>{row.item}{!matched.has(row.item) ? <small className="decision-nonmatch">Outside filter</small> : null}</td><td>{row.site}</td><td>{row.quantity}</td><td>${row.value}</td></tr>)}</tbody>
        </table>
      </div>
      {result.rows.length ? null : <p className="decision-empty">No stock matches these filters.</p>}
    </Panel>
  </>
}

export function EntityResolution() {
  const [dataset,setDataset] = useState('statement')
  return <Sheet><header className="decision-ledger-head"><div><h3>Merchant reconciliation</h3><p>Trace each line on a card statement back to a merchant.</p></div>
    <NativeSelect aria-label="Matching dataset" value={dataset} onChange={event => setDataset(event.target.value)}>
      <option value="statement">Card statement</option><option value="names">Organization names</option>
    </NativeSelect></header>
    <div hidden={dataset !== 'statement'} className="decision-dataset"><MerchantStatement/></div>
    <div hidden={dataset !== 'names'} className="decision-dataset"><OrganizationMatching/></div>
  </Sheet>
}

export function TableQuery() {
  const [dataset,setDataset] = useState('vendor')
  return <Sheet><header className="decision-ledger-head"><div><h3>Vendor register</h3><p>Find matching records or bring them to the top.</p></div>
    <NativeSelect aria-label="Query dataset" value={dataset} onChange={event => setDataset(event.target.value)}>
      <option value="vendor">Vendor records</option><option value="stock">Stock inventory</option>
    </NativeSelect></header>
    <div hidden={dataset !== 'vendor'} className="decision-dataset"><VendorQuery/></div>
    <div hidden={dataset !== 'stock'} className="decision-dataset"><StockQuery/></div>
  </Sheet>
}

export function LoopBreaker() {
  const [mode,setMode] = useState('evidence')
  return <Sheet><header className="decision-ledger-head"><div><h3>Evidence loop</h3><p>Check after every lookup whether the available notes answer the task.</p></div>
    <NativeSelect aria-label="Run mode" value={mode} onChange={e => setMode(e.target.value)}>
      <option value="evidence">Evidence search</option><option value="trace">Tool trace</option>
    </NativeSelect></header>
    <div hidden={mode !== 'evidence'} className="decision-dataset"><EvidenceSearch/></div>
    <div hidden={mode !== 'trace'} className="decision-dataset"><TraceEditor/></div>
  </Sheet>
}
