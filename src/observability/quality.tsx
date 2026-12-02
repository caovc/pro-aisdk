import { useState, type FormEvent } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { NativeSelect } from '../ui/native-select'
import { useQuality } from './quality-store'
import { deliverySeed, routeEvent } from './notification-data'
import { emptyCase, failureGroups, passes, rate, type CaseDraft, type EvaluationCase, type Run } from './quality-model'
import { compareQuality, orderedRuns, qualityReasons, readQualityFile, type QualityState } from './quality-data'
import { downloadJson, Notebook } from './surface'
import './quality.css'

type Change = (fn: (current: QualityState) => QualityState) => void
type RecordProps = { state: QualityState; change: Change }
const selectedRun = (state: QualityState) => state.runs.find(run => run.id === state.selected)!
const baselineRun = (state: QualityState) => state.runs.find(run => run.id === state.baseline)!
const signed = (value: number) => (value > 0 ? '+' : '') + Number(value.toFixed(1))
const utcDate = (iso: string) => iso.slice(0, 10)
const dateAndTime = (run: Run) => <time dateTime={run.at}>{utcDate(run.at)} · {run.at.slice(11,16)} UTC</time>

function saveRun(change: Change, run: Run) {
  const alternateId = crypto.randomUUID(), now = new Date().toISOString()
  change(state => {
    const existing = state.runs.find(item => item.id === run.id)
    if (existing?.at === run.at && existing.label === run.label && JSON.stringify(existing.cases) === JSON.stringify(run.cases)) {
      return {...state, selected: existing.id}
    }
    const snapshot = existing ? {...run, id: alternateId} : run
    const updated = {...state, selected:snapshot.id, runs:[...state.runs,snapshot]}
    let delivery = routeEvent(state.delivery??deliverySeed,{
      id:'complete-'+snapshot.id,topic:'Evaluation finished',title:snapshot.label+' finished',
      description:snapshot.cases.filter(passes).length+' of '+snapshot.cases.length+' cases passed.',
    },now)
    const reasons=qualityReasons(updated,snapshot)
    if(reasons.length)delivery=routeEvent(delivery,{
      id:'alert-'+snapshot.id,topic:'Pass rate dropped',title:snapshot.label+' triggered a quality alert',description:reasons.join(' · '),
    },now)
    return {...updated,delivery}
  })
}

function ImportFile({ change, dataset = false }: {change: Change; dataset?: boolean}) {
  const [message, setMessage] = useState('')
  async function load(file: File) {
    try {
      if (file.size > 1_000_000) throw new Error('Choose a file up to 1 MB.')
      const run = readQualityFile(await file.text(), file.name, new Date().toISOString(), crypto.randomUUID())
      if (dataset) change(current => ({...current, cases:run.cases}))
      else saveRun(change,run)
      setMessage(`Imported ${run.cases.length} cases from ${file.name}.`)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not read the file.') }
  }
  return <div className="fwo-stack"><label>{dataset ? 'Replace dataset from file' : 'Import a run snapshot'}
    <Input type="file" accept=".jsonl,.ndjson,.json" onChange={e=>{
      const file=e.currentTarget.files?.[0]; e.currentTarget.value=''; if(file) void load(file)
    }}/></label><small className="fwo-meta">JSON Lines, case-array JSON or a named evaluation run · 1 MB</small>
    <p role="status">{message}</p></div>
}

function downloadLines(items: EvaluationCase[]) {
  const url = URL.createObjectURL(new Blob([items.map(x=>JSON.stringify(x)).join('\n')+'\n'], {type:'application/x-ndjson'}))
  const a = document.createElement('a')
  a.href=url; a.download='pickup-dataset.jsonl'; a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

function Cases({items, edit, remove}: {items: EvaluationCase[]; edit?:(item:EvaluationCase)=>void; remove?:(item:EvaluationCase)=>void}) {
  if (!items.length) return <p className="fwo-empty">No matching cases.</p>
  return <ul className="fwo-cases">{items.map(item=><li key={item.id}><details>
    <summary><span><strong>{item.label}</strong><small>{item.group}</small></span><span className={passes(item)?'fwo-pass':'fwo-fail'}>{passes(item)?'Pass':'Mismatch'}</span></summary>
    <dl className="fwo-case"><dt>Expected</dt><dd>{item.expected}</dd><dt>Observed</dt><dd>{item.actual||'—'}</dd></dl>
    {edit && remove && <div className="fwo-actions"><Button variant="outline" size="xs" aria-label={'Edit '+item.label} onClick={()=>edit(item)}>Edit</Button>
      <Button variant="ghost" size="xs" aria-label={'Remove '+item.label} onClick={()=>remove(item)}>Remove</Button></div>}
  </details></li>)}</ul>
}

export function EvalDataset() {
  const [state, change] = useQuality()
  const [draft,setDraft]=useState<CaseDraft>(emptyCase), [editing,setEditing]=useState<string>(), [editor,setEditor]=useState(false)
  const [search,setSearch]=useState(''), [message,setMessage]=useState('')
  const reset=()=>{setEditing(undefined);setDraft(emptyCase)}
  function submit(event:FormEvent) {
    event.preventDefault()
    const row = {...draft,id:editing??crypto.randomUUID(),label:draft.label.trim(),group:draft.group.trim()}
    if (!row.label || !row.group || !row.expected.trim()) {setMessage('Enter a name, category and expected answer.');return}
    change(current=>({...current,cases:editing?current.cases.map(item=>item.id===editing?row:item):[...current.cases,row]}))
    setMessage(editing?'Case updated.':'Case added.'); reset(); setEditor(false)
  }
  const filtered=state.cases.filter(row=>(row.label+' '+row.group).toLowerCase().includes(search.trim().toLowerCase()))
  return <Notebook title="Pickup test cases" context={state.cases.length+' cases'}>
    <label>Find cases<Input type="search" placeholder="Search name or category" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <Cases items={filtered} edit={row=>{setDraft(row);setEditing(row.id);setEditor(true)}} remove={row=>{
      change(current=>({...current,cases:current.cases.filter(item=>item.id!==row.id)}))
      if(editing===row.id)reset();setMessage('Removed '+row.label+'.')
    }}/>
    <details className="fwo-details" open={editor} onToggle={e=>setEditor(e.currentTarget.open)}><summary>Add or edit a case</summary><form onSubmit={submit} className="fwo-stack">
      {([['label','Case name'],['group','Failure category'],['expected','Expected answer'],['actual','Observed answer']] as const).map(([key,label])=><label key={key}>{label}<Input required={key!=='actual'} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
      <div className="fwo-actions"><Button type="submit" className="fwo-primary">{editing?'Update case':'Add case'}</Button>{editing&&<Button variant="outline" onClick={()=>{reset();setEditor(false)}}>Cancel edit</Button>}</div>
    </form></details>
    <details className="fwo-details"><summary>Import and export data</summary><div className="fwo-stack"><ImportFile change={change} dataset/>
      <div className="fwo-actions"><Button variant="outline" onClick={()=>downloadLines(state.cases)}>Export JSONL</Button><Button variant="outline" onClick={()=>downloadJson('pickup-dataset.json',state.cases)}>Export dataset JSON</Button></div></div></details>
    <p role="status">{message}</p>
  </Notebook>
}

function TrendLine({runs}:{runs:Run[]}) {
  const sorted=orderedRuns(runs), first=Date.parse(sorted[0].at), last=Date.parse(sorted.at(-1)!.at)
  const points=sorted.map(run=>[last===first?250:8+484*(Date.parse(run.at)-first)/(last-first),72-rate(run)*.64])
  return <figure className="fwo-chart"><svg className="fwo-trendline" aria-label="Pass rate across run snapshots" role="img" viewBox="0 0 500 81">
    {[8,40,72].map(y=><line key={y} x1="0" x2="500" y1={y} y2={y}/>)}<polyline points={points.map(p=>p.join(',')).join(' ')}/>
    {points.map(([x,y],i)=><circle key={sorted[i].id} cx={x} cy={y} r="3"><title>{sorted[i].label} · {rate(sorted[i]).toFixed(1)}% · {sorted[i].at}</title></circle>)}
  </svg><figcaption><span>{utcDate(sorted[0].at)}</span><span>{utcDate(sorted.at(-1)!.at)}</span></figcaption></figure>
}

function PickRun({state,change,baseline=false}:RecordProps & {baseline?:boolean}) {
  const key=baseline?'baseline':'selected', label=baseline?'Comparison baseline':'Inspect a run'
  return <label className="fwo-pick">{label}<NativeSelect aria-label={label} value={state[key]} onChange={e=>{
    const id=e.target.value; change(current=>({...current,[key]:id}))
  }}>{orderedRuns(state.runs).reverse().map(run=><option key={run.id} value={run.id}>{run.label}</option>)}</NativeSelect></label>
}

function Comparison({base,run}:{base:Run;run:Run}) {
  const result=compareQuality(base,run)
  return <div className="fwo-comparison"><strong>{result.delta===null?'No comparable cases':signed(result.delta)+' pp vs '+base.label}</strong>
    <small>{result.paired} paired · {result.fixed} fixed · {result.regressed} regressed · {result.changed} changed targets · {result.added} added · {result.removed} removed</small></div>
}

function observed(item: EvaluationCase, answers: Record<string,string>) {
  return Object.hasOwn(answers,item.id) ? answers[item.id] : item.actual
}

function AnswerFields({items,overrides,onChange}:{items:EvaluationCase[];overrides:Record<string,string>;onChange:(id:string,value:string)=>void}) {
  return <div className="fwo-columns">{items.map(item=><label key={item.id}>{item.label}<Input aria-label={item.label} value={observed(item,overrides)} onChange={e=>onChange(item.id,e.target.value)}/><small className="fwo-meta">Expected {item.expected}</small></label>)}</div>
}
function RunControls({state,change}:RecordProps) {
  const [label,setLabel]=useState(''), [answers,setAnswers]=useState<Record<string,string>>({})
  function record(e:FormEvent) {
    e.preventDefault()
    const cases=state.cases.map(item=>({...item,actual:observed(item,answers)}))
    if(!cases.length)return
    saveRun(change,{id:crypto.randomUUID(),at:new Date().toISOString(),label:label.trim()||'Run '+(state.runs.length+1),cases})
    setLabel('');setAnswers({})
  }
  return <details className="fwo-details"><summary>Evaluate a new run</summary><div className="fwo-stack"><form className="fwo-stack" onSubmit={record}>
    <label>Run name<Input value={label} placeholder={'Run '+(state.runs.length+1)} onChange={e=>setLabel(e.target.value)}/></label>
    <AnswerFields items={state.cases} overrides={answers} onChange={(id,value)=>setAnswers({...answers,[id]:value})}/>
    <Button className="fwo-primary" type="submit" disabled={!state.cases.length}>Record run</Button></form>
    <ImportFile change={change}/></div></details>
}

export function EvalRunHistory() {
  const [state,change]=useQuality(), [filter,setFilter]=useState(false)
  const run=selectedRun(state), base=baselineRun(state)
  return <Notebook title="Evaluation ledger" context={state.runs.length+' saved snapshots'}>
    <div className="fwo-row-head"><p className="fwo-headline">{Number(rate(run).toFixed(1))}%<small>{run.cases.filter(passes).length} of {run.cases.length} cases pass</small></p>
      <div className="fwo-meta"><strong>{run.label}</strong><br/>{dateAndTime(run)}</div></div>
    <TrendLine runs={state.runs}/>
    <ul className="fwo-history">{orderedRuns(state.runs).reverse().map(item=>{
      const compared=compareQuality(base,item)
      return <li key={item.id}><Button variant="ghost" aria-pressed={item.id===run.id} onClick={()=>change(current=>({...current,selected:item.id}))}>
        <strong>{item.label}</strong><small>{compared.regressed} regressed</small><span>{Number(rate(item).toFixed(1))}%</span>
      </Button></li>
    })}</ul>
    <div className="fwo-columns"><PickRun state={state} change={change}/><PickRun state={state} change={change} baseline/></div>
    <Comparison base={base} run={run}/><RunControls state={state} change={change}/>
    <details className="fwo-details"><summary>Inspect cases</summary><div className="fwo-stack">
      <label className="fwo-check"><input type="checkbox" checked={filter} onChange={e=>setFilter(e.target.checked)}/> Show mismatches only</label>
      <Cases items={filter?run.cases.filter(item=>!passes(item)):run.cases}/></div></details>
    <Button variant="outline" onClick={()=>downloadJson('quality-snapshot.json',run)}>Export snapshot</Button>
  </Notebook>
}

function Clusters({run,base,change}:{run:Run;base:Run;change:Change}) {
  const [answers,setAnswers]=useState<Record<string,string>>({}), [active,setActive]=useState('')
  const cases=run.cases.map(item=>({...item,actual:observed(item,answers)})), groups=failureGroups(cases)
  const before=new Map(failureGroups(base.cases)), total=cases.filter(item=>!passes(item)).length
  const group=groups.find(([name])=>name===active)??groups[0]
  return <><div className="fwo-ranking">{groups.map(([name,rows])=><Button variant="ghost" aria-pressed={name===group?.[0]} key={name} onClick={()=>setActive(name)}>
    <strong>{name} ({rows.length})</strong><meter aria-label={name+' failure share'} min="0" max={total} value={rows.length}/><span>{Math.round(rows.length/total*100)}%</span>
    <small>{signed(rows.length-(before.get(name)?.length??0))} vs base</small></Button>)}</div>
    {group?<><h4>{group[0]} mismatches</h4><Cases items={group[1]}/></>:<p role="status">Every observed answer matches.</p>}
    <details className="fwo-details"><summary>Edit observed answers</summary><div className="fwo-stack">
      <AnswerFields items={run.cases} overrides={answers} onChange={(id,value)=>setAnswers({...answers,[id]:value})}/>
      <Button variant="outline" disabled={!cases.some((item,i)=>item.actual!==run.cases[i].actual)} onClick={()=>saveRun(change,{id:crypto.randomUUID(),at:new Date().toISOString(),label:run.label+' · revised',cases})}>Save revised snapshot</Button></div></details></>
}
export function FailureClusters() {
  const [state,change]=useQuality(), run=selectedRun(state)
  return <Notebook title="Mismatch groups" context={run.label}><div className="fwo-columns"><PickRun state={state} change={change}/><PickRun state={state} change={change} baseline/></div>
    <Clusters key={run.id} run={run} base={baselineRun(state)} change={change}/></Notebook>
}

export function QualityTrend() {
  const [state,change]=useQuality(), [range,setRange]=useState('all'), sorted=orderedRuns(state.runs)
  const last=sorted.at(-1)!, windowStart=Date.parse(last.at)-7*86400000
  const visible=range==='all'?sorted:range==='week'?sorted.filter(r=>Date.parse(r.at)>=windowStart):sorted.slice(-Number(range))
  const movement=rate(last)-rate(visible[0])
  return <Notebook title="Pass rate by run" context="Exact-match cases"><div className="fwo-row-head"><p className="fwo-headline">{Number(rate(last).toFixed(1))}%<small>{last.label} · {dateAndTime(last)}</small></p>
    <label className="fwo-pick">Run range<NativeSelect aria-label="Run range" value={range} onChange={e=>setRange(e.target.value)}>
      <option value="all">All runs</option><option value="week">7 days ending at latest run</option><option value="2">Last 2 runs</option><option value="1">Latest run</option></NativeSelect></label></div>
    <TrendLine runs={visible}/><p className="fwo-meta" role="status">{signed(movement)} percentage points across {visible.length} {visible.length===1?'run':'runs'}</p>
    <ul className="fwo-timeline">{[...visible].reverse().map(run=><li key={run.id}><strong>{run.label}</strong><small>{dateAndTime(run)}</small><span>{run.cases.filter(row=>!passes(row)).length} missed</span><b>{Number(rate(run).toFixed(1))}%</b></li>)}</ul>
    <PickRun state={state} change={change} baseline/><Comparison base={baselineRun(state)} run={last}/><RunControls state={state} change={change}/>
  </Notebook>
}

export function QualityAlerts() {
  const [state,change]=useQuality(), base=baselineRun(state)
  const alerts=orderedRuns(state.runs).reverse().flatMap(run=>{
    const reasons=qualityReasons(state,run)
    const key=JSON.stringify([run.id,reasons,reasons.length && reasons.at(-1)!.startsWith('Dropped')?base.id:null])
    return reasons.length?[{run,reasons,key}]:[]
  })
  const count=alerts.filter(alert=>!state.acknowledged.includes(alert.key)).length
  return <Notebook title="Pass-rate watch" context={count+' open'}><p className="fwo-headline">{count}<small>Unacknowledged alerts</small></p>
    <div className="fwo-rule"><label>Alert threshold · {state.floor}%<input aria-label="Alert threshold" type="range" min="0" max="100" value={state.floor} onChange={e=>{
      const floor=e.target.valueAsNumber;change(current=>({...current,floor}))
    }}/></label><label className="fwo-check"><input type="checkbox" checked={state.maxDrop!==null} onChange={e=>{
      const maxDrop=e.target.checked?10:null;change(current=>({...current,maxDrop}))
    }}/> Watch baseline drops</label>{state.maxDrop!==null&&<div className="fwo-columns"><PickRun state={state} change={change} baseline/>
      <label>Maximum drop (pp)<Input type="number" min="0" max="100" value={state.maxDrop} onChange={e=>{
        const maxDrop=e.target.valueAsNumber;if(Number.isFinite(maxDrop)&&maxDrop>=0&&maxDrop<=100)change(current=>({...current,maxDrop}))
      }}/></label></div>}</div>
    <p className="fwo-meta" role="status">{count} unacknowledged {count===1?'alert':'alerts'}</p>
    {alerts.length?<ul className="fwo-rows">{alerts.map(({run,reasons,key})=>{
      const seen=state.acknowledged.includes(key)
      return <li key={run.id}><div className="fwo-row-head"><strong>{run.label}</strong><span className="fwo-fail">{rate(run).toFixed(1)}% pass</span></div>
        <small className="fwo-meta">{dateAndTime(run)}</small><p>{reasons.join(' · ')}</p>{seen&&<small>Acknowledged</small>}
        <Button variant="outline" onClick={()=>change(current=>({...current,acknowledged:seen?current.acknowledged.filter(k=>k!==key):[...new Set([...current.acknowledged,key])]}))}>{seen?'Reopen alert':'Acknowledge alert'}</Button></li>
    })}</ul>:<p className="fwo-empty">No runs trigger these rules.</p>}
    <RunControls state={state} change={change}/>
  </Notebook>
}
