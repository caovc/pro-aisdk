import { useEffect, useState } from 'react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardHeader, CardTitle } from '../ui/card'
import { Input } from '../ui/input'
import { NativeSelect } from '../ui/native-select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs'
import { Textarea } from '../ui/textarea'
import { GatewayDraft } from '../templates/GatewayDraft'
import { initialSuite, measure, pairedRuns, parseDataset, parseJudge, passInterval, type Case, type Dataset, type Policy, type Suite } from './suite'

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
      <label>Latency (ms)<Input type="number" min="0" readOnly={readOnly} value={row.latency} onChange={event => patch({latency: Math.max(0, Number(event.target.value))})}/></label></details>
    {!readOnly && <GatewayDraft key={row.id + row.prompt + row.context} label="Generate candidate answer" prompt={row.context + '\n\n' + row.prompt} accept={actual => patch({actual})}/>}
  </div>
}

function Criteria({data, row, patch, change, notify}: {data: Dataset; row: Case; patch: (value: Partial<Case>) => void; change: (value: Partial<Policy>) => void; notify: (text: string) => void}) {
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
      <TabsContent value="criteria"><div className="eval-rule"><strong>Answer quality</strong><p>Match the expected answer and the instructions for this case.</p>
        <label>Judge weight <b>{policy.judgeWeight}%</b><input type="range" min="0" max="100" value={policy.judgeWeight} onChange={e => change({judgeWeight: Number(e.target.value)})}/></label>
        <small>Word overlap carries {100 - policy.judgeWeight}% of the score.</small>
        <label>Judge instructions<Textarea aria-label="Judge instructions" value={policy.rubric} onChange={e => change({rubric:e.target.value})}/></label>
      </div><div className="eval-rule"><strong>Passing a case</strong>
        <label>Minimum score <b>{policy.minScore}%</b><input type="range" min="0" max="100" value={policy.minScore} onChange={e => change({minScore: Number(e.target.value)})}/></label>
        <label>Latency ceiling (ms)<Input type="number" min="0" value={policy.maxLatency} onChange={e => change({maxLatency: Math.max(0, Number(e.target.value))})}/></label>
      </div></TabsContent>
      <TabsContent value="judge"><strong>{row.key}</strong><p>{policy.rubric}</p><p>{row.judge ? row.judge.score + '/100 · ' + row.judge.reason : 'Awaiting a judge result.'}</p>
        <label>Judge result JSON<Textarea aria-label="Judge result JSON" value={judgeText} placeholder={'{"score":90,"reason":"Uses the supplied context."}'} onChange={e => setJudgeText(e.target.value)}/></label>
        <Button variant="outline" disabled={!judgeText.trim()} onClick={() => apply(judgeText)}>Record score</Button>
        <GatewayDraft key={JSON.stringify([row.id,row.prompt,row.actual,row.context,row.expected,policy.rubric])} label="Run Gateway judge" prompt={JSON.stringify({instruction:'Assess the candidate using the rubric. Return only valid JSON with a numeric score from 0 to 100 and a reason string.',rubric:policy.rubric,input:row.prompt,expected:row.expected,candidate:row.actual,context:row.context})} accept={apply}/>
      </TabsContent>
      <TabsContent value="schema"><pre>{JSON.stringify(policy,null,2)}</pre></TabsContent>
    </Tabs>
  </>
}

function Scorecard({data}: {data: Dataset}) {
  const results = measure(data)
  const [all, setAll] = useState(false)
  const passed = results.filter(result => result.pass).length
  return <>
    <div className="eval-total"><b>{passed}</b> of {results.length} passing</div><div className="eval-rail">{results.map(({row,pass}) => <span key={row.id} data-pass={pass} title={row.key}/>)}</div>
    {results.filter(result => all || !result.pass).map(({row,score,issues,overlap}) => <details className="eval-result" key={row.id}><summary><strong>{row.key}</strong><b>{score ?? '—'}</b></summary>
      <p>{issues.join(' · ') || 'Pass'}</p><dl><div><dt>Word overlap</dt><dd>{overlap}%</dd></div><div><dt>Judge</dt><dd>{row.judge?.score ?? 'Unrated'}</dd></div><div><dt>Response time</dt><dd>{row.latency} ms</dd></div></dl></details>)}
    <Button variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show failures only' : 'Include passing cases'}</Button>
  </>
}

function Comparison({data, baseline}: {data: Dataset; baseline: Dataset}) {
  const pairs = pairedRuns(baseline,data)
  const [metric,setMetric] = useState('score')
  const rate = (side: 'previous'|'next') => pairs.filter(pair => pair[side].pass).length
  const interval = passInterval(rate('next'),pairs.length)
  const limit = metric === 'latency' ? Math.max(...pairs.flatMap(p => [p.previous.row.latency,p.next.row.latency]),1) : 100
  return <>
    <Tabs value={metric} onValueChange={setMetric}><TabsList aria-label="Comparison measurement"><TabsTrigger value="score">Quality</TabsTrigger><TabsTrigger value="overlap">Overlap</TabsTrigger><TabsTrigger value="latency">Latency</TabsTrigger></TabsList>
      <div className="eval-legend"><span>● Baseline</span><span>● Current</span></div>
      <div className="eval-pairs">{pairs.map(({previous,next}) => {
        const get = (result: typeof next) => metric === 'latency' ? result.row.latency : metric === 'overlap' ? result.overlap : result.score
        const before = get(previous), after = get(next)
        return <div className="eval-pair" key={next.row.id}><span>{next.row.key}</span><span className="eval-track" aria-hidden="true">
          {before !== null && <i style={{left: before / limit * 100 + '%'}}/>}{after !== null && <i style={{left: after / limit * 100 + '%'}}/>}</span><small>{before ?? '—'} → {after ?? '—'}{metric === 'latency' ? ' ms' : '%'}</small></div>
      })}</div>
    </Tabs>
    <small>{baseline.name} → {data.name}</small><p>{pairs.length} matched cases · {rate('previous')} → {rate('next')} passing</p>
    {interval && <small>Current pass rate, 95% Wilson interval: {interval.join('–')}%. Cases pair by ID, input, context and expected answer.</small>}
  </>
}

export function Workbench({view}: {view: View}) {
  const [suite,setSuite] = useState(() => { try { return loadSuite() } catch { return initialSuite() } })
  const [caseId, selectCase] = useState('')
  const [mode, setMode] = useState('edit')
  const [message, notify] = useState('')
  const {draft, baseline, versions} = suite
  const row = draft.rows.find(item => item.id === caseId) ?? draft.rows[0]
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (!e.key || e.key === storageKey) { try { setSuite(loadSuite()) } catch { notify('Saved casebook could not be read.') } } }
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
    save(current => ({...current, draft:{...current.draft,rows:current.draft.rows.map(item => item.id === row.id ? {...item,...value,...(invalidatesJudge ? {judge:undefined} : {})} : item)}}))
  }
  function revisePolicy(value: Partial<Policy>) {
    save(current => ({...current,draft:{...current.draft,policy:{...current.draft.policy,...value},rows:'rubric' in value ? current.draft.rows.map(item => ({...item,judge:undefined})) : current.draft.rows}}))
  }
  function duplicate(empty: boolean) {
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
  return <section className="eval-stage"><Card className="evaluation" data-view={view}><CardHeader asChild><header><CardTitle asChild><h3>{headings[view]}</h3></CardTitle><Badge variant="secondary">{view === 'compare' ? 'Paired runs' : draft.name}</Badge></header></CardHeader>
    {(view === 'cases' || view === 'rules') && <label className="eval-picker">Evaluation case<NativeSelect value={row.id} onChange={e => selectCase(e.target.value)}>{draft.rows.map(item => <option key={item.id} value={item.id}>{item.key}</option>)}</NativeSelect></label>}
    {view === 'cases' && <Tabs value={mode} onValueChange={setMode}><TabsList aria-label="Case mode"><TabsTrigger value="edit">Edit</TabsTrigger><TabsTrigger value="read">Read only</TabsTrigger></TabsList><CaseEditor row={row} patch={patch} readOnly={mode === 'read'}/>{mode === 'edit' && <div className="eval-actions"><Button variant="outline" onClick={() => duplicate(true)}>Add case</Button><Button variant="ghost" onClick={() => duplicate(false)}>Duplicate</Button></div>}</Tabs>}
    {view === 'rules' && <Criteria key={row.id} data={draft} row={row} patch={patch} change={revisePolicy} notify={notify}/>}
    {view === 'report' && <><Scorecard data={draft}/><Button variant="outline" onClick={() => { const results = measure(draft); if (save(current => ({...current,versions:[draft,...current.versions].slice(0,12)}))) notify('Re-evaluated ' + results.length + ' cases and saved the run.')}}>Rerun and save</Button></>}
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
