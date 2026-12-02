import type { PDFPageProxy } from 'pdfjs-dist'
import { createWorker, OEM } from 'tesseract.js'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'
import coreUrl from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'

export interface ScannedLine {
  text: string
  confidence: number
  x: number
  y: number
  width: number
  height: number
}
export interface ScannedPage { text: string; lines: ScannedLine[] }

export async function recognizePage(page: PDFPageProxy, signal: AbortSignal, progress: (value: number) => void): Promise<ScannedPage> {
  signal.throwIfAborted()
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(2.5, 2300 / Math.max(base.width, base.height)) })
  const image = document.createElement('canvas')
  image.width = Math.ceil(viewport.width)
  image.height = Math.ceil(viewport.height)
  const paint = page.render({ canvas: image, viewport, background: '#ffffff' })
  const stopPaint = () => paint.cancel()
  signal.addEventListener('abort', stopPaint, { once: true })
  try { await paint.promise } finally { signal.removeEventListener('abort', stopPaint) }
  try { return await recognizeCanvas(image, signal, progress) }
  finally { image.width = image.height = 0 }
}

export async function recognizeCanvas(image: HTMLCanvasElement, signal: AbortSignal, progress: (value:number) => void): Promise<ScannedPage> {
  signal.throwIfAborted()
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    langPath: new URL('ocr/', new URL(import.meta.env.BASE_URL, document.baseURI)).href,
    workerPath: workerUrl, corePath: coreUrl, workerBlobURL: false, cacheMethod: 'none',
    logger(event) { if (!signal.aborted && event.status === 'recognizing text') progress(Math.round(event.progress * 100)) },
    errorHandler() { /* createWorker and recognize reject their associated job promises. */ },
  })
  let abort: (() => void) | undefined
  try {
    signal.throwIfAborted()
    const canceled = new Promise<never>((_, reject) => {
      abort = () => reject(new DOMException('Canceled', 'AbortError'))
      signal.addEventListener('abort', abort, { once: true })
    })
    const { data: result } = await Promise.race([worker.recognize(image, {}, { text: true, blocks: true }), canceled])
    return {
      text: result.text.trim(),
      lines: (result.blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines.map(line => ({
        text: line.text.trim(), confidence: line.confidence, x: line.bbox.x0 / image.width, y: line.bbox.y0 / image.height,
        width: (line.bbox.x1 - line.bbox.x0) / image.width, height: (line.bbox.y1 - line.bbox.y0) / image.height,
      })))),
    }
  } finally {
    if (abort) signal.removeEventListener('abort', abort)
    await worker.terminate()
  }
}
