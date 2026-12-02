import { useState } from 'react'
import { Button } from '../ui/button'
import type { PageSize, PdfSection } from './unicode-pdf'
import fontLicense from './document-font/OFL.txt?url'
import { saveFile } from './files'

export function PdfDownload({ filename, title, sections }: { filename: string; title: string; sections: PdfSection[] }) {
  const [font, setFont] = useState<File>()
  const [size, setSize] = useState<PageSize>('Letter')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function download() {
    setBusy(true); setError('')
    try {
      const { typesetPdf } = await import('./unicode-pdf')
      saveFile(filename, await typesetPdf(title, sections, size, font))
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not export the PDF.') }
    finally { setBusy(false) }
  }
  return <div className="fwt-form"><details><summary>PDF layout and font</summary><div className="fwt-form">
    <label>Paper size<select value={size} onChange={e => setSize(e.target.value as PageSize)}><option>Letter</option><option>A4</option></select></label>
    <label>Embed a local font<input type="file" accept=".ttf,.otf" onChange={e => { setFont(e.target.files?.[0]); setError('') }} /></label>
    <p>Latin and Cyrillic text use the bundled fonts. Choose a static TTF or OTF for other scripts. Font processing stays in your browser. <a href={fontLicense} download="OFL.txt">Font license</a></p>
  </div></details>
    <Button variant="outline" size="sm" disabled={busy} onClick={download}>{busy ? 'Preparing PDF…' : 'Download PDF'}</Button>
    {error ? <p role="alert">{error}</p> : null}</div>
}
