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

export function ComposerDemo() {
  const [prompt, setPrompt] = useState('')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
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
    <div className="aui-stack">
      <PromptInput
        pending={pending}
        onStop={stop}
        onSubmit={(value) => {
          setPrompt(value)
          setStatus('Processing locally…')
          setPending(true)
          timeout.current = setTimeout(() => {
            timeout.current = null
            setPending(false)
            setStatus('Local prompt received.')
          }, 1600)
        }}
      />
      <p role="status">{status}</p>
      {prompt ? <output className="aui-panel">{prompt}</output> : null}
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

export function ContextDemo() {
  const [attachments, setAttachments] = useState(6500)
  const id = useId()
  return (
    <div className="aui-stack">
      <TokenMeter limit={16000} segments={[
        { label: 'Instructions', tokens: 2300 },
        { label: 'Conversation', tokens: 4700 },
        { label: 'Files', tokens: attachments },
      ]} />
      <label htmlFor={id}>File tokens · {attachments.toLocaleString('en')}</label>
      <input id={id} className="aui-slider" type="range" min={0} max={14000} step={100} value={attachments} onChange={(event) => setAttachments(event.currentTarget.valueAsNumber)} />
    </div>
  )
}
