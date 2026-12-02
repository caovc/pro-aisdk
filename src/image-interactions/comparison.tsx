import { Button } from '../ui/button'
import { useState } from 'react'
import { clamp, downloadPhoto, gradePhoto, grades, lake, lakeAlt, relativePoint, type Grade } from './photo'
import { Controls, ImageDesk, Status } from './surface'

const fields = [
  { id: 'merchant', name: 'Merchant', text: 'Pine Crossing Outfitters' },
  { id: 'date', name: 'Date', text: '18 Nov 2026' },
  { id: 'number', name: 'Receipt number', text: 'PC-1048' },
  { id: 'subtotal', name: 'Subtotal', text: '$86.50' },
  { id: 'tax', name: 'Tax', text: '$6.92' },
  { id: 'total', name: 'Total', text: '$93.42' },
] as const

type Field = (typeof fields)[number]['id']
const items = [
  { name: 'Map folio', price: '$22.00' },
  { name: 'Field notebook', price: '$14.50' },
  { name: 'Dry sack', price: '$50.00' },
]

export function RegionOverlay() {
  const [view, setView] = useState<'read' | 'fields'>('fields')
  const [selected, setSelected] = useState<Field>('total')
  const [reviewed, setReviewed] = useState(false)
  const [notice, setNotice] = useState('')
  const active = fields.find(field => field.id === selected)!

  function value(id: Field) {
    const field = fields.find(item => item.id === id)!
    return <span data-field={id} className={view === 'fields' && selected === id ? 'fwi-receipt-active' : undefined}>{field.text}</span>
  }

  return <ImageDesk title="Receipt review">
    <Controls label="Receipt view">
      <Button variant="ghost" type="button" aria-pressed={view === 'read'} onClick={() => setView('read')}>Read receipt</Button>
      <Button variant="ghost" type="button" aria-pressed={view === 'fields'} onClick={() => setView('fields')}>Review fields</Button>
    </Controls>
    <div className="fwi-receipt-layout" data-view={view}>
      <section className="fwi-receipt" aria-label="Sample receipt" data-review={view === 'fields'}>
        <div className="fwi-receipt-mast"><strong>{value('merchant')}</strong><small>19 Crossing Way · Whittaker</small></div>
        <div className="fwi-receipt-line"><span>{value('date')}</span><span>{value('number')}</span></div>
        <ul>{items.map(item => <li key={item.name} className="fwi-receipt-line"><span>{item.name}</span><span>{item.price}</span></li>)}</ul>
        <dl>{fields.slice(3).map(field => <div key={field.id} className="fwi-receipt-line"><dt>{field.name}</dt><dd>{value(field.id)}</dd></div>)}</dl>
        <small className="fwi-receipt-end">Thank you for supporting the field team.</small>
      </section>
      {view === 'fields' && <div className="fwi-review-fields">
        <ul aria-label="Extracted receipt fields">{fields.map(field => <li key={field.id}><Button variant="ghost" type="button" aria-pressed={field.id === selected}
          onClick={() => { setSelected(field.id); setNotice(`${field.name} highlighted on the receipt.`) }}>
          <span>{field.name}</span><strong>{field.text}</strong>{field.id === 'number' && !reviewed ? <small>Check</small> : null}
        </Button></li>)}</ul>
        <p>{reviewed ? 'All fields checked.' : '1 field to check.'}</p>
        {active.id === 'number' && !reviewed && <Button variant="outline" className="fwi-primary" type="button" onClick={() => { setReviewed(true); setNotice('Receipt number verified.') }}>Confirm receipt number</Button>}
      </div>}
    </div>
    <Status>{notice}</Status>
  </ImageDesk>
}

export function BeforeAfter() {
  const [split, setSplit] = useState(50)
  const [selected, setSelected] = useState<Grade>(grades[1])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function useGrade() {
    if (busy) return
    setBusy(true)
    try {
      downloadPhoto(await gradePhoto(lake, selected), 'fieldwork-' + selected.id + '.png')
      setNotice(`Downloaded ${selected.name}.`)
    } catch { setNotice('Unable to export this grade. Try again.') }
    finally { setBusy(false) }
  }

  return <ImageDesk title="Compare color grades">
    <div className="fwi-photo fwi-compare" onPointerDown={event => {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      setSplit(Math.round(relativePoint(event, event.currentTarget).x))
    }} onPointerMove={event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) setSplit(Math.round(relativePoint(event, event.currentTarget).x))
    }}>
      <img src={lake} alt={lakeAlt} width="1536" height="1024" draggable={false} />
      <img className="fwi-after" src={lake} alt="" width="1536" height="1024" draggable={false}
        style={{ filter: selected.filter, clipPath: `inset(0 0 0 ${split}%)` }} />
      {split > 12 && <span className="fwi-before-label">Original</span>}
      {split < 88 && <span className="fwi-after-label">{selected.name}</span>}
      <span className="fwi-compare-edge" aria-hidden="true" style={{ left: clamp(split, .3, 99.7) + '%' }}><span>↔</span></span>
    </div>
    <label className="fwi-range">Comparison split
      <input type="range" min="0" max="100" value={split} aria-valuetext={`${split}% original, ${100 - split}% ${selected.name}`}
        onChange={event => setSplit(Number(event.currentTarget.value))} />
      <span>{split}% original</span>
    </label>
    <div className="fwi-grade-grid" role="group" aria-label="Compare treatments">{grades.slice(1, 5).map(grade => <Button variant="ghost" type="button"
      key={grade.id} aria-pressed={selected.id === grade.id} onClick={() => { setSelected(grade); setNotice('') }}>
      <img src={lake} alt="" width="1536" height="1024" style={{ filter: grade.filter }} /><span>{grade.name}</span>
    </Button>)}</div>
    <Controls label="Grade export"><Button variant="outline" className="fwi-primary" type="button" disabled={busy} onClick={() => { void useGrade() }}>Use this grade</Button></Controls>
    <Status>{notice}</Status>
  </ImageDesk>
}
