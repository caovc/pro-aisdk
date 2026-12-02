import { useState } from 'react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Panel, Segments } from './ui'
import './quality-trend.css'

type Review = { score: number; question: string; reason: string }
const good = [84, 86, 83, 85, 84, 86, 85, 84]
const drop = [84, 86, 83, 85, 84, 70, 72, 71]
const questions = [
  'When does the desk open?', 'Which binding is available?', 'Where are the cover proofs?',
  'Is collection available?', 'Which press is ready?', 'Can I collect the proof today?',
  'How long does binding take?', 'Can I change the cover stock?',
]
const notes = [
  'Cited the posted hours.', 'Named both binding options.', 'Included the shelf and the edition.',
  'Matched the dispatch note.', 'Checked the production calendar.', 'Omitted the afternoon collection cutoff.',
  'Quoted the rush estimate for a standard edition.', 'Omitted the weight limit for recycled stock.',
]
function sample(healthy: boolean) {
  return (healthy ? good : drop).map((score,i) => ({score,question:questions[i],reason:healthy && i>4 ? 'Matched the current studio reference.' : notes[i]}))
}
function parseReviews(input: string): Review[] {
  const data:unknown=JSON.parse(input)
  if (!Array.isArray(data) || data.length<3 || data.length>96 || !data.every(row => row && typeof row.score === 'number' && Number.isFinite(row.score) && row.score>=0 && row.score<=100 && typeof row.question==='string' && row.question.trim() && typeof row.reason==='string'))
    throw new Error('Use 3–96 review records with a score from 0 to 100, a question and a reason.')
  return data.map(({score,question,reason})=>({score,question:question.slice(0,500),reason:reason.slice(0,1000)}))
}

export function QualityDrop() {
  const [uploaded,setUploaded]=useState<Review[]>(()=>{
    try { return parseReviews(localStorage.getItem('fieldwork.review.history.v1') || '') } catch { return [] }
  })
  const [mode,setMode]=useState('Model change')
  const [selected,setSelected]=useState<number|null>(null)
  const [error,setError]=useState('')
  const reviews=mode==='Imported' ? uploaded : sample(mode==='Recovered'||mode==='Steady')
  const last=reviews.length-1
  const baselineRows=reviews.slice(0,Math.min(5,Math.ceil(reviews.length/2)))
  const baseline=Math.round(baselineRows.reduce((total,r)=>total+r.score,0)/baselineRows.length)
  const delta=baseline-reviews[last].score
  const low=Math.min(...reviews.map(r=>r.score),baseline)-4,high=Math.max(...reviews.map(r=>r.score),baseline)+4
  const x=(i:number)=>10+350*i/last
  const y=(score:number)=>8+62*(high-score)/(high-low)
  const line=(start:number,end:number)=>reviews.slice(start,end+1).map((r,i)=>x(i+start)+','+y(r.score)).join(' ')
  const split=reviews.findIndex((r,i)=>i>=baselineRows.length && baseline-r.score>=6)
  const weak=reviews.map((r,i)=>({...r,index:i})).filter(r=>baseline-r.score>=6).sort((a,b)=>a.score-b.score).slice(0,3)
  function choose(name:string) {setMode(name);setSelected(null);setError('')}
  async function importFile(file:File) {
    try {
      if(file.size>256*1024)throw new Error('Choose a JSON file under 256 KiB.')
      const rows=parseReviews(await file.text())
      setUploaded(rows)
      try { localStorage.setItem('fieldwork.review.history.v1',JSON.stringify(rows)) } catch { /* The current tab retains the data. */ }
      choose('Imported')
    } catch(e) {setError(e instanceof SyntaxError?'Enter valid JSON review records.':(e as Error).message)}
  }
  return <div className="aw-demo aw-quality">
    <Segments label="Quality trend" values={['Model change','Recovered','No clear cause','Steady',...(uploaded.length?['Imported']:[])]} value={mode} onChange={choose}/>
    <Panel title="Quality trend" aside={<small>{reviews.length} reviews</small>}>
      <div className="aw-quality-score"><span><strong>{reviews[last].score}</strong> / usually {baseline}</span>
        <Badge variant={delta>=6?'warning':'secondary'}>{delta>=6?delta+' points lower':'Within range'}</Badge></div>
      <p>Accuracy across reviewed answers</p>
      <svg className="aw-quality-chart" viewBox="0 0 372 84" role="img" aria-label={'Review scores: '+reviews.map(r=>r.score).join(', ')}>
        <line x1="10" x2="360" y1={y(baseline)} y2={y(baseline)} stroke="#b9bdb9" strokeDasharray="3 3"/>
        <polyline points={line(0,split<0?last:split-1)} stroke="#8a9490" fill="none" strokeWidth="2"/>
        {split>=0 && <><line x1={x(split)} x2={x(split)} y1="5" y2="76" stroke="#c7c9c6" strokeDasharray="2 3"/>
          <polyline points={line(split-1,last)} stroke="#c65d2a" fill="none" strokeWidth="2"/></>}
        <circle cx={x(selected??last)} cy={y(reviews[selected??last].score)} r="3" fill={delta>=6?'#c65d2a':'#3c826c'} />
      </svg>
      {mode==='Model change' && <div className="aw-quality-change"><small>Changed before the drop</small><p>Switched to the fast model</p></div>}
      {mode==='No clear cause' && <p>The review trend fell without a matching deployment.</p>}
      {weak.length>0 && <section aria-label="Lower-scoring answers"><h4>Answers to inspect</h4>{weak.map(r=>
        <Button key={r.index} size="sm" variant="ghost" className="aw-quality-review" aria-pressed={selected===r.index}
          onClick={()=>setSelected(selected===r.index?null:r.index)}>
          <span><strong>{r.question}</strong><small>{r.reason}</small></span><b>{r.score}</b>
        </Button>)}</section>}
      {selected!==null && <p role="status">Review {selected+1} scored {reviews[selected].score} against the baseline of {baseline}.</p>}
      <details><summary>Import review history</summary><p>Supply chronological JSON records with score, question and reason fields.</p>
        <input type="file" accept=".json,application/json" aria-label="Review history JSON" onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);e.target.value=''}}/>
        {error && <p role="alert">{error}</p>}</details>
      {mode==='Model change' && <div className="aw-quality-footer"><small>Restore the studio evaluation preset</small>
        <Button size="sm" className="aw-primary" onClick={()=>choose('Recovered')}>Roll back model</Button></div>}
      {mode==='Recovered' && <small role="status">Previous model restored for this preview.</small>}
    </Panel>
  </div>
}
