import { useRef, useState } from 'react'
import { Field, Workbench, Download } from './ui'

export function DocumentExtract() {
  const [text,setText] = useState('Workspace A1\nThe studio opens at 08:30.\nContact studio@example.com for access.\nA second session begins at 14:15.')
  const [mode,setMode] = useState('times')
  const [message,setMessage] = useState('')
  const sequence = useRef(0)
  const results = [...new Set(text.match(mode === 'email'
    ? /[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g
    : /\b(?:[01]\d|2[0-3]):[0-5]\d\b/g) ?? [])]
  async function load(file?: File) {
    const ticket = ++sequence.current
    if (!file) return
    if (file.size > 24000) { setMessage('Choose a text file under 24 KB.'); return }
    try {
      const value = await file.text()
      if (ticket !== sequence.current) return
      if (value.includes('\u0000') || value.length > 12000) { setMessage('Use a text document of up to 12,000 characters.'); return }
      setText(value); setMessage(file.name)
    } catch { if (ticket === sequence.current) setMessage('Could not read this file.') }
  }
  return <Workbench><label>Open a text or Markdown file<input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={e=>void load(e.target.files?.[0])}/></label>
    {message && <small role="status">{message}</small>}
    <Field title="Document" value={text} onChange={next=>{sequence.current++; setText(next); setMessage('')}}/>
    <label>Extract<select value={mode} onChange={e=>setMode(e.target.value)}><option value="times">24-hour times</option><option value="email">Email addresses</option></select></label>
    <p>{results.length} unique matches</p>{results.length>0 && <pre>{results.join('\n')}</pre>}
    <Download label="Download matches" text={results.join('\n')} name="matches.txt"/>
  </Workbench>
}
