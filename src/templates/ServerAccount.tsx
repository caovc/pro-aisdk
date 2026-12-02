import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { isThreads, type Threads } from './chat-data'

export type AccountSession = { name: string; owner?: string; role?: 'owner' | 'editor' | 'reader'; revision: number; threads: Threads }
export const workspaceService = import.meta.env.VITE_WORKSPACE_ACCOUNTS === '1' ||
  (typeof location !== 'undefined' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname))
const resumeKey = 'fieldwork.team-chat.resume-session'
export function rememberSession(active: boolean) {
  try {
    if (active) localStorage.setItem(resumeKey, '1')
    else localStorage.removeItem(resumeKey)
  } catch { /* The session cookie also works without a local preference. */ }
}
export function mayResume() {
  try { return workspaceService && localStorage.getItem(resumeKey) === '1' } catch { return false }
}
export async function workspaceRequest(route: string, method = 'GET', body?: unknown) {
  const response = await fetch('/api/workspaces/' + route, {
    method, credentials: 'same-origin', cache: 'no-store',
    headers: { 'X-Commonroom-Client': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let data
  try { data = await response.json() } catch { throw new Error('Start the Commonroom workspace service to use server accounts.') }
  if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'The workspace request failed.')
  return data
}
export function readSession(data: unknown): AccountSession {
  const row = data as Partial<AccountSession> | null
  if (!row || typeof row.name !== 'string' || !Number.isSafeInteger(row.revision) || !isThreads(row.threads))
    throw new Error('Sign in to open your saved workspace.')
  return row as AccountSession
}
export function ServerAccount({ onEnter, back }: { onEnter: (value: AccountSession) => void; back: () => void }) {
  const [register, setRegister] = useState(false)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [invite, setInvite] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function enter() {
    setBusy(true)
    setNotice('')
    try {
      const session = readSession(await workspaceRequest(register ? 'register' : 'login', 'POST', { name, password, ...(register && { invite }) }))
      rememberSession(true)
      onEnter(session)
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not connect.') }
    finally { setBusy(false) }
  }
  return <section className="lab-account lab-server-account" aria-label="Server account">
    <Card className="lab-account-card">
      <h3>Commonroom account</h3>
      <div className="lab-view-toggle" aria-label="Account access">
        {[false,true].map(mode => <Button variant="outline" key={String(mode)} disabled={busy} aria-pressed={register === mode}
          onClick={() => { setRegister(mode); setNotice(''); setPassword('') }}>{mode ? 'Create account' : 'Sign in'}</Button>)}
      </div>
      <form onSubmit={event => { event.preventDefault(); void enter() }}>
        <label>Account name<Input required minLength={3} maxLength={40} pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{2,39}" autoComplete="username"
          value={name} onChange={event => setName(event.target.value)} /></label>
        <label>Password<Input required type="password" minLength={12} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'}
          value={password} onChange={event => setPassword(event.target.value)} /></label>
        {register && <label>Invitation code<Input required autoComplete="off" value={invite} onChange={event => setInvite(event.target.value)} /></label>}
        <Button type="submit" className="lab-primary" disabled={busy}>{busy ? 'Connecting…' : register ? 'Register workspace' : 'Open workspace'}</Button>
      </form>
      {notice && <p role="status">{notice}</p>}
      <Button variant="outline" disabled={busy} onClick={back}>Browser profiles</Button>
    </Card>
  </section>
}
