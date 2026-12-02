import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { pdf, saveFile, xml } from './files'
import { Artifact } from './surface'
import emailPhoto from '../templates/media/supply-studio.webp?inline'

const emailSeed = {
  subject: 'The courtyard seed exchange is open',
  greeting: 'Hello neighbors,',
  message: 'Bring a labeled seed packet and stop by the library courtyard on Saturday. Volunteers will be at the sorting tables to help you trade seeds or find a variety to take home.',
  action: 'Read the schedule',
  url: 'https://seedworks.example/workshops',
  signoff: 'The Seedworks workshop team',
  includePhoto: true,
}
const photoAlt = 'Paper envelopes and pencils set out on the workshop table'
function emailFrom(raw: string) {
  const value = JSON.parse(raw)
  const fields = ['subject', 'greeting', 'message', 'action', 'url'] as const
  if (!value || !fields.every(field => typeof value[field] === 'string' && value[field].trim())) throw new Error('Fill the five email fields.')
  const target = new URL(value.url)
  if (target.protocol !== 'https:' || target.username || target.password) throw new Error('Use an HTTPS action URL.')
  return {
    subject: value.subject, greeting: value.greeting, message: value.message, action: value.action, url: target.href,
    signoff: typeof value.signoff === 'string' ? value.signoff.trim() : emailSeed.signoff,
    includePhoto: value.includePhoto !== false,
  }
}

export function JsonEmail() {
  const [source, setSource] = useState(JSON.stringify(emailSeed, null, 2))
  const [spec, setSpec] = useState(emailSeed)
  const [view, setView] = useState('Preview')
  const [error, setError] = useState('')
  const hero = spec.includePhoto ? `<img src="${emailPhoto}" alt="${photoAlt}" width="570" height="228" style="display:block;width:100%;object-fit:cover;object-position:center 16%">` : ''
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${xml(spec.subject)}</title><body style="font-family:system-ui;max-width:570px;margin:24px auto">${hero}<main style="padding:28px"><h1>${xml(spec.subject)}</h1><p>${xml(spec.greeting)}</p><p>${xml(spec.message)}</p><p><a href="${xml(spec.url)}">${xml(spec.action)}</a></p><p>${xml(spec.signoff)}</p></main></body></html>`
  const text = [spec.subject, spec.greeting, spec.message, `${spec.action}: ${spec.url}`, spec.signoff].filter(Boolean).join('\n\n')
  return <Artifact title="Email renderer">
    <section className="fwt-email-output" aria-label="Email output">
      <div className="fwt-actions">{['Preview', 'HTML', 'Text'].map(option =>
        <Button variant="outline" size="sm" type="button" key={option} aria-pressed={view === option} onClick={() => setView(option)}>{option}</Button>)}</div>
      {view === 'Preview' ? <article className="fwt-email">
        {spec.includePhoto ? <img src={emailPhoto} alt={photoAlt} /> : null}
        <div className="fwt-email-body">
          <h4>{spec.subject}</h4><p>{spec.greeting}</p><p>{spec.message}</p>
          <strong className="fwt-email-action">{spec.action}</strong>
          {spec.signoff ? <p className="fwt-email-signoff">{spec.signoff}</p> : null}
        </div>
      </article>
        : <pre className="fwt-code">{view === 'HTML' ? html : text}</pre>}
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile(view === 'Text' ? 'invitation.txt' : 'invitation.html', view === 'Text' ? text : html, view === 'Text' ? 'text/plain' : 'text/html')}>Download {view === 'Text' ? 'text' : 'HTML'}</Button>
    </section>
    <details className="fwt-box fwt-email-output">
      <summary>Edit email JSON</summary>
      <form className="fwt-form" onSubmit={event => {
        event.preventDefault()
        try { setSpec(emailFrom(source)); setError('') } catch (error) { setError(error instanceof Error ? error.message : 'Check the JSON.') }
      }}>
        <label>Email JSON<Textarea rows={8} value={source} onChange={event => setSource(event.target.value)} /></label>
        {error ? <p role="alert">{error}</p> : null}
        <Button size="sm" type="submit" className="fwt-primary">Render email</Button>
      </form>
    </details>
  </Artifact>
}

interface Field { label: string; type: 'text' | 'email' | 'textarea' | 'checkbox'; required?: boolean }
interface FormSpec { title: string; fields: Field[] }
type Mode = 'kit' | 'react' | 'wizard'
const specs: Record<Mode, FormSpec> = {
  kit: { title: 'Contact the workshop', fields: [{ label: 'Name', type: 'text', required: true }, { label: 'Email', type: 'email', required: true }, { label: 'Message', type: 'textarea' }] },
  react: { title: 'Volunteer registration', fields: [{ label: 'Full name', type: 'text', required: true }, { label: 'Notes', type: 'textarea' }, { label: 'Receive a reminder', type: 'checkbox' }] },
  wizard: { title: 'Set up your organizer profile', fields: [{ label: 'Organizer', type: 'text', required: true }, { label: 'Workspace name', type: 'text', required: true }, { label: 'Notify by email', type: 'checkbox' }] },
}
const secondSpec: FormSpec = { title: 'Equipment request', fields: [{ label: 'Item or tool', type: 'text', required: true }, { label: 'When it is needed', type: 'text' }] }

function parseForm(source: string): FormSpec {
  const value = JSON.parse(source)
  if (!value || typeof value.title !== 'string' || !value.title.trim() || !Array.isArray(value.fields) || !value.fields.length || value.fields.length > 10 ||
      !value.fields.every((field: Field) => field && typeof field.label === 'string' && field.label.trim() && ['text', 'email', 'textarea', 'checkbox'].includes(field.type))) {
    throw new Error('Use a title and one to ten text, email, textarea or checkbox fields.')
  }
  const fields: Field[] = value.fields.map((field: Field) => ({ label: field.label.trim().slice(0, 75), type: field.type, required: field.required === true }))
  if (new Set(fields.map(field => field.label)).size !== fields.length) throw new Error('Use a distinct label for each field.')
  return { title: value.title.trim().slice(0, 85), fields }
}

export function SchemaForm({ mode }: { mode: Mode }) {
  const [text, setText] = useState(JSON.stringify(specs[mode], null, 2))
  const [spec, setSpec] = useState(specs[mode])
  const [error, setError] = useState('')
  const [values, setValues] = useState<Record<string, string | boolean>>({})
  const [result, setResult] = useState<Record<string, string | boolean>>()
  const [page, setPage] = useState(0)
  const wizard = mode === 'wizard'
  const visible = wizard ? spec.fields.slice(page === 0 ? 0 : 1, page === 0 ? 1 : undefined) : spec.fields
  const name = { kit: 'Component form schema', react: 'Interactive React form', wizard: 'Workspace setup renderer' }[mode]
  function useSpec(input: FormSpec) {
    setSpec(input)
    setValues({})
    setResult(undefined)
    setPage(0)
    setError('')
  }
  function render(event: FormEvent) {
    event.preventDefault()
    try { useSpec(parseForm(text)) } catch (error) { setError(error instanceof Error ? error.message : 'Check form JSON.') }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (wizard && page === 0 && spec.fields.length > 1) {
      setPage(1)
      return
    }
    setResult(Object.fromEntries(spec.fields.map(field => [field.label, Object.hasOwn(values, field.label) ? values[field.label] : field.type === 'checkbox' ? false : ''])))
  }
  return <Artifact title={name}><div className="fwt-split">
    <form className="fwt-form" onSubmit={render}>
      {mode !== 'kit' ? <div className="fwt-actions"><Button variant="outline" size="sm" type="button" onClick={() => { useSpec(secondSpec); setText(JSON.stringify(secondSpec, null, 2)) }}>Equipment request preset</Button></div> : null}
      <label>Form JSON<Textarea rows={9} value={text} onChange={event => setText(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}<Button size="sm" type="submit" className="fwt-primary">Render form</Button>
    </form>
    <form className="fwt-box fwt-form" aria-label="Rendered form" onSubmit={submit}>
      <h4>{spec.title}</h4>{wizard && spec.fields.length > 1 ? <p>Step {page + 1} of 2</p> : null}
      {visible.map(field => {
        const value = Object.hasOwn(values, field.label) ? values[field.label] : undefined
        const setValue = (next: string | boolean) => setValues(current => ({ ...current, [field.label]: next }))
        return <label key={field.label} className={field.type === 'checkbox' ? 'fwt-check' : undefined}>{field.type === 'checkbox'
          ? <><input type="checkbox" required={field.required} checked={value === true} onChange={event => setValue(event.target.checked)} />{field.label}</>
          : <>{field.label}{field.type === 'textarea'
            ? <Textarea rows={3} value={String(value ?? '')} required={field.required} onChange={event => setValue(event.target.value)} />
            : <Input type={field.type} value={String(value ?? '')} required={field.required} onChange={event => setValue(event.target.value)} />}</>}</label>
      })}
      <div className="fwt-actions">{wizard && page > 0 ? <Button variant="outline" size="sm" type="button" onClick={() => setPage(0)}>Back</Button> : null}
        <Button size="sm" type="submit" className="fwt-primary">{wizard && page === 0 && spec.fields.length > 1 ? 'Continue setup' : 'Save response'}</Button>
      </div>
    </form>
  </div>
    {result ? <section className="fwt-box" aria-label="Saved form data">
      <pre className="fwt-code">{JSON.stringify(result, null, 2)}</pre>
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile('form-response.json', JSON.stringify(result, null, 2), 'application/json')}>Download response JSON</Button>
    </section> : null}
  </Artifact>
}

const pdfSeed = { title: 'Room checklist', sections: [{ heading: 'Before opening', text: 'Check the signing station and distribute label sheets.' }, { heading: 'At closing', text: 'Return supplies to the marked cabinets.' }] }
export function JsonPdf() {
  const [text, setText] = useState(JSON.stringify(pdfSeed, null, 2))
  const [document, setDocument] = useState(pdfSeed)
  const [error, setError] = useState('')
  function render(event: FormEvent) {
    event.preventDefault()
    try {
      const spec = JSON.parse(text)
      if (!spec || typeof spec.title !== 'string' || !spec.title.trim() || !Array.isArray(spec.sections) || !spec.sections.length ||
        !spec.sections.every((section: typeof pdfSeed.sections[number]) => section && typeof section.heading === 'string' && typeof section.text === 'string')) throw new Error()
      setDocument({ title: spec.title, sections: spec.sections.map((section: typeof pdfSeed.sections[number]) => ({ heading: section.heading, text: section.text })) })
      setError('')
    } catch { setError('Use a title and sections with a heading and text.') }
  }
  return <Artifact title="PDF layout renderer"><div className="fwt-split">
    <form className="fwt-form" onSubmit={render}><label>PDF JSON<Textarea rows={8} value={text} onChange={event => setText(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}<Button size="sm" type="submit" className="fwt-primary">Render PDF layout</Button>
    </form><article className="fwt-paper" aria-label="PDF page preview"><h4>{document.title}</h4>
      {document.sections.map((section, index) => <section key={index}><strong>{section.heading}</strong><p className="fwt-prose">{section.text}</p></section>)}
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile('checklist.pdf', pdf(document.title, document.sections.map(section => section.heading + '\n' + section.text).join('\n\n')))}>Download PDF</Button>
    </article>
  </div></Artifact>
}
