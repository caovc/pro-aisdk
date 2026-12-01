import { useEffect, useId, useRef, useState } from 'react'
import {
  AttachmentPicker, MessageThread, ModelPicker, PromptInput, PromptSuggestions, ReasoningDisclosure,
  ResponseFeedback, SourceList, TokenMeter, ToolTimeline,
} from './conversation'
import type { Citation, MessageData, ResponseVote, ToolCall } from './conversation'

const initialThread: MessageData[] = [
  { id: 'user', role: 'user', content: 'Can we ship the import screen on Thursday?' },
  { id: 'reply', role: 'assistant', content: 'Thursday works if the duplicate-row case passes today. I can turn the release notes into a checklist.' },
]

const models = [
  { id: 'swift', name: 'Swift', description: 'Fast responses for sorting and summarization.' },
  { id: 'focus', name: 'Focus', description: 'Extra analysis time for multi-step questions.' },
  { id: 'vista', name: 'Vista', description: 'Works with screenshots and image inputs.' },
]

const prompts = [
  'Summarize these notes',
  'Draft a release checklist',
  'Turn this into a decision brief',
]

const calls: ToolCall[] = [
  { id: 'plan', name: 'Frame the request', status: 'finished', result: 'Identify the audience, time range, and required source.' },
  { id: 'search', name: 'Search handbook', status: 'finished', result: 'Matched two relevant sections.' },
  { id: 'draft', name: 'Prepare answer', status: 'queued' },
]

const sources: Citation[] = [
  { id: 'streaming', title: 'AI SDK conversation guide', excerpt: 'The SDK UI guide documents structured messages and tools for interactive conversations.', href: 'https://ai-sdk.dev/docs/ai-sdk-ui/chatbot' },
  { id: 'tools', title: 'AI SDK tool calls', excerpt: 'Tool invocations can provide typed inputs and produce outputs bound to each call.', href: 'https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling' },
]

export function ThreadDemo() {
  const [messages, setMessages] = useState(initialThread)
  const sequence = useRef(0)

  return (
    <div className="aui-stack">
      <MessageThread messages={messages} />
      <PromptInput onSubmit={(prompt) => {
        sequence.current += 1
        const id = sequence.current
        setMessages((previous) => [...previous, { id: `prompt-${id}`, role: 'user', content: prompt }])
      }} />
    </div>
  )
}

const composerSuggestions = [
  { trigger: '@', title: 'Project handbook', insert: '@handbook' },
  { trigger: '@', title: 'Interview notes', insert: '@interviews' },
  { trigger: '/', title: 'Summarize material', insert: '/summarize' },
  { trigger: '/', title: 'Draft next steps', insert: '/checklist' },
] as const

export function ComposerDemo() {
  const [prompt, setPrompt] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [sentFiles, setSentFiles] = useState<string[]>([])
  const [density, setDensity] = useState<'compact' | 'roomy'>('compact')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const attachmentTray = useRef<HTMLDetailsElement>(null)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current)
  }, [])

  function stop() {
    if (timeout.current) clearTimeout(timeout.current)
    timeout.current = null
    setPending(false)
    setStatus('Stopped local processing.')
  }

  return (
    <div className="aui-stack aui-compose-demo">
      <p className="aui-muted">Type <kbd>@</kbd> to reference a source or <kbd>/</kbd> to insert an action.</p>
      <PromptInput
        pending={pending}
        onStop={stop}
        placeholder="Draft a task or ask a question…"
        suggestions={composerSuggestions}
        density={density}
        tools={(
          <details ref={attachmentTray} className="aui-composer-attachments">
            <summary>+ Attach{files.length ? ` (${files.length})` : ''}</summary>
            <div className="aui-panel aui-stack">
              <AttachmentPicker files={files} onChange={setFiles} accept=".pdf,.txt,.md,.csv,image/*" limit={3} />
            </div>
          </details>
        )}
        onSubmit={(value) => {
          setPrompt(value)
          setSentFiles(files.map((file) => file.name))
          setFiles([])
          if (attachmentTray.current) attachmentTray.current.open = false
          setStatus('Processing locally…')
          setPending(true)
          timeout.current = setTimeout(() => {
            timeout.current = null
            setPending(false)
            setStatus('Local prompt received.')
          }, 1600)
        }}
      />
      <div className="aui-segmented" role="group" aria-label="Composer density">
        {(['compact', 'roomy'] as const).map((variant) => (
          <button key={variant} type="button" aria-pressed={density === variant} onClick={() => setDensity(variant)}>{variant}</button>
        ))}
      </div>
      <p className="aui-demo-status" role="status">{status}</p>
      {prompt ? <output className="aui-panel aui-stack">
        <span>{prompt}</span>
        {sentFiles.length ? <small>{sentFiles.join(', ')}</small> : null}
      </output> : null}
    </div>
  )
}

export function ModelPickerDemo() {
  const [selected, setSelected] = useState(models[0].id)
  const [effort, setEffort] = useState('Balanced')
  const effortId = useId()
  return (
    <div className="aui-stack">
      <ModelPicker models={models} selected={selected} onChange={setSelected} />
      <label htmlFor={effortId}>Response effort</label>
      <select id={effortId} value={effort} onChange={(event) => setEffort(event.currentTarget.value)}>
        <option>Fast</option><option>Balanced</option><option>Thorough</option>
      </select>
      <output className="aui-panel">{models.find((model) => model.id === selected)?.name} · {effort}</output>
    </div>
  )
}

export function SuggestionsDemo() {
  const [draft, setDraft] = useState('')
  const id = useId()

  return (
    <div className="aui-stack">
      <PromptSuggestions prompts={prompts} onSelect={setDraft} />
      <label htmlFor={id}>Draft prompt</label>
      <textarea id={id} value={draft} rows={2} onChange={(event) => setDraft(event.currentTarget.value)} />
    </div>
  )
}

export function ReasoningDemo() {
  const [complete, setComplete] = useState(false)
  const visibleCalls: ToolCall[] = complete ? [
    ...calls.slice(0, 2), { ...calls[2], status: 'finished', result: 'The response cites the handbook and includes next steps.' },
  ] : calls

  return (
    <div className="aui-stack">
      <ReasoningDisclosure title={complete ? 'Work summary · finished' : 'Work summary · 2 of 3 steps'}>
        <ToolTimeline calls={visibleCalls} />
      </ReasoningDisclosure>
      <button type="button" onClick={() => setComplete(!complete)}>{complete ? 'Reset progress' : 'Finish draft step'}</button>
    </div>
  )
}

export function SourcesDemo() {
  return <SourceList sources={sources} />
}

export function AttachmentDemo() {
  const [files, setFiles] = useState<File[]>([])

  return (
    <div className="aui-stack">
      <AttachmentPicker files={files} onChange={setFiles} accept=".pdf,.txt,.md,.csv,image/*" limit={3} />
      {files.length ? (
        <ul className="aui-file-list" aria-label="Attachment sizes">
          {files.map((file) => <li key={JSON.stringify([file.name, file.size, file.lastModified, file.type])}>{file.name}<small>{new Intl.NumberFormat().format(file.size)} bytes</small></li>)}
        </ul>
      ) : null}
    </div>
  )
}

export function FeedbackDemo() {
  const [value, setValue] = useState<ResponseVote>(null)
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState(false)
  const [retry, setRetry] = useState(false)
  const id = useId()
  const firstReply = 'Three open pull requests need a review before the release.'
  const nextReply = 'Review the import fix, release notes, and keyboard navigation pull requests before shipping.'
  const [reply, setReply] = useState(firstReply)
  return (
    <div className="aui-stack">
      {editing ? (
        <div className="aui-stack"><label htmlFor={id}>Edit answer</label><textarea id={id} value={reply} onChange={(event) => setReply(event.currentTarget.value)} /></div>
      ) : <p className="aui-panel">{reply}</p>}
      <div className="aui-row aui-wrap">
        <button type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(reply)
            setCopied('Copied to clipboard.')
          } catch {
            setCopied('Clipboard unavailable. Select the text to copy it.')
          }
        }}>Copy</button>
        <button type="button" onClick={() => setEditing(!editing)}>{editing ? 'Finish editing' : 'Edit'}</button>
        <button type="button" onClick={() => {
          setReply(retry ? firstReply : nextReply)
          setRetry(!retry)
          setCopied('')
          setEditing(false)
          setValue(null)
        }}>Try another draft</button>
      </div>
      {copied ? <small role="status">{copied}</small> : null}
      <ResponseFeedback value={value} onChange={setValue} />
    </div>
  )
}

const contextLimit = 64000
const contextScenarios = [
  { id: 'new', label: 'New task', attachments: 3100, history: 1800 },
  { id: 'active', label: 'Active session', attachments: 6500, history: 15900 },
  { id: 'near', label: 'Near capacity', attachments: 11400, history: 37300 },
] as const

export function ContextDemo() {
  const [scenario, setScenario] = useState<typeof contextScenarios[number]['id']>('active')
  const [attachments, setAttachments] = useState<number>(contextScenarios[1].attachments)
  const [history, setHistory] = useState<number>(contextScenarios[1].history)
  const [status, setStatus] = useState('')
  const id = useId()
  const base = 3600 + 8100 + 1800
  const remaining = Math.max(0, contextLimit - base - attachments - history)
  const guide = Math.floor(attachments * .38)
  const notes = Math.floor(attachments * .27)

  return (
    <div className="aui-stack aui-context-demo">
      <div className="aui-segmented" role="group" aria-label="Context scenarios">
        {contextScenarios.map((example) => (
          <button
            key={example.id}
            type="button"
            aria-pressed={scenario === example.id}
            onClick={() => {
              setScenario(example.id)
              setAttachments(example.attachments)
              setHistory(example.history)
              setStatus('')
            }}
          >{example.label}</button>
        ))}
      </div>
      <div className="aui-panel aui-stack aui-context-panel">
        <TokenMeter variant="matrix" model="Demo model · 64K" limit={contextLimit} segments={[
          { label: 'Instructions', tokens: 3600 },
          { label: 'Tools', tokens: 8100 },
          { label: 'Files', tokens: attachments, details: [
            { label: 'handbook.md', tokens: guide },
            { label: 'interviews.txt', tokens: notes },
            { label: 'questions.csv', tokens: attachments - guide - notes },
          ] },
          { label: 'Conversation', tokens: history },
          { label: 'Memory', tokens: 1800 },
        ]} />
        <div className="aui-context-actions aui-row aui-between aui-wrap">
          <small>{remaining.toLocaleString('en')} tokens available</small>
          <div className="aui-row aui-wrap">
            <button type="button" disabled={!history} onClick={() => {
              setHistory(0)
              setStatus('Conversation cleared.')
            }}>Clear history</button>
            <button type="button" className="aui-primary" disabled={history <= 1200} onClick={() => {
              const compacted = Math.max(1200, Math.floor(history * .45))
              setHistory(compacted)
              setStatus(`Reclaimed ${(history - compacted).toLocaleString('en')} tokens from the conversation.`)
            }}>Compact</button>
          </div>
        </div>
        <details className="aui-context-adjust">
          <summary>Adjust file tokens</summary>
          <label htmlFor={id}>File tokens · {attachments.toLocaleString('en')}</label>
          <input id={id} className="aui-slider" type="range" min={0} max={22000} step={100} value={attachments} onChange={(event) => {
            setAttachments(event.currentTarget.valueAsNumber)
            setStatus('')
          }} />
        </details>
      </div>
      <p className="aui-demo-status" role="status">{status}</p>
    </div>
  )
}
