import type { UIMessage } from 'ai'
import { FollowUpChoices } from './follow-up-choices'
import { TranscriptContinuation } from './transcript-continuation'
import { PendingDots, SDKInterruption } from './sdk-interruption'
import { RecordedAnswer } from './recorded-answer'
import { SourceAnswer } from './source-answer'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CitedAnswer, CodeSnippet, MessageBranches, ModelComparison, ReplyRecovery, ReportOutput } from './answers'
import type { AnswerPart, OutputReport, ResponseBranch, ResultComparison } from './answers'
import { ResponseFeedback } from './conversation'
import type { ResponseVote } from './conversation'

function Options<T extends string>({ options, value, onChange, label }: {
  options: readonly T[]; value: T; onChange: (value: T) => void; label: string
}) {
  return <div role="group" aria-label={label} className="ar-options">{options.map(option => <Button variant="ghost" size="sm" type="button"
    key={option} aria-pressed={value === option} onClick={() => onChange(option)}>{option}</Button>)}</div>
}

function Stage({ children }: { children: ReactNode }) {
  return <div className="aui-stack ar-stage">{children}</div>
}

// Increment the amount revealed from the original fixture. Remounting starts a new independent run.
function useReveal(length: number, active: boolean, interval: number, step: number) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!active) { setCount(0); return }
    let position = 0
    const timer = window.setInterval(() => {
      position = Math.min(length, position + step)
      setCount(position)
      if (position === length) window.clearInterval(timer)
    }, interval)
    return () => window.clearInterval(timer)
  }, [length, active, interval, step])
  return active ? count : length
}

const answer: AnswerPart[] = [
  { id: 'chat', text: 'Render the visible message parts in order. A reply can contain text, citations and a tool result in the same turn.', source: {
    id: 'chat', title: 'AI SDK UI chat guide', href: 'https://ai-sdk.dev/docs/ai-sdk-ui/chatbot',
    excerpt: 'The guide covers the useChat lifecycle and rendering UI message parts.', } },
  { id: 'tool', text: 'Give each tool a specific input schema. When its result arrives, show the result alongside the question that triggered it.', source: {
    id: 'tools', title: 'AI SDK Core tool guide', href: 'https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling',
    excerpt: 'Tools declare input schemas and executable operations. The tool-call lifecycle returns structured results.', } },
  { id: 'validation', text: 'Validate saved messages before replaying them. Keep the tool call and its output together so a reader can inspect the evidence.' },
]
const question = 'How should our chat show tool results?'
const suggestions = ['Give me a worked example', 'Make this a checklist', 'List possible risks']
const followUpFacts = [
  { words: /example|scenario|sample/i, reply: 'A coordinator proposes a Friday release. The owner signs off after the staging run, then the team publishes the change and watches the error rate.' },
  { words: /checklist|steps|process/i, reply: '1. Name the release owner. 2. Verify the staging run. 3. Confirm the rollback threshold. 4. Record the approval before publishing.' },
  { words: /owner|sign|approve|who/i, reply: 'The release owner collects the staging result and records approval. The on-call lead owns the rollback decision.' },
  { words: /risk|rollback|fail/i, reply: 'Watch for missing approvals, stale staging data and untested rollback instructions. Assign someone to monitor errors after the release.' },
  { words: /test|valid|stag/i, reply: 'Run the change on staging with representative data. Save the check results in the release brief before asking the owner to approve.' },
]
function releaseReply(prompt: string) {
  return followUpFacts.find(fact => fact.words.test(prompt))?.reply ??
    'The release brief covers ownership, staging checks and rollback risks. Which of those should we look at for “' + prompt.slice(0, 110) + '”?'
}

function AnswerRun({ mode, restart }: { mode: string; restart: () => void }) {
  const [vote, setVote] = useState<ResponseVote>(null)
  const [notice, setNotice] = useState('')
  const [topic, setTopic] = useState('')
  const count = useReveal(answer.length, mode === 'Stream', 420, 1)
  return <Card className="aui-panel aui-stack ar-card">
    <strong>{question}</strong>
    <CitedAnswer parts={answer.slice(0, mode === 'Error' ? 1 : count)} />
    {mode === 'Error' ? <div className="ar-citation-detail" role="alert">The next part could not be loaded. <Button variant="ghost" size="sm" onClick={restart}>Retry answer</Button></div> :
      count < answer.length ? <small role="status">Receiving answer…</small> : null}
    <div className="aui-row aui-between aui-wrap ar-toolbar"><ResponseFeedback value={vote} onChange={setVote} />
      <div className="aui-row"><Button variant="ghost" size="sm" onClick={async () => {
        try { await navigator.clipboard.writeText(answer.slice(0, mode === 'Error' ? 1 : count).map(part => part.text).join('\n\n')); setNotice('Answer copied.') }
        catch { setNotice('Clipboard unavailable. Select the response to copy it.') }
      }}>Copy</Button><Button variant="ghost" size="sm" onClick={restart}>Regenerate</Button></div>
    </div>
    {notice && <small role="status">{notice}</small>}
    <div className="ar-follow-links"><small>Follow up</small>
      {['What is an input schema?', 'Where should results appear?'].map(prompt => <Button variant="ghost" size="sm" key={prompt} onClick={() => setTopic(prompt)}>↳ {prompt}</Button>)}
    </div>
    {topic && <p role="status">{topic.startsWith('What') ? answer[1].source?.excerpt : answer[0].text}</p>}
  </Card>
}
export function AnswerDemo() {
  const [mode, setMode] = useState('Complete')
  const [run, setRun] = useState(0)
  function start(next: string) { setMode(next); setRun(n => n + 1) }
  return <Stage><Options label="Answer state" options={['Stream', 'Complete', 'Error', 'From sources', 'HTTP stream']} value={mode} onChange={start} />
    {mode === 'From sources' ? <SourceAnswer/> : mode === 'HTTP stream' ? <RecordedAnswer/> : <AnswerRun key={run} mode={mode} restart={() => start('Stream')} />}</Stage>
}

const sampleCode = `export type Budget = {
  spent: number
  reserved: number
  limit: number
}

export function remaining(budget: Budget) {
  const committed = budget.spent + budget.reserved
  return Math.max(0, budget.limit - committed)
}

export function formatBudget(budget: Budget) {
  if (budget.limit === 0) return "No budget"
  const available = remaining(budget)
  const percent = Math.round(100 * available / budget.limit)
  return percent + "% available"
}`
function CodeRun({ mode }: { mode: string }) {
  const count = useReveal(sampleCode.length, mode === 'Stream', 32, 12)
  return <CodeSnippet code={sampleCode.slice(0, count)} filename="release-budget.ts" language="TypeScript"
    previewLines={mode === 'Long file' ? 9 : undefined} markedLines={mode === 'Marked lines' ? [8, 9, 14] : []} />
}
export function CodeDemo() {
  const [mode, setMode] = useState('Long file')
  const [run, setRun] = useState(0)
  return <Stage><Options label="Code view" options={['Long file', 'Stream', 'Marked lines']} value={mode}
    onChange={next => { setMode(next); setRun(i => i + 1) }} /><CodeRun key={run} mode={mode} /></Stage>
}

const branches: ResponseBranch[] = [
  { id: 'brief', label: 'Start with the release owner', model: 'Swift', content: 'Send the release owner the list of open changes before the review.' },
  { id: 'plan', label: 'Group changes by release impact', model: 'Focus', content: 'Ask the owner to tag each open change as a blocker, follow-up or ready to release.' },
  { id: 'check', parent: 'plan', label: 'Build a sign-off checklist', model: 'Focus', content: 'Confirm three things before sign-off: staging checks passed, rollback is tested and the owner has approved the change.' },
  { id: 'risk', parent: 'plan', label: 'Start with the blockers', model: 'Swift', content: 'Identify each blocker and assign a reviewer before scheduling the release.' },
  { id: 'risk-owner', parent: 'risk', label: 'Assign the remaining review', model: 'Focus', content: 'Ask the on-call lead to own the rollback check while the release owner reviews the staging results.' },
]
export function BranchesDemo() {
  const [id, setId] = useState('check')
  return <Stage><div className="ar-question">How should we review the open release changes?</div>
    <Card className="aui-panel ar-card"><MessageBranches branches={branches} selected={id} onSelect={setId} /></Card></Stage>
}

const stopped = {
  Stopped: ['Reply paused', 'You stopped this reply.'],
  'Connection lost': ['Connection interrupted', 'The connection ended before the final paragraph arrived.'],
  'Length limit': ['Length limit reached', 'The first segment reached its output limit.'],
}
const partial = 'Before the rollout, confirm the destination, backup plan and the people who can approve changes.'
const continuation = ' Then run the change on staging, record the outcome and share the rollback instructions with the on-call lead.'
function RecoveryRun({ reason }: { reason: keyof typeof stopped }) {
  const [running, setRunning] = useState(false)
  const n = useReveal(continuation.length, running, 34, 5)
  const done = running && n >= continuation.length
  return <div className="aui-stack ar-reply">
    <div className="ar-question">What should happen before the rollout?</div>
    {done ? <><p>{partial}{continuation}</p><small role="status">Reply complete</small>
      <Button variant="ghost" size="sm" type="button" onClick={() => setRunning(false)}>Reset demonstration</Button></> :
      <ReplyRecovery draft={<p>{partial}{running ? continuation.slice(0, n) : <PendingDots/>}</p>}
        title={running ? 'Continuing reply' : stopped[reason][0]} explanation={running ? 'Receiving the remaining text…' : stopped[reason][1]}
        pending={running} onResume={() => setRunning(true)} />}
  </div>
}
export function RecoveryDemo() {
  const [reason, setReason] = useState<keyof typeof stopped | 'HTTP stream' | 'SDK stream'>('Stopped')
  return <Stage><Options label="Interruption" options={['Stopped', 'Connection lost', 'Length limit', 'HTTP stream', 'SDK stream']} value={reason} onChange={setReason} />
    {reason === 'HTTP stream' ? <RecordedAnswer/> : reason === 'SDK stream' ? <SDKInterruption/> : <RecoveryRun key={reason} reason={reason} />}</Stage>
}

const availability = {
  Busy: ['Focus is busy', 'All response slots are occupied. The local request can retry when capacity returns.', 6],
  'Rate limited': ['Request limit reached', 'The retry window opens after the cooldown.', 10],
  'Not answering': ['Focus did not respond', 'A response did not arrive before the request timed out.', 4],
} as const
function FallbackRun({ reason }: { reason: keyof typeof availability }) {
  const [title, explanation, initial] = availability[reason]
  const [seconds, setSeconds] = useState<number>(initial)
  const [model, setModel] = useState('')
  useEffect(() => {
    if (model) return
    const deadline = Date.now() + initial * 1000
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setSeconds(left)
      if (!left) { setModel('Focus'); window.clearInterval(timer) }
    }, 250)
    return () => window.clearInterval(timer)
  }, [initial, model])
  return <Card className="aui-panel aui-stack ar-card">
    {model ? <><strong>{model} is available</strong><p role="status">Request completed with {model}.</p>
      <p>The release brief is ready for review. Ask the owner to check the staging run.</p></> :
      <><div className="aui-row aui-between"><strong>{title}</strong><Badge variant="outline" aria-label="Seconds to automatic retry">{seconds}s</Badge></div>
        <p>{explanation}</p><div className="aui-row aui-wrap ar-toolbar">
          <Button variant="ghost" size="sm" onClick={() => setModel('Swift')}>Use Swift instead</Button><Button variant="ghost" size="sm" disabled={reason === 'Rate limited'} onClick={() => setModel('Focus')}>Try now</Button>
        </div></>}
  </Card>
}
export function UnavailableDemo() {
  const [reason, setReason] = useState<keyof typeof availability>('Busy')
  const [attempt, setAttempt] = useState(0)
  return <Stage><Options label="Service condition" options={['Busy', 'Rate limited', 'Not answering']} value={reason}
    onChange={next => { setReason(next); setAttempt(n => n + 1) }} /><FallbackRun key={attempt} reason={reason} /></Stage>
}

const reasonDetails: Record<string, string[]> = {
  'Incorrect information': ['Missing evidence', 'Wrong attribution', 'Outdated fact'],
  'Inappropriate output': ['Harassment', 'Harmful advice'],
  'Exposed sensitive information': ['Personal contact details', 'Private workspace material'],
  'Immediate safety concern': [],
  Other: [],
}
const reasonHints = {
  'Incorrect information':'Unsupported claims', 'Inappropriate output':'Conduct or abuse',
  'Exposed sensitive information':'Private details', 'Immediate safety concern':'Urgent support', Other:'Another issue',
}
const excerpt = 'The meeting archive confirms the rollback check passed. The response points to a meeting summary that our archive cannot locate.'
const reportThread:UIMessage[] = [
  {id:'request',role:'user',parts:[{type:'text',text:'Did the release owner verify the rollback check?'}]},
  {id:'flagged',role:'assistant',parts:[{type:'text',text:excerpt}]},
  {id:'later',role:'user',parts:[{type:'text',text:'Please find the original minutes.'}]},
]
const reportStorage = 'fieldwork.answer-report.v1'
function readReport(): OutputReport | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(reportStorage) || 'null')
    if (v && Object.hasOwn(reasonDetails, v.reason) && typeof v.notes === 'string' && (v.detail === undefined || typeof v.detail === 'string')) return v
  } catch { /* Storage can be unavailable. */ }
}
export function ReportDemo() {
  const [report, setReport] = useState(readReport)
  const [stored, setStored] = useState(true)
  const [revealed,setRevealed] = useState(false)
  const [newReport,setNewReport] = useState(false)
  return <Stage><Card className="aui-panel aui-stack ar-card ar-report-card">
    {report?.hidden && !revealed && <div className="aui-row aui-between"><small>Reported reply hidden</small><Button variant="outline" size="sm" onClick={()=>setRevealed(true)}>Show reported reply</Button></div>}
    {(!report || newReport) && <ReportOutput reasons={Object.keys(reasonDetails)} reasonHints={reasonHints} details={reasonDetails} excerpt={report?.hidden && !revealed ? undefined : excerpt}
      conversation={reportThread} targetId="flagged" urgentLinks={{'Immediate safety concern':{text:'Find a local support line',href:'https://findahelpline.com/'}}}
      inline onSubmit={value => { setRevealed(false); setNewReport(false)
      setReport(value)
      try { localStorage.setItem(reportStorage, JSON.stringify(value)); setStored(true) } catch { setStored(false) }
    }} />}
    {report && !newReport && <><strong>Report received</strong>{(!report.hidden || revealed) && <blockquote>{excerpt}</blockquote>}
      <Button size="sm" variant="outline" onClick={()=>setNewReport(true)}>File another report</Button></>}
    {report && <p role="status">{stored ? 'Report saved on this device' : 'Report received for this session'} · {report.reason}{report.detail && ' · ' + report.detail}{report.notes && ' · ' + report.notes}</p>}
  </Card></Stage>
}

const comparison: ResultComparison[] = [
  { id: 'swift', model: 'Swift', response: 'Start with the staging result. Assign one owner to every open review item and agree on a rollback threshold before release.', timeMs: 420, cost: .0008 },
  { id: 'focus', model: 'Focus', response: 'Collect the open questions in advance. During the release review, focus on customer impact, the validation evidence and who can call a rollback.', timeMs: 910, cost: .0021 },
  { id: 'reed', model: 'Reed', response: 'Give reviewers a short release brief with the change list, the staging report and the name of the person signing off.', timeMs: 640, cost: .0013 },
]
function ComparisonRun({ mode }: { mode: string }) {
  const [selected, setSelected] = useState('')
  const [retrying, setRetrying] = useState(false)
  const elapsed = useReveal(125, mode === 'Stream', 32, 3)
  const retry = useReveal(100, retrying, 30, 3)
  const results = comparison.slice(0,mode === 'Two models' ? 2 : 3).map((result, i): ResultComparison => {
    const failed = mode === 'One failed' && i === 1
    if (failed && !retrying) return { ...result, state: 'failed', response: 'The request timed out before this model returned an answer.' }
    const progress = failed ? retry : mode === 'Stream' ? Math.max(0, Math.min(100, elapsed - i * 12)) : 100
    return { ...result, state: progress < 100 ? 'streaming' : 'complete', response: result.response.slice(0, Math.ceil(progress * result.response.length / 100)) }
  })
  return <Card className="aui-panel aui-stack ar-card ar-wide"><div className="aui-row aui-between"><strong>Compare</strong><small>Sample runs</small></div><p>How should I run the release review?</p>
    <ModelComparison results={results} selected={selected} onSelect={setSelected} onRetry={() => setRetrying(true)} />
    {selected && <><small role="status">Preferred response: {comparison.find(r => r.id === selected)?.model}</small>
      <TranscriptContinuation key={selected} candidate={results.find(r=>r.id===selected)!}/></>}
  </Card>
}
export function CompareDemo() {
  const [mode, setMode] = useState('Complete')
  const [run, setRun] = useState(0)
  return <Stage><Options label="Comparison state" options={['Stream', 'Complete', 'One failed', 'Two models']} value={mode}
    onChange={next => { setMode(next); setRun(n => n + 1) }} /><ComparisonRun key={run} mode={mode} /></Stage>
}

export function FollowUpDemo() {
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState<{prompt: string; reply: string}[]>([])
  const input = useRef<HTMLInputElement>(null)
  function send(text: string) {
    const prompt = text.trim()
    if (!prompt) return
    setTurns(previous => [...previous, { prompt, reply: releaseReply(prompt) }])
    setDraft(''); input.current?.focus()
  }
  return <Stage><section className="aui-stack ar-follow">
    <div className="ar-question">What goes in our release brief?</div>
    <p>A release brief brings together customer impact, validation steps and rollback criteria. Start with the owner and the change they are approving.</p>
    <div className="aui-stack" aria-label="Follow-up conversation" role="log" aria-live="polite">
      {turns.map((turn, i) => <div className="aui-stack" key={i}><div className="ar-question">{turn.prompt}</div><p>{turn.reply}</p></div>)}
    </div>
    <FollowUpChoices initial={suggestions} onPick={send}/>
    <form className="ar-composer" onSubmit={event => { event.preventDefault(); send(draft) }}>
      <Input ref={input} value={draft} onChange={event => setDraft(event.target.value)} maxLength={600} aria-label="Ask a follow-up" placeholder="Ask a follow-up" />
      <Button variant="ghost" size="sm" type="submit" disabled={!draft.trim()} aria-label="Send follow-up">↑</Button>
    </form>
  </section></Stage>
}
