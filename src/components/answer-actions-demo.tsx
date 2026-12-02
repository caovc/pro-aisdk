import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { useId, useState } from 'react'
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
  const [vote, setVote] = useState<ResponseVote>(null)
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState(false)
  const [version, setVersion] = useState(0)
  const [reply, setReply] = useState<string>(example.drafts[0])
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
    setCopied('')
    setEditing(false)
    setVote(null)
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
      <small className="aui-feedback-model">{version ? 'Focus' : 'Swift'}</small>
    </div>
    {copied ? <small role="status">{copied}</small> : null}
  </section>
}

export function FeedbackDemo() {
  return <Card className="aui-panel aui-feedback-demo"><MessageThread messages={examples.flatMap(example => [
    { id: example.id + '-prompt', role: 'user', content: example.prompt },
    { id: example.id + '-answer', role: 'assistant', content: <AnswerActions example={example} /> },
  ])} /></Card>
}
