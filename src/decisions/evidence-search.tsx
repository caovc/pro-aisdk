import { useState } from 'react'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Textarea } from '../ui/textarea'
import { evidenceBook, factSheet, searchEvidence, type Fact } from './evidence'

const tasks = [
  {label:'Opening time',task:'When does the studio open?'},
  {label:'Two questions',task:'When does the studio open? Who signs the equipment handoff?'},
  {label:'Missing evidence',task:'Who repairs the elevator?'},
]
function parseBook(raw:string) {
  try { return {facts:evidenceBook(raw),error:''} }
  catch (error) { return {facts:[] as Fact[],error:error instanceof Error ? error.message : 'Invalid reference library.'} }
}
export function EvidenceSearch() {
  const [task,setTask] = useState(tasks[0].task)
  const [raw,setRaw] = useState(factSheet)
  const [budget,setBudget] = useState(3)
  const [threshold,setThreshold] = useState(90)
  const [run,setRun] = useState<ReturnType<typeof searchEvidence> | null>(() => searchEvidence(tasks[0].task,evidenceBook(factSheet),3,90))
  const {facts,error} = parseBook(raw)
  return <>
    <Card className="decision-query-console" role="region" aria-label="Evidence task">
      <label>Task to investigate<Textarea aria-label="Task to investigate" rows={2} maxLength={1200} value={task} onChange={e => {setTask(e.target.value);setRun(null)}}/></label>
      <div className="decision-actions">{tasks.map(t => <Button variant="ghost" key={t.label} onClick={() => {setTask(t.task);setRun(null)}}>{t.label}</Button>)}
        <Button className="decision-primary" disabled={!task.trim() || !!error} onClick={() => setRun(searchEvidence(task,facts,budget,threshold))}>Search notes</Button></div>
      <details className="decision-details"><summary>Evidence and limits</summary><div>
        <label>Lookup limit · {budget}<input aria-label="Lookup limit" type="range" min={1} max={10} value={budget} onChange={e => {setBudget(e.target.valueAsNumber);setRun(null)}}/></label>
        <label>Required coverage · {threshold}%<input aria-label="Required coverage" type="range" min={50} max={100} value={threshold} onChange={e => {setThreshold(e.target.valueAsNumber);setRun(null)}}/></label>
        <label>Lookup facts CSV<Textarea aria-label="Lookup facts CSV" rows={4} value={raw} onChange={e => {setRaw(e.target.value);setRun(null)}}/></label>
        {error && <p role="alert">{error}</p>}
      </div></details>
    </Card>
    <Card className="decision-ledger-panel" role="region" aria-label="Evidence decision">
      <h3>Decision</h3>
      {run ? <>
        <p aria-live="polite"><strong>{run.reason}</strong> · {run.answers.length} of {run.total} questions answered</p>
        <div className="decision-meter"><div><strong>Evidence coverage</strong><small>{run.score}% · need {threshold}%</small></div>
          <meter min={0} max={100} value={run.score} aria-label="Evidence coverage"/></div>
        {run.answers.map(({question,fact}) => <blockquote key={question}>{fact.answer}<cite>{fact.id} · {question}</cite></blockquote>)}
        <ol aria-label="Lookup steps">{run.steps.map((step,index) => <li key={step.fact.id}>Lookup {index+1} · {step.fact.id} · {step.score}% after this note</li>)}</ol>
      </> : <p>Run a task to see the supporting notes and the stop decision.</p>}
    </Card>
  </>
}
