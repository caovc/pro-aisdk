import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import type { TextItem } from 'pdfjs-dist/types/src/display/api'
import { Choice, Controls, Display } from './common'
import brief from './field-station-brief.pdf?url'
import scanSample from './west-pier-scan.pdf?url'
import { PdfNotes } from './PdfNotes'
import { PdfScanControl } from './PdfScanControl'
import type { ScannedPage } from './scan-pdf'
import './document-map.css'

const sample = { url: brief, name: 'field-station-brief.pdf' }
const scales = ['75%', '100%', '125%', '150%'] as const
const localLimit = 12 * 1024 * 1024
const pageText = new WeakMap<PDFDocumentProxy, Map<number, string>>()

async function pdfTools() {
  const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  lib.GlobalWorkerOptions.workerSrc = worker.default
  return lib
}

function useDocument(url: string) {
  const [result, setResult] = useState<{ url: string; document?: PDFDocumentProxy; error?: string }>()
  useEffect(() => {
    let live = true
    let task: PDFDocumentLoadingTask | undefined
    async function load() {
      try {
        const lib = await pdfTools()
        if (!live) return
        task = lib.getDocument({ url, useSystemFonts: true, maxImageSize: 24_000_000 })
        const document = await task.promise
        if (live) setResult({ document, url })
      } catch {
        if (live) setResult({ url, error: 'Could not read this PDF. Choose another document or reopen the sample.' })
      }
    }
    void load()
    return () => { live = false; void task?.destroy().catch(() => {}) }
  }, [url])
  return result?.url === url ? result : undefined
}

async function readItems(page: PDFPageProxy) {
  const text = await page.getTextContent()
  return text.items.filter((item): item is TextItem => 'str' in item)
}

function asText(items: readonly TextItem[]) {
  return items.map(item => item.str + (item.hasEOL ? '\n' : ' ')).join('').trim()
}

function searchText(text: string) {
  return text.toLowerCase().replace(/\s+/g, ' ').trim()
}

interface SearchResults { query: string; document: PDFDocumentProxy; matches: number[]; failed: boolean; scans: Map<number, ScannedPage> }

function useSearch(document: PDFDocumentProxy | undefined, query: string, scans: Map<number, ScannedPage>) {
  const [result, setResult] = useState<SearchResults>()
  useEffect(() => {
    if (!query || !document) return
    let live = true
    const searchDocument = document
    async function collect() {
      const matches: number[] = []
      try {
        for (let number = 1; number <= searchDocument.numPages && live; number++) {
          let cache = pageText.get(searchDocument)
          if (!cache) { cache = new Map(); pageText.set(searchDocument, cache) }
          let text = cache.get(number)
          if (text === undefined) {
            const page = await searchDocument.getPage(number)
            if (!live) return
            text = searchText(asText(await readItems(page)))
            cache.set(number, text)
          }
          if (text.includes(query) || searchText(scans.get(number)?.text ?? '').includes(query)) matches.push(number)
        }
        if (live) setResult({ document: searchDocument, query, matches, scans, failed: false })
      } catch {
        if (live) setResult({ document: searchDocument, query, matches, scans, failed: true })
      }
    }
    const debounce = setTimeout(() => { void collect() }, 170)
    return () => { live = false; clearTimeout(debounce) }
  }, [document, query, scans])
  return result?.document === document && result?.query === query && result.scans === scans ? result : undefined
}

interface Highlight { x: number; y: number; width: number; height: number; angle: number }
interface Raster { pageNumber: number; width: number; content: string; boxes: Highlight[]; term: string; error?: boolean }

function PageRaster({ document, pageNumber, width, term = '', thumbnail = false, scan, onRead }: {
  document: PDFDocumentProxy; pageNumber: number; width: number; term?: string; thumbnail?: boolean; scan?: ScannedPage; onRead?: (result: ScannedPage) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [painted, setPainted] = useState<Raster>()
  useEffect(() => {
    const surface = canvas.current
    if (!surface) return
    let live = true
    let renderTask: RenderTask | undefined
    const target = surface
    async function paint() {
      try {
        const page = await document.getPage(pageNumber)
        if (!live) return
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: width / base.width })
        const pixelRatio = Math.min(window.devicePixelRatio || 1, thumbnail ? 1 : 2)
        target.width = Math.ceil(viewport.width * pixelRatio)
        target.height = Math.ceil(viewport.height * pixelRatio)
        target.style.width = `${viewport.width}px`
        target.style.height = `${viewport.height}px`
        renderTask = page.render({ canvas: target, viewport, transform: [pixelRatio, 0, 0, pixelRatio, 0, 0] })
        await renderTask.promise
        if (!live) return
        if (thumbnail) { setPainted({ pageNumber, width, content: '', boxes: [], term }); return }
        const items = await readItems(page)
        if (!live) return
        const boxes: Highlight[] = []
        if (term) {
          const { Util } = await pdfTools()
          if (!live) return
          for (const item of items) {
            if (!searchText(item.str).includes(term)) continue
            const [a, b, c, d, x, y] = Util.transform(viewport.transform, item.transform)
            boxes.push({ x, y, height: Math.hypot(c, d), width: item.width * viewport.scale, angle: Math.atan2(b, a) })
          }
        }
        setPainted({ pageNumber, width, content: asText(items), boxes, term })
      } catch {
        if (live) setPainted({ pageNumber, width, content: '', boxes: [], term, error: true })
      }
    }
    void paint()
    return () => { live = false; renderTask?.cancel() }
  }, [document, pageNumber, width, term, thumbnail])
  const current = painted?.pageNumber === pageNumber && painted.width === width && painted.term === term ? painted : undefined
  if (thumbnail) return <canvas ref={canvas} aria-hidden="true" data-rendered={Boolean(current && !current.error)} />

  const lines = (current?.content || scan?.text || '').split('\n').filter(line => line.trim())
  const scanBoxes = term ? scan?.lines.filter(line => searchText(line.text).includes(term)) ?? [] : []
  return <>
    <div className="fwd-pdf-sheet">
      <canvas ref={canvas} role="img" aria-label={`PDF page ${pageNumber}`} data-rendered={Boolean(current && !current.error)} />
      {current && scanBoxes.map((line, index) => <span key={'scan' + index} className="fwd-pdf-highlight" aria-hidden="true"
        style={{ left: line.x * 100 + '%', top: line.y * 100 + '%', width: line.width * 100 + '%', height: line.height * 100 + '%' }} />)}
      {current?.boxes.map((box, index) => <span key={index} className="fwd-pdf-highlight" aria-hidden="true"
        style={{ left: box.x, top: box.y, width: box.width, height: box.height, transform: `rotate(${box.angle}rad) translateY(-100%)` }} />)}
    </div>
    {current?.error ? <p role="alert">This page could not be rendered.</p> : null}
    {painted?.pageNumber === pageNumber && !painted.error && !painted.content && onRead && <PdfScanControl key={pageNumber} document={document} number={pageNumber} scanned={scan} onRead={onRead} />}
    {current && !current.error ? <details className="fwd-pdf-text" open={Boolean(term && (current.boxes.length || scanBoxes.length))}>
      <summary>Read page text</summary>
      {lines.length ? lines.map((line, index) => <p key={index}>{term && searchText(line).includes(term) ? <mark>{line}</mark> : line}</p>) :
        <p>This page has no selectable text.</p>}
    </details> : null}
  </>
}

function useSheetWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(420)
  useEffect(() => {
    const pane = ref.current
    if (!pane) return
    const measure = () => setWidth(Math.max(160, Math.min(760, pane.clientWidth - 24)))
    const observer = new ResizeObserver(measure)
    observer.observe(pane)
    measure()
    return () => observer.disconnect()
  }, [ref])
  return width
}

export function PdfViewer() {
  const [source, setSource] = useState(sample)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState<string>('100%')
  const [query, setQuery] = useState('')
  const [scans, setScans] = useState(() => new Map<number, ScannedPage>())
  const [fileError, setFileError] = useState('')
  const pane = useRef<HTMLDivElement>(null)
  const findId = useId()
  const term = searchText(query)
  const loaded = useDocument(source.url)
  const document = loaded?.document
  const matches = useSearch(document, term, scans)
  const width = useSheetWidth(pane)
  const pages = document?.numPages ?? 0
  const firstThumbnail = Math.max(1, Math.min(pages - 3, page - 1))
  const thumbnails = Array.from({ length: Math.min(pages, 4) }, (_, index) => firstThumbnail + index)
  useEffect(() => () => { if (source.url.startsWith('blob:')) URL.revokeObjectURL(source.url) }, [source.url])

  function open(next: typeof sample) {
    setSource(next)
    setScans(new Map())
    setPage(1)
    setQuery('')
    setFileError('')
  }

  function goto(target: number) {
    setPage(Math.min(pages, Math.max(1, target)))
    pane.current?.scrollTo({ top: 0, left: 0 })
  }

  return <Display title="Field station PDF" className="fwd-pdf fwd-real-pdf">
    <div className="fwd-pdf-file">
      <strong>{source.name}</strong>
      <Controls label="Document file controls">
        <label className="fwd-file">Open local PDF<input type="file" accept="application/pdf,.pdf" onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!file) return
          if (!file.name.toLowerCase().endsWith('.pdf') || file.size > localLimit) { setFileError('Choose a PDF up to 12 MB.'); return }
          open({ url: URL.createObjectURL(file), name: file.name })
        }} /></label>
        {source.url !== scanSample && <Button variant="outline" size="sm" type="button" onClick={() => open({ url: scanSample, name: 'west-pier-scan.pdf' })}>Open scanned sample</Button>}
        {source.url !== sample.url && <Button variant="outline" size="sm" type="button" onClick={() => open(sample)}>Reopen sample</Button>}
        <a href={source.url} download={source.name}>Download PDF</a>
      </Controls>
    </div>
    <Controls label="PDF controls">
      <Button variant="outline" size="sm" type="button" disabled={page <= 1} onClick={() => goto(page - 1)}>Previous page</Button>
      <span className="fwd-small" role="status">{pages ? `Page ${page} of ${pages}` : loaded?.error ? 'Document unavailable' : 'Opening PDF…'}</span>
      <Button variant="outline" size="sm" type="button" disabled={page >= pages} onClick={() => goto(page + 1)}>Next page</Button>
      <Choice label="Zoom" value={zoom} options={scales} onChange={setZoom} />
    </Controls>
    {fileError || loaded?.error ? <p role="alert">{fileError || loaded?.error}</p> : null}
    <div className="fwd-form fwd-pdf-search"><label htmlFor={findId}>Find in document</label><Input id={findId} type="search" value={query}
      disabled={!document} onChange={event => setQuery(event.currentTarget.value)} />
      {term && <div className="fwi-controls" aria-label="Find results">{matches ? matches.matches.length ? matches.matches.map(number =>
        <Button variant="outline" size="sm" type="button" key={number} onClick={() => goto(number)}>Match on page {number}</Button>) :
        <span role="status">{matches.failed ? 'Text search could not finish.' : 'No matching pages.'}</span> : <span role="status">Searching page text…</span>}
      </div>}
    </div>
    <div className="fwd-pdf-layout"><div className="fwd-pdf-pages" role="group" aria-label="Page previews">{document && thumbnails.map(number =>
      <Button variant="outline" size="sm" type="button" key={number} aria-pressed={page === number} onClick={() => goto(number)} aria-label={`Open page ${number}`}>
        <PageRaster document={document} pageNumber={number} width={62} thumbnail />
        <span>Page {number}{matches?.matches.includes(number) ? ' · Match' : ''}</span></Button>)}</div>
      <div className="fwd-pdf-viewport" ref={pane} role="region" aria-label="PDF page preview" tabIndex={0} onKeyDown={event => {
        if (event.target !== event.currentTarget || !pages) return
        if (event.key === 'PageDown' || event.key === 'PageUp') { event.preventDefault(); goto(page + (event.key === 'PageDown' ? 1 : -1)) }
      }}>
        {document && <PageRaster key={source.url} document={document} pageNumber={page} width={Math.round(width * Number.parseInt(zoom, 10) / 100)} term={term} scan={scans.get(page)}
          onRead={result => setScans(previous => new Map(previous).set(page, result))} />}
      </div>
    </div>
    {document && <PdfNotes key={source.url} document={document} page={page} name={source.name} />}
  </Display>
}
