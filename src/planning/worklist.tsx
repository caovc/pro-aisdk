import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { usePlanningRecord } from './record'
import { advanceQueueClock, moveStep, transitionTask, updateQueue } from './model'
import type { PlanStep, QueueAction, QueueCategory, QueueJob, Task, TaskPhase } from './model'
import { PlanningPanel, savePlanMarkdown } from './surface'

const initialSteps: PlanStep[] = [
  { id: 'date', title: 'Confirm the garden space and date', done: true },
  { id: 'supplies', title: 'Count envelopes and blank labels', done: false },
  { id: 'layout', title: 'Sketch a layout for the sorting table', done: false },
]

export function PlanOutline() {
  const [{title, steps}, save] = usePlanningRecord('outline', {title:'Seed exchange checklist',steps:initialSteps})
  const setTitle = (title:string) => save(current=>({...current,title}))
  const setSteps = (change:(steps:PlanStep[])=>PlanStep[]) => save(current=>({...current,steps:change(current.steps)}))
  const [editing,setEditing]=useState(false)
  const [entry, setEntry] = useState('')
  const [feedback, setFeedback] = useState('')
  const complete = steps.filter(step => step.done).length
  const ready = title.trim().length > 0 && steps.length > 0 && steps.every(step => step.title.trim())

  function addStep(event: FormEvent) {
    event.preventDefault()
    const label = entry.trim()
    if (!label) return
    const id = crypto.randomUUID()
    setSteps(items => [...items, { id, title: label, done: false }])
    setEntry('')
    setFeedback('Step added.')
  }

  function editStep(id: string, change: Partial<PlanStep>) {
    setSteps(items => items.map(step => step.id === id ? { ...step, ...change } : step))
  }

  function shift(id: string, delta: -1 | 1) {
    setSteps(items => moveStep(items, id, delta))
    setFeedback('Step order updated.')
  }

  return <PlanningPanel title="Plan notebook" meta={complete+' of '+steps.length+' complete'}>
    <div className="fwp-row"><h4>{title || 'Untitled plan'}</h4>
      <Button variant="outline" type="button" aria-pressed={editing} onClick={()=>setEditing(v=>!v)}>{editing?'View checklist':'Edit checklist'}</Button>
    </div>
    {editing && <label>Plan title<Input value={title} maxLength={90} onChange={event => setTitle(event.target.value)} /></label>}
    <div className="fwp-progress">
      <p>{complete} of {steps.length} steps completed</p>
      <progress aria-label="Plan progress" max={steps.length || 1} value={complete} />
    </div>
    <details className="fwp-context" open>
      <summary>Checklist · {steps.length} steps</summary>
      {steps.length ? <ol className="fwp-list">{steps.map((step, index) => <li key={step.id}>
      {!editing ? <label className="fwp-read-step"><input type="checkbox" checked={step.done} onChange={e=>editStep(step.id,{done:e.target.checked})}/><span>{step.title || 'Untitled step'}</span></label> : <>
      <div className="fwp-row">
        <label className="fwp-check"><input type="checkbox" checked={step.done} onChange={event => editStep(step.id, { done: event.target.checked })} /> {step.done ? 'Completed' : 'Open'}</label>
        <label className="fwp-grow">Step {index + 1}<Input value={step.title} maxLength={120} onChange={event => editStep(step.id, { title: event.target.value })} /></label>
      </div>
      <div className="fwp-actions">
        <Button variant="ghost" type="button" aria-label={`Move step ${index + 1} earlier`} disabled={index === 0} onClick={() => shift(step.id, -1)}>Move up</Button>
        <Button variant="ghost" type="button" aria-label={`Move step ${index + 1} later`} disabled={index === steps.length - 1} onClick={() => shift(step.id, 1)}>Move down</Button>
        <Button variant="ghost" type="button" aria-label={`Remove step ${index + 1}`} onClick={() => {
          setSteps(items => items.filter(item => item.id !== step.id))
          setFeedback('Step removed.')
        }}>Remove</Button>
      </div>
      </>}</li>)}</ol> : <p className="fwp-empty">Add a step to start the plan.</p>}
    </details>
    {editing && <form className="fwp-form" onSubmit={addStep}>
      <label className="fwp-grow">New step<Input value={entry} maxLength={120} onChange={event => setEntry(event.target.value)} /></label>
      <Button type="submit" className="fwp-primary" disabled={!entry.trim()}>Add step</Button>
    </form>}
    {editing && <details className="fwp-context"><summary>Import a structured plan</summary>
      <label>Plan JSON file<input type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value=''
        if(!file)return
        try{
          if(file.size>64*1024)throw new Error('Use a JSON plan under 64 KiB.')
          const value=JSON.parse(await file.text())
          if(typeof value?.title!=='string'||!value.title.trim()||!Array.isArray(value.steps)||!value.steps.length||value.steps.length>100)throw new Error('Provide a plan title and 1–100 steps.')
          const next:PlanStep[]=value.steps.map((step:unknown)=>{
            const text=typeof step==='string'?step:typeof step==='object' && step && 'title' in step?step.title:''
            if(typeof text!=='string'||!text.trim())throw new Error('Every plan step needs a title.')
            return {id:crypto.randomUUID(),title:text.trim().slice(0,120),done:!!(step && typeof step==='object' && 'done' in step && step.done===true)}
          })
          save(()=>({title:value.title.trim().slice(0,90),steps:next}));setFeedback('Imported '+next.length+' steps.');setEditing(false)
        }catch(err){setFeedback(err instanceof SyntaxError?'Enter valid JSON.':(err as Error).message)}
      }}/></label><p>Replaces the checklist with the supplied title and steps.</p>
    </details>}
    <div className="fwp-actions">
      <Button variant="outline" type="button" disabled={!ready} onClick={() => savePlanMarkdown(title.trim(), steps.map(step => ({ ...step, title: step.title.trim() })))}>Download Markdown</Button>
      <p role="status">{feedback}</p>
    </div>
  </PlanningPanel>
}

const taskSeed: Task[] = [
  { id: 'venue', title: 'Confirm library courtyard booking', phase: 'To do' },
  { id: 'map', title: 'Print courtyard map', phase: 'To do', prerequisite: 'venue' },
  { id: 'stock', title: 'Count seed packet envelopes', phase: 'In progress' },
]
const taskPhases: TaskPhase[] = ['To do', 'In progress', 'Done']
const taskPresets: Record<string, string[]> = {
  'Site & access': ['Mark the entrance route', 'Check gate access'],
  'Supplies prep': ['Inventory seed trays', 'Set out empty envelopes'],
  'Volunteer handoff': ['Choose a point of contact', 'Write the table briefing'],
}

export function TaskBoard() {
  const [tasks, setTasks] = usePlanningRecord('tasks', taskSeed)
  const [filter, setFilter] = useState<TaskPhase | 'All'>('All')
  const [entry, setEntry] = useState('')
  const [prerequisite, setPrerequisite] = useState('')
  const [feedback, setFeedback] = useState('')
  const visible = filter === 'All' ? tasks : tasks.filter(task => task.phase === filter)

  function addTask(event: FormEvent) {
    event.preventDefault()
    const title = entry.trim()
    if (!title) return
    const id = crypto.randomUUID()
    setTasks(items => [...items, { id, title, phase: 'To do', prerequisite: prerequisite || undefined }])
    setEntry('')
    setPrerequisite('')
    setFilter('All')
    setFeedback(`Added ${title}.`)
  }

  function change(task: Task, phase: TaskPhase) {
    const updated = transitionTask(tasks, task.id, phase)
    setTasks(current => transitionTask(current, task.id, phase))
    setFeedback(updated === tasks ? 'This change would leave a dependent task without a completed prerequisite.' : `${task.title} moved to ${phase}.`)
  }

  function addPreset(name: string) {
    const group = crypto.randomUUID()
    const [first, second] = taskPresets[name]
    setTasks(items => [...items, { id: group + '-1', title: first, phase: 'To do' }, {
      id: group + '-2', title: second, phase: 'To do', prerequisite: group + '-1',
    }])
    setFilter('All')
    setFeedback(`Added two tasks from ${name}.`)
  }

  return <PlanningPanel title="Exchange task board" meta={`${tasks.filter(item => item.phase === 'Done').length} of ${tasks.length} done`}>
    <div className="fwp-actions" aria-label="Add starter tasks">{Object.keys(taskPresets).map(preset =>
      <Button variant="outline" type="button" key={preset} onClick={() => addPreset(preset)}>{preset}</Button>)}</div>
    <form className="fwp-stack" onSubmit={addTask}>
      <div className="fwp-form">
        <label className="fwp-grow">Task name<Input value={entry} maxLength={100} onChange={event => setEntry(event.target.value)} /></label>
        <label className="fwp-grow">Prerequisite<NativeSelect size="sm" value={prerequisite} onChange={event => setPrerequisite(event.target.value)}>
          <NativeSelectOption value="">None</NativeSelectOption>
          {tasks.map(task => <NativeSelectOption key={task.id} value={task.id}>{task.title}</NativeSelectOption>)}
        </NativeSelect></label>
        <Button type="submit" className="fwp-primary" disabled={!entry.trim()}>Add task</Button>
      </div>
    </form>
    <div className="fwp-actions" aria-label="Task filters">{(['All', ...taskPhases] as const).map(phase =>
      <Button variant="ghost" type="button" key={phase} aria-pressed={phase === filter} onClick={() => setFilter(phase)}>{phase}</Button>
    )}</div>
    {visible.length ? <ul className="fwp-list">{visible.map(task => {
      const parent = tasks.find(item => item.id === task.prerequisite)
      const blocked = parent && parent.phase !== 'Done'
      const hasStartedDependents = tasks.some(item => item.prerequisite === task.id && item.phase !== 'To do')
      return <li key={task.id}>
        <div className="fwp-row"><strong>{task.title}</strong><span className="fwp-phase" data-phase={task.phase}>{task.phase}</span></div>
        <label className="fwp-owner">Assigned to<NativeSelect size="sm" aria-label={'Owner for ' + task.title} value={task.owner || ''} onChange={event=>{
          const owner=event.target.value
          setTasks(current=>current.map(item=>item.id === task.id ? {...item,owner} : item))
        }}><NativeSelectOption value="">Unassigned</NativeSelectOption>{['Lena','Milo','Rowan'].map(name=><NativeSelectOption key={name}>{name}</NativeSelectOption>)}</NativeSelect></label>
        {blocked ? <p>Waiting for {parent.title}.</p> : null}
        <div className="fwp-actions">
          {task.phase === 'To do' ? <Button variant="outline" type="button" disabled={!!blocked} onClick={() => change(task, 'In progress')}>Start task</Button> : null}
          {task.phase === 'In progress' ? <><Button variant="outline" type="button" onClick={() => change(task, 'Done')}>Mark done</Button><Button variant="outline" type="button" onClick={() => change(task, 'To do')}>Return to list</Button></> : null}
          {task.phase === 'Done' ? <Button variant="outline" type="button" disabled={hasStartedDependents} onClick={() => change(task, 'To do')}>Reopen task</Button> : null}
        </div>
      </li>
    })}</ul> : <p className="fwp-empty">No tasks in this column.</p>}
    <p role="status">{feedback}</p>
  </PlanningPanel>
}

const jobSeed: QueueJob[] = [
  { id: 'labels', title: 'Prepare printable labels', phase: 'Queued', failFirst: false, attempt: 0, remaining: 4, category: 'Files' },
  { id: 'packet', title: 'Assemble packet summaries', phase: 'Queued', failFirst: true, attempt: 0, remaining: 4, category: 'Tasks' },
]
const queueCategories: QueueCategory[] = ['Tasks', 'Messages', 'Files']

export function JobQueue() {
  const [{ jobs, enabled }, save] = usePlanningRecord('queue', {jobs:jobSeed, enabled:false, nextTick:0})
  const dispatch = (action:QueueAction) => save(current=>({...current,jobs:updateQueue(current.jobs,action)}))
  const setEnabled = (enabled:boolean) => save(current=>({...current,enabled,nextTick:0}))
  const [entry, setEntry] = useState('')
  const [category, setCategory] = useState<QueueCategory>('Tasks')
  const [failFirst, setFailFirst] = useState(false)
  const active = jobs.some(item => item.phase === 'Queued' || item.phase === 'Running')

  useEffect(() => {
    if (!enabled || !active) return
    const timer = window.setInterval(() => {
      const now=Date.now()
      save(current=>advanceQueueClock(current,now))
    }, 320)
    return () => window.clearInterval(timer)
  }, [enabled, active, save])

  function enqueue(event: FormEvent) {
    event.preventDefault()
    if (!entry.trim()) return
    dispatch({ type: 'add', id: crypto.randomUUID(), title: entry, failFirst, category })
    setEntry('')
    setFailFirst(false)
  }

  return <PlanningPanel title="Print workshop queue" meta="One local job at a time">
    <form className="fwp-stack" onSubmit={enqueue}>
      <div className="fwp-form"><label className="fwp-grow">Job name<Input value={entry} maxLength={90} onChange={event => setEntry(event.target.value)} /></label>
        <label>Category<NativeSelect size="sm" value={category} onChange={event => setCategory(event.target.value as QueueCategory)}>
          {queueCategories.map(group => <NativeSelectOption key={group}>{group}</NativeSelectOption>)}
        </NativeSelect></label>
        <Button type="submit" className="fwp-primary" disabled={!entry.trim()}>Enqueue job</Button>
      </div>
      <label className="fwp-check"><input type="checkbox" checked={failFirst} onChange={event => setFailFirst(event.target.checked)} /> Fail this job’s first attempt</label>
    </form>
    <div className="fwp-actions">
      <Button variant="outline" type="button" className="fwp-primary" disabled={!active && !enabled} onClick={() => setEnabled(!enabled)}>{enabled ? 'Pause queue' : 'Run queue'}</Button>
      <Button variant="outline" type="button" disabled={!jobs.some(item => item.phase === 'Completed' || item.phase === 'Cancelled')} onClick={() => dispatch({ type: 'clear' })}>Clear finished</Button>
      <p role="status">{enabled ? active ? 'Queue processing' : 'Queue idle' : 'Queue paused'}</p>
    </div>
    {jobs.length ? queueCategories.map(group => {
      const visible = jobs.filter(job => job.category === group)
      return visible.length ? <details className="fwp-context" key={group} open>
        <summary>{group} · {visible.length}</summary>
        <ol className="fwp-list">{visible.map(job => <li key={job.id}>
      <div className="fwp-row"><strong>{job.title}</strong><span className="fwp-phase" data-phase={job.phase}>{job.phase}</span></div>
      {job.attempt > 0 ? <p>Attempt {job.attempt}{job.phase === 'Failed' ? ' · Sample print feed error' : ''}</p> : null}
      {job.phase === 'Running' ? <progress aria-label={`${job.title} progress`} max={4} value={4 - job.remaining} /> : null}
      <div className="fwp-actions">
        {job.phase === 'Running' || job.phase === 'Queued' ? <Button variant="outline" type="button" onClick={() => dispatch({ type: 'cancel', id: job.id })}>Cancel job</Button> : null}
        {job.phase === 'Failed' ? <Button variant="outline" type="button" onClick={() => dispatch({ type: 'retry', id: job.id })}>Retry job</Button> : null}
      </div>
        </li>)}</ol>
      </details> : null
    }) : <p className="fwp-empty">No jobs in the queue.</p>}
  </PlanningPanel>
}
