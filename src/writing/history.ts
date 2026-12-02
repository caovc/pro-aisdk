import { draftLimit } from './text.ts'

export interface Revision { id: number; label: string; author: string; savedAt: string; text: string }
export const opening = 'Our crew will meet at the north trailhead. Bring a map and check the river level before setting out.'
export const reviewed = 'Meet at the north trailhead at 08:30. Bring a paper map and check the river gauge before leaving.'
export const initialRevisions: Revision[] = [
  { id: 2, label: 'Route review', author: 'Jo', savedAt: '2026-12-02T08:30:00.000Z', text: reviewed },
  { id: 1, label: 'First draft', author: 'Lee', savedAt: '2026-12-01T16:45:00.000Z', text: opening },
]
export function validRevisions(value: unknown): value is Revision[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 160 && value.every((row, index) =>
    row && Number.isSafeInteger(row.id) && row.id > 0 && (!index || row.id < value[index - 1].id) &&
    typeof row.savedAt === 'string' && Number.isFinite(Date.parse(row.savedAt)) &&
    typeof row.text === 'string' && row.text.length <= draftLimit && typeof row.author === 'string' &&
    row.author.length > 0 && row.author.length <= 80 && typeof row.label === 'string' && row.label.length > 0 && row.label.length <= 64)
}
export function revise(rows: Revision[], base: number, text: string, label: string) {
  if (rows[0].id !== base) return { rows, conflict: true }
  if (text === rows[0].text) return { rows, conflict: false }
  if (rows.length >= 160) throw new Error('This document has reached its 160-revision limit.')
  if (text.length > draftLimit) throw new Error('The draft exceeds the text limit.')
  const id = base + 1
  return { rows: [{ id, label: label.trim().slice(0, 64) || 'Revision ' + id, text, savedAt: new Date().toISOString(), author: 'You' }, ...rows], conflict: false }
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('fieldwork.writing-history.v1', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('documents')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Close the other revision window and try again.'))
  })
}
export async function revisionTransaction(edit?: { head: Revision } & ({ text: string; label: string } | { copy: Revision[] })) {
  const db = await database()
  return new Promise<ReturnType<typeof revise>>((resolve, reject) => {
    const tx = db.transaction('documents', edit ? 'readwrite' : 'readonly')
    const store = tx.objectStore('documents')
    const request = store.get('route-briefing')
    let result: ReturnType<typeof revise>
    let failure: unknown
    request.onsuccess = () => {
      try {
        const rows = request.result === undefined ? initialRevisions : request.result
        if (!validRevisions(rows)) throw new Error('The saved revision history could not be read.')
        if (!edit) result = { rows, conflict: false }
        else if (rows[0].id !== edit.head.id || rows[0].savedAt !== edit.head.savedAt || rows[0].text !== edit.head.text || rows[0].author !== edit.head.author) {
          result = { rows, conflict: true }
        } else if ('copy' in edit) {
          if (!validRevisions(edit.copy)) throw new Error('Invalid revision archive.')
          result = { rows: edit.copy, conflict: false }
        } else result = revise(rows, edit.head.id, edit.text, edit.label)
        if (edit && !result.conflict && result.rows !== rows) store.put(result.rows, 'route-briefing')
      } catch (error) { failure = error; tx.abort() }
    }
    tx.oncomplete = () => { db.close(); resolve(result) }
    tx.onabort = () => { db.close(); reject(failure || tx.error || new Error('Revision storage is unavailable.')) }
  })
}
