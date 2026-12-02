import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Template } from './common'

const cases = [
  { id: 'T-104', subject: 'Workshop date change', name: 'Avery', message: 'I booked the mapmaking workshop for Thursday. Could I come on Saturday instead?', policy: 'One transfer per booking. Check availability before confirming.', reply: 'Please send your booking reference so I can check the Saturday session. We can transfer your place once availability is confirmed.' },
  { id: 'T-108', subject: 'Missing supply list', name: 'Noor', message: 'I signed up for the printing class. What should I bring along?', policy: 'Ink, plates and paper are supplied. Participants bring an apron.', reply: 'We provide ink, plates and paper for the printing class. Bring an apron or clothing suitable for ink.' },
  { id: 'T-112', subject: 'Step-free entrance', name: 'Ren', message: 'Is there a step-free route to the evening lecture?', policy: 'The south entrance has level access. Reception staff can meet visitors there.', reply: 'Use the south entrance for level access to the lecture. Let us know your arrival time if you would like reception to meet you.' },
]
type CaseState = { draft: string; resolved: boolean }
const emptyCase = { draft: '', resolved: false }
export function SupportDesk() {
  const [id, select] = useState(cases[0].id)
  const [records, update] = useState<Record<string, CaseState>>({})
  const active = cases.find(t => t.id === id)!
  const item = records[id] ?? emptyCase
  function patch(fields: Partial<CaseState>) { update(v => ({ ...v, [id]: { ...(v[id] ?? emptyCase), ...fields } })) }
  const done = cases.filter(t => records[t.id]?.resolved).length
  return <Template title="Studio reception" label="Support desk">
    <div className="lab-split"><aside className="lab-rail"><h4>Inbox</h4>
      {cases.map(t => <Button variant="outline" key={t.id} className="lab-row" aria-pressed={t.id === id} onClick={() => select(t.id)}><small>{t.id} · {records[t.id]?.resolved ? 'Resolved' : 'Open'}</small>{t.subject}</Button>)}
    </aside>
    <div className="lab-pane"><small>Request from {active.name}</small><h3>{active.subject}</h3><p>{active.message}</p>
      <details key={active.id}><summary>Desk handbook</summary><p>{active.policy}</p></details>
      <label>{item.resolved ? 'Recorded reply' : 'Reply draft'}<Textarea readOnly={item.resolved} value={item.draft} onChange={e => patch({ draft: e.target.value })} placeholder="Prepare a reply for review" /></label>
      <div className="lab-actions">{item.resolved ? <Button variant="outline" onClick={() => patch({ resolved: false })}>Reopen case</Button> : <>
        <Button variant="outline" disabled={Boolean(item.draft.trim())} onClick={() => patch({ draft: 'Hi ' + active.name + ',\n\n' + active.reply })}>Draft from handbook</Button>
        <Button className="lab-primary" disabled={!item.draft.trim()} onClick={() => patch({ resolved: true })}>Record &amp; resolve</Button></>}
      </div></div></div><div className="lab-bottom" role="status">{done} of {cases.length} cases resolved locally</div>
  </Template>
}
