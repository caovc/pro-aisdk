import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { downloadText, Template } from './common'

const formats = {
  'Workshop invitation': ['Why join', 'What we will make', 'How to prepare'],
  'Project update': ['What changed', 'What we learned', 'Next review'],
  'Field report': ['Setting', 'Observation', 'Follow-up'],
}
type Format = keyof typeof formats
export function EditorialStudio() {
  const [title, setTitle] = useState('A neighbourhood map exchange')
  const [brief, setBrief] = useState('Invite neighbours to sketch a route they love and swap it with someone new.')
  const [format, setFormat] = useState<Format>('Workshop invitation')
  const [outline, setOutline] = useState<string[]>([])
  const [article, setArticle] = useState('')
  const [step, setStep] = useState(0)
  const steps = ['Brief', 'Outline', 'Manuscript']
  function makeDraft() {
    const body = [
      brief.trim(),
      ...(format === 'Workshop invitation' ? ['Bring one example that illustrates “' + title.trim() + '”. Use it as the starting point for a shared exercise.', 'Bring a notebook and a question you would like to explore together.'] :
        format === 'Project update' ? ['Compare the outcome with the original brief and record one lesson for the team.', 'Choose an owner for the next review and agree on one outcome to measure.'] :
        ['Record a concrete detail from the visit and add the context that helps readers interpret it.', 'Return to the site and check whether the same pattern appears again.']),
    ]
    setArticle('# ' + title.trim() + '\n\n' + outline.map((h, i) => '## ' + h.trim() + '\n\n' + body[i]).join('\n\n'))
    setStep(2)
  }
  return <Template title="Copy room" label="Editorial studio">
    <ol className="lab-steps">{steps.map((s, i) => <li key={s} aria-current={step === i ? 'step' : undefined}>{s}</li>)}</ol>
    <div className="lab-pane">{step === 0 ? <>
      <label>Working title<Input value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label>Format<select aria-label="Format" value={format} onChange={e => setFormat(e.target.value as Format)}>{Object.keys(formats).map(f => <option key={f}>{f}</option>)}</select></label>
      <label>Editorial brief<Textarea value={brief} onChange={e => setBrief(e.target.value)} /></label>
      <Button className="lab-primary" disabled={!title.trim() || !brief.trim()} onClick={() => { setOutline([...formats[format]]); setStep(1) }}>Build outline</Button>
    </> : step === 1 ? <>
      <h3>{title}</h3>{outline.map((value, i) => <label key={i}>Section {i + 1}<Input value={value} onChange={e => setOutline(v => v.map((t, j) => i === j ? e.target.value : t))} /></label>)}
      <div className="lab-actions"><Button variant="outline" onClick={() => setStep(0)}>Edit brief</Button><Button className="lab-primary" disabled={outline.some(s => !s.trim())} onClick={makeDraft}>Create manuscript</Button></div>
    </> : <>
      <label>Manuscript<Textarea aria-label="Manuscript" className="lab-document" value={article} onChange={e => setArticle(e.target.value)} /></label>
      <small>{article.trim().split(/\s+/).filter(Boolean).length} words · Markdown</small>
      <div className="lab-actions"><Button variant="outline" onClick={() => setStep(1)}>Revise outline</Button><Button className="lab-primary" disabled={!article.trim()} onClick={() => downloadText('manuscript.md', article)}>Download manuscript</Button></div>
    </>}</div>
  </Template>
}
