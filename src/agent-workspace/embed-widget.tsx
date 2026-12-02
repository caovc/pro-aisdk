import { useEffect, useState } from 'react'
import { Card, CardHeader } from '../ui/card'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Field, Panel, Segments } from './ui'

type Configuration = { name:string; greeting:string; color:string; side:'Left'|'Right'; installation:string }
const configKey = 'fieldwork.widget.config.v1'
export const widgetDefaults = { name: 'Studio desk', greeting:'Welcome. How can we help with your edition?', color:'#3e776e', side:'Right' as const }
function readSettings():Configuration {
  try {
    const saved=JSON.parse(localStorage.getItem(configKey) || 'null')
    if (saved && typeof saved.name==='string' && typeof saved.greeting==='string' && /^#[a-f0-9]{6}$/i.test(saved.color) &&
      ['Left','Right'].includes(saved.side) && typeof saved.installation==='string') return saved
  } catch { /* Use a fresh installation for this browser. */ }
  return {...widgetDefaults,installation:crypto.randomUUID()}
}
export function Widget({ title, hello, color, session }: { title: string; hello: string; color: string; session: string }) {
  const [open, setOpen] = useState(true),
    [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<string[]>(() => {
      try {
        const list = JSON.parse(localStorage.getItem(session) || '[]')
        return Array.isArray(list) && list.length % 2 === 0 && list.every(m => typeof m === 'string') ? list.slice(-100) : []
      } catch { return [] }
    })
  useEffect(() => {
    try { localStorage.setItem(session, JSON.stringify(messages)) } catch { /* Storage can be unavailable in third-party frames. */ }
  }, [session, messages])
  function send(value: string) {
    if (!value.trim()) return
    setMessages((prev) => [
      ...prev.slice(-98),
      value.trim().slice(0,2000),
      /proof/i.test(value)
        ? 'Your proofs are at the editing desk.'
        : /ship|deliver|parcel/i.test(value) ? 'The studio dispatches packed editions with the afternoon van.'
          : /paper|stock|cover/i.test(value) ? 'Ask the press desk for the current cover-stock swatches.'
            : 'The studio can help with a new proof, a shipment or paper stock.',
    ])
    setQuestion('')
  }
  return (
    <div className="aw-widget">
      {open && (
        <Card role="region" aria-label="Assistant conversation" className="aw-widget-panel">
          <CardHeader className="aw-widget-header" style={{ borderTop: '3px solid ' + color }}>
            <div className="aw-widget-identity"><i aria-hidden="true" style={{ background: color }} />
              <div><strong>{title}</strong><small>Edition support</small></div></div>
            <Button size="sm" variant="outline" aria-label="Close widget" onClick={() => setOpen(false)}>
              ×
            </Button>
          </CardHeader>
          <div className="aw-messages">
            <p>{hello}</p>
            {messages.map((m, i) => (
              <p key={i} data-user={i % 2 === 0}>
                {m}
              </p>
            ))}
          </div>
          {!messages.length && (
            <div className="aw-tools">
              {['Where are my proofs?', 'Check a shipment'].map((q) => (
                <Button size="sm" variant="outline" key={q} onClick={() => send(q)}>
                  {q}
                </Button>
              ))}
            </div>
          )}
          <form
            className="aw-tools"
            onSubmit={(e) => {
              e.preventDefault()
              send(question)
            }}
          >
            <Input
              maxLength={2000}
              aria-label="Widget message"
              placeholder="Write a message…"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline" disabled={!question.trim()}>Send</Button>
          </form>
          {messages.length > 0 && <Button variant="ghost" size="xs" onClick={() => setMessages([])}>Clear conversation</Button>}
        </Card>
      )}
      <Button size="sm" variant="outline"
        aria-label={open ? 'Minimize chat' : 'Open chat'}
        style={{ background: color, color: 'white' }}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true" className={open ? 'aw-chat-chevron' : 'aw-chat-bubble'} />
      </Button>
    </div>
  )
}
export function Embed({ configure = false }: { configure?: boolean }) {
  const [config,setConfig] = useState(readSettings)
  const [copied,setCopied] = useState('')
  const { name, greeting, color, side } = config
  function edit(update:Partial<Configuration>) {
    setConfig(current=>({...current,...update}))
    setCopied('')
  }
  useEffect(() => {
    if (!configure) return
    try { localStorage.setItem(configKey,JSON.stringify(config)) } catch { /* Current settings still produce a portable installation. */ }
  },[config,configure])
  const url = new URL('embed.html', location.href)
  url.search = new URLSearchParams({ name, greeting, color, side, installation: config.installation }).toString()
  const frame = document.createElement('iframe')
  frame.src = url.href
  frame.title = name || 'Studio assistant'
  frame.loading = 'lazy'
  frame.referrerPolicy = 'no-referrer'
  frame.style.cssText = 'display:block;width:min(100%,360px);height:430px;border:0;' + (side==='Right'?'margin-left:auto;':'margin-right:auto;')
  const snippet = frame.outerHTML
  return (
    <div className={'aw-demo' + (configure ? ' aw-wide-demo' : '')}>
      <Panel title={configure ? 'Website widget' : 'Studio help'}>
        <div className={configure ? 'aw-split' : ''}>
          {configure && (
            <div>
              <Field label="Assistant name">
                <Input value={name} maxLength={80} onChange={(e) => edit({name:e.target.value})} />
              </Field>
              <Field label="First message">
                <Textarea value={greeting} maxLength={500} onChange={(e) => edit({greeting:e.target.value})} />
              </Field>
              <Field label="Accent color">
                <input type="color" value={color} onChange={(e) => edit({color:e.target.value})} />
              </Field>
              <div className="aw-color-presets" role="group" aria-label="Accent presets">
                {[['Pine', '#3e776e'], ['Ink', '#282a32'], ['Blue', '#496bca'], ['Violet', '#7962a9'], ['Berry', '#af5174'], ['Amber', '#ad7129']].map(([label, value]) =>
                  <Button size="sm" variant="outline" key={value} aria-label={label} aria-pressed={color === value} style={{ background: value }} onClick={() => edit({color:value})} />)}
              </div>
              <Segments label="Widget corner" values={['Left', 'Right'] as const} value={side} onChange={v=>edit({side:v})} />
              <h4>Embed configuration</h4>
              <pre className="aw-code">
                {JSON.stringify({ name, greeting, accent: color, corner: side.toLowerCase() }, null, 2)}
              </pre>
              <details className="aw-embed-install"><summary>Install widget</summary>
                <Textarea readOnly aria-label="Iframe embed code" rows={4} value={snippet} />
                <div className="aw-tools">
                  <Button size="sm" variant="outline" onClick={async () => {
                    try { await navigator.clipboard.writeText(snippet); setCopied('Copied embed code.') }
                    catch { setCopied('Select and copy the embed code above.') }
                  }}>Copy embed code</Button>
                  <a href={url.href} target="_blank" rel="noreferrer">Open widget</a>
                </div>
                {copied && <small role="status">{copied}</small>}
              </details>
            </div>
          )}
          <div style={{ display: 'grid', justifyItems: side === 'Right' ? 'end' : 'start' }}>
            <Widget session={configure ? 'fieldwork.widget.preview.v1' : 'fieldwork.widget.gallery.v1'} title={name || 'Assistant'} hello={greeting} color={color} />
          </div>
        </div>
      </Panel>
    </div>
  )
}
