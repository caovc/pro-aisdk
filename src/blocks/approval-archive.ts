import type { ApprovalRecord } from './approval-model'

export interface SavedDecision extends ApprovalRecord { key: string; decidedAt: number }
interface LocalDocument { key: string; title: string; archived: boolean }
export interface ArchiveContents { decisions: SavedDecision[]; documents: LocalDocument[] }

const example: LocalDocument = {key: 'north-dock', title: 'North Dock sample draft', archived: false}
function openArchive(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('fieldwork-review-desk', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('decisions', {keyPath: 'key'})
      request.result.createObjectStore('documents', {keyPath: 'key'}).add(example)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function reviewArchive(pending: SavedDecision[] = []): Promise<ArchiveContents> {
  const db = await openArchive()
  try {
    return await new Promise<ArchiveContents>((resolve, reject) => {
      const tx = db.transaction(['decisions', 'documents'], pending.length ? 'readwrite' : 'readonly')
      const decisions = tx.objectStore('decisions')
      const documents = tx.objectStore('documents')
      const result: ArchiveContents = {decisions: [], documents: []}
      tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Review archive unavailable'))
      tx.oncomplete = () => resolve(result)
      function readAll() {
        decisions.getAll().onsuccess = event => { result.decisions = (event.target as IDBRequest<SavedDecision[]>).result.sort((a,b) => b.decidedAt - a.decidedAt) }
        documents.getAll().onsuccess = event => { result.documents = (event.target as IDBRequest<LocalDocument[]>).result }
      }
      if (!pending.length) { readAll(); return }
      let remaining = pending.length
      for (const decision of pending) {
        const existing = decisions.getKey(decision.key)
        existing.onsuccess = () => {
          if (existing.result === undefined) {
            decisions.add(decision)
            if (decision.outcome === 'approved') {
              if (decision.scenario === 'high-impact') documents.put({...example, archived: true})
              else documents.add({key: decision.key, title: decision.subject, archived: false} satisfies LocalDocument)
            }
          }
          if (--remaining === 0) readAll()
        }
      }
    })
  } finally { db.close() }
}
