import { useRef, useState } from 'react'
import { ServerAccount, rememberSession, workspaceRequest, workspaceService } from '../templates/ServerAccount'
import { downloadText } from '../templates/common'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

type Snapshot<T> = {name:string; revision:number; data:T | null}
interface Props<T> {
  kind: 'branch' | 'retrieval' | 'knowledge' | 'writing-history' | 'writing-preferences' | 'source-index'
  label?: string
  endpoint?: string
  value: T
  load: (data:T) => void | Promise<void>
  valid: (data:unknown) => data is T
}

export function AccountNotebook<T>({kind,value,load,valid,label,endpoint}: Props<T>) {
  const [remote,setRemote] = useState<Snapshot<T> | null>(null)
  const [login,setLogin] = useState(false)
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [backup,setBackup] = useState<T | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const current = useRef({value, load})
  current.current = {value, load}
  const path = endpoint ?? 'notebooks/' + kind

  async function perform(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try { await action() }
    catch (error) { setNotice(error instanceof Error ? error.message : 'The notebook request failed.') }
    finally { setBusy(false) }
  }

  async function inspect() {
    const snapshot = await workspaceRequest(path)
    if (!snapshot || typeof snapshot.name !== 'string' || !Number.isSafeInteger(snapshot.revision)
      || snapshot.revision < 0 || (snapshot.data !== null && !valid(snapshot.data))) throw new Error('The saved notebook could not be read.')
    setRemote(snapshot)
    setLogin(false)
    return snapshot as Snapshot<T>
  }
  async function connect() {
    if (!(await workspaceRequest('session'))) { setLogin(true); return }
    await inspect()
  }
  async function restore(data:T) {
    const previous = current.current.value
    await current.current.load(data)
    setBackup(previous)
  }
  async function openCopy() {
    const snapshot = await inspect()
    if (!snapshot.data) { setNotice('This account has no saved copy yet.'); return }
    await restore(snapshot.data)
    setNotice('Loaded account revision ' + snapshot.revision + '.')
  }
  async function save() {
    if (!remote) return
    const result = await workspaceRequest(path,'PUT',{name:remote.name,revision:remote.revision,data:value})
    setRemote({name:result.name,revision:result.revision,data:value})
    setNotice('Saved account revision ' + result.revision + '.')
  }
  async function importFile(record:File) {
    if (record.size > 1024*1024) throw new Error('Choose a notebook under 1 MiB.')
    let payload
    try { payload = JSON.parse(await record.text()) } catch { throw new Error('Choose a valid notebook JSON file.') }
    if (payload?.format !== 'fieldwork-notebook/1' || payload.kind !== kind || !valid(payload.data)) throw new Error('This file does not contain a valid ' + kind + ' notebook.')
    await restore(payload.data)
    setNotice('Loaded file into this tab.')
  }
  return <details className="fwb-evidence fwb-account-copy">
    <summary>{label ?? 'Save or transfer notebook'}</summary>
    <div className="fwb-actions">
      <Button type="button" variant="outline" onClick={() => downloadText(kind+'-notebook.json',JSON.stringify({format:'fieldwork-notebook/1',kind,data:value},null,2),'application/json')}>Download this tab</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => file.current?.click()}>Open notebook file</Button>
      <Input hidden disabled={busy} ref={file} type="file" aria-label="Notebook JSON" accept=".json,application/json" onChange={e => {
        const record = e.currentTarget.files?.[0]
        e.currentTarget.value = ''
        if (record) void perform(() => importFile(record))
      }}/>
      {backup !== null && <Button type="button" variant="outline" onClick={() => void perform(async () => { await load(backup); setBackup(null); setNotice('Previous tab copy restored.') })}>Undo load</Button>}
    </div>
    {workspaceService ? <div className="fwb-actions">
      {!remote && !login && <Button type="button" disabled={busy} onClick={() => void perform(connect)}>Connect account</Button>}
      {remote && <>
        <span>{remote.name} · revision {remote.revision}</span>
        <Button type="button" disabled={busy} onClick={() => void perform(save)}>Save this tab to account</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => void perform(openCopy)}>Load account copy</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => void perform(async () => {
          await workspaceRequest('logout','POST')
          rememberSession(false)
          setRemote(null)
        })}>Sign out</Button>
      </>}
      {login && <ServerAccount onEnter={() => { void perform(async () => { await inspect() }) }} back={() => setLogin(false)}/>}
    </div> : <p className="fwb-meta">Account copies are available with the Commonroom service. JSON files can be transferred between devices.</p>}
    {notice && <p role="status">{notice}</p>}
  </details>
}
