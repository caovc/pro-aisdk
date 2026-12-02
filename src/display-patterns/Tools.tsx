import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { synthesizeLandscape } from '../free-blocks/previews/images'
import { lake } from '../image-interactions/photo'
import { Controls, Display, Download, Status, copyText } from './common'
import lunch from './chickpea-lunch.webp'

const ingredients = [
  { amount: 1.5, unit: 'cups', name: 'cooked chickpeas' }, { amount: 0.5, unit: 'cup', name: 'chopped cucumber' },
  { amount: 0.5, unit: 'cup', name: 'cherry tomatoes' }, { amount: 1, unit: 'tbsp', name: 'olive oil' },
  { amount: 1, unit: 'tbsp', name: 'lemon juice' }, { amount: 2, unit: 'tbsp', name: 'chopped parsley' },
]
const steps = ['Rinse and drain the chickpeas.', 'Slice the vegetables and add them to the bowl.', 'Whisk lemon and oil, toss, then finish with parsley.']

export function RecipeTool() {
  const [servings, setServings] = useState(2)
  const [checked, setChecked] = useState<string[]>([])
  const [cooking, setCooking] = useState<number | null>(null)
  const lines = ingredients.map(item => `${Number((item.amount * servings / 2).toFixed(2))} ${item.unit} ${item.name}`)
  const list = lines.join('\n') + '\n\n' + steps.join('\n')
  return <Display title="Lemon chickpea field lunch" className="fwd-recipe">
    <img className="fwd-recipe-photo" src={lunch} alt="Original photograph of a chickpea bowl with cucumber and lemon" />
    <Controls label="Servings"><Button variant="outline" size="sm" type="button" aria-label="Fewer servings" disabled={servings <= 1} onClick={() => setServings(value => value - 1)}>−</Button>
      <span>{servings} servings</span><Button variant="outline" size="sm" type="button" aria-label="More servings" disabled={servings >= 12} onClick={() => setServings(value => value + 1)}>+</Button>
      <Download file="field-lunch.txt" content={list} label="Download recipe" />
      <Button variant="default" size="sm" type="button" className="fwi-primary" onClick={() => setCooking(0)}>Start cooking</Button></Controls>
    <div className="fwd-report-layout"><Card size="sm" className="fwd-card"><h4>Ingredients</h4>
      {lines.map((line, index) => <label key={ingredients[index].name} className="fwd-check"><input type="checkbox" checked={checked.includes(ingredients[index].name)}
        onChange={event => {
          const checked = event.currentTarget.checked
          setChecked(current => checked ? [...current, ingredients[index].name] : current.filter(name => name !== ingredients[index].name))
        }} />{line}</label>)}</Card>
      <Card size="sm" className="fwd-card"><h4>Preparation</h4>{cooking === null ? <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol> : <>
        <span className="fwd-small">Step {cooking + 1} of {steps.length}</span><p>{steps[cooking]}</p>
        <Controls label="Cooking steps"><Button variant="outline" size="sm" type="button" disabled={cooking === 0} onClick={() => setCooking(cooking - 1)}>Back</Button>
          <Button variant="outline" size="sm" type="button" onClick={() => setCooking(cooking === steps.length - 1 ? null : cooking + 1)}>{cooking === steps.length - 1 ? 'Finish cooking' : 'Next step'}</Button></Controls>
      </>}</Card></div>
  </Display>
}

const messages = {
  Casual: 'Hi! I’m running about ten minutes behind. Can we meet at the north gate when I arrive?',
  Polite: 'Hello, I expect to arrive about ten minutes later than planned. Could we meet at the north gate when I get there?',
}

export function TextTool() {
  const [style, setStyle] = useState<keyof typeof messages>('Casual')
  const [drafts, setDrafts] = useState(messages)
  const [notice, setNotice] = useState('')
  const id = useId()
  return <Display title="Running late message" className="fwd-text-tool">
    <Controls label="Message variants">{(['Casual', 'Polite'] as const).map(mode => <Button variant="outline" size="sm" key={mode} type="button" aria-pressed={style === mode} onClick={() => setStyle(mode)}>{mode}</Button>)}</Controls>
    <div className="fwd-form"><label htmlFor={id}>Message text</label><Textarea id={id} rows={4} value={drafts[style]}
      onChange={event => setDrafts({ ...drafts, [style]: event.currentTarget.value })} /></div>
    <Controls label="Message actions"><Button variant="outline" size="sm" type="button" disabled={!drafts[style].trim()} onClick={async () => setNotice(await copyText(drafts[style]))}>Copy message</Button>
      {drafts[style].trim() && <a href={`sms:?body=${encodeURIComponent(drafts[style])}`}>Open in Messages</a>}</Controls><Status>{notice}</Status>
  </Display>
}

const emailTemplates = {
  Friendly: { subject: 'Welcome to the field station', body: 'Hi Jo,\n\nWe are glad you can join the survey crew. We will have a radio and a field notebook ready at the north entrance. Meet us there at 08:30.\n\nSee you soon,\nRiley' },
  Formal: { subject: 'Field survey orientation', body: 'Dear Jo,\n\nYour orientation begins at 08:30 at the north entrance. The survey team will provide a radio and field notebook at check-in.\n\nRegards,\nRiley Chen' },
}

export function EmailTool() {
  const [style, setStyle] = useState<keyof typeof emailTemplates>('Friendly')
  const [letters, setLetters] = useState(emailTemplates)
  const [notice, setNotice] = useState('')
  const id = useId()
  const current = letters[style]
  return <Display title="Welcome email draft" className="fwd-email-tool">
    <Controls label="Email variants">{(['Friendly', 'Formal'] as const).map(mode => <Button variant="outline" size="sm" key={mode} type="button" aria-pressed={mode === style} onClick={() => setStyle(mode)}>{mode}</Button>)}</Controls>
    <div className="fwd-form"><label htmlFor={id + '-subject'}>Subject</label><Input id={id + '-subject'} value={current.subject}
      onChange={event => setLetters({ ...letters, [style]: { ...current, subject: event.currentTarget.value } })} />
      <label htmlFor={id + '-body'}>Email body</label><Textarea id={id + '-body'} rows={6} value={current.body}
        onChange={event => setLetters({ ...letters, [style]: { ...current, body: event.currentTarget.value } })} /></div>
    <Controls label="Email actions"><Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(`Subject: ${current.subject}\n\n${current.body}`))}>Copy email</Button>
      <a href={`mailto:?subject=${encodeURIComponent(current.subject)}&body=${encodeURIComponent(current.body)}`}>Open email draft</a></Controls><Status>{notice}</Status>
  </Display>
}

export function ImageSearchTool() {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string>()
  const [illustration] = useState(() => synthesizeLandscape('A violet forest at sunset', 'graphic'))
  const search = useId()
  const photos = [{ title: 'Lake at sunrise', type: 'Landscape · Original photograph', source: lake },
    { title: 'Chickpea field lunch', type: 'Food · Original photograph', source: lunch },
    { title: 'Violet forest', type: 'Landscape · Local illustration', source: illustration }]
  const results = photos.filter(photo => (photo.title + ' ' + photo.type).toLowerCase().includes(query.trim().toLowerCase()))
  const active = results.find(photo => photo.title === selected)
  return <Display title="Search the local image library" className="fwd-image-search">
    <div className="fwd-form"><label htmlFor={search}>Search local images</label><Input id={search} type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></div>
    <div className="fwd-image-grid" aria-label="Photo matches" role="group">{results.map(photo => <Button variant="outline" size="sm" type="button" key={photo.title}
      aria-pressed={active?.title === photo.title} onClick={() => setSelected(photo.title)}><img src={photo.source} alt="" /><span>{photo.title}</span></Button>)}</div>
    <p className="fwd-small" role="status">{results.length} local {results.length === 1 ? 'result' : 'results'}</p>
    {active && <Card size="sm" className="fwd-card"><strong>{active.title}</strong><span>{active.type}</span><a download="fieldwork-image" href={active.source}>Download original</a></Card>}
  </Display>
}
