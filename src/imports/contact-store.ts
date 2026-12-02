import type { acceptContacts } from './import-data'

export type AcceptedContact = ReturnType<typeof acceptContacts>[number]
type ContactRecord = AcceptedContact & { emailKey: string }
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('fieldwork-imported-contacts', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('contacts', { keyPath: 'emailKey' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => resolve(open.result)
  })
}
export async function saveContacts(rows: readonly AcceptedContact[], replace: boolean) {
  const db = await database()
  try {
    return await new Promise<{ added: number; updated: number; skipped: number }>((resolve, reject) => {
      const totals = { added: 0, updated: 0, skipped: 0 }
      const tx = db.transaction('contacts', 'readwrite')
      const store = tx.objectStore('contacts')
      for (const row of rows) {
        const emailKey = row.email.trim().toLowerCase()
        const get = store.getKey(emailKey)
        get.onsuccess = () => {
          if (get.result !== undefined && !replace) { totals.skipped++; return }
          if (get.result === undefined) totals.added++; else totals.updated++
          store.put({ ...row, emailKey })
        }
      }
      tx.oncomplete = () => resolve(totals)
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Could not store the contacts.'))
    })
  } finally { db.close() }
}
export async function listContacts(): Promise<AcceptedContact[]> {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const read = db.transaction('contacts').objectStore('contacts').getAll()
      read.onsuccess = () => resolve((read.result as ContactRecord[]).map(({ name, email, team, note }) => ({ name, email, team, note })))
      read.onerror = () => reject(read.error)
    })
  } finally { db.close() }
}
