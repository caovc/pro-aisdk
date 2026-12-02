import { advanceQueueClock } from './model.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveStep, resolveInquiry, transitionTask, updateQueue, updateRun } from './model.ts'
import type { PlanRun, QueueJob, Task } from './model.ts'

test('moves an ordered step without mutating the old array and guards both boundaries', () => {
  const steps = [{ id: 'a', title: 'A', done: true }, { id: 'b', title: 'B', done: false }]
  const moved = moveStep(steps, 'b', -1)
  assert.deepEqual(moved.map(item => item.id), ['b', 'a'])
  assert.equal(moved[1].done, true)
  assert.equal(steps[0].id, 'a')
  assert.strictEqual(moveStep(steps, 'a', -1), steps)
  assert.strictEqual(moveStep(steps, 'b', 1), steps)
  assert.strictEqual(moveStep(steps, 'missing', 1), steps)
})

test('requires a completed prerequisite and prevents reopening with a started dependent', () => {
  const tasks: Task[] = [
    { id: 'a', title: 'Confirm space', phase: 'To do' },
    { id: 'b', title: 'Print map', phase: 'To do', prerequisite: 'a' },
  ]
  assert.strictEqual(transitionTask(tasks, 'b', 'In progress'), tasks)
  const unblocked = transitionTask(tasks, 'a', 'Done')
  const running = transitionTask(unblocked, 'b', 'In progress')
  assert.equal(running[1].phase, 'In progress')
  assert.strictEqual(transitionTask(running, 'a', 'To do'), running)
  const returned = transitionTask(running, 'b', 'To do')
  assert.equal(transitionTask(returned, 'a', 'To do')[0].phase, 'To do')
})

function tick(jobs: QueueJob[], count: number) {
  for (let index = 0; index < count; index++) jobs = updateQueue(jobs, { type: 'tick' })
  return jobs
}

test('queue runs one job at a time, requeues a failure at the tail, and tracks attempts', () => {
  const first = updateQueue([], { type: 'add', title: 'Labels', id: 'a', failFirst: true })
  const queued = updateQueue(first, { type: 'add', title: 'Pins', id: 'b', failFirst: false })
  const running = tick(queued, 1)
  assert.deepEqual(running.map(item => item.phase), ['Running', 'Queued'])
  const failure = tick(running, 4)
  assert.deepEqual(failure.map(item => item.phase), ['Failed', 'Queued'])
  const retry = updateQueue(failure, { type: 'retry', id: 'a' })
  assert.deepEqual(retry.map(item => item.id), ['b', 'a'])
  const finished = tick(retry, 10)
  assert.deepEqual(finished.map(item => [item.phase, item.attempt]), [['Completed', 1], ['Completed', 2]])
})

test('queue rejects blank jobs, stops cancelled progress, and clears terminal jobs', () => {
  const jobs: QueueJob[] = []
  assert.strictEqual(updateQueue(jobs, { type: 'add', title: ' ', id: 'a', failFirst: false }), jobs)
  const added = updateQueue(jobs, { type: 'add', title: 'Label', id: 'a', failFirst: false })
  const running = tick(added, 2)
  const stopped = updateQueue(running, { type: 'cancel', id: 'a' })
  assert.strictEqual(tick(stopped, 8), stopped)
  assert.equal(stopped[0].phase, 'Cancelled')
  assert.deepEqual(updateQueue(stopped, { type: 'clear' }), [])
})

test('only a valid answer or skip resolves a pending inquiry', () => {
  const waiting = { phase: 'waiting' } as const
  assert.strictEqual(resolveInquiry(waiting, 'answer', ' \t'), waiting)
  const answer = resolveInquiry(waiting, 'answer', ' Courtyard ')
  assert.deepEqual(answer, { phase: 'answered', response: 'Courtyard' })
  assert.strictEqual(resolveInquiry(answer, 'skip'), answer)
  assert.deepEqual(resolveInquiry(waiting, 'skip'), { phase: 'skipped' })
})

test('plan run needs approval, retains progress on cancellation, and resumes at the next unfinished step', () => {
  const review: PlanRun = { phase: 'review', finished: 0 }
  const steps = ['Collect envelopes', 'Publish time']
  assert.strictEqual(updateRun(review, 'approve', []), review)
  assert.strictEqual(updateRun(review, 'approve', ['', 'Publish time']), review)
  assert.strictEqual(updateRun(review, 'tick', steps), review)
  const start = updateRun(review, 'approve', steps)
  const processed = updateRun(start, 'tick', steps)
  const cancelled = updateRun(processed, 'cancel', steps)
  assert.deepEqual(cancelled, { phase: 'cancelled', finished: 1 })
  assert.strictEqual(updateRun(cancelled, 'tick', steps), cancelled)
  const resumed = updateRun(cancelled, 'retry', steps)
  const complete = updateRun(resumed, 'tick', steps)
  assert.deepEqual(complete, { phase: 'complete', finished: 2 })
  assert.strictEqual(updateRun(complete, 'tick', steps), complete)
})

test('concurrent worker clocks advance only once inside a scheduled interval', () => {
  const queued={id:'maps',title:'Print maps',phase:'Queued' as const,failFirst:false,attempt:0,remaining:4}
  const first=advanceQueueClock({jobs:[queued],enabled:true,nextTick:0},1000)
  assert.equal(first.jobs[0].attempt,1)
  assert.equal(advanceQueueClock(first,1000),first)
  assert.equal(advanceQueueClock(first,1150),first)
  const second=advanceQueueClock(first,1320)
  assert.equal(second.jobs[0].remaining,3)
  const paused={...second,enabled:false}
  assert.equal(advanceQueueClock(paused,2000),paused)
})
