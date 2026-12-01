import { useState } from 'react'
import { Template, downloadText } from './common'

const stages = ['Planner', 'Writer', 'Reviewer']
export function DispatchRoom() {
  const [task, setTask] = useState('Organize a public drawing session')
  const [pieces, setPieces] = useState<string[]>([])
  const [review, setReview] = useState('')
  function advance() {
    const responses = ['Prepare a checklist for “' + task.trim() + '”: define scope, select materials and name a coordinator.',
      'Brief: ' + task.trim() + '\n\n' + pieces[0] + '\n\nCoordinator: ______\nReview date: ______',
      review.trim()]
    setPieces(p => [...p, responses[p.length]])
  }
  return <Template title="Dispatch room" label="Agent workflow"><div className="lab-pane">
    <label>Work request<input readOnly={pieces.length > 0} value={task} onChange={e => setTask(e.target.value)} /></label>
    {stages.map((s, i) => <div className="lab-note" key={s}><span><b>{s}</b><br/>{pieces[i] || (i === pieces.length ? 'Ready for handoff' : 'Waiting')}</span></div>)}
    {pieces.length === 2 && <label>Review decision<textarea value={review} onChange={e => setReview(e.target.value)} placeholder="Record edits or approve this brief" /></label>}
    <div className="lab-actions">{pieces.length < 3 ? <button className="lab-primary" disabled={!task.trim() || (pieces.length === 2 && !review.trim())} onClick={advance}>Run {stages[pieces.length].toLowerCase()} step</button> :
      <button onClick={() => downloadText('dispatch-brief.md', pieces.join('\n\n'))}>Export handoff</button>}
      {pieces.length > 0 && <button onClick={() => {setPieces([]); setReview('')}}>Start again</button>}
    </div>
  </div></Template>
}
