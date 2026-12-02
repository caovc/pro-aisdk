import { GatewayDraft } from './GatewayDraft'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import { Template, downloadText } from './common'
type Node = 'Planner' | 'Writer' | 'Source check' | 'Reviewer'
type Artifacts = Partial<Record<Node, string>>
const nodes: Node[] = ['Planner', 'Writer', 'Source check', 'Reviewer']
type Checkpoint = {task: string; pieces: Artifacts; review: string; branch: boolean; inject: boolean; interrupted: boolean; paused: boolean; trace: string[]; focus: Node}
const key = 'fieldwork.dispatch-room.checkpoint.v1'
const initial: Checkpoint = {task:'Organize a public drawing session', pieces:{}, review:'', branch:false, inject:false, interrupted:false, paused:false, trace:[], focus:'Writer'}
function checkpoint(): Checkpoint {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (value && typeof value.task === 'string' && typeof value.review === 'string' && nodes.includes(value.focus)
      && ['branch','inject','interrupted','paused'].every(field => typeof value[field] === 'boolean')
      && value.pieces && typeof value.pieces === 'object' && !Array.isArray(value.pieces)
      && Object.entries(value.pieces).every(([name,text]) => nodes.includes(name as Node) && typeof text === 'string')
      && Array.isArray(value.trace) && value.trace.every((text: unknown) => typeof text === 'string')) return value
  } catch { /* A damaged or unavailable checkpoint opens a fresh brief. */ }
  return initial
}
export function DispatchRoom() {
  const [restored] = useState(checkpoint)
  const [task, setTask] = useState(restored.task),
    [pieces, setPieces] = useState<Artifacts>(restored.pieces),
    [review, setReview] = useState(restored.review)
  const [branch, setBranch] = useState(restored.branch),
    [inject, setInject] = useState(restored.inject),
    [interrupted, setInterrupted] = useState(restored.interrupted),
    [paused, setPaused] = useState(restored.paused)
  const [trace, setTrace] = useState<string[]>(restored.trace),
    [focus, setFocus] = useState<Node>(restored.focus)
  const [stored, setStored] = useState(true)
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({task,pieces,review,branch,inject,interrupted,paused,trace,focus}))
      setStored(true)
    } catch { setStored(false) }
  }, [task,pieces,review,branch,inject,interrupted,paused,trace,focus])
  const required = branch ? nodes : nodes.filter((n) => n !== 'Source check')
  const finished = Boolean(pieces.Reviewer),
    canReview = Boolean(pieces.Writer) && (!branch || Boolean(pieces['Source check']))
  function record(message: string) {
    setTrace((v) => [...v, message])
  }
  function available(n: Node) {
    if (pieces[n] || paused || finished) return false
    if (n === 'Planner') return !!task.trim()
    if (n === 'Reviewer') return canReview && !!review.trim()
    return !!pieces.Planner && (n === 'Writer' || branch)
  }
  function run(n: Node) {
    if (!available(n)) return
    if (n === 'Source check' && inject && !interrupted) {
      setInterrupted(true)
      record('Source check interrupted · sample file unavailable')
      return
    }
    const result: Record<Node, string> = {
      Planner:
        'Prepare a checklist for “' +
        task.trim() +
        '”: define scope, select materials and name a coordinator.',
      Writer:
        'Brief: ' + task.trim() + '\n\n' + pieces.Planner + '\n\nCoordinator: ______\nReview date: ______',
      'Source check':
        'Studio register checked. The workshop handbook requires a named coordinator and a signed materials list.',
      Reviewer: review.trim(),
    }
    setPieces((v) => ({ ...v, [n]: result[n] }))
    setFocus(n)
    record(n + ' completed' + (n === 'Source check' && interrupted ? ' after retry' : ''))
  }
  function reset() {
    setPieces({})
    setTrace([])
    setReview('')
    setInterrupted(false)
    setPaused(false)
    setFocus('Writer')
  }
  function state(n: Node) {
    if (n === 'Source check' && !branch) return 'Optional'
    if (pieces[n]) return 'Completed'
    if (n === 'Source check' && interrupted) return 'Retry needed'
    if (paused) return 'Paused'
    if (n === 'Reviewer' && canReview) return 'Needs decision'
    return available(n) ? 'Ready' : 'Waiting'
  }
  return (
    <Template title="Dispatch room" label="Agent workflow">
      <div className="lab-dispatch">
        <section className="lab-pane">
          <label>
            Work request
            <Input value={task} readOnly={!!pieces.Planner} onChange={(e) => setTask(e.target.value)} />
          </label>
          <label className="lab-option">
            <Input
              type="checkbox"
              disabled={!!pieces.Planner}
              checked={branch}
              onChange={(e) => {
                setBranch(e.target.checked)
                setInject(false)
              }}
            />{' '}
            Run a parallel source check
          </label>
          {branch && !pieces.Planner && (
            <label className="lab-option">
              <Input type="checkbox" checked={inject} onChange={(e) => setInject(e.target.checked)} />{' '}
              Interrupt the first source check
            </label>
          )}
          <h4>Handoff</h4>
          {pieces[focus] ? (
            <pre className="lab-artifact" aria-live="polite">
              {pieces[focus]}
            </pre>
          ) : (
            <p>Run the planner to prepare the handoff.</p>
          )}
          {pieces.Planner && !pieces.Writer && !paused && <GatewayDraft label="Delegate writing to a model"
            prompt={'Draft the requested brief using the planner handoff. Request: ' + task.slice(0,700) + '\nPlanner: ' + pieces.Planner.slice(0,2800)}
            accept={result => {
              setPieces(previous => ({...previous, Writer:result}))
              setFocus('Writer')
              record('Writer completed using the configured model')
            }} />}
          {canReview && !finished && (
            <label>
              Review decision
              <Textarea
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder="Record edits or approve the brief"
              />
            </label>
          )}
          <div className="lab-actions">
            {!pieces.Planner ? (
              <Button
                className="lab-primary"
                disabled={!available('Planner')}
                onClick={() => run('Planner')}
              >
                Run planner step
              </Button>
            ) : (
              <>
                {!pieces.Writer && (
                  <Button
                    className="lab-primary"
                    disabled={!available('Writer')}
                    onClick={() => run('Writer')}
                  >
                    Run writer step
                  </Button>
                )}
                {branch && !pieces['Source check'] && (
                  <Button variant="outline" disabled={!available('Source check')} onClick={() => run('Source check')}>
                    {interrupted ? 'Retry source check' : 'Run source check'}
                  </Button>
                )}
                {canReview && !finished && (
                  <Button
                    className="lab-primary"
                    disabled={!available('Reviewer')}
                    onClick={() => run('Reviewer')}
                  >
                    Run reviewer step
                  </Button>
                )}
                {finished ? (
                  <Button variant="outline"
                    onClick={() =>
                      downloadText(
                        'dispatch-brief.md',
                        required.map((n) => '## ' + n + '\n' + pieces[n]).join('\n\n'),
                      )
                    }
                  >
                    Export handoff
                  </Button>
                ) : (
                  <Button variant="outline"
                    onClick={() => {
                      record(paused ? 'Workflow resumed' : 'Workflow paused')
                      setPaused(!paused)
                    }}
                  >
                    {paused ? 'Resume workflow' : 'Pause workflow'}
                  </Button>
                )}
                <Button variant="outline" onClick={reset}>Start again</Button>
              </>
            )}
          </div>
        </section>
        <aside className="lab-trace">
          <h4>Workflow trace</h4>
          {trace.length > 0 && <small role="status">{stored ? 'Checkpoint saved in this browser' : 'Checkpoint available in this tab only'}</small>}
          <div className="lab-flow" aria-label="Workflow branches">
            {nodes.map((n, i) => (
              <Button variant="outline"
                key={n}
                data-node={i}
                data-state={state(n)}
                aria-label={'Inspect ' + n}
                disabled={!pieces[n]}
                onClick={() => setFocus(n)}
              >
                <strong>{n}</strong>
                <small>{state(n)}</small>
              </Button>
            ))}
          </div>
          {trace.length > 0 && (
            <details open>
              <summary>Run log · {trace.length}</summary>
              <ol className="lab-run-log">
                {trace.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ol>
            </details>
          )}
        </aside>
      </div>
    </Template>
  )
}
