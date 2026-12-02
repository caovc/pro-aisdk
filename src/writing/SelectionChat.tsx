import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { GatewayDraft } from '../templates/GatewayDraft'

export interface QuoteAction { kind: 'Ask' | 'Explain' | 'Quote'; quote: string; order: number }
type Turn = { quote: string; question: string; reply: string }

function groundedReply(draft: string, quote: string, question: string) {
  const sentences = draft.match(/[^.!?\n]+(?:[.!?]|$)/g)?.map(s => s.trim()).filter(Boolean) ?? []
  const words = question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter(w => !['what', 'from', 'this', 'with', 'does', 'the', 'that', 'quote'].includes(w)) ?? []
  const ranked = sentences.map(sentence => ({ sentence, score: words.filter(w => sentence.toLowerCase().includes(w)).length }))
    .sort((a,b) => b.score - a.score)
  if (ranked[0]?.score) return 'The briefing says: “' + ranked[0].sentence + '”'
  const reason = quote.match(/(?:because|due to the fact that)\s+(.+?)(?:[.!?]|$)/i)
  if (reason && /why|explain|mean/i.test(question)) return 'The stated reason is that ' + reason[1].replace(/[.!?]+$/, '') + '.'
  return 'The selected evidence is “' + quote + '”. The briefing gives no further detail for that question.'
}

export function SelectionChat({ selection, draft }: { selection: QuoteAction | null; draft: string }) {
  const [question, setQuestion] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [quoted, setQuoted] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const lastAction = useRef(0)
  useEffect(() => {
    if (!selection || lastAction.current === selection.order) return
    lastAction.current = selection.order
    const quote = selection.quote
    if (selection.kind === 'Explain') {
      const prompt = 'Explain this passage.'
      setTurns(rows => [...rows, { quote, question: prompt, reply: groundedReply(draft, quote, prompt) }])
      setQuoted('')
    } else {
      setQuoted(quote)
      if (selection.kind === 'Quote') setQuestion('“' + quote + '” ')
      else setQuestion('')
      input.current?.focus()
    }
  }, [selection, draft])
  function send() {
    if (!question.trim()) return
    const source = quoted || selection?.quote || draft
    setTurns(rows => [...rows, { quote: source, question: question.trim(), reply: groundedReply(draft, source, question) }])
    setQuestion(''); setQuoted('')
  }
  return <section className="writing-stack" aria-label="Passage discussion">
    <div role="log" className="writing-stack" aria-label="Passage replies">
      {turns.map((turn, i) => <Card className="writing-discussion-turn" key={i}>
        <blockquote>{turn.quote}</blockquote><strong>{turn.question}</strong><p>{turn.reply}</p>
        <GatewayDraft key={turn.quote + turn.question} label="Ask a model about this passage"
          prompt={'Answer the question using only this quotation. If it is insufficient, say so.\nQuestion: ' + turn.question + '\nQuotation: ' + turn.quote}
          accept={reply => setTurns(rows => rows.map((item,index) => index === i ? { ...item, reply } : item))} />
      </Card>)}
    </div>
    <form className="writing-discussion-composer" onSubmit={event => { event.preventDefault(); send() }}>
      {quoted && <blockquote>{quoted}</blockquote>}
      <Input ref={input} aria-label="Follow-up about the passage" placeholder="Ask about the selected passage" value={question} maxLength={700} onChange={event => setQuestion(event.target.value)}/>
      <Button size="sm" aria-label="Send passage question" disabled={!question.trim()} type="submit">↑</Button>
    </form>
  </section>
}
