import { Card, CardHeader, CardTitle } from '../ui/card'
import { Badge } from '../ui/badge'
import { NativeSelect } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { evaluate, type Trial, type Rule } from './evaluate'

const sample: Trial[] = [
  {key:'Dispatch note',expected:'Gate C closes at nine',actual:'Gate C closes at eight',latency:730},
  {key:'Service desk',expected:'The refill station is upstairs',actual:'The refill station is upstairs',latency:380},
  {key:'Packing list',expected:'Carry a map and torch',actual:'Carry a map',latency:1250},
]
const standard: Rule = {minScore:85,maxLatency:900}

export function Workbench({view}:{view:'cases'|'rules'|'report'|'compare'}) {
  const [rows,setRows] = useState<Trial[]>(sample)
  const [rule,setRule] = useState(standard)
  const [current,setCurrent] = useState(0)
  const [onlyIssues,setOnlyIssues] = useState(false)
  const id = useId()
  const results = evaluate(rows,rule)
  const baseline = evaluate(rows,standard)
  const patch = (changes:Partial<Trial>)=>setRows(old=>old.map((row,i)=>i===current?{...row,...changes}:row))
  const passed = results.filter(r=>!r.issues.length).length
  const before = baseline.filter(r=>!r.issues.length).length
  return <Card asChild><section className="evaluation" data-view={view}><CardHeader asChild><header><CardTitle asChild><strong>{view==='cases'?'Case editor':view==='compare'?'Policy comparison':view==='rules'?'Criteria editor':'Run report'}</strong></CardTitle><Badge variant={passed === rows.length ? 'success-light' : 'warning-light'}>{passed} / {rows.length} pass</Badge></header></CardHeader>
    {view==='cases' && <><label>Evaluation case<NativeSelect value={current} onChange={e=>setCurrent(Number(e.target.value))}>{rows.map((r,i)=><option value={i} key={i}>{r.key}</option>)}</NativeSelect></label>
    <div className="eval-answers"><label>Expected answer<Textarea value={rows[current].expected} onChange={e=>patch({expected:e.target.value})}/></label><label>Candidate answer<Textarea value={rows[current].actual} onChange={e=>patch({actual:e.target.value})}/></label></div><Button variant="outline" type="button" onClick={()=>patch({expected:rows[current].actual})} disabled={!rows[current].actual.trim() || rows[current].actual===rows[current].expected}>Use candidate as expected</Button>
    <Button variant="outline" type="button" onClick={()=>{setRows([...rows,{key:'Case '+(rows.length+1),expected:'',actual:'',latency:0}]);setCurrent(rows.length)}}>Add case</Button></>}
    {(view==='compare'||view==='rules') && <fieldset><legend>Pass criteria</legend><label>Minimum word overlap · {rule.minScore}%<input type="range" min="1" max="100" value={rule.minScore} onChange={e=>setRule({...rule,minScore:Number(e.target.value)})}/></label><label>Latency ceiling · {rule.maxLatency} ms<input type="range" min="100" max="2500" step="50" value={rule.maxLatency} onChange={e=>setRule({...rule,maxLatency:Number(e.target.value)})}/></label></fieldset>}
    {view==='rules' && <details><summary>Inspect local rule</summary><pre>{JSON.stringify(rule,null,2)}</pre></details>}
    {view==='report' && <div className="eval-status-rail" aria-label={passed+' passing cases'}>{results.map((r,i)=><span key={i} title={r.key+' · '+(r.issues.join(', ')||'Pass')} data-pass={!r.issues.length}/>)}</div>}
    {view==='compare' && <dl className="eval-change"><div><dt>Baseline</dt><dd>{before} passing</dd></div><div><dt>Proposed</dt><dd>{passed} passing</dd></div><div><dt>Net change</dt><dd>{passed-before>0?'+':''}{passed-before}</dd></div></dl>}
    <label className="line"><input type="checkbox" checked={onlyIssues} onChange={e=>setOnlyIssues(e.target.checked)}/> Show failures only</label>
    <table aria-describedby={id}><thead><tr><th>Case</th><th>Score</th><th>{view==='compare'?'Change from baseline':'Outcome'}</th></tr></thead><tbody>{results.map((r,i)=>onlyIssues&&!r.issues.length?null:<tr key={i}><th>{r.key}</th><td>{r.score}%</td><td>{view==='compare' ? (baseline[i].issues.length?'Fail':'Pass')+' → '+(r.issues.length?'Fail':'Pass') : <Badge variant={r.issues.length ? 'warning-light' : 'success-light'}>{r.issues.join(' · ') || 'Pass'}</Badge>}</td></tr>)}</tbody></table><small id={id}>Score uses word-set F1. Latency values come from local sample cases.</small></section></Card>
}
