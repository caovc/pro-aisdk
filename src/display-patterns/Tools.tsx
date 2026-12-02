import { useId, useState } from 'react'
import { synthesizeLandscape } from '../free-blocks/previews/images'
import { clamp, lake } from '../image-interactions/photo'
import { Controls, Display, Download, Status, copyText } from './common'
import lunch from './chickpea-lunch.webp'

const itinerary = [
  { title: 'Field station circuit', stops: [
    { title: 'North gate', time: '08:30', note: 'Pick up radios at the welcome table.', x: 23, y: 69 },
    { title: 'Survey ridge', time: '09:15', note: 'Mark the switchback log and check sight lines.', x: 51, y: 36 },
    { title: 'Boathouse', time: '10:45', note: 'Leave the briefing notes in the dry cabinet.', x: 77, y: 55 },
  ] },
  { title: 'Lakeside check', stops: [
    { title: 'West dock', time: '09:00', note: 'Check the dock ramp before unloading.', x: 25, y: 40 },
    { title: 'Pine shelter', time: '10:00', note: 'Pause under cover and compare route notes.', x: 56, y: 61 },
    { title: 'Return gate', time: '11:15', note: 'Sign out at the station and return radios.', x: 77, y: 22 },
  ] },
]

export function MapItinerary() {
  const [day, setDay] = useState(0)
  const [selected, setSelected] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [notice, setNotice] = useState('')
  const agenda = itinerary[day]
  const text = agenda.title + '\n' + agenda.stops.map(stop => `${stop.time} — ${stop.title}: ${stop.note}`).join('\n')
  return <Display title="Field route itinerary" className="fwd-itinerary">
    <Controls label="Itinerary day">{itinerary.map((item, index) => <button type="button" key={item.title} aria-pressed={day === index}
      onClick={() => { setDay(index); setSelected(0) }}>Day {index + 1}</button>)}</Controls>
    <div className="fwd-itinerary-layout"><div className="fwd-map" aria-label="Schematic field map"><div className="fwd-map-plot" style={{ transform: `scale(${zoom / 100})` }}>
      {agenda.stops.slice(1).map((stop, index) => {
        const previous = agenda.stops[index]
        return <i className="fwd-edge" aria-hidden="true" key={stop.title} style={{ left: previous.x + '%', top: previous.y + '%',
          width: Math.hypot(stop.x - previous.x, stop.y - previous.y) + '%', transform: `rotate(${Math.atan2(stop.y - previous.y, stop.x - previous.x)}rad)` }} />
      })}
      {agenda.stops.map((stop, index) => <button type="button" style={{ left: stop.x + '%', top: stop.y + '%' }} key={stop.title}
        aria-label={`Map stop ${index + 1}: ${stop.title}`} aria-pressed={selected === index} onClick={() => setSelected(index)}>{index + 1}</button>)}
    </div></div><div className="fwd-card"><h4>{agenda.title}</h4>
      <ul className="fwd-stop-list" aria-label="Stops">{agenda.stops.map((stop, index) => <li key={stop.title}>
        <button type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{stop.time} · {stop.title}</button></li>)}</ul>
      <p>{agenda.stops[selected].note}</p></div></div>
    <Controls label="Map actions"><button type="button" aria-label="Zoom out map" disabled={zoom === 85} onClick={() => setZoom(clamp(zoom - 15, 85, 130))}>−</button>
      <span className="fwd-small">{zoom}%</span><button type="button" aria-label="Zoom in map" disabled={zoom === 130} onClick={() => setZoom(clamp(zoom + 15, 85, 130))}>+</button>
      <button type="button" onClick={async () => setNotice(await copyText(text))}>Copy itinerary</button>
      <Download file="field-route.txt" content={text} label="Download itinerary" /></Controls><Status>{notice}</Status>
  </Display>
}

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
    <Controls label="Servings"><button type="button" aria-label="Fewer servings" disabled={servings <= 1} onClick={() => setServings(value => value - 1)}>−</button>
      <span>{servings} servings</span><button type="button" aria-label="More servings" disabled={servings >= 12} onClick={() => setServings(value => value + 1)}>+</button>
      <Download file="field-lunch.txt" content={list} label="Download recipe" />
      <button type="button" className="fwi-primary" onClick={() => setCooking(0)}>Start cooking</button></Controls>
    <div className="fwd-report-layout"><div className="fwd-card"><h4>Ingredients</h4>
      {lines.map((line, index) => <label key={ingredients[index].name} className="fwd-check"><input type="checkbox" checked={checked.includes(ingredients[index].name)}
        onChange={event => {
          const checked = event.currentTarget.checked
          setChecked(current => checked ? [...current, ingredients[index].name] : current.filter(name => name !== ingredients[index].name))
        }} />{line}</label>)}</div>
      <div className="fwd-card"><h4>Preparation</h4>{cooking === null ? <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol> : <>
        <span className="fwd-small">Step {cooking + 1} of {steps.length}</span><p>{steps[cooking]}</p>
        <Controls label="Cooking steps"><button type="button" disabled={cooking === 0} onClick={() => setCooking(cooking - 1)}>Back</button>
          <button type="button" onClick={() => setCooking(cooking === steps.length - 1 ? null : cooking + 1)}>{cooking === steps.length - 1 ? 'Finish cooking' : 'Next step'}</button></Controls>
      </>}</div></div>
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
    <Controls label="Message variants">{(['Casual', 'Polite'] as const).map(mode => <button key={mode} type="button" aria-pressed={style === mode} onClick={() => setStyle(mode)}>{mode}</button>)}</Controls>
    <div className="fwd-form"><label htmlFor={id}>Message text</label><textarea id={id} rows={4} value={drafts[style]}
      onChange={event => setDrafts({ ...drafts, [style]: event.currentTarget.value })} /></div>
    <Controls label="Message actions"><button type="button" disabled={!drafts[style].trim()} onClick={async () => setNotice(await copyText(drafts[style]))}>Copy message</button>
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
    <Controls label="Email variants">{(['Friendly', 'Formal'] as const).map(mode => <button key={mode} type="button" aria-pressed={mode === style} onClick={() => setStyle(mode)}>{mode}</button>)}</Controls>
    <div className="fwd-form"><label htmlFor={id + '-subject'}>Subject</label><input id={id + '-subject'} value={current.subject}
      onChange={event => setLetters({ ...letters, [style]: { ...current, subject: event.currentTarget.value } })} />
      <label htmlFor={id + '-body'}>Email body</label><textarea id={id + '-body'} rows={6} value={current.body}
        onChange={event => setLetters({ ...letters, [style]: { ...current, body: event.currentTarget.value } })} /></div>
    <Controls label="Email actions"><button type="button" onClick={async () => setNotice(await copyText(`Subject: ${current.subject}\n\n${current.body}`))}>Copy email</button>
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
    <div className="fwd-form"><label htmlFor={search}>Search local images</label><input id={search} type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></div>
    <div className="fwd-image-grid" aria-label="Photo matches" role="group">{results.map(photo => <button type="button" key={photo.title}
      aria-pressed={active?.title === photo.title} onClick={() => setSelected(photo.title)}><img src={photo.source} alt="" /><span>{photo.title}</span></button>)}</div>
    <p className="fwd-small" role="status">{results.length} local {results.length === 1 ? 'result' : 'results'}</p>
    {active && <div className="fwd-card"><strong>{active.title}</strong><span>{active.type}</span><a download="fieldwork-image" href={active.source}>Download original</a></div>}
  </Display>
}
