import { useEffect, useRef, useState } from 'react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardHeader, CardTitle } from '../ui/card'
import { Input } from '../ui/input'
import { NativeSelect } from '../ui/native-select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs'
import { Textarea } from '../ui/textarea'
import { GatewayDraft } from '../templates/GatewayDraft'
import { initialSuite, measure, pairedRuns, parseDataset, parseJudge, passInterval, summarizeChange, type ImpactMetric, type Case, type Dataset, type Policy, type Suite } from './suite'

import { RubricEditor } from './RubricEditor'
import { initialCriteria, type Criterion } from './rubrics'

const storageKey = 'fieldwork.evaluation.suite.v1'
type View = 'cases' | 'rules' | 'report' | 'compare'
const headings = { cases: 'Case editor', rules: 'Evaluation criteria', report: 'Field desk scorecard', compare: 'Change impact' }
function loadSuite(): Suite {
  const text = localStorage.getItem(storageKey)
  if (!text) return initialSuite()
  const saved = JSON.parse(text)
  return { draft: parseDataset(saved.draft), baseline: parseDataset(saved.baseline), versions: saved.versions.map(parseDataset) }
}

function CaseEditor({row, readOnly, patch}: { row: Case; readOnly: boolean; patch: (value: Partial<Case>) => void }) {
  return <div className="eval-fields">
    <label>Name<Input readOnly={readOnly} value={row.key} onChange={event => patch({key: event.target.value})}/></label>
    <label>Input<Textarea aria-label="Input" readOnly={readOnly} value={row.prompt} onChange={event => patch({prompt: event.target.value})}/></label>
    <label>Output<Textarea aria-label="Output" readOnly={readOnly} value={row.actual} onChange={event => patch({actual: event.target.value})}/></label>
    {!readOnly && <Button className="eval-indent" variant="ghost" disabled={row.actual === row.expected} onClick={() => patch({expected: row.actual})}>Use output as expected</Button>}
    <label>Expected<Textarea aria-label="Expected" readOnly={readOnly} value={row.expected} onChange={event => patch({expected: event.target.value})}/></label>
    <label>Tags<Input readOnly={readOnly} value={row.tags} onChange={event => patch({tags: event.target.value})}/></label>
    <details><summary>Context and timing</summary><label>Context<Textarea aria-label="Context" readOnly={readOnly} value={row.context} onChange={event => patch({context: event.target.value})}/></label>
      <label>Feedback<NativeSelect aria-label="Feedback" disabled={readOnly} value={row.feedback ?? ''} onChange={e=>patch({feedback:e.target.value ? e.target.value as Case['feedback'] : undefined})}><option value="">No rating</option><option value="up">Thumbs up</option><option value="down">Thumbs down</option></NativeSelect></label>
      <label>Latency (ms)<Input type="number" min="0" readOnly={readOnly} value={row.latency} onChange={event => patch({latency: Math.max(0, Number(event.target.value))})}/></label></details>
    {!readOnly && <GatewayDraft key={row.id + row.prompt + row.context} label="Generate candidate answer" prompt={row.context + '\n\n' + row.prompt} accept={actual => patch({actual})}/>}
  </div>
}

function Criteria({data, row, patch, change, notify}: {data: Dataset; row: Case; patch: (value: Partial<Case>) => void; change: (value: Partial<Policy>) => boolean; notify: (text: string) => void}) {
  const {policy} = data
  const [judgeText, setJudgeText] = useState('')
  function apply(value: string) {
    try {
      const judge = parseJudge(JSON.parse(value))
      patch({judge})
      setJudgeText('')
      notify('Judge score recorded.')
    } catch { notify('Enter JSON with a numeric score from 0 to 100 and a reason.') }
  }
  return <>
    <Tabs defaultValue="criteria"><TabsList aria-label="Criteria views"><TabsTrigger value="criteria">Criteria</TabsTrigger><TabsTrigger value="judge">Judge</TabsTrigger><TabsTrigger value="schema">Rule data</TabsTrigger></TabsList>
      <TabsContent value="criteria"><RubricEditor saved={policy.criteria ?? initialCriteria()} commit={criteria => change({criteria})}/><details><summary>Scoring policy</summary><div className="eval-rule"><strong>Answer quality</strong><p>Match the expected answer and the instructions for this case.</p>
        <label>Judge weight <b>{policy.judgeWeight}%</b><input type="range" min="0" max="100" value={policy.judgeWeight} onChange={e => change({judgeWeight: Number(e.target.value)})}/></label>
        <small>Word overlap carries {100 - policy.judgeWeight}% of the score.</small>
        <label>Judge instructions<Textarea aria-label="Judge instructions" value={policy.rubric} onChange={e => change({rubric:e.target.value})}/></label>
      </div><div className="eval-rule"><strong>Passing a case</strong>
        <label>Minimum score <b>{policy.minScore}%</b><input type="range" min="0" max="100" value={policy.minScore} onChange={e => change({minScore: Number(e.target.value)})}/></label>
        <label>Latency ceiling (ms)<Input type="number" min="0" value={policy.maxLatency} onChange={e => change({maxLatency: Math.max(0, Number(e.target.value))})}/></label>
      </div></details></TabsContent>
      <TabsContent value="judge"><strong>{row.key}</strong><p>{policy.rubric}</p><p>{row.judge ? row.judge.score + '/100 · ' + row.judge.reason : 'Awaiting a judge result.'}</p>
        <details><summary>Record criterion measurements</summary>
          {(policy.criteria ?? initialCriteria()).map(c=>{
            const current = row.assessments?.[c.id]
            const store = (answer:string,reason:string) => {
              const assessments = {...row.assessments}
              if (answer) assessments[c.id] = {answer,reason}
              else delete assessments[c.id]
              patch({assessments})
            }
            return <div key={c.id} className="eval-rule"><strong>{c.prompt}</strong>
              <label>{c.id} answer<NativeSelect aria-label={c.id+' answer'} value={current?.answer ?? ''} onChange={e=>store(e.target.value,current?.reason ?? '')}><option value="">Unrated</option>{c.levels.map(level=><option key={level.key} value={level.key}>{level.key} · {level.description}</option>)}</NativeSelect></label>
              {current && <label>{c.id} reasoning<Textarea value={current.reason} onChange={e=>store(current.answer,e.target.value)}/></label>}
            </div>
          })}
        </details>
        <label>Judge result JSON<Textarea aria-label="Judge result JSON" value={judgeText} placeholder={'{"score":90,"reason":"Uses the supplied context."}'} onChange={e => setJudgeText(e.target.value)}/></label>
        <Button variant="outline" disabled={!judgeText.trim()} onClick={() => apply(judgeText)}>Record score</Button>
        <GatewayDraft key={JSON.stringify([row.id,row.prompt,row.actual,row.context,row.expected,policy.rubric])} label="Run Gateway judge" prompt={JSON.stringify({instruction:'Assess the candidate using the rubric. Return only valid JSON with a numeric score from 0 to 100 and a reason string.',rubric:policy.rubric,input:row.prompt,expected:row.expected,candidate:row.actual,context:row.context})} accept={apply}/>
      </TabsContent>
      <TabsContent value="schema"><pre>{JSON.stringify(policy,null,2)}</pre></TabsContent>
    </Tabs>
  </>
}

function Scorecard({data,previous}: {data: Dataset;previous: Dataset}) {
  const results = measure(data)
  const [all, setAll] = useState(false)
  const pairs = pairedRuns(previous,data)
  const changed = (id:string) => {
    const pair = pairs.find(item => item.next.row.id===id)
    if (!pair || pair.previous.pass===pair.next.pass) return ''
    return pair.next.pass ? 'Fixed' : 'Regressed'
  }
  const criteria = data.policy.criteria ?? initialCriteria()
  const points = (criterion:Criterion,row:Case) => criterion.levels.find(level=>level.key===row.assessments?.[criterion.id]?.answer)?.points
  const passed = results.filter(result => result.pass).length
  return <>
    <div className="eval-total"><b>{passed}</b> of {results.length} passing</div><div className="eval-rail">{results.map(({row,pass}) => <span key={row.id} data-pass={pass} title={row.key}/>)}</div>
    <small>{pairs.filter(p=>!p.previous.pass && p.next.pass).length} fixed · {pairs.filter(p=>p.previous.pass && !p.next.pass).length} regressed since {previous.name}</small>
    {results.filter(result => all || !result.pass).map(({row,score,issues,overlap}) => <details className="eval-result" key={row.id}><summary><strong>{row.key}</strong><b>{score ?? '—'}</b></summary>
      <p>{[changed(row.id),...issues].filter(Boolean).join(' · ') || 'Pass'}</p>
      <p><strong>Input</strong> {row.prompt}</p><p><strong>Output</strong> {row.actual}</p>
      {row.judge && <p><strong>Judge reason</strong> {row.judge.reason}</p>}
      {criteria.map(c=>row.assessments?.[c.id] && <p key={c.id}><strong>{c.id}</strong> {points(c,row)}/100 · {row.assessments[c.id].reason}</p>)}<dl><div><dt>Word overlap</dt><dd>{overlap}%</dd></div><div><dt>Judge</dt><dd>{row.judge?.score ?? 'Unrated'}</dd></div><div><dt>Response time</dt><dd>{row.latency} ms</dd></div></dl></details>)}
    <Button variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show failures only' : 'Include passing cases'}</Button>
    <dl aria-label="Average by criterion">{criteria.map(c=>{
      const values=data.rows.flatMap(row=>{const p=points(c,row);return p===undefined?[]:[p]})
      return <div key={c.id}><dt>{c.id}</dt><dd>{values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length)+'/100 · '+values.length+' rated' : 'Unrated'}</dd></div>
    })}</dl>
  </>
}

function Comparison({data, baseline}: {data: Dataset; baseline: Dataset}) {
  const pairs = pairedRuns(baseline,data)
  const [metric,setMetric] = useState<ImpactMetric>('score')
  const labels = {score:'Quality',overlap:'Word overlap',latency:'Response time',feedback:'Positive feedback'}
  const reports = (Object.keys(labels) as ImpactMetric[]).map(id=>({id,...summarizeChange(pairs,id)}))
  const selected = reports.find(item=>item.id===metric)!
  const rated = reports.filter(item=>item.n>0)
  const verdict = rated.some(item=>item.verdict==='Worse') ? 'Roll back' : (!rated.length || rated.some(item=>item.verdict==='More samples needed')) ? 'Collect more cases' : 'Ship'
  const [decision,setDecision] = useState('')
  const unit = metric==='latency' ? 'ms' : 'points'
  const maximum=metric==='latency' ? Math.max(1,...pairs.flatMap(p=>[p.previous.row.latency,p.next.row.latency])) : 100
  const percent=(number:number)=>Math.max(0,Math.min(100,100*number/maximum))
  function exportDecision(){
    const file=URL.createObjectURL(new Blob([JSON.stringify({baseline:baseline.name,candidate:data.name,recommendation:verdict,recordedAt:new Date().toISOString(),metrics:reports},null,2)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=file
    link.download='evaluation-decision.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(file),1000)
    setDecision('Decision record downloaded.')
  }
  const rate = (side: 'previous'|'next') => pairs.filter(pair => pair[side].pass).length
  const interval = passInterval(rate('next'),pairs.length)
  const limit = metric === 'latency' ? Math.max(...pairs.flatMap(p => [p.previous.row.latency,p.next.row.latency]),1) : 100
  return <>
    <Tabs value={metric} onValueChange={v=>setMetric(v as ImpactMetric)}><TabsList aria-label="Comparison measurement"><TabsTrigger value="score">Quality</TabsTrigger><TabsTrigger value="overlap">Overlap</TabsTrigger><TabsTrigger value="latency">Latency</TabsTrigger><TabsTrigger value="feedback">Feedback</TabsTrigger></TabsList>
      <div className="eval-verdict"><strong>{selected.verdict}</strong><p>{labels[metric]} · {selected.n} rated pairs</p>
        {selected.before!==null && selected.after!==null && <div className="eval-confidence" aria-label="Average before and after with paired confidence interval">
          {selected.interval && <span className="eval-band" style={{left:percent(selected.before+selected.interval[0])+'%',width:percent(selected.before+selected.interval[1])-percent(selected.before+selected.interval[0])+'%'}}/>}
          <i style={{left:percent(selected.before)+'%'}} title={'Before '+selected.before.toFixed(1)}/><i style={{left:percent(selected.after)+'%'}} title={'After '+selected.after.toFixed(1)}/>
        </div>}
        {selected.interval ? <small>95% paired change interval · {selected.interval.map(v=>Number(v.toFixed(1))).join(' to ')} {unit}. Material change starts beyond ±{selected.margin} {unit}.</small> : <small>At least two rated pairs are needed for an interval.</small>}
        {selected.required!==null && <small>Approximately {selected.required.toLocaleString()} additional pairs to target ±{selected.margin} {unit} at the current variance.</small>}
      </div><div className="eval-legend"><span>● Baseline</span><span>● Current</span></div>
      <div className="eval-pairs">{pairs.map(({previous,next}) => {
        const get = (result: typeof next) => metric === 'feedback' ? result.row.feedback ? Number(result.row.feedback==='up')*100 : null : metric === 'latency' ? result.row.latency : metric === 'overlap' ? result.overlap : result.score
        const before = get(previous), after = get(next)
        return <div className="eval-pair" key={next.row.id}><span>{next.row.key}</span><span className="eval-track" aria-hidden="true">
          {before !== null && <i style={{left: before / limit * 100 + '%'}}/>}{after !== null && <i style={{left: after / limit * 100 + '%'}}/>}</span><small>{before ?? '—'} → {after ?? '—'}{metric === 'latency' ? ' ms' : '%'}</small></div>
      })}</div>
    </Tabs>
    <small>{baseline.name} → {data.name}</small><p>{pairs.length} matched cases · {rate('previous')} → {rate('next')} passing</p>
    <Button variant="outline" onClick={exportDecision}>{verdict} · export decision</Button><output aria-live="polite">{decision}</output>
    {interval && <small>Current pass rate, 95% Wilson interval: {interval.join('–')}%. Cases pair by ID, input, context and expected answer.</small>}
  </>
}

export function Workbench({view}: {view: View}) {
  const [suite,setSuite] = useState(() => { try { return loadSuite() } catch { return initialSuite() } })
  const [caseId, selectCase] = useState('')
  const activeCase = useRef<Case | null>(null)
  const [conflict, setConflict] = useState<Case | null>(null)
  const [embedded, setEmbedded] = useState(false)
  const [mode, setMode] = useState('edit')
  const [message, notify] = useState('')
  const {draft, baseline, versions} = suite
  const stored = draft.rows.find(item => item.id === caseId) ?? draft.rows[0]
  const row = view === 'cases' && conflict ? conflict : stored
  const duplicateInput = Boolean(row.prompt.trim()) && draft.rows.some(item=>item.id!==row.id && item.prompt.trim().toLowerCase()===row.prompt.trim().toLowerCase())
  useEffect(() => {
    const sync = (e:StorageEvent) => {
      if (e.key && e.key!==storageKey) return
      try {
        const incoming=loadSuite()
        const active=activeCase.current
        if(active && JSON.stringify(active)!==JSON.stringify(incoming.draft.rows.find(item=>item.id===active.id))) {
          setConflict(existing=>existing ?? active)
        }
        setSuite(incoming)
      } catch { notify('Saved casebook could not be read.') }
    }
    window.addEventListener('storage',sync)
    return () => window.removeEventListener('storage',sync)
  },[])
  function save(update: (current: Suite) => Suite) {
    try {
      const next = update(loadSuite())
      localStorage.setItem(storageKey,JSON.stringify(next))
      setSuite(next)
      return true
    } catch { notify('Could not save the casebook. Check browser storage.'); return false }
  }
  function patch(value: Partial<Case>) {
    const invalidatesJudge = ['prompt','context','actual','expected'].some(key => key in value)
    const changes = {...value,...(invalidatesJudge ? {judge:undefined,assessments:undefined} : {})}
    if(view==='cases')activeCase.current={...row,...changes}
    if(conflict){setConflict({...row,...changes});return}
    save(current => ({...current, draft:{...current.draft,rows:current.draft.rows.map(item => item.id === row.id ? {...item,...changes} : item)}}))
  }
  function revisePolicy(value: Partial<Policy>) {
    return save(current => {
      const changed = value.criteria?.filter(c=>JSON.stringify(c)!==JSON.stringify((current.draft.policy.criteria ?? initialCriteria()).find(old=>old.id===c.id)))
      const rows = current.draft.rows.map(item=>{
        if ('rubric' in value) return {...item,judge:undefined}
        if (!changed || !item.assessments) return item
        const assessments = Object.fromEntries(Object.entries(item.assessments).filter(([id])=>value.criteria?.some(c=>c.id===id) && !changed.some(c=>c.id===id)))
        return {...item,assessments}
      })
      return {...current,draft:{...current.draft,policy:{...current.draft.policy,...value},rows}}
    })
  }
  function duplicate(empty: boolean) {
    activeCase.current=null;setConflict(null)
    const id = crypto.randomUUID()
    const added = empty ? {id,key:'New case',prompt:'',expected:'',actual:'',context:'',tags:'',latency:0} : {...row,id,key:row.key+' copy'}
    if (draft.rows.length >= 500) { notify('A run supports up to 500 cases.'); return }
    if (save(current => ({...current,draft:{...current.draft,rows:[...current.draft.rows,added]}}))) { selectCase(id); setMode('edit') }
  }
  function checkpoint() {
    if (save(current => ({...current,versions:[current.draft,...current.versions].slice(0,12)}))) notify('Run snapshot saved.')
  }
  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'evaluation-run.json'; anchor.click()
    setTimeout(() => URL.revokeObjectURL(url),1000)
  }
  async function importData(file?: File) {
    if (!file) return
    try {
      if (file.size > 1_000_000) throw new Error('Import a JSON file smaller than 1 MB.')
      const data = parseDataset(JSON.parse(await file.text()))
      if (save(current => view === 'compare' ? {...current,baseline:data} : {...current,versions:[current.draft,...current.versions].slice(0,12),draft:data})) notify('Run imported.')
    } catch (error) { notify(error instanceof Error ? error.message : 'Could not import run.') }
  }
  return <section className="eval-stage"><Card className="evaluation" data-view={view} data-embedded={view==='cases' && embedded}><CardHeader asChild><header><CardTitle asChild><h3>{headings[view]}</h3></CardTitle><Badge variant="secondary">{view === 'compare' ? 'Paired runs' : draft.name}</Badge></header></CardHeader>
    {(view === 'cases' || view === 'rules') && <label className="eval-picker">Evaluation case<NativeSelect value={row.id} onChange={e => {activeCase.current=null;setConflict(null);selectCase(e.target.value)}}>{draft.rows.map(item => <option key={item.id} value={item.id}>{item.key}</option>)}</NativeSelect></label>}
    {view === 'cases' && <>{conflict && <div role="status" className="eval-rule"><strong>This case changed in another tab.</strong><p>Your working copy is still here.</p>
      <div className="eval-actions"><Button variant="outline" onClick={()=>{
        if(!save(current=>({...current,draft:{...current.draft,rows:current.draft.rows.some(r=>r.id===conflict.id)?current.draft.rows.map(r=>r.id===conflict.id?conflict:r):[...current.draft.rows,conflict]}})))return
        activeCase.current=null;setConflict(null);notify('Working copy saved.')
      }}>Keep my copy</Button><Button variant="ghost" onClick={()=>{activeCase.current=null;setConflict(null);notify('Switched to the latest saved case.')}}>Use incoming case</Button></div></div>}
      {duplicateInput && <small role="status">Another case uses the same input.</small>}
      <Tabs value={mode} onValueChange={setMode}><TabsList aria-label="Case mode"><TabsTrigger value="edit">Edit</TabsTrigger><TabsTrigger value="read">Read only</TabsTrigger></TabsList><CaseEditor row={row} patch={patch} readOnly={mode === 'read'}/>{mode === 'edit' && <div className="eval-actions"><Button variant="ghost" aria-pressed={embedded} onClick={()=>setEmbedded(!embedded)}>{embedded?'Card view':'Embed in row'}</Button><Button variant="outline" onClick={() => duplicate(true)}>Add case</Button><Button variant="ghost" onClick={() => duplicate(false)}>Duplicate</Button></div>}</Tabs></>}
    {view === 'rules' && <Criteria key={row.id} data={draft} row={row} patch={patch} change={revisePolicy} notify={notify}/>}
    {view === 'report' && <><Scorecard data={draft} previous={versions[0] ?? baseline}/><Button variant="outline" onClick={() => { const results = measure(draft); if (save(current => ({...current,versions:[draft,...current.versions].slice(0,12)}))) notify('Re-evaluated ' + results.length + ' cases and saved the run.')}}>Rerun and save</Button></>}
    {view === 'compare' && <Comparison data={draft} baseline={baseline}/>}
    <details className="eval-manage"><summary>Run data and history</summary>
      <label>Current run name<Input value={draft.name} onChange={e => {const name=e.target.value; if (name.trim()) save(current => ({...current,draft:{...current.draft,name}}))}}/></label>
      <div className="eval-actions"><Button variant="outline" onClick={checkpoint}>Save snapshot</Button><Button variant="ghost" onClick={exportData}>Export current run</Button>
        {view === 'compare' && <Button variant="outline" onClick={() => {if (save(current => ({...current,baseline:current.draft}))) notify('Baseline updated.')}}>Use current as baseline</Button>}</div>
      <label>{view === 'compare' ? 'Import baseline JSON' : 'Import run JSON'}<Input type="file" accept="application/json,.json" onChange={e => {void importData(e.target.files?.[0]);e.target.value=''}}/></label>
      {versions.length > 0 && <ol>{versions.map((saved,index) => <li key={index}>{saved.name} · {saved.rows.length} cases <Button variant="ghost" onClick={() => {if (save(current => ({...current,draft:saved,versions:[current.draft,...current.versions].slice(0,12)}))) notify('Snapshot restored.')}}>Restore snapshot {versions.length-index}</Button></li>)}</ol>}
    </details><output aria-live="polite">{message}</output>
  </Card></section>
}
