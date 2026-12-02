import { GatewayDraft } from '../templates/GatewayDraft'
import { ReportOutput, type OutputReport } from './answers'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { useEffect, useId, useState } from 'react'
import { MessageThread, ResponseFeedback, type ResponseVote } from './conversation'
import './answer-actions-demo.css'

const examples = [
  { id: 'release', prompt: 'Which changes still need a release review?', drafts: [
    'Three open pull requests need a review before the release.',
    'Review the import fix, release notes, and keyboard navigation pull requests before shipping.',
  ] },
  { id: 'handoff', prompt: 'How should we hand off the release?', drafts: [
    'Share the cutover checklist with the on-call lead and confirm a rollback owner.',
    'Post the checklist in the delivery channel and ask the on-call lead to assign a rollback owner.',
  ] },
] as const

function AnswerActions({ example }: { example: typeof examples[number] }) {
  const storageKey = 'fieldwork.component.feedback.v1.' + example.id
  const [saved] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || 'null')
      if (raw && (raw.version === 0 || raw.version === 1) && typeof raw.reply === 'string' &&
        (raw.vote === null || raw.vote === 'helpful' || raw.vote === 'unhelpful')) {
        const report = raw.report && typeof raw.report.reason === 'string' && typeof raw.report.notes === 'string' ? raw.report as OutputReport : undefined
        return { model: raw.model === true, version: Number(raw.version), reply: String(raw.reply), vote: raw.vote as ResponseVote, report }
      }
    } catch { /* Start with the authored response. */ }
    return { model: false, version: 0, reply: example.drafts[0], vote: null as ResponseVote, report: undefined }
  })
  const [model, setModel] = useState(saved.model)
  const [vote, setVote] = useState<ResponseVote>(saved.vote)
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState(false)
  const [version, setVersion] = useState(saved.version)
  const [reply, setReply] = useState<string>(saved.reply)
  const [report, setReport] = useState<OutputReport | undefined>(saved.report)
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ version, reply, vote, report, model })) } catch { /* The current reply stays editable. */ }
  }, [storageKey, version, reply, vote, report, model])
  const id = useId()

  async function copy() {
    try {
      await navigator.clipboard.writeText(reply)
      setCopied('Copied to clipboard.')
    } catch {
      setCopied('Clipboard unavailable. Select the text to copy it.')
    }
  }

  function tryAnother() {
    const next = (version + 1) % example.drafts.length
    setReply(example.drafts[next])
    setVersion(next)
    setModel(false)
    setCopied('')
    setEditing(false)
    setVote(null)
    setReport(undefined)
  }

  return <section className="aui-stack aui-feedback-answer" aria-label={'Answer about ' + example.id}>
    {editing ? <div className="aui-stack">
      <label htmlFor={id}>Edit answer</label><Textarea id={id} value={reply} onChange={event => setReply(event.currentTarget.value)} />
    </div> : <p>{reply}</p>}
    <div className="aui-row aui-wrap aui-feedback-toolbar" role="group" aria-label={'Actions for ' + example.id + ' answer'}>
      <Button variant="outline" type="button" onClick={copy}>Copy</Button>
      <Button variant="outline" type="button" onClick={() => setEditing(!editing)}>{editing ? 'Finish editing' : 'Edit'}</Button>
      <Button variant="outline" type="button" onClick={tryAnother}>Try another draft</Button>
      <ResponseFeedback value={vote} onChange={setVote} />
      <ReportOutput reasons={['Missing evidence', 'Incorrect information', 'Other']} excerpt={reply} onSubmit={setReport} />
      <small className="aui-feedback-model">{model ? 'Gateway model' : version ? 'Focus' : 'Swift'}</small>
    </div>
    <GatewayDraft key={reply} label="Regenerate with a model" prompt={'Write a fresh answer to the original question. Use the existing reply only as context.\nQuestion: ' +
      example.prompt + '\nExisting reply: ' + reply.slice(0,2500)} accept={result => {
        setReply(result); setModel(true); setVote(null); setReport(undefined); setCopied(''); setEditing(false)
      }}/>
    {report && <small role="status">Reported on this device · {report.reason}</small>}
    {copied ? <small role="status">{copied}</small> : null}
  </section>
}

export function FeedbackDemo() {
  return <Card className="aui-panel aui-feedback-demo"><MessageThread messages={examples.flatMap(example => [
    { id: example.id + '-prompt', role: 'user', content: example.prompt },
    { id: example.id + '-answer', role: 'assistant', content: <AnswerActions example={example} /> },
  ])} /></Card>
}
