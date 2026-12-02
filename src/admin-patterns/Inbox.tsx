import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { useEffect, useState } from 'react'
import { Panel, Row, entry } from './ui'

type Stage = 'Needs you' | 'Running' | 'Done' | 'Archived' | 'Snoozed'
type Thread = { id: number; subject: string; agent: string; line: string; stage: Stage; unread: boolean }
const seed: Thread[] = [
  {
    id: 1,
    subject: 'Proof needs a second reader',
    agent: 'Print agent',
    line: 'The margin note will be visible in the public proof.',
    stage: 'Needs you',
    unread: true,
  },
  {
    id: 2,
    subject: 'Two records share a title',
    agent: 'Archive agent',
    line: 'Is “Walking map” the same as the folded studio map?',
    stage: 'Needs you',
    unread: true,
  },
  {
    id: 3,
    subject: 'Indexing the winter catalog',
    agent: 'Archive agent',
    line: 'Eight catalog sheets have been indexed.',
    stage: 'Running',
    unread: false,
  },
  {
    id: 4,
    subject: 'Workshop digest ready',
    agent: 'Desk agent',
    line: 'The weekly summary is ready for review.',
    stage: 'Done',
    unread: false,
  },
]
const views = ['All inboxes', 'Needs you', 'Running', 'Snoozed', 'Archived']
function matches(t: Thread, view: string) {
  return view === 'All inboxes'
    ? t.stage !== 'Archived' && t.stage !== 'Snoozed'
    : t.stage === view || t.agent === view
}
function ThreadBody({
  thread,
  setStage,
  log,
  addReply,
}: {
  thread: Thread
  setStage: (s: Stage) => void
  log: string[]
  addReply: (text: string) => void
}) {
  const [reply, setReply] = useState('')
  return (
    <article className="adm-box">
      <small>{thread.agent}</small>
      <h4>{thread.subject}</h4>
      <Row
        left={thread.stage}
        right={
          thread.stage === 'Running' ? (
            <Button variant="outline" onClick={() => setStage('Done')}>Stop run</Button>
          ) : (
            <span>#{thread.id}</span>
          )
        }
      />
      <blockquote>{thread.line}</blockquote>
      <details>
        <summary>Inspect source lookup</summary>
        <code>Input: studio index · Result: two related notes</code>
      </details>
      {thread.stage === 'Needs you' && (
        <div className="adm-box">
          <p>Continue with the proposed studio note?</p>
          <div className="adm-line">
            <Button variant="outline" onClick={() => setStage('Done')}>Approve note</Button>
            <Button variant="outline" onClick={() => setStage('Archived')}>Decline note</Button>
          </div>
        </div>
      )}
      {log.map((text, i) => (
        <p key={i}>You · {text}</p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (reply.trim()) {
            addReply(reply.trim())
            setReply('')
          }
        }}
      >
        <label>
          Reply
          <Input value={reply} onChange={(e) => setReply(e.target.value)} />
        </label>
        <Button type="submit" disabled={!reply.trim()}>Add reply</Button>
      </form>
    </article>
  )
}
function Workspace({ variant }: { variant: 'list' | 'views' | 'screen' }) {
  const [threads, setThreads] = useState(seed),
    [view, setView] = useState('All inboxes'),
    [selected, setSelected] = useState<number[]>([]),
    [open, setOpen] = useState<number | null>(null)
  const visible = threads
      .filter((t) => matches(t, view))
      .sort((a, b) => Number(b.stage === 'Needs you') - Number(a.stage === 'Needs you')),
    active = threads.find((t) => t.id === open)
  const [logs, setLogs] = useState<Record<number, string[]>>({})
  function mutate(stage: Stage) {
    setThreads(threads.map((t) => (selected.includes(t.id) ? { ...t, stage, unread: false } : t)))
    setSelected([])
    setOpen(null)
  }
  function choose(v: string) {
    setView(v)
    setSelected([])
    setOpen(null)
  }
  const nav = (
    <nav aria-label="Inbox views" className="adm-stack">
      {[...views, ...new Set(seed.map((t) => t.agent))].map((v) => (
        <Button variant="ghost" key={v} aria-pressed={view === v} onClick={() => choose(v)}>
          {v} · {threads.filter((t) => matches(t, v)).length}
        </Button>
      ))}
    </nav>
  )
  const list = (
    <div className="adm-stack">
      {visible.map((t) => (
        <div className="adm-mail" data-stage={t.stage} key={t.id}>
          <input
            type="checkbox"
            aria-label={'Select ' + t.subject}
            checked={selected.includes(t.id)}
            onChange={() =>
              setSelected(
                selected.includes(t.id) ? selected.filter((id) => id !== t.id) : [...selected, t.id],
              )
            }
          />
          <Button variant="ghost"
            className="adm-list-button"
            aria-pressed={t.id === open}
            onClick={() => {
              setOpen(t.id)
              setThreads(threads.map((x) => (x.id === t.id ? { ...x, unread: false } : x)))
            }}
          >
            <small>
              {t.agent} · {t.stage}
              {t.unread ? ' · unread' : ''}
            </small>
            <b>{t.subject}</b>
            <small>{t.line}</small>
          </Button>
        </div>
      ))}
      {!visible.length && <p>No conversations in this view.</p>}
      {selected.length > 0 && (
        <div className="adm-line">
          <Button variant="outline" onClick={() => mutate('Archived')}>Archive {selected.length}</Button>
          <Button variant="outline" onClick={() => mutate('Snoozed')}>Snooze {selected.length}</Button>
          <Button variant="outline" onClick={() => mutate('Running')}>Resume {selected.length}</Button>
        </div>
      )}
    </div>
  )
  const detail = active ? (
    <ThreadBody
      key={active.id}
      thread={active}
      log={logs[active.id] ?? []}
      addReply={(text) => setLogs({ ...logs, [active.id]: [...(logs[active.id] ?? []), text] })}
      setStage={(stage) => setThreads(threads.map((t) => (t.id === active.id ? { ...t, stage } : t)))}
    />
  ) : variant === 'screen' ? (
    <output>
      While you were away: {threads.filter((t) => t.stage === 'Needs you').length} conversations need
      review.
    </output>
  ) : null
  return (
    <Panel
      title={variant === 'list' ? 'Agent inbox' : variant === 'views' ? 'Inbox views' : 'Studio inbox'}
      aside={<small>{threads.filter((t) => t.unread).length} unread</small>}
    >
      {variant === 'list' && (
        <label>
          Folder
          <select aria-label="Folder" value={view} onChange={(e) => choose(e.target.value)}>
            {views.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      )}
      <div
        className={
          variant === 'list'
            ? 'adm-stack'
            : variant === 'screen'
              ? 'adm-inbox-layout adm-inbox-screen'
              : 'adm-inbox-layout'
        }
      >
        {variant !== 'list' && nav}
        {list}
        {variant === 'screen' && detail}
      </div>
      {variant !== 'screen' && detail}
    </Panel>
  )
}
export function AgentInbox() {
  return <Workspace variant="list" />
}
export function InboxViews() {
  return <Workspace variant="views" />
}
export function InboxScreen() {
  return <Workspace variant="screen" />
}
export function AgentThread() {
  const [stage, setStage] = useState<Stage>('Needs you'),
    [log, setLog] = useState<string[]>([])
  return (
    <Panel title="Agent thread">
      <ThreadBody
        thread={{ ...seed[0], stage }}
        log={log}
        addReply={(text) => setLog([...log, text])}
        setStage={setStage}
      />
      {stage !== 'Needs you' && <Button variant="outline" onClick={() => setStage('Needs you')}>Reopen review</Button>}
    </Panel>
  )
}
const stops = [
  {
    name: 'Index agent',
    q: 'Use the new catalog labels for this print run?',
    options: ['Use new labels', 'Keep existing labels'],
    left: 125,
  },
  {
    name: 'Desk agent',
    q: 'Which room should appear in the workshop notice?',
    options: ['North room', 'South room'],
    left: 240,
  },
  {
    name: 'Proof agent',
    q: 'Can the margin move by two millimeters?',
    options: ['Adjust margin', 'Leave unchanged'],
    left: 310,
  },
]
export function WaitingOn() {
  const [elapsed, setElapsed] = useState(0),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [open, setOpen] = useState('Index agent'),
    [typed, setTyped] = useState('')
  useEffect(() => {
    const timer = setInterval(() => setElapsed((t) => t + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <Panel
      title="Waiting on you"
      aside={<small>{stops.filter((x) => !answers[x.name] && elapsed < x.left).length} blocked</small>}
    >
      {stops.map((a) => (
        <div className="adm-box" key={a.name}>
          <Button variant="outline"
            className="adm-list-button"
            onClick={() => {
              setOpen(a.name)
              setTyped('')
            }}
          >
            {a.name} ·{' '}
            {answers[a.name]
              ? 'Answered'
              : elapsed >= a.left
                ? 'Expired'
                : Math.max(0, a.left - elapsed) + 's left'}
          </Button>
          {open === a.name && (
            <>
              <p>{a.q}</p>
              {answers[a.name] ? (
                <>
                  <output>{answers[a.name]}</output>
                  <Button variant="outline"
                    onClick={() => {
                      const n = { ...answers }
                      delete n[a.name]
                      setAnswers(n)
                    }}
                  >
                    Undo answer
                  </Button>
                </>
              ) : elapsed < a.left ? (
                <>
                  <div className="adm-line">
                    {a.options.map((x) => (
                      <Button variant="outline" key={x} onClick={() => setAnswers({ ...answers, [a.name]: x })}>
                        {x}
                      </Button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (typed.trim()) {
                        setAnswers({ ...answers, [a.name]: typed.trim() })
                        setTyped('')
                      }
                    }}
                  >
                    <label>
                      Your answer
                      <Input value={typed} onChange={(e) => setTyped(e.target.value)} />
                    </label>
                    <Button type="submit" disabled={!typed.trim()}>Answer agent</Button>
                  </form>
                </>
              ) : (
                <small>Deadline passed without an answer.</small>
              )}
            </>
          )}
        </div>
      ))}
      <Button variant="outline" onClick={() => setElapsed(elapsed + 150)}>Advance 150 seconds</Button>
    </Panel>
  )
}
export function AskAndWait() {
  const [phase, setPhase] = useState('Waiting'),
    [to, setTo] = useState('Archive agent'),
    [question, setQuestion] = useState('Did the catalog import preserve the shelf numbers?'),
    [elapsed, setElapsed] = useState(0),
    [answer, setAnswer] = useState(''),
    [nudges, setNudges] = useState(0)
  useEffect(() => {
    if (phase !== 'Waiting') return
    const t = setInterval(() => setElapsed((n) => Math.min(n + 1, 90)), 1000)
    return () => clearInterval(t)
  }, [phase])
  const expired = phase === 'Waiting' && elapsed >= 90
  function compose() {
    setPhase('Ask')
    setAnswer('')
    setNudges(0)
    setElapsed(0)
  }
  return (
    <Panel title="Ask and wait" aside={<small>{expired ? 'Timed out' : phase}</small>}>
      {phase === 'Ask' ? (
        <>
          <label>
            Recipient
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              <option>Archive agent</option>
              <option>Desk agent</option>
            </select>
          </label>
          <label>
            Question
            <Textarea
              aria-label="Question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <Button variant="outline" disabled={!question.trim()} onClick={() => setPhase('Waiting')}>
            Send sample question
          </Button>
        </>
      ) : (
        <>
          <Row left={to} right={Math.min(90, elapsed) + 's / 90s'} />
          <blockquote>{question}</blockquote>
          {phase === 'Waiting' && !expired ? (
            <>
              <label>
                Sample answer
                <Input value={answer} onChange={(e) => setAnswer(e.target.value)} />
              </label>
              <div className="adm-line">
                <Button variant="outline" disabled={!answer.trim()} onClick={() => setPhase('Answered')}>
                  Deliver answer
                </Button>
                <Button variant="outline" onClick={() => setNudges(nudges + 1)}>Nudge {nudges || ''}</Button>
                <Button variant="outline" onClick={() => setElapsed(90)}>Reach deadline</Button>
                <Button variant="outline" onClick={compose}>Cancel question</Button>
              </div>
            </>
          ) : (
            <>
              <output>{expired ? 'No answer before the deadline.' : answer}</output>
              <Button variant="outline" onClick={compose}>Ask another question</Button>
            </>
          )}
        </>
      )}
    </Panel>
  )
}
export const inboxEntries = [
  entry(
    'agent-inbox',
    'Agent inbox',
    'Prioritize and batch-snooze or archive agent conversations.',
    'AgentInbox',
    AgentInbox,
  ),
  entry(
    'agent-thread',
    'Agent thread',
    'Inspect an agent timeline, approve a note and reply in place.',
    'AgentThread',
    AgentThread,
  ),
  entry(
    'inbox-views',
    'Inbox views',
    'Filter shared threads by status or agent and check live counts.',
    'InboxViews',
    InboxViews,
  ),
  entry(
    'waiting-on',
    'Waiting on',
    'Answer the most urgent blocked agent, undo an answer or reach its deadline.',
    'WaitingOn',
    WaitingOn,
  ),
  entry(
    'ask-and-wait',
    'Ask and wait',
    'Ask a local agent a timed question and deliver an answer or expire the request.',
    'AskAndWait',
    AskAndWait,
  ),
  entry(
    'inbox-screen',
    'Inbox screen',
    'Open a conversation from a workspace inbox and resolve its approval.',
    'InboxScreen',
    InboxScreen,
  ),
]
