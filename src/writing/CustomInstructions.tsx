import { AccountNotebook } from '../blocks/account-notebook'
import { GatewayDraft } from '../templates/GatewayDraft'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { compileInstructions, defaultPreferences, readPreferences, sampleReply, validPreferences, type WritingPreferences } from './text'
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
  const [testPrompt, setTestPrompt] = useState('What should the crew check before the noon briefing?')
  const [answer, setAnswer] = useState('')
  const id = useId()
  const instructions = compileInstructions(saved)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  function edit<Field extends keyof WritingPreferences>(field: Field, value: WritingPreferences[Field]) {
    setDraft(current => ({ ...current, [field]: value }))
    setNotice('')
  }

  function save() {
    setSaved(draft)
    setAnswer('')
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
            <NativeSelect id={id + '-tone'} value={draft.tone} onChange={event => edit('tone', event.target.value as WritingPreferences['tone'])}>
              <NativeSelectOption>Neutral</NativeSelectOption><NativeSelectOption>Direct</NativeSelectOption><NativeSelectOption>Warm</NativeSelectOption>
            </NativeSelect></div>
          <div className="writing-field"><label htmlFor={id + '-format'}>Format</label>
            <NativeSelect id={id + '-format'} value={draft.format} onChange={event => edit('format', event.target.value as WritingPreferences['format'])}>
              <NativeSelectOption>Paragraph</NativeSelectOption><NativeSelectOption>Checklist</NativeSelectOption>
            </NativeSelect></div>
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
    <div className="writing-stack"><label className="writing-field">Try a question<Input value={testPrompt} maxLength={500} onChange={event => { setTestPrompt(event.target.value); setAnswer('') }} /></label>
      {testPrompt.trim() && <GatewayDraft key={JSON.stringify([instructions, testPrompt])} label="Test saved instructions with a model"
        prompt={[instructions && ('Writing preferences:\n' + instructions), 'Question:\n' + testPrompt].filter(Boolean).join('\n\n')} accept={setAnswer} />}
      {answer && <section className="writing-result" aria-label="Model response"><h4>Model response</h4><p className="writing-prose">{answer}</p></section>}
    </div>
    <AccountNotebook kind="writing-preferences" endpoint="writing/preferences" label="Save or transfer instructions" value={saved} valid={validPreferences}
      load={value => {
        if (dirty) throw new Error('Save your current instruction edits before loading a copy.')
        setSaved(value); setDraft(value); setAnswer('')
        try { localStorage.setItem(storageKey, JSON.stringify(value)) } catch { setNotice('The loaded settings will last for this session.') }
      }} />
    <p className="writing-note" role="status">{notice || (dirty ? 'Unsaved changes.' : '')}</p>
  </WritingDesk>
}
