import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { compileInstructions, defaultPreferences, readPreferences, sampleReply, type WritingPreferences } from './text'
import { ActionRow, TextField, WritingDesk } from './ui'

const storageKey = 'fieldwork.writing-preferences.v1'

function loadPreferences() {
  try { return readPreferences(localStorage.getItem(storageKey)) }
  catch { return defaultPreferences }
}

export function CustomInstructions() {
  const [saved, setSaved] = useState(loadPreferences)
  const [draft, setDraft] = useState(saved)
  const [notice, setNotice] = useState('')
  const id = useId()
  const instructions = compileInstructions(saved)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  function edit<Field extends keyof WritingPreferences>(field: Field, value: WritingPreferences[Field]) {
    setDraft(current => ({ ...current, [field]: value }))
    setNotice('')
  }

  function save() {
    setSaved(draft)
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft))
      setNotice('Instructions saved in this browser.')
    } catch {
      setNotice('Browser storage is unavailable. Instructions apply for this session.')
    }
  }

  return <WritingDesk title="Briefing preferences">
    <div className="writing-split">
      <form className="writing-stack" onSubmit={event => { event.preventDefault(); save() }}>
        <label className="writing-toggle"><input type="checkbox" checked={draft.enabled}
          onChange={event => edit('enabled', event.target.checked)} /> Include custom instructions</label>
        <div className="writing-split">
          <div className="writing-field"><label htmlFor={id + '-tone'}>Tone</label>
            <select id={id + '-tone'} value={draft.tone} onChange={event => edit('tone', event.target.value as WritingPreferences['tone'])}>
              <option>Neutral</option><option>Direct</option><option>Warm</option>
            </select></div>
          <div className="writing-field"><label htmlFor={id + '-format'}>Format</label>
            <select id={id + '-format'} value={draft.format} onChange={event => edit('format', event.target.value as WritingPreferences['format'])}>
              <option>Paragraph</option><option>Checklist</option>
            </select></div>
        </div>
        <label className="writing-field">Audience<Input value={draft.audience} maxLength={80} onChange={event => edit('audience', event.target.value)} /></label>
        <TextField label="Additional guidance" maxLength={800} value={draft.guidance} rows={3}
          placeholder="For example, include the location of each route change." onChange={event => edit('guidance', event.target.value)} />
        <div className="writing-presets" aria-label="Guidance suggestions">{['Name the next step.', 'Include route conditions.'].map(line=>
          <Button variant="outline" key={line} type="button" disabled={draft.guidance.includes(line) || (draft.guidance.trimEnd()+' '+line).trim().length>800}
            onClick={()=>edit('guidance',[draft.guidance.trimEnd(),line].filter(Boolean).join(' '))}>{line}</Button>)}</div>
        <ActionRow><Button type="submit" className="writing-primary" disabled={!dirty}>Save instructions</Button>
          <Button variant="outline" type="button" onClick={() => { setDraft(defaultPreferences); setNotice('Defaults loaded. Save to apply them.') }}>Load defaults</Button></ActionRow>
      </form>
      <div className="writing-stack">
        <section className="writing-result" aria-label="Saved instruction text">
          <h4>Saved instruction text</h4><div className="writing-prose">{instructions || 'Custom instructions paused.'}</div>
        </section>
        <section className="writing-result" aria-label="Tone and format example">
          <h4>Tone and format example</h4><div className="writing-prose">{sampleReply(saved.enabled ? saved : defaultPreferences)}</div>
        </section>
      </div>
    </div>
    <p className="writing-note" role="status">{notice || (dirty ? 'Unsaved changes.' : '')}</p>
  </WritingDesk>
}
