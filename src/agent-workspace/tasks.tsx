import { useState } from 'react'
import { Field, Panel, Segments, usePlayback } from './ui'
const tasks = ['Check cover stock', 'Reserve press time', 'Send proofs to editor', 'Update dispatch notes']
export function TaskPool() {
  const [rows, setRows] = useState(
      tasks.map((name, i) => ({ name, owner: i === 0 ? 'Vale' : '', done: false })),
    ),
    [filter, setFilter] = useState('All'),
    [name, setName] = useState('')
  return (
    <div className="aw-demo">
      <Segments
        label="Task filter"
        values={['All', 'Unclaimed', 'Active', 'Done']}
        value={filter}
        onChange={setFilter}
      />
      <Panel title="Task pool" aside={<span>{rows.filter((t) => !t.done).length} open</span>}>
        {rows
          .map((t, i) => ({ t, i }))
          .filter(
            ({ t }) =>
              filter === 'All' ||
              (filter === 'Done' ? t.done : !t.done && (filter === 'Active' ? !!t.owner : !t.owner)),
          )
          .map(({ t, i }) => (
            <div className="aw-row" key={i}>
              <div>
                <strong>{t.name}</strong>
                <small>{t.done ? 'Done' : t.owner || 'Unclaimed'}</small>
              </div>
              <button
                disabled={t.done}
                onClick={() =>
                  setRows(
                    rows.map((v, j) =>
                      j !== i ? v : t.owner ? { ...v, done: true } : { ...v, owner: 'You' },
                    ),
                  )
                }
              >
                {t.done ? 'Done' : t.owner ? 'Complete' : 'Claim'}
              </button>
            </div>
          ))}
        <form
          className="aw-tools"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) {
              setRows([...rows, { name: name.trim(), owner: '', done: false }])
              setName('')
            }
          }}
        >
          <input
            aria-label="New task"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New task"
          />
          <button disabled={!name.trim()}>Add</button>
        </form>
      </Panel>
    </div>
  )
}
export function SwarmRoster() {
  const [scenario, setScenario] = useState('Working'),
    [selected, setSelected] = useState(''),
    [extra, setExtra] = useState<string[]>([])
  const workers = ['Vale · Lead', 'Reed · Archive', 'Elm · Dispatch', ...extra]
  return (
    <div className="aw-demo">
      <Segments
        label="Worker state"
        values={['Working', 'Waiting', 'Worker failed', 'Idle']}
        value={scenario}
        onChange={setScenario}
      />
      <Panel
        title="Studio workers"
        aside={
          <button onClick={() => setExtra([...extra, 'Assistant ' + (extra.length + 1) + ' · Support'])}>
            Add worker
          </button>
        }
      >
        <strong>
          {scenario === 'Idle' ? 0 : workers.length} of {workers.length} assigned
        </strong>
        {workers.map((w, i) => (
          <div key={w}>
            <button
              className="aw-list-button"
              aria-pressed={w === selected}
              onClick={() => setSelected(w === selected ? '' : w)}
            >
              <strong>{w}</strong> ·{' '}
              {scenario === 'Idle'
                ? 'Available'
                : i === 1 && scenario !== 'Working'
                  ? scenario
                  : tasks[i % tasks.length]}
            </button>
            {selected === w && (
              <div className="aw-code">
                {w} ·{' '}
                {scenario === 'Waiting'
                  ? 'Needs a human decision'
                  : scenario === 'Worker failed'
                    ? 'Last attempt failed'
                    : 'Assigned to local edition workflow'}
                {scenario === 'Worker failed' && (
                  <button onClick={() => setScenario('Working')}>Retry worker</button>
                )}
              </div>
            )}
          </div>
        ))}
      </Panel>
    </div>
  )
}
export function TaskThread() {
  const [state, setState] = useState('In progress'),
    [replies, setReplies] = useState<string[]>([]),
    [text, setText] = useState('')
  return (
    <div className="aw-demo">
      <Segments
        label="Task status"
        values={['In progress', 'Needs reply', 'Done', 'Open']}
        value={state}
        onChange={setState}
      />
      <Panel title="Deliver the proof set" aside={<span className="aw-pill">{state}</span>}>
        <strong>Vale · Studio lead</strong>
        <p>Check the final samples and release the package to dispatch.</p>
        <small>Reed claimed this task · 09:14</small>
        <p>Both samples are ready. The editor's delivery note is still pending.</p>
        {replies.map((s, i) => (
          <div key={i} className="aw-row">
            <div>
              <strong>You</strong>
              <span>{s}</span>
            </div>
          </div>
        ))}
        <form
          className="aw-tools"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) {
              setReplies([...replies, text.trim()])
              setText('')
              if (state === 'Needs reply') setState('In progress')
            }
          }}
        >
          <input
            aria-label="Task reply"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Reply in thread…"
          />
          <button disabled={!text.trim()}>Send</button>
        </form>
        {state !== 'Done' && <button onClick={() => setState('Done')}>Mark done</button>}
      </Panel>
    </div>
  )
}
const research = [
  'Read studio notes',
  'Compare the proof records',
  'Check the dispatch ledger',
  'Write the brief',
]
export function ResearchJob() {
  const job = usePlayback(research.length, 850),
    [notify, setNotify] = useState(false),
    [scenario, setScenario] = useState('Running')
  const complete = scenario === 'Done' || (job.index === research.length - 1 && !job.playing)
  return (
    <div className="aw-demo">
      <Segments
        label="Research state"
        values={['Running', 'Done', 'Failed']}
        value={scenario}
        onChange={(v) => {
          setScenario(v)
          job.reset()
        }}
      />
      <Panel title="Edition research">
        <h4>Which proof batches are ready to send?</h4>
        <p>
          {scenario === 'Failed'
            ? 'The archive connection failed.'
            : complete
              ? 'Brief available'
              : research[Math.max(0, job.index)]}
        </p>
        <progress className="aw-progress" value={complete ? 4 : Math.max(1, job.index + 1)} max={4} />
        <details>
          <summary>Inspect sources</summary>
          <ul>
            <li>Press-room queue</li>
            <li>Signed proof record</li>
            <li>Studio dispatch ledger</li>
          </ul>
        </details>
        <div className="aw-code">
          {complete
            ? 'Two signed proof batches are ready. One awaits a replacement cover.'
            : 'The delivery ledger lists three proof batches for this week.'}
        </div>
        <div className="aw-row">
          <button
            onClick={() => {
              if (job.playing) {
                job.stop()
                return
              }
              setScenario('Running')
              job.start()
            }}
          >
            {job.playing ? 'Pause' : scenario === 'Failed' ? 'Retry' : 'Run research'}
          </button>
          <button aria-pressed={notify} onClick={() => setNotify(!notify)}>
            {notify ? 'Notification set' : 'Notify me'}
          </button>
        </div>
      </Panel>
    </div>
  )
}
export function TaskTray() {
  const [open, setOpen] = useState(true),
    [done, setDone] = useState<string[]>([]),
    [current, setCurrent] = useState('')
  return (
    <div className="aw-demo">
      <Panel title="Studio workspace">
        <p>Background tasks continue while the edition is open.</p>
        <button
          onClick={() => {
            setDone([])
            setCurrent('')
            setOpen(true)
          }}
        >
          Start again
        </button>
        <div className="aw-tray">
          <button aria-expanded={open} onClick={() => setOpen(!open)}>
            {3 - done.length} background tasks
          </button>
          {open && (
            <div>
              {tasks.slice(0, 3).map((name) => (
                <div className="aw-row" key={name}>
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {done.includes(name)
                        ? 'Done'
                        : current === name
                          ? 'Ready for your decision'
                          : 'Working'}
                    </small>
                  </div>
                  <button
                    disabled={done.includes(name)}
                    onClick={() =>
                      current === name ? (setDone([...done, name]), setCurrent('')) : setCurrent(name)
                    }
                  >
                    {done.includes(name) ? 'Done' : current === name ? 'Approve' : 'Inspect'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
const scenes = [
  'Opening the dispatch page',
  'Looking up proof order SD-104',
  'Reading package status',
  'Preparing the handoff',
  'Handoff recorded',
]
export function BrowserSession() {
  const replay = usePlayback(scenes.length, 650),
    [step, setStep] = useState(0),
    [control, setControl] = useState(false)
  const i = replay.playing ? replay.index : replay.index >= 0 && !control ? replay.index : step
  function move(n: number) {
    replay.reset()
    setStep(Math.max(0, Math.min(scenes.length - 1, n)))
  }
  return (
    <div className="aw-demo">
      <Panel title="Browser session" aside={<span className="aw-pill">Local playback</span>}>
        <div className="aw-browser">
          <header>studio.example / dispatch / SD-104</header>
          <h4>Order SD-104</h4>
          <div className="aw-row">
            <span>Edition proofs</span>
            <strong>2 packages</strong>
          </div>
          <div className="aw-row">
            <span>Status</span>
            <strong>{i >= 4 ? 'Recorded' : 'Ready'}</strong>
          </div>
          {control && <button onClick={() => move(4)}>Record handoff</button>}
        </div>
        <p role="status">{scenes[i]}</p>
        <div className="aw-tools">
          <button disabled={i <= 0} onClick={() => move(i - 1)}>
            Previous
          </button>
          <span>
            {i + 1}/{scenes.length}
          </span>
          <button disabled={i >= scenes.length - 1} onClick={() => move(i + 1)}>
            Next
          </button>
          <button
            onClick={() => {
              setControl(false)
              replay.start()
            }}
          >
            Replay
          </button>
          <button
            onClick={() => {
              setStep(i)
              replay.reset()
              setControl(!control)
            }}
          >
            {control ? 'Release control' : 'Take over'}
          </button>
        </div>
      </Panel>
    </div>
  )
}
export function RunRecovery() {
  const [mode, setMode] = useState('Can resume'),
    [channel, setChannel] = useState('press-updates'),
    [recovered, setRecovered] = useState(false)
  return (
    <div className="aw-demo">
      <Segments
        label="Checkpoint state"
        values={['Can resume', 'Expired']}
        value={mode}
        onChange={(v) => {
          setMode(v)
          setRecovered(false)
        }}
      />
      <Panel
        title="Weekly dispatch summary"
        aside={<small>{recovered ? 'Completed' : 'Stopped at step 4 of 5'}</small>}
      >
        <details>
          <summary>3 completed steps</summary>
          <ol>
            <li>Load notes</li>
            <li>Sort delivery dates</li>
            <li>Write summary</li>
          </ol>
        </details>
        <div className="aw-code">
          <strong>{recovered ? 'Delivered' : 'Send to channel failed'}</strong>
          <p>
            {recovered
              ? 'The summary was delivered to ' + channel + '.'
              : mode === 'Expired'
                ? 'The checkpoint expired; restart the workflow.'
                : 'The worker is missing from the original channel.'}
          </p>
        </div>
        <Field label="Destination channel">
          <input
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value)
              setRecovered(false)
            }}
          />
        </Field>
        <button
          className="aw-primary"
          disabled={!channel.trim() || recovered}
          onClick={() => setRecovered(true)}
        >
          {mode === 'Expired' ? 'Restart run' : 'Resume from step 4'}
        </button>
      </Panel>
    </div>
  )
}
