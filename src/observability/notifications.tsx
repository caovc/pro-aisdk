import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import { Notebook } from './surface'

interface Notice {
  id: string
  title: string
  description: string
  unread: boolean
  archived: boolean
}

const inboxSeed: Notice[] = [
  { id: 'baseline', title: 'Baseline review ready', description: 'The pickup baseline passed all four active test cases.', unread: true, archived: false },
  { id: 'handoff', title: 'Handoff notes updated', description: 'A teammate added the Friday pickup window to the handoff.', unread: true, archived: false },
  { id: 'routing', title: 'Routing group created', description: 'Checks for pickup locations are now grouped under Routing.', unread: false, archived: false },
]
const folders = ['Inbox', 'Unread', 'Archived'] as const
type Folder = typeof folders[number]

export function NotificationCenter() {
  const [items, setItems] = useState(inboxSeed)
  const [folder, setFolder] = useState<Folder>('Inbox')
  const [selected, setSelected] = useState<string>()
  const [message, setMessage] = useState('')
  const unread = items.filter(item => item.unread && !item.archived).length
  const notices = items.filter(item => folder === 'Archived' ? item.archived : !item.archived && (folder !== 'Unread' || item.unread))

  function update(item: Notice, patch: Partial<Notice>, result: string) {
    setItems(items.map(candidate => candidate.id === item.id ? { ...candidate, ...patch } : candidate))
    setMessage(result)
  }

  return <Notebook title="Workspace inbox" context={`${unread} unread`}>
    <div className="fwo-actions" aria-label="Inbox folders">
      <Button variant="outline" disabled={!unread} onClick={()=>{setItems(items.map(item=>item.archived?item:{...item,unread:false}));setMessage('Inbox marked as read.')}}>Mark all read</Button>
      {folders.map(view => <Button variant="ghost" type="button" key={view} aria-pressed={view === folder} onClick={() => { setFolder(view); setSelected(undefined) }}>{view}</Button>)}
    </div>
    {notices.length ? <ul className="fwo-rows">{notices.map(item => <li key={item.id}>
      <div className="fwo-row-head">
        <Button variant="outline" type="button" aria-expanded={selected === item.id} onClick={() => setSelected(selected === item.id ? undefined : item.id)}>{item.title}</Button>
        <span className="fwo-meta">{item.unread ? 'Unread' : 'Read'}</span>
      </div>
      {selected === item.id ? <p>{item.description}</p> : null}
      <div className="fwo-actions">
        <Button variant="ghost" type="button" aria-label={`Mark ${item.title} as ${item.unread ? 'read' : 'unread'}`} onClick={() => update(item, { unread: !item.unread }, item.unread ? 'Marked as read.' : 'Marked as unread.')}>{item.unread ? 'Mark read' : 'Mark unread'}</Button>
        <Button variant="ghost" type="button" aria-label={`${item.archived ? 'Restore' : 'Archive'} ${item.title}`} onClick={() => update(item, { archived: !item.archived }, item.archived ? 'Restored to inbox.' : 'Archived notification.')}>{item.archived ? 'Restore' : 'Archive'}</Button>
      </div>
    </li>)}</ul> : <p className="fwo-empty">No notifications in this folder.</p>}
    <p role="status">{message}</p>
  </Notebook>
}

const topics = ['Evaluation finished', 'Pass rate dropped', 'Workspace changes'] as const
const channels = ['In-app', 'Email'] as const
type Topic = typeof topics[number]
type Channel = typeof channels[number]
type Preferences = Record<Topic, Channel[]>
const initialPreferences: Preferences = {
  'Evaluation finished': ['In-app'],
  'Pass rate dropped': ['In-app', 'Email'],
  'Workspace changes': [],
}

export function NotificationPreferences() {
  const [preferences, setPreferences] = useState(initialPreferences)
  const [topic, setTopic] = useState<Topic>(topics[0])
  const [test, setTest] = useState('')

  function toggle(item: Topic, channel: Channel) {
    const enabled = preferences[item]
    setPreferences({ ...preferences, [item]: enabled.includes(channel) ? enabled.filter(value => value !== channel) : [...enabled, channel] })
    setTest('')
  }

  function preview() {
    const enabled = preferences[topic]
    setTest(enabled.length ? `“${topic}” would use ${enabled.join(' and ')}.` : `“${topic}” would be muted.`)
  }

  return <Notebook title="Event delivery preferences" context="Local preview">
    <table className="fwo-matrix"><thead><tr><th>Event</th>{channels.map(channel=><th key={channel}>{channel}</th>)}</tr></thead><tbody>
      {topics.map(item => <tr key={item}><th>{item}</th>{channels.map(channel => <td key={channel}>
        <input type="checkbox" aria-label={`${item}: ${channel}`} checked={preferences[item].includes(channel)} onChange={() => toggle(item, channel)} />
      </td>)}</tr>)}
    </tbody></table>
    <label>Preview an event<select value={topic} onChange={event => { setTopic(event.target.value as Topic); setTest('') }}>
      {topics.map(item => <option key={item}>{item}</option>)}
    </select></label>
    <div className="fwo-actions"><Button variant="outline" type="button" className="fwo-primary" onClick={preview}>Preview delivery</Button></div>
    <p role="status">{test}</p>
  </Notebook>
}

function minutes(value: string) {
  const [hours, mins] = value.split(':').map(Number)
  return hours * 60 + mins
}

export function QuietHours() {
  const [enabled, setEnabled] = useState(true)
  const [start, setStart] = useState('21:00')
  const [end, setEnd] = useState('07:00')
  const [previewTime, setPreviewTime] = useState('23:30')
  const startMinute = minutes(start)
  const endMinute = minutes(end)
  const previewMinute = minutes(previewTime)
  const valid = [startMinute, endMinute, previewMinute].every(Number.isFinite) && startMinute !== endMinute
  const within = startMinute < endMinute
    ? previewMinute >= startMinute && previewMinute < endMinute
    : previewMinute >= startMinute || previewMinute < endMinute

  let decision = 'Quiet hours are off. The notification would be delivered.'
  if (enabled && !valid) decision = 'Enter different start and end times and a preview time.'
  if (enabled && valid) decision = within
    ? `At ${previewTime} UTC a notification would be held until ${end} UTC.`
    : `At ${previewTime} UTC a notification would be delivered.`

  return <Notebook title="Quiet hours schedule" context="UTC">
    <p className="fwo-headline">{enabled ? start+' – '+end+' UTC' : 'Delivery unrestricted'}</p><label className="fwo-check"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />Enable quiet hours</label>
    <div className="fwo-columns">
      <label>Start time<Input type="time" disabled={!enabled} value={start} onChange={event => setStart(event.target.value)} /></label>
      <label>End time<Input type="time" disabled={!enabled} value={end} onChange={event => setEnd(event.target.value)} /></label>
    </div>
    <label>Preview time<Input type="time" value={previewTime} onChange={event => setPreviewTime(event.target.value)} /></label>
    <p role="status" className="fwo-result">{decision}</p>
  </Notebook>
}
