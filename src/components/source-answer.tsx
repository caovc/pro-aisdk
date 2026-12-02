import { useState } from 'react'
import { GatewayDraft } from '../templates/GatewayDraft'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Card } from '../ui/card'
import { CitedAnswer } from './answers'
import { KnowledgeSources } from './knowledge-sources'
import { citeSources, savedSources } from './source-passages'
import brief from './release-notes.md?raw'

const example = { id:'studio-release', name:'Studio release brief', body:brief }

export function SourceAnswer() {
  const [files, setFiles] = useState(savedSources)
  const [question, setQuestion] = useState('Who verifies rollback instructions?')
  const [asked, setAsked] = useState('')
  const [parts, setParts] = useState<ReturnType<typeof citeSources>>([])
  const [summary, setSummary] = useState('')
  return <Card className="aui-panel aui-stack ar-card">
    <details><summary>Manage answer sources</summary><KnowledgeSources initial={[]} onStore={setFiles}/></details>
    <form className="aui-stack" onSubmit={event => {
      event.preventDefault()
      setParts(citeSources([...files, example], question)); setAsked(question.trim()); setSummary('')
    }}>
      <label>Question for your sources<Input value={question} onChange={event=>setQuestion(event.target.value)} maxLength={500}/></label>
      <div className="aui-row aui-between aui-wrap"><small>{files.length + 1} documents · includes Studio release brief</small>
        <Button type="submit" size="sm" disabled={!question.trim()}>Find supporting passages</Button></div>
    </form>
    {asked && <><strong>{asked}</strong>{parts.length ? <>
      <CitedAnswer parts={parts}/>
      <GatewayDraft key={JSON.stringify([asked,parts.map(p=>p.text)])} label="Synthesize evidence with a model"
        prompt={'Answer the question using only the quoted evidence. If the evidence is incomplete, say so.\nQuestion: ' + asked +
          '\n' + parts.map((p,i)=>'[' + (i+1) + '] ' + p.source.title + ', line ' + p.source.location.line + ': ' + p.text.slice(0,720)).join('\n')}
        accept={setSummary}/>
      {summary && <section aria-label="Model synthesis"><strong>Model synthesis</strong><p>{summary}</p></section>}
    </> : <p role="status">No supporting passages matched this question.</p>}</>}
  </Card>
}
