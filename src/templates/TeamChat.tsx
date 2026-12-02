import { useState } from 'react'
import { Template, downloadText } from './common'
import { ConversationArtifact, createChatArtifact, type ChatArtifact } from './ConversationArtifact'

const teams = ['Print studio', 'Reading room'] as const
type Turn = { question: string; answer: string; artifact?: ChatArtifact }
type Thread = { id: string; name: string; turns: Turn[] }
type Threads = Record<string, Thread[]>
const storageKey = 'fieldwork.team-chat.v1'
function load(key: string): Threads {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      data &&
      typeof data === 'object' &&
      teams.every((team) => {
        const list = (data as Threads)[team]
        return (
          Array.isArray(list) &&
          list.length > 0 &&
          list.every(
            (t) =>
              t &&
              typeof t.id === 'string' &&
              typeof t.name === 'string' &&
              Array.isArray(t.turns) &&
              t.turns.every((v) => v && typeof v.question === 'string' && typeof v.answer === 'string'),
          )
        )
      })
    )
      return data as Threads
  } catch {
    /* Browser storage may be unavailable in a private session. */
  }
  return Object.fromEntries(
    teams.map((team) => [team, [{ id: 'welcome', name: 'Studio notes', turns: [] }]]),
  )
}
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
  return (
    <Template title="Commonroom" label="Team chat">
      <div hidden={account}>
        <ChatRoom
          key={profile.id}
          profile={profile}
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
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m)
                    setHint('')
                  }}
                >
                  {m}
                </button>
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
                  <input
                    maxLength={45}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Studio visitor"
                  />
                </label>
              )}
              <button className="lab-primary" disabled={mode === 'New profile' && !draftName.trim()}>
                Enter workspace
              </button>
            </form>
            {hint && <p role="status">{hint}</p>}
            <button onClick={() => setAccount(false)}>Back to chat</button>
          </div>
        </section>
      )}
    </Template>
  )
}
function ChatRoom({ profile, onAccount }: { profile: Profile; onAccount: () => void }) {
  const key = profile.id === 'guest' ? storageKey : storageKey + '.' + profile.id
  const [groups, setGroups] = useState(() => load(key))
  const [team, setTeam] = useState<string>(teams[0])
  const [selected, select] = useState('welcome')
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')
  const [inspection, setInspection] = useState<{ team: string; thread: string; turn: number } | null>(null)
  const threads = groups[team]
  const active = threads.find((t) => t.id === selected) ?? threads[0]
  const artifactIndex = inspection?.team === team && inspection.thread === active.id ? inspection.turn : -1
  const artifact = active.turns[artifactIndex]?.artifact
  function openArtifact(i: number) {
    const turn = active.turns[i]
    if (!turn.artifact) {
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
    if (!artifact) return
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
    try {
      localStorage.setItem(key, JSON.stringify(updated))
      setNotice('Saved in this browser')
    } catch {
      setNotice('Storage unavailable. This chat is available in this tab.')
    }
  }
  function send() {
    const question = draft.trim()
    if (!question) return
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
        <button className="lab-profile" aria-label="Switch profile" onClick={onAccount}>
          <span className="lab-avatar">{profile.name.slice(0, 1).toUpperCase()}</span>
          <span>
            {profile.name}
            <small>Local account</small>
          </span>
        </button>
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
          <button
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
          </button>
        ))}
        <button
          onClick={() => {
            const id = crypto.randomUUID()
            persist([...threads, { id, name: 'New conversation', turns: [] }])
            setInspection(null)
            select(id)
            setDraft('')
          }}
        >
          New conversation
        </button>
      </aside>
      <div className="lab-pane lab-chat-main">
        <h3>{active.name}</h3>
        <div className="lab-dialogue" role="log" aria-label="Conversation">
          {active.turns.map((v, i) => (
            <div key={i}>
              <p className="lab-question">{v.question}</p>
              <small>{team} assistant</small>
              <p className="lab-answer">{v.answer}</p>
              <button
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
              </button>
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
            <textarea aria-label="Message" value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <button className="lab-primary" disabled={!draft.trim()}>
            Send message
          </button>
        </form>
        {active.turns.length > 0 && (
          <div className="lab-actions">
            <button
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
            </button>
          </div>
        )}
        <small role="status">{notice}</small>
      </div>
      {artifact && (
        <ConversationArtifact
          key={active.id + '-' + artifactIndex}
          artifact={artifact}
          onChange={updateArtifact}
          close={() => setInspection(null)}
        />
      )}
    </div>
  )
}
