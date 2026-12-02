export const teams = ['Print studio', 'Reading room'] as const
export type ChatArtifact = { kind: 'brief' | 'json'; filename: string; body: string }
export type Turn = { question: string; answer: string; artifact?: ChatArtifact }
export type Thread = { id: string; name: string; turns: Turn[] }
export type Threads = Record<string, Thread[]>
export const archiveLimit = 1024 * 1024
export const storageKey = 'fieldwork.team-chat.v1'

export function emptyThreads(): Threads {
  return Object.fromEntries(teams.map(team => [team, [{ id: 'welcome', name: 'Studio notes', turns: [] }]]))
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const string = (value: unknown): value is string => typeof value === 'string'
const artifact = (value: unknown) => record(value) && ['brief','json'].includes(String(value.kind)) &&
  string(value.filename) && !!value.filename.trim() && !/[\\/]/.test(value.filename) && string(value.body)
export function isThreads(value: unknown): value is Threads {
  if (!record(value) || Object.keys(value).length !== teams.length) return false
  return teams.every(team => {
    const list = value[team]
    if (!Array.isArray(list) || !list.length) return false
    const ids = new Set<string>()
    return list.every(thread => {
      if (!record(thread) || !string(thread.id) || !thread.id || ids.has(thread.id) || !string(thread.name) || !thread.name) return false
      ids.add(thread.id)
      return Array.isArray(thread.turns) && thread.turns.every(turn =>
        record(turn) && string(turn.question) && string(turn.answer) &&
        (turn.artifact === undefined || artifact(turn.artifact)))
    })
  })
}
export function loadThreads(key: string): Threads {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (isThreads(data)) return data
  } catch { /* Storage may be unavailable in a private session. */ }
  return emptyThreads()
}
export function encodeArchive(name: string, threads: Threads) {
  return JSON.stringify({ format: 'commonroom-workspace', version: 1, name, threads }, null, 2)
}
export function decodeArchive(text: string): { name: string; threads: Threads } {
  const data: unknown = JSON.parse(text)
  if (!record(data) || data.format !== 'commonroom-workspace' || data.version !== 1 ||
    !string(data.name) || !data.name.trim() || !isThreads(data.threads)) throw new Error('Invalid Commonroom backup.')
  return { name: data.name.slice(0,45), threads: data.threads }
}
