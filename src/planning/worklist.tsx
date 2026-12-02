import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useReducer, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { moveStep, transitionTask, updateQueue } from './model'
import type { PlanStep, QueueCategory, QueueJob, Task, TaskPhase } from './model'
import { PlanningPanel, savePlanMarkdown } from './surface'

const initialSteps: PlanStep[] = [
  { id: 'date', title: 'Confirm the garden space and date', done: true },
  { id: 'supplies', title: 'Count envelopes and blank labels', done: false },
  { id: 'layout', title: 'Sketch a layout for the sorting table', done: false },
]

export function PlanOutline() {
  const serial = useRef(0)
  const [title, setTitle] = useState('Seed exchange checklist')
  const [steps, setSteps] = useState(initialSteps)
  const [entry, setEntry] = useState('')
  const [feedback, setFeedback] = useState('')
  const complete = steps.filter(step => step.done).length
  const ready = title.trim().length > 0 && steps.length > 0 && steps.every(step => step.title.trim())

  function addStep(event: FormEvent) {
    event.preventDefault()
    const label = entry.trim()
    if (!label) return
    const id = `step-${++serial.current}`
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

  return <PlanningPanel title="Plan notebook" meta="Editable checklist">
    <label>Plan title<Input value={title} maxLength={90} onChange={event => setTitle(event.target.value)} /></label>
    <div className="fwp-progress">
      <p>{complete} of {steps.length} steps completed</p>
      <progress aria-label="Plan progress" max={steps.length || 1} value={complete} />
    </div>
    <details className="fwp-context" open>
      <summary>Checklist · {steps.length} steps</summary>
      {steps.length ? <ol className="fwp-list">{steps.map((step, index) => <li key={step.id}>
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
      </li>)}</ol> : <p className="fwp-empty">Add a step to start the plan.</p>}
    </details>
    <form className="fwp-form" onSubmit={addStep}>
      <label className="fwp-grow">New step<Input value={entry} maxLength={120} onChange={event => setEntry(event.target.value)} /></label>
      <Button type="submit" className="fwp-primary" disabled={!entry.trim()}>Add step</Button>
    </form>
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
  const serial = useRef(0)
  const [tasks, setTasks] = useState(taskSeed)
  const [filter, setFilter] = useState<TaskPhase | 'All'>('All')
  const [entry, setEntry] = useState('')
  const [prerequisite, setPrerequisite] = useState('')
  const [feedback, setFeedback] = useState('')
  const visible = filter === 'All' ? tasks : tasks.filter(task => task.phase === filter)

  function addTask(event: FormEvent) {
    event.preventDefault()
    const title = entry.trim()
    if (!title) return
    const id = `task-${++serial.current}`
    setTasks(items => [...items, { id, title, phase: 'To do', prerequisite: prerequisite || undefined }])
    setEntry('')
    setPrerequisite('')
    setFilter('All')
    setFeedback(`Added ${title}.`)
  }

  function change(task: Task, phase: TaskPhase) {
    const updated = transitionTask(tasks, task.id, phase)
    setTasks(updated)
    setFeedback(updated === tasks ? 'This change would leave a dependent task without a completed prerequisite.' : `${task.title} moved to ${phase}.`)
  }

  function addPreset(name: string) {
    const group = `preset-${++serial.current}`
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
        <label className="fwp-grow">Prerequisite<select value={prerequisite} onChange={event => setPrerequisite(event.target.value)}>
          <option value="">None</option>
          {tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
        </select></label>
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
  const serial = useRef(0)
  const [jobs, dispatch] = useReducer(updateQueue, jobSeed)
  const [enabled, setEnabled] = useState(false)
  const [entry, setEntry] = useState('')
  const [category, setCategory] = useState<QueueCategory>('Tasks')
  const [failFirst, setFailFirst] = useState(false)
  const active = jobs.some(item => item.phase === 'Queued' || item.phase === 'Running')

  useEffect(() => {
    if (!enabled || !active) return
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 320)
    return () => window.clearInterval(timer)
  }, [enabled, active])

  function enqueue(event: FormEvent) {
    event.preventDefault()
    if (!entry.trim()) return
    dispatch({ type: 'add', id: `job-${++serial.current}`, title: entry, failFirst, category })
    setEntry('')
    setFailFirst(false)
  }

  return <PlanningPanel title="Print workshop queue" meta="One local job at a time">
    <form className="fwp-stack" onSubmit={enqueue}>
      <div className="fwp-form"><label className="fwp-grow">Job name<Input value={entry} maxLength={90} onChange={event => setEntry(event.target.value)} /></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value as QueueCategory)}>
          {queueCategories.map(group => <option key={group}>{group}</option>)}
        </select></label>
        <Button type="submit" className="fwp-primary" disabled={!entry.trim()}>Enqueue job</Button>
      </div>
      <label className="fwp-check"><input type="checkbox" checked={failFirst} onChange={event => setFailFirst(event.target.checked)} /> Fail this job’s first attempt</label>
    </form>
    <div className="fwp-actions">
      <Button variant="outline" type="button" className="fwp-primary" disabled={!active && !enabled} onClick={() => setEnabled(value => !value)}>{enabled ? 'Pause queue' : 'Run queue'}</Button>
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
