import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import type { DemoEntry } from '../catalog-types'
import { Card, Segments, Switch, downloadText, useLocal } from './ui'

const controlConversations = [
  { id:'handoff', subject:'Review the release handoff' },
  { id:'proof', subject:'Inspect the proof changes' },
  { id:'notes', subject:'Summarize the notebook' },
  { id:'usage', subject:'Check the current usage' },
]

function DataControls() {
  const [preferences, setPreferences] = useLocal('sample-data-controls', {
    training: false, history: true, chats: controlConversations as typeof controlConversations | number,
  })
  const chats = Array.isArray(preferences.chats) ? preferences.chats : controlConversations.slice(0, preferences.chats)
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState('')
  return <Card title="Sample data controls">
    <Switch label="Allow training" detail="Controls the training field in the example request." enabled={preferences.training} onChange={(training) => setPreferences({ ...preferences, training })} />
    <Switch label="Keep new history" detail="Controls whether the example records new conversations." enabled={preferences.history} onChange={(history) => setPreferences({ ...preferences, history })} />
    <div className="fww-row fww-between"><span><strong>Export sample data</strong><small className="fww-subtext">{chats.length} sample conversations</small></span>
      <Button variant="outline" type="button" onClick={() => {
        downloadText('fieldwork-sample-preferences.json', JSON.stringify({ ...preferences, chats }, null, 2))
        setNotice('Sample preferences exported.')
      }}>Export JSON</Button></div>
    <div className="fww-row fww-between"><strong>Delete sample conversations</strong><Button variant="outline" type="button" disabled={!chats.length} onClick={() => setConfirm(true)}>Review deletion</Button></div>
    {confirm ? <div className="fww-panel fww-stack" aria-label="Confirm sample deletion"><p>Remove all {chats.length} sample conversations from this data view?</p>
      <div className="fww-row"><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="outline" className="fww-primary" onClick={() => {
        setPreferences({ ...preferences, chats: [] }); setConfirm(false); setNotice('Sample conversations deleted.')
      }}>Delete sample data</Button></div>
    </div> : null}
    <pre className="fww-code">{JSON.stringify({ allowTraining: preferences.training, saveHistory: preferences.history }, null, 2)}</pre>
    {notice ? <small role="status">{notice}</small> : null}
  </Card>
}

type MemoryGroup = 'Preferences' | 'Work' | 'Projects'
type Memory = { id: number; group: MemoryGroup; text: string }
const memoryGroups = ['Preferences', 'Work', 'Projects'] as const
const memorySeed: Memory[] = [
  { id: 1, group:'Preferences', text:'Lead with the decision and keep examples short.' },
  { id: 2, group:'Work', text:'Reviews press proofs and label changes.' },
  { id: 3, group:'Projects', text:'Import releases require a duplicate-row review.' },
]
function MemoryManager() {
  const [memory, setMemory] = useLocal<Memory[]>('memory', memorySeed)
  const [text, setText] = useState('')
  const [group, setGroup] = useState<MemoryGroup>('Preferences')
  const [edit, setEdit] = useState<number>()
  const [confirm, setConfirm] = useState(false)
  return <Card title="Workspace memory" tools={<small>{memory.length} entries</small>}>
    {memoryGroups.map((category) => {
      const rows = memory.filter((item) => item.group === category)
      if (!rows.length) return null
      return <section className="fww-stack" key={category} aria-label={category}><h4>{category}</h4>
        <ul className="fww-list">{rows.map((item) => <li key={item.id} className="fww-row fww-between">
          <span>{item.text}</span><div className="fww-row">
            <Button variant="ghost" aria-label={'Edit ' + item.text} onClick={() => { setEdit(item.id); setText(item.text); setGroup(item.group) }}>Edit</Button>
            <Button variant="ghost" aria-label={'Forget ' + item.text} onClick={() => setMemory((previous) => previous.filter((entry) => entry.id !== item.id))}>Forget</Button>
          </div>
        </li>)}</ul>
      </section>
    })}
    {!memory.length ? <p>No memories saved.</p> : null}
    <form className="fww-stack fww-panel" onSubmit={(event) => {
      event.preventDefault()
      if (!text.trim()) return
      setMemory((previous) => edit === undefined ? [...previous, { id: Math.max(0, ...previous.map((entry) => entry.id)) + 1, group, text: text.trim() }]
        : previous.map((entry) => entry.id === edit ? { ...entry, group, text: text.trim() } : entry))
      setEdit(undefined); setText('')
    }}>
      <label>Category<select aria-label="Memory category" value={group} onChange={(event) => setGroup(event.target.value as MemoryGroup)}>{memoryGroups.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Memory text<Input value={text} maxLength={160} onChange={(event) => setText(event.target.value)} /></label>
      <Button className="fww-primary" type="submit" disabled={!text.trim()}>{edit === undefined ? 'Add memory' : 'Save memory'}</Button>
    </form>
    {confirm ? <div className="fww-row"><span>Forget every saved entry?</span><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="outline" className="fww-primary" onClick={() => {
      setMemory([]); setConfirm(false); setText(''); setEdit(undefined)
    }}>Confirm forget all</Button></div> : <Button variant="outline" type="button" disabled={!memory.length} onClick={() => setConfirm(true)}>Forget all</Button>}
  </Card>
}

interface LocalTask { id: number; title: string; cadence: string; enabled: boolean; status?: 'failed' | 'finished' }
const taskSeeds: LocalTask[] = [
  { id:1, title:'Collect proof approvals', cadence:'Every weekday', enabled:true },
  { id:2, title:'Review failed imports', cadence:'Every hour', enabled:true, status:'failed' },
  { id:3, title:'Summarize weekly notes', cadence:'Every Monday', enabled:false },
]
const taskViews = ['All', 'Active', 'Paused'] as const

function ScheduledTasks() {
  const [tasks, setTasks] = useLocal('scheduled-tasks', taskSeeds)
  const [filter, setFilter] = useState<typeof taskViews[number]>('All')
  const [add, setAdd] = useState(false)
  const [title, setTitle] = useState('')
  const [cadence, setCadence] = useState('Every weekday')
  const shown = tasks.filter((task) => filter === 'All' || task.enabled === (filter === 'Active'))
  function modify(id: number, patch: Partial<LocalTask>) { setTasks((previous) => previous.map((task) => task.id === id ? { ...task, ...patch } : task)) }
  return <Card title="Scheduled tasks" tools={<Button variant="outline" aria-expanded={add} onClick={() => setAdd(!add)}>{add ? 'Close form' : 'Add task'}</Button>}>
    <Segments label="Task filter" items={taskViews} selected={filter} onSelect={setFilter} />
    <p>{tasks.filter((task) => task.enabled).length} active · {tasks.filter((task) => task.status === 'failed').length} failed</p>
    {add ? <form className="fww-panel fww-stack" onSubmit={(event) => {
      event.preventDefault()
      if (!title.trim()) return
      setTasks((previous) => [...previous, { id: Math.max(0, ...previous.map((item) => item.id)) + 1, title: title.trim(), cadence, enabled: true }])
      setTitle(''); setFilter('All'); setAdd(false)
    }}>
      <label>Task name<Input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Repeat<select aria-label="Repeat" value={cadence} onChange={(event) => setCadence(event.target.value)}>{['Every weekday','Every hour','Every Monday'].map((item) => <option key={item}>{item}</option>)}</select></label>
      <Button type="submit" className="fww-primary" disabled={!title.trim()}>Save task</Button>
    </form> : null}
    <ul className="fww-list">{shown.map((task) => <li key={task.id} className="fww-stack">
      <Switch label={task.title} enabled={task.enabled} onChange={(enabled) => modify(task.id, {enabled})}
        detail={task.cadence + (task.enabled ? '' : ' · Paused')} />
      {task.status ? <small className={task.status === 'failed' ? 'fww-error' : ''}>{task.status === 'failed' ? 'Last sample run failed' : 'Last sample run completed'}</small> : null}
      {task.enabled ? <div><Button variant="outline" onClick={() => modify(task.id, {status:'finished'})}>{task.status === 'failed' ? 'Retry ' + task.title : 'Run ' + task.title}</Button></div> : null}
    </li>)}</ul>
    {!shown.length ? <p>No tasks in this view.</p> : null}
  </Card>
}

const skills = [
  { title:'Release brief', owner:'Your skills', description:'Turn check results into a short release brief.', tool:'Read sample checks', files:['release.md','template.txt'], version:'1.4' },
  { title:'Proof note', owner:'Your skills', description:'Sort proof comments by panel and severity.', tool:'Read proof notes', files:['proof.md'], version:'1.2' },
  { title:'Handoff digest', owner:'Discover', description:'Write a handoff from an open thread.', tool:'Read transcript', files:['handoff.md','examples.txt'], version:'2.0' },
  { title:'Interview review', owner:'Discover', description:'Group observations from a set of interviews.', tool:'Read interviews', files:['interviews.md'], version:'1.0' },
]
const skillFilters = ['Your skills', 'Discover'] as const
function SkillLibrary() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState<typeof skillFilters[number]>('Your skills')
  const [enabled, setEnabled] = useLocal<string[]>('enabled-skills', ['Release brief'])
  const [added, setAdded] = useLocal<string[]>('installed-skills', [])
  const visible = skills.filter((skill) => (list === 'Your skills' ? skill.owner === 'Your skills' || added.includes(skill.title) : skill.owner === 'Discover')
    && skill.title.toLowerCase().includes(query.trim().toLowerCase()))
  return <Card title="Skills library">
    <Segments label="Skill library view" items={skillFilters} selected={list} onSelect={setList}/>
    <Input type="search" aria-label="Search skills" value={query} placeholder="Search skills…" onChange={(event) => setQuery(event.target.value)}/>
    <ul className="fww-list">{visible.map((skill) => <li key={skill.title} className="fww-stack">
      {list === 'Your skills' ? <Switch label={skill.title} detail={skill.description} enabled={enabled.includes(skill.title)}
        onChange={(checked) => setEnabled(checked ? [...enabled, skill.title] : enabled.filter((item) => item !== skill.title))} />
        : <div className="fww-row fww-between"><span><strong>{skill.title}</strong><small className="fww-subtext">{skill.description}</small></span>
          <Button variant="outline" disabled={added.includes(skill.title)} onClick={() => setAdded([...added, skill.title])}>{added.includes(skill.title) ? 'Added' : 'Add ' + skill.title}</Button></div>}
      <a href="#skill-detail" onClick={() => {
        try { localStorage.setItem('fieldwork:workspace:v1:active-skill', JSON.stringify(skill.title)) } catch { /* Open the default sample. */ }
      }}>Open skill detail</a>
    </li>)}</ul>
    {!visible.length ? <p>No matching skills.</p> : null}
  </Card>
}

const skillModes = ['Tools and files','Instructions','Sensitive action'] as const
function SkillDetail() {
  const [mode, setMode] = useState<typeof skillModes[number]>('Tools and files')
  const [active, setActive] = useLocal('active-skill', '')
  const [enabled, setEnabled] = useLocal('skill-detail-enabled', true)
  const [version, setVersion] = useLocal('skill-detail-version', '1.4')
  const [open, setOpen] = useState('')
  const current = skills.find((skill) => skill.title === active) ?? (mode === 'Tools and files' ? skills[0] : mode === 'Instructions' ? skills[1] : skills[2])
  return <div className="fww-standalone fww-stack">
    <Segments label="Skill type" items={skillModes} selected={mode} onSelect={(value) => { setMode(value); setActive(''); setOpen('') }} />
    <Card title={current.title} tools={<small>v{mode === 'Tools and files' ? version : current.version}</small>}>
      <Switch label="Enable sample skill" enabled={enabled} onChange={setEnabled} />
      <p>{current.description}</p>
      {mode === 'Sensitive action' ? <p className="fww-error">This sample requires review before any external action.</p> : null}
      <div><strong>Available resource</strong><p>{mode === 'Instructions' ? 'Instructions only' : current.tool}</p></div>
      <ul className="fww-list">{current.files.map((file) => <li key={file} className="fww-stack">
        <Button variant="outline" className="fww-list-button" aria-expanded={file === open} onClick={() => setOpen(file === open ? '' : file)}>{file}</Button>
        {file === open ? <pre className="fww-code">{file.endsWith('.md') ? '# ' + current.title + '\n\n' + current.description : 'Include the result, evidence and next action.'}</pre> : null}
      </li>)}</ul>
      {mode === 'Tools and files' ? <Button variant="outline" type="button" className="fww-primary" disabled={version === '1.5'} onClick={() => setVersion('1.5')}>{version === '1.5' ? 'Updated to 1.5' : 'Update sample skill'}</Button> : null}
    </Card>
  </div>
}

const extensions = [
  { title:'Team relay', kind:'Communication', info:'Read messages from selected sample channels.' },
  { title:'Work tracker', kind:'Engineering', info:'Find tasks and release review checklists.' },
  { title:'Proof files', kind:'Design', info:'Collect notes from annotated press proofs.' },
  { title:'Usage ledger', kind:'Data', info:'Read sample token and run counts.' },
  { title:'Workspace notebook', kind:'Data', info:'Search handoffs and source excerpts.' },
]
const extensionFilters = ['All','Communication','Engineering','Design','Data'] as const
function ExtensionDirectory() {
  const [filter, setFilter] = useState<typeof extensionFilters[number]>('All')
  const [query, setQuery] = useState('')
  const [enabled, setEnabled] = useLocal<string[]>('extensions', ['Work tracker'])
  const shown = extensions.filter((item) => (filter === 'All' || filter === item.kind) && item.title.toLowerCase().includes(query.trim().toLowerCase()))
  return <Card title="Connector directory" wide tools={<small>{enabled.length} added</small>}>
    <Input type="search" placeholder="Find a connector…" aria-label="Search connectors" value={query} onChange={(event) => setQuery(event.target.value)}/>
    <Segments label="Connector category" items={extensionFilters} selected={filter} onSelect={setFilter} />
    <div className="fww-split">{shown.map((item) => <article key={item.title} className="fww-panel fww-stack">
      <div className="fww-row fww-between"><strong>{item.title}</strong><small>{item.kind}</small></div><p>{item.info}</p>
      <Button variant="ghost" aria-pressed={enabled.includes(item.title)} onClick={() => setEnabled((previous) => (
        previous.includes(item.title) ? previous.filter((title) => title !== item.title) : [...previous, item.title]
      ))}>{enabled.includes(item.title) ? 'Remove ' + item.title : 'Add ' + item.title}</Button>
    </article>)}</div>
    {!shown.length ? <p>No connectors match.</p> : null}
  </Card>
}

export const settingsEntries: DemoEntry[] = [
  {id:'data-controls',title:'Sample data controls',description:'Adjust local retention fields and export or remove sample data.',Demo:DataControls},
  {id:'memory-manager',title:'Workspace memory',description:'Group local memories and add, edit or forget entries.',Demo:MemoryManager},
  {id:'scheduled-tasks',title:'Scheduled task settings',description:'Filter, add, pause or retry an example scheduled task.',Demo:ScheduledTasks},
  {id:'skill-library',title:'Skills library',description:'Search enabled skills and add a discovery item to the local library.',Demo:SkillLibrary},
  {id:'skill-detail',title:'Skill details',description:'Inspect original skill files, enable the sample and change its version.',Demo:SkillDetail},
  {id:'extension-directory',title:'Connector directory',description:'Search by category and connect or remove a sample extension.',Demo:ExtensionDirectory},
]
