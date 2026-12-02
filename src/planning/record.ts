import { useCallback, useEffect, useRef, useState } from 'react'

let connection: Promise<IDBDatabase> | undefined
function openRecords() {
  if (!connection) connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('fieldwork.planning.v1', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('records')
    request.onerror = () => { connection = undefined; reject(request.error) }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); connection = undefined }
      resolve(db)
    }
  })
  return connection
}

async function record<S>(key: string, seed: S, change?: (current: S) => S): Promise<S> {
  const db = await openRecords()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite')
    const store = tx.objectStore('records')
    const request = store.get(key)
    let next: S
    request.onsuccess = () => {
      const current: S = request.result ?? seed
      next = change ? change(current) : current
      if (request.result === undefined || next !== current) store.put(next, key)
    }
    tx.oncomplete = () => resolve(next)
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}

type Pending<S> = {id:string; before:S; after:S}
function pending<S>(key:string):Pending<S>[] {
  try {
    const entries=JSON.parse(sessionStorage.getItem(key)||'[]')
    return Array.isArray(entries)?entries.filter(row=>row && typeof row.id==='string' && 'before' in row && 'after' in row):[]
  } catch {return []}
}
function writePending<S>(key:string,changes:Pending<S>[]) {
  try {
    if(changes.length)sessionStorage.setItem(key,JSON.stringify(changes))
    else sessionStorage.removeItem(key)
  }catch { /* IndexedDB still persists the transaction. */ }
}

/** Each update is replayed against the committed record, including updates from other tabs. */
export function usePlanningRecord<S>(key: string, initial: S) {
  const seed = useRef(initial)
  const recoveryKey='fieldwork.pending.'+key
  const [state, setState] = useState(seed.current)
  const [loadedKey,setLoadedKey]=useState<string|null>(null)
  const stateRef = useRef(seed.current)
  const version = useRef(0)
  const bus = useRef<BroadcastChannel | null>(null)
  const show = useCallback((next: S) => { stateRef.current = next; setState(next) }, [])
  useEffect(() => {
    let mounted = true
    const ready=()=>{if(mounted)setLoadedKey(key)}
    const load = () => {
      const at = version.current
      void record(key, seed.current).then(next => {
        if (mounted && version.current === at) show(next)
      }).catch(() => {}).finally(ready)
    }
    const interrupted=pending<S>(recoveryKey)
    if(interrupted.length){
      const at=version.current
      // When a reload interrupts a transaction, replay only if its original
      // snapshot still matches. A newer edit from another tab takes priority.
      void record(key,seed.current,current=>interrupted.reduce((state,mutation)=>
        JSON.stringify(state)===JSON.stringify(mutation.before)?mutation.after:state,current)).then(next=>{
          writePending(recoveryKey,pending<S>(recoveryKey).filter(m=>!interrupted.some(saved=>saved.id===m.id)))
          if(mounted && at===version.current)show(next)
        }).catch(()=>{}).finally(ready)
    } else load()
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('fieldwork.planning.' + key)
    if (channel) channel.onmessage = load
    bus.current = channel
    window.addEventListener('focus', load)
    return () => { mounted = false; channel?.close(); bus.current = null; window.removeEventListener('focus', load) }
  }, [key, recoveryKey, show])
  const update = useCallback((change: (current: S) => S) => {
    const at = ++version.current
    const before=stateRef.current
    const after=change(before)
    const mutation={id:crypto.randomUUID(),before,after}
    if(before!==after)writePending(recoveryKey,[...pending<S>(recoveryKey),mutation])
    show(after)
    void record(key, seed.current, change).then(next => {
      if(before!==after)writePending(recoveryKey,pending<S>(recoveryKey).filter(row=>row.id!==mutation.id))
      if (at === version.current) show(next)
      bus.current?.postMessage('changed')
    }).catch(() => { /* The current tab remains usable with its in-memory state. */ })
  }, [key, recoveryKey, show])
  return [state, update, loadedKey===key] as const
}
