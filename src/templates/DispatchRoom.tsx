import { useState } from 'react'
import { Template, downloadText } from './common'
type Node = 'Planner' | 'Writer' | 'Source check' | 'Reviewer'
type Artifacts = Partial<Record<Node, string>>
const nodes: Node[] = ['Planner', 'Writer', 'Source check', 'Reviewer']
export function DispatchRoom() {
  const [task, setTask] = useState('Organize a public drawing session'),
    [pieces, setPieces] = useState<Artifacts>({}),
    [review, setReview] = useState('')
  const [branch, setBranch] = useState(false),
    [inject, setInject] = useState(false),
    [interrupted, setInterrupted] = useState(false),
    [paused, setPaused] = useState(false)
  const [trace, setTrace] = useState<string[]>([]),
    [focus, setFocus] = useState<Node>('Writer')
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
            <input value={task} readOnly={!!pieces.Planner} onChange={(e) => setTask(e.target.value)} />
          </label>
          <label className="lab-option">
            <input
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
              <input type="checkbox" checked={inject} onChange={(e) => setInject(e.target.checked)} />{' '}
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
          {canReview && !finished && (
            <label>
              Review decision
              <textarea
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder="Record edits or approve the brief"
              />
            </label>
          )}
          <div className="lab-actions">
            {!pieces.Planner ? (
              <button
                className="lab-primary"
                disabled={!available('Planner')}
                onClick={() => run('Planner')}
              >
                Run planner step
              </button>
            ) : (
              <>
                {!pieces.Writer && (
                  <button
                    className="lab-primary"
                    disabled={!available('Writer')}
                    onClick={() => run('Writer')}
                  >
                    Run writer step
                  </button>
                )}
                {branch && !pieces['Source check'] && (
                  <button disabled={!available('Source check')} onClick={() => run('Source check')}>
                    {interrupted ? 'Retry source check' : 'Run source check'}
                  </button>
                )}
                {canReview && !finished && (
                  <button
                    className="lab-primary"
                    disabled={!available('Reviewer')}
                    onClick={() => run('Reviewer')}
                  >
                    Run reviewer step
                  </button>
                )}
                {finished ? (
                  <button
                    onClick={() =>
                      downloadText(
                        'dispatch-brief.md',
                        required.map((n) => '## ' + n + '\n' + pieces[n]).join('\n\n'),
                      )
                    }
                  >
                    Export handoff
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      record(paused ? 'Workflow resumed' : 'Workflow paused')
                      setPaused(!paused)
                    }}
                  >
                    {paused ? 'Resume workflow' : 'Pause workflow'}
                  </button>
                )}
                <button onClick={reset}>Start again</button>
              </>
            )}
          </div>
        </section>
        <aside className="lab-trace">
          <h4>Workflow trace</h4>
          <div className="lab-flow" aria-label="Workflow branches">
            {nodes.map((n, i) => (
              <button
                key={n}
                data-node={i}
                data-state={state(n)}
                aria-label={'Inspect ' + n}
                disabled={!pieces[n]}
                onClick={() => setFocus(n)}
              >
                <strong>{n}</strong>
                <small>{state(n)}</small>
              </button>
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
