export interface ExtractedDocument { text: string; pages: number[]; scanned: number }
export async function readSourceDocument(file: File, signal: AbortSignal, report: (message: string) => void): Promise<ExtractedDocument> {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  if (!isPdf) {
    if (file.size > 96000) throw new Error('Choose a UTF-8 text file below 96 KB.')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    signal.throwIfAborted()
    if (text.includes('\0') || text.length > 60000) throw new Error('Use a text document of up to 60,000 characters.')
    return { text, pages: [], scanned: 0 }
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose a PDF below 12 MB.')
  const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  GlobalWorkerOptions.workerSrc = worker.default
  const bytes = await file.arrayBuffer()
  signal.throwIfAborted()
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, maxImageSize: 24_000_000 })
  const cancel = () => { void task.destroy().catch(() => {}) }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const doc = await task.promise
    if (doc.numPages > 12) throw new Error('Choose a PDF with 12 pages or fewer.')
    const lines: string[] = [], pages: number[] = []
    let scanned = 0, length = 0
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted()
      report('Reading page ' + i + ' / ' + doc.numPages)
      const page = await doc.getPage(i)
      try {
        const content = await page.getTextContent()
        let text = content.items.flatMap(item => 'str' in item ? [item.str, item.hasEOL ? '\n' : ' '] : []).join('').trim()
        if (!text) {
          const { recognizePage } = await import('../display-patterns/scan-pdf')
          text = (await recognizePage(page, signal, amount => report('Reading scanned page ' + i + ' / ' + doc.numPages + ' · ' + amount + '%'))).text
          scanned++
        }
        const rows = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        for (const row of rows) { length += row.length + 1; if (length > 60000) throw new Error('The PDF contains more than 60,000 characters.'); lines.push(row); pages.push(i) }
      } finally { page.cleanup() }
    }
    return { text: lines.join('\n'), pages, scanned }
  } finally { signal.removeEventListener('abort', cancel); await task.destroy().catch(() => {}) }
}
