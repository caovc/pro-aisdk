import { LibraryMembers } from './LibraryMembers'
import { GatewayDraft } from './GatewayDraft'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import { Template, downloadText } from './common'
import { ConversationArtifact, createChatArtifact } from './ConversationArtifact'

import { archiveLimit, decodeArchive, encodeArchive, isThreads, loadThreads, storageKey, teams, type Thread, type Threads } from './chat-data'
import { mayResume, readSession, rememberSession, ServerAccount, workspaceRequest, workspaceService, type AccountSession } from './ServerAccount'

type Profile = { id: string; name: string }
type Directory = { profiles: Profile[]; current: string }
const directoryKey = 'fieldwork.team-chat.profiles.v1'
const initialDirectory: Directory = { profiles: [{ id: 'guest', name: 'Studio guest' }], current: 'guest' }
function loadDirectory(): Directory {
  try {
    const d = JSON.parse(localStorage.getItem(directoryKey) ?? 'null')
    if (
      Array.isArray(d?.profiles) &&
      d.profiles.length &&
      d.profiles.every((p: Profile) => p && typeof p.id === 'string' && typeof p.name === 'string') &&
      d.profiles.some((p: Profile) => p.id === d.current)
    )
      return d
  } catch {
    /* Private tabs can still use the in-memory profile. */
  }
  return initialDirectory
}
export function TeamChat() {
  const [directory, setDirectory] = useState(loadDirectory),
    [account, setAccount] = useState(false),
    [mode, setMode] = useState('Choose profile'),
    [draftName, setDraftName] = useState(''),
    [selected, setSelected] = useState(directory.current)
  const [hint, setHint] = useState('')
  const currentThreads = useRef<Threads | null>(null)
  const [serverForm, setServerForm] = useState(false)
  const [session, setSession] = useState<AccountSession | null>(null)
  const [resuming, setResuming] = useState(mayResume)
  useEffect(() => {
    if (!resuming) return
    let active = true
    void workspaceRequest('session').then(async data => {
      if (!active) return
      if (!data) { rememberSession(false); return }
      const home = readSession(data)
      let next = home
      try {
        const owner = sessionStorage.getItem('fieldwork.commonroom.library.' + home.name)
        if (owner && owner !== home.name) next = readSession(await workspaceRequest('library/' + encodeURIComponent(owner)))
      } catch { /* Reopen the private library if shared access changed. */ }
      if (active) setSession(next)
    }).catch(() => { if (active) setHint('Could not reconnect. Your server workspace can be reopened from Server account.') })
      .finally(() => { if (active) setResuming(false) })
    return () => { active = false }
  }, [resuming])
  const profile = directory.profiles.find((p) => p.id === directory.current)!
  function enter() {
    const name = draftName.trim()
    if (
      mode === 'New profile' &&
      (!name || directory.profiles.some((p) => p.name.toLowerCase() === name.toLowerCase()))
    ) {
      setHint('Choose a different display name.')
      return
    }
    const next: Directory =
      mode === 'Choose profile'
        ? { ...directory, current: selected }
        : (() => {
            const nextProfile = { id: crypto.randomUUID(), name }
            return { profiles: [...directory.profiles, nextProfile], current: nextProfile.id }
          })()
    currentThreads.current = null
    setDirectory(next)
    setSelected(next.current)
    setDraftName('')
    setAccount(false)
    setHint('')
    try {
      localStorage.setItem(directoryKey, JSON.stringify(next))
    } catch {
      /* Profile remains available in memory. */
    }
  }
  async function restoreBackup(file: File) {
    try {
      if (file.size > archiveLimit) throw new Error('Choose a Commonroom backup of up to 1 MiB.')
      const backup = decodeArchive(await file.text())
      const restored = { id: crypto.randomUUID(), name: backup.name + ' (restored)' }
      const next = { profiles: [...directory.profiles, restored], current: restored.id }
      localStorage.setItem(storageKey + '.' + restored.id, JSON.stringify(backup.threads))
      localStorage.setItem(directoryKey, JSON.stringify(next))
      currentThreads.current = null
      setDirectory(next)
      setSelected(restored.id)
      setAccount(false)
      setHint('')
    } catch (error) { setHint(error instanceof SyntaxError ? 'Invalid Commonroom backup.' : error instanceof Error ? error.message : 'Could not open backup.') }
  }
  if (resuming) return <Template title="Commonroom" label="Team chat"><p role="status">Opening saved session…</p></Template>
  function switchLibrary(next: AccountSession) {
    try { sessionStorage.setItem('fieldwork.commonroom.library.' + next.name,next.owner ?? next.name) } catch { /* Switching still works in this tab. */ }
    setSession(next)
  }
  if (session) return <Template title="Commonroom" label="Team chat"><ServerRoom key={session.name + '/' + (session.owner ?? session.name) + '/' + (session.role ?? 'owner')} initial={session} switchTo={switchLibrary} leave={() => { setSession(null); setAccount(false); setServerForm(false) }} /></Template>
  if (serverForm) return <Template title="Commonroom" label="Team chat"><ServerAccount back={() => setServerForm(false)} onEnter={switchLibrary} /></Template>
  return (
    <Template title="Commonroom" label="Team chat">
      <div hidden={account}>
        <ChatRoom
          key={profile.id}
          profile={profile}
          onLocalChange={value => { currentThreads.current = value }}
          onAccount={() => {
            setSelected(profile.id)
            setMode('Choose profile')
            setHint('')
            setAccount(true)
          }}
        />
      </div>
      {account && (
        <section className="lab-account">
          <div className="lab-account-card">
            <span className="lab-avatar" aria-hidden="true">
              {profile.name.slice(0, 1).toUpperCase()}
            </span>
            <small>Commonroom / Browser profiles</small>
            <h3>Your local account</h3>
            <p>
              Choose a demonstration profile. Each profile has its own saved workspace conversations on this
              device.
            </p>
            <div className="lab-actions">
              {['Choose profile', 'New profile'].map((m) => (
                <Button variant="outline"
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m)
                    setHint('')
                  }}
                >
                  {m}
                </Button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                enter()
              }}
            >
              {mode === 'Choose profile' ? (
                <label>
                  Profile
                  <select
                    aria-label="Profile"
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                  >
                    {directory.profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label>
                  Display name
                  <Input
                    maxLength={45}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Studio visitor"
                  />
                </label>
              )}
              <Button type="submit" className="lab-primary" disabled={mode === 'New profile' && !draftName.trim()}>
                Enter workspace
              </Button>
            </form>
            <details className="lab-account-backups"><summary>Transfer a workspace</summary>
              <p>Download conversations and edited artifacts, or open a backup as a new browser profile.</p>
              <Button variant="outline" onClick={() => downloadText('commonroom-workspace.json',
                encodeArchive(profile.name, currentThreads.current ?? loadThreads(profile.id === 'guest' ? storageKey : storageKey + '.' + profile.id)), 'application/json')}>Download workspace</Button>
              <label>Open workspace backup<Input type="file" accept=".json,application/json" onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void restoreBackup(file)
              }} /></label>
            </details>
            {workspaceService && <Button variant="outline" onClick={() => setServerForm(true)}>Server account</Button>}
            {hint && <p role="status">{hint}</p>}
            <Button variant="outline" onClick={() => setAccount(false)}>Back to chat</Button>
          </div>
        </section>
      )}
    </Template>
  )
}
function ChatRoom({ profile, onAccount, initialThreads, onChange, onLocalChange, managed = false, readOnly = false }: {
  profile: Profile; onAccount: () => void; initialThreads?: Threads; onChange?: (groups: Threads) => void; onLocalChange?: (groups: Threads) => void; managed?: boolean; readOnly?: boolean
}) {
  const key = profile.id === 'guest' ? storageKey : storageKey + '.' + profile.id
  const [groups, setGroups] = useState(() => initialThreads ?? loadThreads(key))
  const [team, setTeam] = useState<string>(teams[0])
  const [selected, select] = useState('welcome')
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')
  const [inspection, setInspection] = useState<{ team: string; thread: string; turn: number } | null>(null)
  const threads = groups[team]
  const active = threads.find((t) => t.id === selected) ?? threads[0]
  const artifactIndex = inspection?.team === team && inspection.thread === active.id ? inspection.turn : -1
  const inspected = active.turns[artifactIndex]
  const artifact = inspected?.artifact ?? (readOnly && inspected ? createChatArtifact(inspected.question,team) : undefined)
  function openArtifact(i: number) {
    const turn = active.turns[i]
    if (!readOnly && !turn.artifact) {
      const generated = createChatArtifact(turn.question, team)
      persist(
        threads.map((t) =>
          t.id !== active.id
            ? t
            : { ...t, turns: t.turns.map((v, n) => (n === i ? { ...v, artifact: generated } : v)) },
        ),
      )
    }
    setInspection({ team, thread: active.id, turn: i })
  }
  function updateArtifact(body: string) {
    if (!artifact || readOnly) return
    persist(
      threads.map((t) =>
        t.id !== active.id
          ? t
          : {
              ...t,
              turns: t.turns.map((v, i) =>
                i === artifactIndex ? { ...v, artifact: { ...artifact, body } } : v,
              ),
            },
      ),
    )
  }
  function persist(next: Thread[]) {
    const updated = { ...groups, [team]: next }
    setGroups(updated)
    if (onChange) { onChange(updated); return }
    onLocalChange?.(updated)
    try {
      localStorage.setItem(key, JSON.stringify(updated))
      setNotice('Saved in this browser')
    } catch {
      setNotice('Storage unavailable. This chat is available in this tab.')
    }
  }
  function send() {
    const question = draft.trim()
    if (!question || readOnly) return
    const answer =
      team === teams[0]
        ? 'Studio checklist for “' +
          question +
          '”: confirm press time, prepare test paper, then record the proof in the print log.'
        : 'Reading-room checklist for “' +
          question +
          '”: reserve a table, gather reference titles, then add notes to the reading list.'
    persist(
      threads.map((t) =>
        t.id !== active.id
          ? t
          : {
              ...t,
              name: t.turns.length ? t.name : question.slice(0, 45),
              turns: [...t.turns, { question, answer }],
            },
      ),
    )
    setDraft('')
  }
  return (
    <div className={'lab-split lab-chat-shell ' + (artifact ? 'has-artifact' : '')}>
      <aside className="lab-rail">
        <Button variant="outline" className="lab-profile" aria-label={managed ? 'Workspace account' : 'Switch profile'} onClick={onAccount}>
          <span className="lab-avatar">{profile.name.slice(0, 1).toUpperCase()}</span>
          <span>
            {profile.name}
            <small>{managed ? 'Server account' : 'Local account'}</small>
          </span>
        </Button>
        <label>
          Workspace
          <select
            aria-label="Workspace"
            value={team}
            onChange={(e) => {
              setInspection(null)
              setTeam(e.target.value)
              select('welcome')
              setDraft('')
              setNotice('')
            }}
          >
            {teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {threads.map((t) => (
          <Button variant="outline"
            className="lab-row"
            key={t.id}
            aria-pressed={active.id === t.id}
            onClick={() => {
              setInspection(null)
              select(t.id)
              setDraft('')
            }}
          >
            {t.name}
          </Button>
        ))}
        <Button variant="outline" disabled={readOnly}
          onClick={() => {
            const id = crypto.randomUUID()
            persist([...threads, { id, name: 'New conversation', turns: [] }])
            setInspection(null)
            select(id)
            setDraft('')
          }}
        >
          New conversation
        </Button>
      </aside>
      <div className="lab-pane lab-chat-main">
        <h3>{active.name}</h3>
        <div className="lab-dialogue" role="log" aria-label="Conversation">
          {active.turns.map((v, i) => (
            <div key={i}>
              <p className="lab-question">{v.question}</p>
              <small>{team} assistant</small>
              <p className="lab-answer">{v.answer}</p>
              {!readOnly && <GatewayDraft key={team + '/' + active.id + '/' + i} label="Model reply"
                prompt={'Write a helpful reply for the ' + team + ' workspace. Request: ' + v.question}
                accept={answer => persist(threads.map(t => t.id !== active.id ? t : {
                  ...t, turns:t.turns.map((turn,n) => n === i ? { ...turn, answer } : turn),
                }))} />}
              <Button variant="outline"
                className="lab-attachment"
                onClick={() => openArtifact(i)}
                aria-label={'Open artifact for reply ' + (i + 1)}
              >
                <span className="lab-file-icon" aria-hidden="true">
                  ▤
                </span>
                <span>
                  <strong>
                    {v.artifact?.filename ??
                      (/\b(json|schema|code)\b/i.test(v.question)
                        ? 'studio-task.json'
                        : 'studio-checklist.md')}
                  </strong>
                  <small>{v.artifact ? 'Saved artifact' : 'Open generated draft'}</small>
                </span>
              </Button>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <label>
            Message
            <Textarea disabled={readOnly} aria-label="Message" value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <Button type="submit" className="lab-primary" disabled={readOnly || !draft.trim()}>
            Send message
          </Button>
        </form>
        {active.turns.length > 0 && (
          <div className="lab-actions">
            <Button variant="outline"
              onClick={() =>
                downloadText(
                  'team-transcript.md',
                  '# ' +
                    active.name +
                    '\n\n' +
                    active.turns.map((v) => '## ' + v.question + '\n\n' + v.answer).join('\n\n'),
                )
              }
            >
              Export transcript
            </Button>
          </div>
        )}
        <small role="status">{notice}</small>
      </div>
      {artifact && (
        <ConversationArtifact
          key={active.id + '-' + artifactIndex}
          readOnly={readOnly}
          artifact={artifact}
          onChange={updateArtifact}
          close={() => setInspection(null)}
        />
      )}
    </div>
  )
}

function ServerRoom({ initial, leave, switchTo }: { initial: AccountSession; leave: () => void; switchTo: (next: AccountSession) => void }) {
  const owner = initial.owner ?? initial.name
  const readOnly = initial.role === 'reader'
  const draftKey = 'fieldwork.commonroom.draft.' + initial.name + (owner === initial.name ? '' : '/' + owner)
  const [draft] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(draftKey) || 'null')
      if (!readOnly && stored && isThreads(stored.threads) && Number.isSafeInteger(stored.revision) && stored.revision >= 0)
        return stored as { threads: Threads; revision: number }
    } catch { /* The account still opens without per-tab storage. */ }
    return null
  })
  const [saved, setSaved] = useState(draft ? { ...initial, revision: draft.revision } : initial)
  const [threads, setThreads] = useState(draft?.threads ?? initial.threads)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [generation, setGeneration] = useState(0)
  const dirty = threads !== saved.threads
  useEffect(() => {
    try {
      if (dirty) sessionStorage.setItem(draftKey, JSON.stringify({threads, revision:saved.revision}))
      else sessionStorage.removeItem(draftKey)
    } catch { /* Export and publish stay available if per-tab storage fills up. */ }
  }, [dirty, draftKey, threads, saved.revision])
  async function act(action: 'save' | 'load' | 'logout') {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      if (action === 'save') {
        const result = await workspaceRequest('threads','PUT',{name:saved.name,owner,revision:saved.revision,threads})
        setSaved({ ...saved, revision:result.revision, threads })
        setNotice('Saved on the server.')
      } else if (action === 'load') {
        const next = readSession(await workspaceRequest('library/' + encodeURIComponent(owner)))
        if (next.name !== saved.name) throw new Error('The signed-in account changed. Reopen the workspace.')
        if (next.role !== initial.role && (next.role !== 'owner' || initial.role !== undefined)) { switchTo(next); return }
        setSaved(next)
        setThreads(next.threads)
        setGeneration(value => value + 1)
        setNotice('Loaded the latest server version.')
      } else {
        await workspaceRequest('logout','POST')
        try {
          sessionStorage.removeItem('fieldwork.commonroom.library.' + saved.name)
          for (const key of Object.keys(sessionStorage)) if (key === 'fieldwork.commonroom.draft.' + saved.name ||
            key.startsWith('fieldwork.commonroom.draft.' + saved.name + '/')) sessionStorage.removeItem(key)
        } catch { /* Storage may be unavailable. */ }
        rememberSession(false)
        leave()
      }
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not connect.') }
    finally { setBusy(false) }
  }
  return <>
    <div className="lab-workspace-sync">
      <span><strong>{owner}</strong>{owner !== saved.name && ' · ' + initial.role} · {dirty ? 'Unpublished edits' : 'Saved version ' + saved.revision}</span>
      <Button variant="outline" disabled={readOnly || !dirty || busy} onClick={() => void act('save')}>Publish changes</Button>
      <Button variant="outline" disabled={busy} aria-expanded={open} onClick={() => setOpen(!open)}>Account settings</Button>
    </div>
    {open && <div className="lab-workspace-sync lab-account-tools">
      <Button variant="outline" onClick={() => downloadText('commonroom-workspace.json',encodeArchive(saved.name,threads),'application/json')}>Download workspace</Button>
      <Button variant="outline" disabled={busy} onClick={() => { if (!dirty || confirm('Replace unpublished edits with the server version?')) void act('load') }}>Load server version</Button>
      <Button variant="outline" disabled={busy} onClick={() => { if (!dirty || confirm('Sign out and discard unpublished edits?')) void act('logout') }}>Sign out</Button>
    </div>}
    {open && <LibraryMembers session={saved} switchTo={switchTo} />}
    {notice && <p className="lab-sync-status" role="status">{notice}</p>}
    <div inert={busy}><ChatRoom key={generation} managed readOnly={readOnly} profile={{id:saved.name,name:saved.name}}
      onAccount={() => setOpen(true)} initialThreads={threads} onChange={setThreads} /></div>
  </>
}
