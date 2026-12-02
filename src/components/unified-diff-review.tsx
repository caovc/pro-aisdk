import { useRef, useState } from 'react'
import { Button } from '../ui/button'
import { filePatch, parseUnifiedDiff, type DiffFile } from './unified-diff'
import { FileDiff } from './workspace-review'

const storageKey = 'fieldwork.component.diff-review.v1'
function retrieve(samples: readonly DiffFile[]) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (saved && typeof saved.patch === 'string') {
      const patch = saved.patch as string
      const files = patch ? parseUnifiedDiff(patch) : samples
      const accepted = Array.isArray(saved.accepted) ? files.filter(file => saved.accepted.includes(file.path)).map(file => file.path) : []
      return { patch, files, accepted }
    }
  } catch { /* Start with the sample if there is no readable saved review. */ }
  return { patch: '', files: samples, accepted: [] as string[] }
}

export function DiffReviewDesk({ samples }: { samples: readonly DiffFile[] }) {
  const [review, setReview] = useState(() => retrieve(samples))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  function save(next: typeof review) {
    setReview(next)
    try { localStorage.setItem(storageKey, JSON.stringify({ patch: next.patch, accepted: next.accepted })) }
    catch { setMessage('Device storage is unavailable. This review will last for this session.') }
  }
  async function read(file: File) {
    setBusy(true)
    try {
      if (file.size > 262144) throw new Error('Choose a patch smaller than 256 KB.')
      const patch = await file.text()
      const files = parseUnifiedDiff(patch)
      setMessage('Imported ' + file.name)
      save({ files, patch, accepted: [] })
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Patch could not be read.') }
    finally { setBusy(false) }
  }
  function download() {
    const included = review.files.filter(file => review.accepted.includes(file.path))
    if (!included.length) return
    const url = URL.createObjectURL(new Blob(included.map(filePatch), { type: 'text/x-diff' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'accepted-changes.patch'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="aui-stack">
    <div className="aui-row aui-wrap">
      <Button size="sm" variant="outline" disabled={busy} onClick={() => picker.current?.click()}>Import patch</Button>
      <input ref={picker} type="file" hidden aria-label="Choose a unified patch" accept=".diff,.patch,text/x-diff,text/plain" onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) void read(file)
      }} />
      <Button size="sm" variant="outline" disabled={busy || !review.accepted.length} onClick={download}>Download accepted patch</Button>
      {review.patch && <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
        setMessage(''); save({ files: samples, accepted: [], patch: '' })
      }}>Show sample files</Button>}
    </div>
    {message && <small role="status">{message}</small>}
    <FileDiff key={review.patch} files={review.files} accepted={review.accepted} onAccept={path => {
      save({ ...review, accepted: review.accepted.includes(path) ? review.accepted.filter(value => value !== path) : [...review.accepted, path] })
    }} />
  </div>
}
