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
  return <Template title="Dispatch room" label="Agent workflow"><div className="lab-dispatch"><div className="lab-pane">
    <label>Work request<input readOnly={pieces.length > 0} value={task} onChange={e => setTask(e.target.value)} /></label>
    <h4>Handoff</h4>
    {pieces.length > 0 ? <pre className="lab-artifact" aria-live="polite">{pieces[Math.min(pieces.length, 2) - 1]}</pre> :
      <p>Run the planner to prepare a checklist for the writer.</p>}
    {pieces.length === 2 && <label>Review decision<textarea value={review} onChange={e => setReview(e.target.value)} placeholder="Record edits or approve this brief" /></label>}
    <div className="lab-actions">{pieces.length < 3 ? <button className="lab-primary" disabled={!task.trim() || (pieces.length === 2 && !review.trim())} onClick={advance}>Run {stages[pieces.length].toLowerCase()} step</button> :
      <button onClick={() => downloadText('dispatch-brief.md', pieces.join('\n\n'))}>Export handoff</button>}
      {pieces.length > 0 && <button onClick={() => {setPieces([]); setReview('')}}>Start again</button>}
    </div>
  </div><aside className="lab-trace" aria-label="Workflow trace"><h4>Workflow trace</h4>
    <ol>{stages.map((stage, i) => <li key={stage} aria-current={i === pieces.length ? 'step' : undefined}><span>{stage}</span><small>{pieces[i] ? 'Completed' : i === pieces.length ? 'Ready for handoff' : 'Waiting'}</small></li>)}</ol>
    {pieces.length === 3 && <p>{pieces[2]}</p>}</aside></div></Template>
}
