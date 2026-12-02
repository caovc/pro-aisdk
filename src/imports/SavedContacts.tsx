import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Download } from '../artifacts/ui'
import { listContacts, saveContacts, type AcceptedContact } from './contact-store'

export function SavedContacts({ accepted }: { accepted?: AcceptedContact[] }) {
  const [saved, setSaved] = useState<AcceptedContact[]>([])
  const [replace, setReplace] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  async function refresh() {
    try { const rows = await listContacts(); if (alive.current) setSaved(rows) }
    catch { if (alive.current) setNotice('Browser contact storage is unavailable.') }
  }
  async function save() {
    if (!accepted?.length || lock.current) return
    lock.current = true; setBusy(true)
    try {
      const result = await saveContacts(accepted, replace)
      if (!alive.current) return
      setNotice(`${result.added} added · ${result.updated} replaced · ${result.skipped} kept`)
      await refresh()
    } catch { if (alive.current) setNotice('The import could not be saved. Retry or download the accepted rows.') }
    finally { lock.current = false; if (alive.current) setBusy(false) }
  }
  return <details className="imp-panel imp-source-editor" onToggle={event => { if (event.currentTarget.open) void refresh() }}>
    <summary>Contacts on this device</summary><div className="imp-stack"><span>{saved.length} saved contacts</span>
      {accepted && <div className="imp-row"><label>Existing address <NativeSelect aria-label="Existing address" size="sm" value={replace ? 'replace' : 'keep'} onChange={e => setReplace(e.currentTarget.value === 'replace')}>
        <NativeSelectOption value="keep">Keep stored contact</NativeSelectOption><NativeSelectOption value="replace">Replace stored contact</NativeSelectOption>
      </NativeSelect></label><Button size="sm" onClick={save} disabled={busy}>Save accepted contacts</Button></div>}
      {saved.length > 0 && <Download label="Download saved contacts" name="saved-contacts.json" mime="application/json" text={JSON.stringify(saved, null, 2)} />}
      {notice && <output>{notice}</output>}
    </div>
  </details>
}
