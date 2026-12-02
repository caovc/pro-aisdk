import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useMemo, useState } from 'react'
import { dailyChats,samplingStats,shouldJudge } from './review-sampling'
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
export { ReviewQueue } from './review-queue'
export { QualityDrop } from './quality-trend'
export function JudgeSampling() {
  const [rate, setRate] = useState(10),
    [criteria, setCriteria] = useState(['Accurate', 'Grounded']),
    [model, setModel] = useState('Fast judge'),
    [down, setDown] = useState(true)
  const [chatId,setChatId]=useState('studio-chat-18'),[negative,setNegative]=useState(false)
  const {sampled:count,cost,drop}=useMemo(()=>samplingStats(rate,down,criteria.length,model==='Fast judge'?.0007:.002),[rate,down,criteria.length,model])
  const volume=dailyChats.length
  return (
    <div className="aw-demo aw-sampling">
      <Panel title="Judge sampling">
        <strong className="aw-sampling-cost">${cost.toFixed(2)} <small>a day</small></strong>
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
            <span>{c}</span><small>{criteria.includes(c) ? '' : '+'}${(count*(model==='Fast judge'?.0007:.002)).toFixed(2)}</small>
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
        <p>{drop===null?'Choose a criterion to estimate sensitivity.':'Detectable daily drop · '+drop.toFixed(1)+' percentage points'}</p>
        <details><summary>Sampling method</summary><small>Two independent daily pass rates at a 90% baseline, 95% confidence and 80% power. The estimate uses the hash-selected cohort before forced negative reviews. Prices use the demo judge rates.</small></details>
        <details><summary>Check a chat ID</summary><Field label="Chat ID"><Input value={chatId} maxLength={160} onChange={e=>setChatId(e.target.value)}/></Field>
          <label><input type="checkbox" checked={negative} onChange={e=>setNegative(e.target.checked)}/> This chat received a thumbs down</label>
          <output aria-label="Sampling decision">{!chatId.trim()?'Enter a chat ID.':shouldJudge(chatId,rate,negative,down)?'Selected for judging':'Outside this sample'}</output>
        </details>
      </Panel>
    </div>
  )
}
