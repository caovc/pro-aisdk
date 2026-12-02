import { Textarea } from '../../ui/textarea'
import { Button } from '../../ui/button'
import { useChat } from '@ai-sdk/react'
import { DirectChatTransport, ToolLoopAgent, generateText } from 'ai'
import type { UIMessage } from 'ai'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { fixtureModel, latestUserText } from '../../agent-controls/model'
import { AttachmentPicker } from '../../components/conversation'
import './chat.css'

const maxPromptLength = 4000
const maxLocalFileBytes = 8192

const chatProfiles = {
  'chat-gpt': { style: 'workbench', name: 'Project chat', placeholder: 'Ask about the release plan…' },
  'chat-claude': { style: 'notebook', name: 'Notebook chat', placeholder: 'Continue the working notes…' },
  'chat-grok': { style: 'investigation', name: 'Investigation chat', placeholder: 'Explore the project evidence…' },
} as const
type ChatSlug = keyof typeof chatProfiles

const notes = [
  { title: 'Validation checklist', vocabulary: /import|duplicate|test|check|release|risk/i, detail: 'Merge and repeated-row inputs are the two open checks. All keyboard checks are complete.' },
  { title: 'Handoff note', vocabulary: /handoff|day|schedul|release|owner/i, detail: 'The release owner should confirm tomorrow’s review after the two remaining validations pass.' },
]
const starters = ['Summarize the release plan', 'Find open checks', 'Draft a handoff note', 'Explain stopping a stream']

const seedMessages: UIMessage<unknown, never, {}>[] = [
  { id: 'seed-question', role: 'user', parts: [{ type: 'text', text: 'What should we review before the import screen ships?' }] },
  { id: 'seed-answer', role: 'assistant', parts: [{ type: 'text', text: 'Check the last two duplicate cases, then hand the results to the release owner.' }] },
]

interface FixtureOptions {
  references?: boolean
  detailed?: boolean
  attachments?: string[]
}

const textFixtures = [
  {
    match: /stop|abort|cancel/i,
    answer: 'Stop interrupts the local stream. The conversation keeps the text already received, so you can ask a new question without losing the earlier reply.',
  },
  {
    match: /retry|regenerat/i,
    answer: 'Regenerate sends the most recent user turn again and replaces the last assistant response with a new stream.',
  },
  {
    match: /stream|generat|text-delta/i,
    answer: 'A streaming response arrives in text deltas. An atomic generation waits until the reply is finished before revealing the entire text.',
  },
  {
    match: /handoff|owner|review/i,
    answer: 'Send the release owner a short update with the validation status, the remaining duplicate cases, and who will confirm the next review.',
  },
  {
    match: /release|duplicate|check|risk|test/i,
    answer: 'Two duplicate-handling checks are still open. Verify how repeated rows merge, then record the outcome before approving the release. Import validation and keyboard navigation already passed.',
  },
]

function responseFor(prompt: string, options: FixtureOptions = {}) {
  const key = prompt.trim().slice(0, 100)
  const fixture = textFixtures.find(({ match }) => match.test(prompt))
  let body = fixture?.answer ?? `For “${key}”, start by defining the result you need. List the evidence you already have, then pick one concrete action you can verify. This is a deterministic browser fixture.`

  if (options.references) {
    const matches = notes.filter((note) => note.vocabulary.test(prompt))
    body += matches.length
      ? '\n\nLocal references\n' + matches.map((note) => `• ${note.title} — ${note.detail}`).join('\n')
      : '\n\nNo matching terms appeared in the sample notes.'
  }
  if (options.detailed) body += '\n\nReview checklist\n• Name the owner.\n• Record a completion check.\n• Revisit any result that still depends on an assumption.'
  if (options.attachments?.length) body += '\n\nAttached text snippets\n' + options.attachments.map((entry) => '• ' + entry).join('\n')
  return body
}

function waitForFixture(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const abort = () => {
      clearTimeout(timer)
      reject(signal?.reason ?? new DOMException('Preview stopped', 'AbortError'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', abort, { once: true })
  })
}

type LocalModel = ReturnType<typeof fixtureModel>
type ModelStream = Awaited<ReturnType<LocalModel['doStream']>>['stream']
type ModelPart = ModelStream extends ReadableStream<infer Part> ? Part : never

function previewModel(settings: () => FixtureOptions = () => ({})): LocalModel {
  const base = fixtureModel((call) => ({ type: 'text', text: responseFor(latestUserText(call), settings()) }))
  return {
    ...base,
    modelId: 'text-fixture',
    async doGenerate(call) {
      await waitForFixture(1200, call.abortSignal)
      return base.doGenerate(call)
    },
    async doStream(call) {
      const output = responseFor(latestUserText(call), settings())
      const pieces = output.match(/\s*\S+\s*/g) ?? []
      const signal = call.abortSignal
      const id = 'local-text'
      let timer: ReturnType<typeof setTimeout> | undefined
      let cleanup = () => {}

      return {
        stream: new ReadableStream<ModelPart>({
          start(controller) {
            if (signal?.aborted) { controller.error(signal.reason); return }
            let offset = 0
            const abort = () => {
              cleanup()
              controller.error(signal?.reason ?? new DOMException('Preview stopped', 'AbortError'))
            }
            cleanup = () => {
              clearTimeout(timer)
              signal?.removeEventListener('abort', abort)
            }
            signal?.addEventListener('abort', abort, { once: true })
            controller.enqueue({ type: 'stream-start', warnings: [] })
            controller.enqueue({ type: 'text-start', id })

            function tick() {
              if (offset < pieces.length) {
                controller.enqueue({ type: 'text-delta', id, delta: pieces[offset++] })
                timer = setTimeout(tick, 26)
                return
              }
              controller.enqueue({ type: 'text-end', id })
              controller.enqueue({
                type: 'finish',
                finishReason: { unified: 'stop', raw: 'fixture-complete' },
                usage: {
                  inputTokens: { total: undefined, noCache: undefined, cacheRead: undefined, cacheWrite: undefined },
                  outputTokens: { total: undefined, text: undefined, reasoning: undefined },
                },
              })
              cleanup()
              controller.close()
            }
            timer = setTimeout(tick, 75)
          },
          cancel() { cleanup() },
        }),
      }
    },
  }
}

function usePreviewStream(seeded: boolean) {
  const settings = useRef<FixtureOptions>({})
  const [transport] = useState(() => new DirectChatTransport({
    agent: new ToolLoopAgent({ model: previewModel(() => settings.current), maxRetries: 0 }),
    onError: () => 'The local stream stopped unexpectedly.',
  }))
  const chat = useChat({ transport, messages: seeded ? seedMessages : [] })
  const { stop } = chat
  useEffect(() => () => { void stop() }, [stop])
  return { ...chat, settings, busy: chat.status === 'submitted' || chat.status === 'streaming' }
}

function Composer({ draft, setDraft, submit, busy, onStop, tools, placeholder, action = 'Send', blocked = false }: {
  draft: string
  setDraft: (text: string) => void
  submit: () => void
  busy: boolean
  onStop: () => void
  tools?: ReactNode
  placeholder: string
  action?: string
  blocked?: boolean
}) {
  const id = useId()
  function send() {
    if (!busy && !blocked && draft.trim()) submit()
  }

  return <form className="fw-free-compose" onSubmit={(event) => { event.preventDefault(); send() }}>
    <label className="fw-free-sr" htmlFor={id}>Prompt</label>
    <Textarea id={id} value={draft} onChange={(event) => setDraft(event.currentTarget.value)}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
          event.preventDefault()
          send()
        }
      }}
      rows={3} maxLength={maxPromptLength} placeholder={placeholder} />
    <div className="fw-free-compose-toolbar">
      <div className="fw-free-tools">{tools}</div>
      <div className="fw-free-actions">
        <span className="fw-free-count">{draft.length}/{maxPromptLength}</span>
        {busy ? <Button variant="outline" key="stop" type="button" onClick={onStop}>Stop</Button> :
          <Button key="send" type="submit" className="fw-free-primary" disabled={blocked || !draft.trim()}>{action}</Button>}
      </div>
    </div>
  </form>
}

function SeedAnswer({ code }: { code: boolean }) {
  return <div className="fw-free-seed">
    <details><summary>2 project notes</summary>
      <ul>{notes.map((note) => <li key={note.title}><strong>{note.title}</strong> {note.detail}</li>)}</ul>
    </details>
    <h4>Review the import handoff</h4>
    <p>Two duplicate cases are open. Confirm both outcomes before scheduling the release.</p>
    <h5>Checks to run</h5>
    <ul><li>Import the same row twice and compare the record IDs.</li><li>Merge two rows with conflicting values and check the review log.</li></ul>
    {code ? <pre><code>{'checks.filter(check => check.status === "open")'}</code></pre> : null}
  </div>
}

function LocalConversation({ slug }: { slug: ChatSlug }) {
  const profile = chatProfiles[slug]
  const { messages, sendMessage, stop, setMessages, clearError, error, busy, settings } = usePreviewStream(true)
  const [draft, setDraft] = useState('')
  const [files, setFiles] = useState<{ file: File; snippet: string }[]>([])
  const [attachmentNotice, setAttachmentNotice] = useState('')
  const [references, setReferences] = useState(false)
  const [detailed, setDetailed] = useState(false)
  const [readingFiles, setReadingFiles] = useState(false)
  const fileRevision = useRef(0)
  const transcript = useRef<HTMLOListElement>(null)

  useEffect(() => {
    if (messages.length < 3) return
    const log = transcript.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages])

  async function attach(next: File[]) {
    const revision = ++fileRevision.current
    setReadingFiles(true)
    try {
      const eligible = next.filter((file) => /\.(txt|md|csv)$/i.test(file.name) && file.size <= maxLocalFileBytes)
      const prepared = await Promise.all(eligible.map(async (file) => ({
        file, snippet: (await file.text()).replace(/\s+/g, ' ').trim().slice(0, 120),
      })))
      if (revision !== fileRevision.current) return
      setFiles(prepared)
      setAttachmentNotice(prepared.length < next.length ? 'Choose text, Markdown, or CSV files up to 8 KB.' : '')
    } catch {
      if (revision === fileRevision.current) setAttachmentNotice('The selected text file could not be read.')
    } finally {
      if (revision === fileRevision.current) setReadingFiles(false)
    }
  }

  function send() {
    if (readingFiles) return
    settings.current = {
      references, detailed,
      attachments: files.map(({ file, snippet }) => `${file.name}${snippet ? ': ' + snippet : ''}`),
    }
    setDraft('')
    setFiles([])
    setAttachmentNotice('')
    void sendMessage({ text: draft.trim() })
  }

  function reset() {
    fileRevision.current += 1
    setMessages([])
    setDraft('')
    setFiles([])
    setReadingFiles(false)
    setAttachmentNotice('')
    clearError()
  }

  return <section className="fw-free-chat" data-chat-style={profile.style} aria-label={profile.name}>
    <header className="fw-free-chat-header">
      <div><strong>{profile.name}</strong><small role="status">{busy ? 'Streaming local reply' : 'Browser fixture'}</small></div>
      <Button variant="outline" type="button" disabled={busy || readingFiles} onClick={reset}>New conversation</Button>
    </header>
    <ol ref={transcript} className="fw-free-transcript" aria-label="Conversation" aria-live="polite">
      {messages.length === 0 ? <li className="fw-free-empty">Start with a question about the sample release.</li> : messages.map((message) => (
        <li key={message.id} data-author={message.role}>
          <small>{message.role === 'user' ? 'You' : 'Local assistant'}</small>
          {message.id === 'seed-answer' ? <SeedAnswer code={slug === 'chat-gpt'} /> :
            <p>{message.parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join('')}</p>}
        </li>
      ))}
    </ol>
    {error ? <p className="fw-free-error" role="alert">The preview could not complete the reply.</p> : null}
    <Composer draft={draft} setDraft={setDraft} submit={send} busy={busy} blocked={readingFiles} onStop={() => void stop()} placeholder={profile.placeholder} tools={<>
      <details className="fw-free-file">
        <summary>Attach{files.length ? ` · ${files.length}` : ''}</summary>
        <div>
          <AttachmentPicker files={files.map((item) => item.file)} onChange={(next) => { void attach(next) }} accept=".txt,.md,.csv" limit={2} />
          <small role="status">{readingFiles ? 'Reading local files…' : attachmentNotice}</small>
        </div>
      </details>
      {slug !== 'chat-claude' ? <Button variant="ghost" type="button" aria-pressed={references} onClick={() => setReferences(!references)}>Sample sources</Button> : null}
      {slug !== 'chat-gpt' ? <Button variant="ghost" type="button" aria-pressed={detailed} onClick={() => setDetailed(!detailed)}>
        {slug === 'chat-claude' ? 'Detailed notes' : 'Review steps'}
      </Button> : null}
    </>} />
    {slug === 'chat-gpt' ? <div className="fw-free-starters" role="group" aria-label="Sample prompts">
      {starters.map((starter) => <Button variant="outline" key={starter} type="button" onClick={() => setDraft(starter)}>{starter}</Button>)}
    </div> : null}
  </section>
}

const atomicModel = previewModel()

export function BasicText({ stream, examplePrompts }: { stream: boolean; examplePrompts?: readonly string[] }) {
  const [draft, setDraft] = useState('')
  const [output, setOutput] = useState('')
  const [working, setWorking] = useState(false)
  const [status, setStatus] = useState('')
  const active = useRef<AbortController | null>(null)
  const chat = usePreviewStream(false)
  const busy = stream ? chat.busy : working
  const latest = chat.messages.at(-1)
  const streamed = latest?.role === 'assistant'
    ? latest.parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join('')
    : ''
  const text = stream ? streamed : output

  useEffect(() => () => active.current?.abort(), [])

  async function submit() {
    const prompt = draft.trim()
    if (stream) {
      await chat.sendMessage({ text: prompt })
      return
    }
    const controller = new AbortController()
    active.current = controller
    setWorking(true)
    setOutput('')
    setStatus('Generating local reply')
    try {
      const generated = await generateText({ model: atomicModel, prompt, abortSignal: controller.signal, maxRetries: 0 })
      if (!controller.signal.aborted) {
        setOutput(generated.text)
        setStatus('Generation complete')
      }
    } catch {
      if (!controller.signal.aborted) setStatus('The local fixture could not finish.')
    } finally {
      if (active.current === controller) {
        active.current = null
        setWorking(false)
      }
    }
  }

  function stop() {
    if (stream) {
      void chat.stop()
      return
    }
    active.current?.abort()
    setStatus('Generation stopped')
  }

  return <section className="fw-free-basic" aria-label={stream ? 'Text streaming example' : 'Text generation example'}>
    <header>
      {examplePrompts && <div className="sdk-prompt-tools" aria-label="Example prompts">
        {examplePrompts.map((prompt, i) => <Button variant="ghost" key={prompt} type="button" title={prompt}
          aria-label={'Use prompt: ' + prompt} disabled={busy} onClick={() => setDraft(prompt)}>
          <span aria-hidden="true">{['✦', '◌', '⌁'][i]}</span>
        </Button>)}
      </div>}
      <h3>{stream ? 'Stream a reply' : 'Generate a reply'}</h3>
      <p>{stream ? 'Read each piece of the response as it arrives.' : 'Receive the complete response after generation finishes.'}</p>
    </header>
    <Composer draft={draft} setDraft={setDraft} submit={() => { void submit() }} busy={busy} onStop={stop}
      placeholder="Ask about local generation or a release check…" action={stream ? 'Stream' : 'Generate'} />
    <p className="fw-free-basic-status" role="status">{stream ? chat.error ? 'The local stream could not finish.' : busy ? 'Streaming local reply' : text ? 'Stream closed' : '' : status}</p>
    {text ? <output className="fw-free-text-output" aria-label="Result">{text}</output> : null}
  </section>
}

export default function ChatPreview({ slug }: { slug: string }) {
  if (slug === 'basics-generate-text' || slug === 'basics-stream-text') {
    return <BasicText stream={slug === 'basics-stream-text'} />
  }
  if (slug === 'chat-gpt' || slug === 'chat-claude' || slug === 'chat-grok') {
    return <LocalConversation slug={slug} />
  }
  return null
}
