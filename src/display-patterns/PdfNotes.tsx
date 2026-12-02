import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useEffect, useId, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PageNote } from './pdf-notes'

export function PdfNotes({ document, page, name }: { document: PDFDocumentProxy; page: number; name: string }) {
  const [notes, setNotes] = useState<PageNote[]>()
  const [draft, setDraft] = useState('')
  const [selected, setSelected] = useState<string>()
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const inputId = useId()
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { setDraft(''); setSelected(undefined) }, [page])
  const visible = notes?.filter(note => note.page === page)

  async function load() {
    if (notes || working) return
    setWorking(true)
    try {
      const [{ readNotes }, bytes] = await Promise.all([import('./pdf-notes'), document.getData()])
      const existing = await readNotes(bytes)
      if (mounted.current) { setNotes(existing); setNotice('') }
    } catch { if (mounted.current) setNotice('This PDF could not be opened for annotation.') }
    finally { if (mounted.current) setWorking(false) }
  }

  async function save() {
    if (!notes || working) return
    setWorking(true)
    try {
      const [{ writeNotes }, bytes] = await Promise.all([import('./pdf-notes'), document.getData()])
      const output = await writeNotes(bytes, notes)
      if (!mounted.current) return
      const url = URL.createObjectURL(new Blob([new Uint8Array(output).buffer], { type: 'application/pdf' }))
      const link = window.document.createElement('a')
      link.href = url; link.download = name.replace(/\.pdf$/i, '') + '-annotated.pdf'; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1500)
      setNotice('Annotated PDF exported.')
    } catch { if (mounted.current) setNotice('Could not export the annotated PDF.') }
    finally { if (mounted.current) setWorking(false) }
  }

  return <details className="fwd-pdf-notes" onToggle={event => { if (event.currentTarget.open) void load() }}>
    <summary>Page notes{visible?.length ? ` · ${visible.length}` : ''}</summary>
    {notes && <><ul aria-label="Notes on this page">{visible?.map(note => <li key={note.id}>
      <Button variant="outline" size="sm" type="button" aria-pressed={selected === note.id} onClick={() => { setSelected(note.id); setDraft(note.text) }}>{note.text || 'Untitled note'}</Button></li>)}</ul>
      <label htmlFor={inputId}>Note on page {page}</label><Textarea id={inputId} rows={2} maxLength={2000} value={draft} onChange={event => setDraft(event.currentTarget.value)} />
      <div className="fwi-controls"><Button variant="outline" size="sm" type="button" disabled={!draft.trim() || working} onClick={() => {
        const text = draft.trim()
        setNotes(selected ? notes.map(note => note.id === selected ? { ...note, text } : note) : [...notes, { id: crypto.randomUUID(), page, text }])
        setDraft(''); setSelected(undefined); setNotice('Page note saved in this session.')
      }}>{selected ? 'Update note' : 'Add note'}</Button>
      {selected && <Button variant="outline" size="sm" type="button" onClick={() => { setNotes(notes.filter(note => note.id !== selected)); setDraft(''); setSelected(undefined); setNotice('Page note removed.') }}>Delete note</Button>}
      <Button variant="outline" size="sm" type="button" disabled={working} onClick={save}>Download annotated PDF</Button></div>
    </>}
    <span role="status">{working ? 'Reading PDF…' : notice}</span>
  </details>
}
