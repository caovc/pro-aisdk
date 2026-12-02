import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { ScannedPage } from './scan-pdf'

export function PdfScanControl({ document, number, scanned, onRead }: {
  document: PDFDocumentProxy; number: number; scanned?: ScannedPage; onRead: (result: ScannedPage) => void
}) {
  const operation = useRef<AbortController | undefined>(undefined)
  const [progress, setProgress] = useState<number>()
  const [error, setError] = useState('')
  useEffect(() => () => operation.current?.abort(), [])
  async function scan() {
    if (operation.current) return
    const controller = new AbortController()
    operation.current = controller
    setError(''); setProgress(0)
    try {
      const [{ recognizePage }, page] = await Promise.all([import('./scan-pdf'), document.getPage(number)])
      const result = await recognizePage(page, controller.signal, setProgress)
      if (!controller.signal.aborted) onRead(result)
    } catch {
      if (!controller.signal.aborted) setError('Recognition failed. Try scanning this page again.')
    } finally {
      if (operation.current === controller && !controller.signal.aborted) { setProgress(undefined); operation.current = undefined }
    }
  }

  return <div className="fwd-scan-control">
    {progress === undefined ? <Button variant="outline" size="sm" type="button" onClick={scan}>{scanned ? 'Scan again' : 'Recognize page text'}</Button> :
      <Button variant="outline" size="sm" type="button" onClick={() => { operation.current?.abort(); operation.current = undefined; setProgress(undefined) }}>Cancel recognition</Button>}
    <span role="status">{progress !== undefined ? `Reading English page text · ${progress}%` : error || (scanned ?
      scanned.text ? 'Recognized text is available for search.' : 'No readable English text found on this page.' : 'English OCR runs on this device.')}</span>
  </div>
}
