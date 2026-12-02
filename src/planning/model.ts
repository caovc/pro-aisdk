export interface PlanStep {
  id: string
  title: string
  done: boolean
}

export function moveStep(steps: PlanStep[], id: string, delta: -1 | 1): PlanStep[] {
  const index = steps.findIndex(step => step.id === id)
  const next = index + delta
  if (index < 0 || next < 0 || next >= steps.length) return steps
  const ordered = [...steps]
  ordered[index] = steps[next]
  ordered[next] = steps[index]
  return ordered
}

export type TaskPhase = 'To do' | 'In progress' | 'Done'

export interface Task {
  id: string
  title: string
  phase: TaskPhase
  owner?: string
  prerequisite?: string
}

export function transitionTask(tasks: Task[], id: string, phase: TaskPhase): Task[] {
  const task = tasks.find(item => item.id === id)
  if (!task || task.phase === phase) return tasks
  if (phase !== 'To do' && task.prerequisite && tasks.find(item => item.id === task.prerequisite)?.phase !== 'Done') return tasks
  if (task.phase === 'Done' && tasks.some(item => item.prerequisite === id && item.phase !== 'To do')) return tasks
  return tasks.map(item => item.id === id ? { ...item, phase } : item)
}

export interface QueueJob {
  id: string
  title: string
  phase: 'Queued' | 'Running' | 'Failed' | 'Completed' | 'Cancelled'
  failFirst: boolean
  attempt: number
  remaining: number
  category?: QueueCategory
}

export type QueueCategory = 'Tasks' | 'Messages' | 'Files'

export type QueueAction =
  | { type: 'add'; id: string; title: string; failFirst: boolean; category?: QueueCategory }
  | { type: 'tick' }
  | { type: 'cancel' | 'retry'; id: string }
  | { type: 'clear' }

const ticksPerJob = 4

export function updateQueue(jobs: QueueJob[], action: QueueAction): QueueJob[] {
  if (action.type === 'add') {
    const title = action.title.trim()
    if (!title || jobs.some(item => item.id === action.id)) return jobs
    return [...jobs, { id: action.id, title, phase: 'Queued', failFirst: action.failFirst, attempt: 0, remaining: ticksPerJob, category: action.category }]
  }
  if (action.type === 'clear') return jobs.filter(item => item.phase !== 'Completed' && item.phase !== 'Cancelled')
  if (action.type === 'retry') {
    const failed = jobs.find(item => item.id === action.id && item.phase === 'Failed')
    if (!failed) return jobs
    return [...jobs.filter(item => item.id !== action.id), { ...failed, phase: 'Queued', remaining: ticksPerJob }]
  }
  if (action.type === 'cancel') {
    return jobs.map(item => item.id === action.id && (item.phase === 'Queued' || item.phase === 'Running') ? { ...item, phase: 'Cancelled' } : item)
  }

  const running = jobs.find(item => item.phase === 'Running')
  if (running) {
    const remaining = running.remaining - 1
    const phase = remaining > 0 ? 'Running' : running.failFirst && running.attempt === 1 ? 'Failed' : 'Completed'
    return jobs.map(item => item.id === running.id ? { ...item, remaining, phase } : item)
  }
  const next = jobs.find(item => item.phase === 'Queued')
  if (!next) return jobs
  return jobs.map(item => item.id === next.id ? { ...item, phase: 'Running', attempt: item.attempt + 1 } : item)
}

export function advanceQueueClock(current:{jobs:QueueJob[];enabled:boolean;nextTick:number}, now:number) {
  if(!current.enabled || now<current.nextTick) return current
  const jobs=updateQueue(current.jobs,{type:'tick'})
  return jobs===current.jobs ? current : {...current,jobs,nextTick:now+270}
}

export type Inquiry = { phase: 'waiting' | 'skipped' } | { phase: 'answered'; response: string }

export function resolveInquiry(current: Inquiry, resolution: 'skip' | 'answer', rawResponse = ''): Inquiry {
  if (current.phase !== 'waiting') return current
  const response = rawResponse.trim()
  if (resolution === 'skip') return { phase: 'skipped' }
  return response ? { phase: 'answered', response } : current
}

export interface PlanRun {
  phase: 'review' | 'running' | 'cancelled' | 'complete'
  finished: number
}

export function updateRun(run: PlanRun, action: 'approve' | 'tick' | 'cancel' | 'retry', steps: string[]): PlanRun {
  if (!steps.length || steps.some(step => !step.trim())) return run
  if (action === 'approve' && run.phase === 'review') return { phase: 'running', finished: 0 }
  if (action === 'retry' && run.phase === 'cancelled') return { ...run, phase: 'running' }
  if (action === 'cancel' && run.phase === 'running') return { ...run, phase: 'cancelled' }
  if (action === 'tick' && run.phase === 'running') {
    const finished = run.finished + 1
    return { phase: finished === steps.length ? 'complete' : 'running', finished }
  }
  return run
}
