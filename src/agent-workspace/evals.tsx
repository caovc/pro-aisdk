import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import { Field, Panel, Segments, Toggle, usePlayback } from './ui'

export function TestRunPanel() {
  const [prompt, setPrompt] = useState('Where are the proof samples?'),
    [instructions, setInstructions] = useState('Cite the shelf and the sample count.'),
    [answer, setAnswer] = useState('The two paper samples are on shelf B2.'),
    [editing, setEditing] = useState(false)
  const trace = usePlayback(3)
  const run = () => {
    const text = /paper|proof|sample/i.test(prompt)
      ? 'The two paper samples are on shelf B2.'
      : 'No matching entry in the edition notebook.'
    setAnswer(text + (/cite/i.test(instructions) ? ' [Delivery record, p. 2]' : ''))
    trace.start()
  }
  return (
    <div className="aw-demo">
      <Panel title="Test run" aside={<span className="aw-pill">Draft 5</span>}>
        <Field label="Test message">
          <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} />
        </Field>
        <Button size="sm" variant="default" className="aw-primary" disabled={!prompt.trim() || trace.playing} onClick={run}>
          Rerun on draft
        </Button>
        <div className="aw-code">
          {['Read edition notebook', 'Find matching passage', 'Write response'].map((name, i) => (
            <div key={name}>
              {trace.index < 0 ? '·' : i <= trace.index ? '✓' : '·'} {name}
            </div>
          ))}
        </div>
        <p role="status">{trace.playing ? 'Running the local draft…' : answer}</p>
        <Button size="sm" variant="outline" onClick={() => setEditing(!editing)}>
          {editing ? 'Close instructions' : 'Edit instructions'}
        </Button>
        {editing && (
          <Field label="Draft instructions">
            <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </Field>
        )}
      </Panel>
    </div>
  )
}
const reviews = [
  ['Can I have a binding sample?', 'Two samples are available at the studio desk.'],
  ['Is the edition ready?', 'The proof is approved. Dispatch is awaiting the cover sheet.'],
  ['Where is the paper order?', 'The delivery record lists shelf B2.'],
]
export function ReviewQueue() {
  const [decisions, setDecisions] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('fieldwork.review.grades.v1') || '[]')
      return Array.isArray(saved) && saved.length <= reviews.length && saved.every(d => ['Pass', 'Fail', 'Skip'].includes(d)) ? saved : []
    } catch { return [] }
  })
  const position = decisions.length
  const end = position >= reviews.length
  useEffect(() => {
    try { localStorage.setItem('fieldwork.review.grades.v1', JSON.stringify(decisions)) } catch { /* Session-only grades. */ }
  }, [decisions])
  const grade = (choice: string) => setDecisions(current => current.length < reviews.length ? [...current, choice] : current)
  return (
    <div
      className="aw-demo"
      tabIndex={0}
      aria-label="Output review, P passes, F fails, S skips"
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
        const decision = ({ p: 'Pass', f: 'Fail', s: 'Skip' } as Record<string, string>)[
          e.key.toLowerCase()
        ]
        if (decision) {
          e.preventDefault()
          grade(decision)
        }
      }}
    >
      <Panel
        title="Output review"
        aside={
          <small>
            {Math.min(position + 1, reviews.length)} of {reviews.length}
          </small>
        }
      >
        {end ? (
          <>
            <h4>Review complete</h4>
            {decisions.map((d, i) => (
              <div className="aw-row" key={i}>
                <span>{reviews[i][0]}</span>
                <strong>{d}</strong>
              </div>
            ))}
            <Button size="sm" variant="outline"
              onClick={() => {
                setDecisions([])
              }}
            >
              Start over
            </Button>
          </>
        ) : (
          <>
            <small>{reviews[position][0]}</small>
            <p>{reviews[position][1]}</p>
            <div className="aw-row">
              <Button size="sm" variant="outline" onClick={() => grade('Skip')}>Skip · S</Button>
              <div className="aw-tools">
                <Button size="sm" variant="outline" onClick={() => grade('Fail')}>Fail · F</Button>
                <Button size="sm" variant="default" className="aw-primary" onClick={() => grade('Pass')}>
                  Pass · P
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
export { QualityDrop } from './quality-trend'
export function JudgeSampling() {
  const [rate, setRate] = useState(10),
    [criteria, setCriteria] = useState(['Accurate', 'Grounded']),
    [model, setModel] = useState('Fast judge'),
    [down, setDown] = useState(true)
  const volume = 2400,
    count = Math.round((volume * rate) / 100) + (down ? 18 : 0),
    cost = count * criteria.length * (model === 'Fast judge' ? 0.0007 : 0.002)
  return (
    <div className="aw-demo">
      <Panel title="Judge sampling">
        <strong>${cost.toFixed(2)} a day</strong>
        <p>
          {count.toLocaleString()} of {volume.toLocaleString()} daily replies inspected
        </p>
        <Segments
          label="Sampling rate"
          values={['1%', '5%', '10%', '25%', '100%']}
          value={rate + '%'}
          onChange={(v) => setRate(parseInt(v, 10))}
        />
        <h4>Score for</h4>
        {['Accurate', 'Grounded', 'Followed guidance', 'Tone'].map((c) => (
          <label className="aw-row" key={c}>
            <span>{c}</span>
            <input
              type="checkbox"
              checked={criteria.includes(c)}
              onChange={() =>
                setCriteria(criteria.includes(c) ? criteria.filter((x) => x !== c) : [...criteria, c])
              }
            />
          </label>
        ))}
        <Field label="Judge model">
          <NativeSelect size="sm" value={model} onChange={(e) => setModel(e.target.value)}>
            <NativeSelectOption>Fast judge</NativeSelectOption>
            <NativeSelectOption>Detailed judge</NativeSelectOption>
          </NativeSelect>
        </Field>
        <div className="aw-row">
          <span>Include negative ratings</span>
          <Toggle label="Always judge negative ratings" on={down} change={() => setDown(!down)} />
        </div>
        <small>Estimate from a fixed sample dataset.</small>
      </Panel>
    </div>
  )
}
