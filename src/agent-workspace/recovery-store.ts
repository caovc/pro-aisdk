export type RecoveryMode = 'Can resume' | 'Expired'
type Summary = { title: string; body: string }
type Receipt = { id: string; channel: string; summary: Summary; deliveredAt: string }
export type Recovery = {
  id: string; mode: RecoveryMode; channel: string; summary: Summary
  state: 'stopped' | 'complete'; receipt: Receipt | null; preparedAt: string
}
const notes = ['Booklets packed for the afternoon van.', 'Two proof sets await collection.']
function prepare(): Summary {
  return { title: 'Weekly dispatch summary', body: notes.map((text, i) => (i + 1) + '. ' + text).join('\n') }
}
function checkpoint(mode: RecoveryMode): Recovery {
  return { id: crypto.randomUUID(), mode, channel: 'press-updates', summary: prepare(), state: 'stopped', receipt: null, preparedAt: new Date().toISOString() }
}
let database: Promise<IDBDatabase> | undefined
function connect() {
  if (database) return database
  database = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('fieldwork.dispatch.recovery', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('checkpoint')
      request.result.createObjectStore('outbox', {keyPath:'id'})
    }
    request.onerror = () => { database = undefined; reject(request.error) }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); database = undefined }
      resolve(db)
    }
  })
  return database
}
type Change = { type:'load' } | { type:'mode'; mode:RecoveryMode; id:string } |
  { type:'edit'|'deliver'; channel:string; id:string }
export async function changeRecovery(action: Change): Promise<Recovery> {
  const db = await connect()
  return new Promise((resolve,reject) => {
    const transaction = db.transaction(['checkpoint','outbox'],'readwrite')
    const checkpointStore = transaction.objectStore('checkpoint')
    const read = checkpointStore.get('current')
    let current: Recovery
    read.onsuccess = () => {
      current = read.result ?? checkpoint('Can resume')
      if (action.type !== 'load' && current.id === action.id) {
        if (action.type === 'mode') current = checkpoint(action.mode)
        else if (current.state !== 'complete' && action.channel.trim()) {
          current = {...current,channel:action.channel.trim()}
          if (action.type === 'deliver') {
            if (current.mode === 'Expired') current = { ...current, preparedAt: new Date().toISOString(), summary:prepare() }
            const receipt: Receipt = {id:current.id,channel:current.channel,summary:current.summary,deliveredAt:new Date().toISOString()}
            transaction.objectStore('outbox').add(receipt)
            current = { ...current, receipt, state:'complete' }
          }
        }
      }
      if (!read.result || current !== read.result) checkpointStore.put(current,'current')
    }
    transaction.oncomplete = () => resolve(current)
    transaction.onabort = () => reject(transaction.error || new Error('Checkpoint could not be saved.'))
    transaction.onerror = () => reject(transaction.error || new Error('Dispatch storage failed.'))
  })
}
