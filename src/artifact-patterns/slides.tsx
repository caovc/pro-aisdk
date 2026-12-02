import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { saveFile, xml } from './files'
import { Artifact } from './surface'
import { AssistantDraft } from './assistant-draft'

type Slide = { title: string; notes: string }
const seed: Slide[] = [
  { title: 'The purpose', notes: 'Share locally saved seeds.\nHelp new growers exchange knowledge.' },
  { title: 'The setup', notes: 'Prepare the sorting table.\nMark collection and exchange stations.' },
  { title: 'The invitation', notes: 'Bring a labeled seed packet.\nSign in with the coordinator.' },
  { title: 'The exchange', notes: 'Pair each packet with a growing note.\nLeave a copy in the reading room.' },
  { title: 'The follow-up', notes: 'Record new seed varieties.\nShare the next workshop date.' },
]
const themes = {
  Paper: { background: 'FFFFFF', foreground: '272431', accent: '416DB5' },
  Garden: { background: 'EEF4EA', foreground: '1D392C', accent: '4E7952' },
  Ink: { background: '292737', foreground: 'FCFAFF', accent: 'C9B1E8' },
}
type Theme = keyof typeof themes
const storageKey = 'fieldwork.artifact.slide-deck.v1'
function load(): { slides: Slide[]; theme: Theme } {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (Array.isArray(stored?.slides) && stored.slides.length && stored.slides.length <= 40 && stored.slides.every((s: Slide) => s && typeof s.title === 'string' && s.title.length <= 100 && typeof s.notes === 'string' && s.notes.length <= 3000) && Object.hasOwn(themes, stored.theme)) return stored
  } catch { /* A deck can still be edited without browser storage. */ }
  return { slides: seed, theme: 'Paper' }
}
function colors(theme: Theme) {
  const palette = themes[theme]
  return { backgroundColor: '#' + palette.background, color: '#' + palette.foreground, '--bullet': '#' + palette.accent } as CSSProperties
}
function SlideView({ slide, theme }: { slide: Slide; theme: Theme }) {
  return <div className="fwt-slide" style={colors(theme)}>
    <h4>{slide.title || 'Untitled'}</h4><ul>{slide.notes.split('\n').filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}</ul>
  </div>
}

export function SlidesArtifact() {
  const [saved] = useState(load)
  const [slides, setSlides] = useState(saved.slides)
  const [theme, setTheme] = useState<Theme>(saved.theme)
  const [selected, setSelected] = useState(0)
  const [edit, setEdit] = useState(false)
  const [outline, setOutline] = useState('')
  const [message, setMessage] = useState('')
  const [exporting, setExporting] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const dragging = useRef<number | null>(null)
  const slide = slides[selected]

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ slides, theme })) } catch { /* Private browsing may disable persistence. */ }
  }, [slides, theme])
  function move(from: number, to: number) {
    if (to < 0 || to >= slides.length || from === to) return
    setSlides(items => {
      const reordered = [...items]
      reordered.splice(to, 0, ...reordered.splice(from, 1))
      return reordered
    })
    setSelected(to)
  }
  function change(field: keyof Slide, value: string) {
    setSlides(items => items.map((s, i) => i === selected ? { ...s, [field]: value } : s))
  }
  function add(item: Slide) {
    if (slides.length >= 40) return
    setSlides(items => [...items.slice(0, selected + 1), item, ...items.slice(selected + 1)])
    setSelected(selected + 1); setEdit(true)
  }
  function fromOutline() {
    const next: Slide[] = []
    for (const raw of outline.trim().split('\n')) {
      const line = raw.trim()
      if (!line) continue
      if (line.startsWith('# ')) next.push({ title: line.slice(2).trim(), notes: '' })
      else if (next.length) {
        const item = next[next.length - 1]
        item.notes += (item.notes ? '\n' : '') + line.replace(/^[-*]\s+/, '')
      } else { setMessage('Begin the outline with # followed by a slide title.'); return }
    }
    if (!next.length || next.some(s => !s.title || s.title.length > 100 || s.notes.length > 3000) || next.length + slides.length > 40) { setMessage('Use up to 40 slides in total, titles under 101 characters and notes under 3,001 characters.'); return }
    setSlides(items => [...items, ...next]); setSelected(slides.length); setOutline(''); setEdit(false); setMessage(`Added ${next.length} slides from the outline.`)
  }
  function exportMarkdown() {
    const outline = slides.map(slide => {
      const heading = '# ' + (slide.title.trim() || 'Untitled')
      const bullets = slide.notes.split('\n').filter(line => line.trim()).map(line => '- ' + line)
      return [heading, ...bullets].join('\n')
    }).join('\n\n')
    saveFile('fieldwork-slides.md', outline + '\n', 'text/markdown;charset=utf-8')
  }
  function exportHtml() {
    const { background, foreground, accent } = themes[theme]
    const sections = slides.map(s => `<section><h1>${xml(s.title)}</h1><ul>${s.notes.split('\n').filter(Boolean).map(line => '<li>' + xml(line) + '</li>').join('')}</ul></section>`).join('')
    saveFile('seed-exchange-slides.html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fieldwork deck</title><style>body{margin:0;font:clamp(16px,3vw,32px) system-ui;background:#${background};color:#${foreground}}section{padding:8vw;min-height:70vh;border-bottom:4px solid #${accent};break-after:page}li::marker{color:#${accent}}</style><body>${sections}</body></html>`, 'text/html')
  }
  async function exportPptx() {
    setExporting(true); setMessage('')
    try {
      const { default: Presentation } = await import('pptxgenjs')
      const presentation = new Presentation()
      presentation.layout = 'LAYOUT_WIDE'
      presentation.author = 'Fieldwork'
      presentation.title = slides[0].title
      const palette = themes[theme]
      for (const entry of slides) {
        const slide = presentation.addSlide()
        slide.background = { color: palette.background }
        slide.addText(entry.title, { x: .7, y: .55, w: 11.9, h: 1.05, margin: 0, fontFace: 'Arial', fontSize: 32, bold: true, color: palette.foreground, fit: 'shrink' })
        const lines = entry.notes.split('\n').filter(Boolean)
        if (lines.length) slide.addText(lines.map((text, i) => ({ text, options: { bullet: { indent: 20 }, breakLine: i < lines.length - 1 } })), {
          x: .75, y: 1.85, w: 11.7, h: 4.95, margin: 0, fontFace: 'Arial', fontSize: 21, color: palette.foreground, valign: 'top', paraSpaceAfter: 12, fit: 'shrink',
        })
      }
      const output = await presentation.write({ outputType: 'blob', compression: true })
      if (!(output instanceof Blob)) throw new Error('Could not create a presentation file.')
      saveFile('fieldwork-slides.pptx', output)
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : 'The presentation could not be exported.') }
    finally { setExporting(false) }
  }

  const controls = <div className="fwt-actions fwt-slide-pager">
    <Button variant="outline" size="sm" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>Previous slide</Button>
    <small>{selected + 1} / {slides.length}</small>
    <Button variant="outline" size="sm" disabled={selected + 1 === slides.length} onClick={() => setSelected(selected + 1)}>Next slide</Button>
  </div>
  return <Artifact title="Slide deck" workspace>
    <div className="fwt-slide-layout">
      <nav className="fwt-slide-index" aria-label="Slides">{slides.map((item, i) =>
        <Button key={i} variant="outline" size="sm" draggable aria-current={i === selected ? 'page' : undefined}
          onDragStart={event => { dragging.current = i; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(i)) }}
          onDragEnd={() => { dragging.current = null }} onDragOver={event => { if (dragging.current !== null) event.preventDefault() }}
          onDrop={event => { event.preventDefault(); if (dragging.current !== null) move(dragging.current, i); dragging.current = null }} onClick={() => setSelected(i)}>
          <span aria-hidden="true">⠿</span><small>{i + 1}</small><span>{item.title || 'Untitled'}</span></Button>)}</nav>
      <div className="fwt-form">
        <div className="fwt-actions fwt-slide-tabs">{['Preview', 'Edit'].map(mode => <Button key={mode} variant="outline" size="sm" aria-pressed={edit === (mode === 'Edit')} onClick={() => setEdit(mode === 'Edit')}>{mode}</Button>)}</div>
        {edit ? <div className="fwt-box">
          <label>Slide title<Input maxLength={100} value={slide.title} onChange={event => change('title', event.target.value)} /></label>
          <label>Slide bullets<Textarea rows={5} maxLength={3000} value={slide.notes} onChange={event => change('notes', event.target.value)} /></label>
          <div className="fwt-actions">
            <Button variant="outline" size="sm" disabled={selected === 0} onClick={() => move(selected, selected - 1)}>Move earlier</Button>
            <Button variant="outline" size="sm" disabled={selected === slides.length - 1} onClick={() => move(selected, selected + 1)}>Move later</Button>
            <Button variant="outline" size="sm" disabled={slides.length >= 40} onClick={() => add({ ...slide })}>Duplicate slide</Button>
            <Button variant="outline" size="sm" disabled={slides.length <= 1} onClick={() => { setSlides(slides.filter((_, i) => i !== selected)); setSelected(Math.min(selected, slides.length - 2)) }}>Remove slide</Button>
          </div>
        </div> : <SlideView slide={slide} theme={theme} />}
        {controls}
      </div>
    </div>
    <div className="fwt-actions">
      <Button variant="outline" size="sm" disabled={slides.length >= 40} onClick={() => add({ title: 'New slide', notes: '' })}>Add slide</Button>
      <Button variant="outline" size="sm" onClick={() => dialog.current?.showModal()}>Present</Button>
      <label>Deck theme<select value={theme} onChange={e => setTheme(e.target.value as Theme)}>{Object.keys(themes).map(name => <option key={name}>{name}</option>)}</select></label>
      <Button variant="outline" size="sm" onClick={exportMarkdown}>Download Markdown</Button>
      <Button variant="outline" size="sm" onClick={exportHtml}>Download HTML deck</Button>
      <Button variant="outline" size="sm" disabled={exporting} onClick={exportPptx}>{exporting ? 'Preparing PowerPoint…' : 'Download PowerPoint'}</Button>
    </div>
    <details><summary>Generate from outline</summary><form className="fwt-form" onSubmit={event => { event.preventDefault(); fromOutline() }}>
      <label>Slide outline<Textarea rows={5} maxLength={18000} placeholder={'# Slide title\n- First point\n- Second point'} value={outline} onChange={e => setOutline(e.target.value)} /></label>
      <Button variant="outline" size="sm" type="submit" disabled={!outline.trim()}>Append slides</Button>
    </form></details>
    <AssistantDraft instruction="Draft a slide outline. Use one # title line per slide, followed by short lines starting with a dash. Return only the outline." apply={value => { setOutline(value); setMessage('Outline ready. Open Generate from outline to review and append the slides.') }} />
    <p role="status">{message}</p>
    <dialog ref={dialog} className="fwt-presentation" aria-label="Slide presentation" onKeyDown={event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); setSelected(i => Math.max(0, Math.min(slides.length - 1, i + (event.key === 'ArrowRight' ? 1 : -1)))) }
    }}>
      <SlideView slide={slide} theme={theme} />{controls}<Button variant="outline" size="sm" onClick={() => dialog.current?.close()}>Exit presentation</Button>
    </dialog>
  </Artifact>
}
