import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

interface RemoteCommit { sha: string; message: string; author: string; date: string }
interface HistoryPage { repo: string; branch: string; page: number; items: RemoteCommit[]; next: boolean }
const storage = 'fieldwork:public-commit-page:v1'
const verifiedRepo = (value: string) => /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(value) && !value.endsWith('/..') && !value.endsWith('/.')
function restore(): HistoryPage | undefined {
  try {
    const data = JSON.parse(sessionStorage.getItem(storage) ?? 'null')
    if (data && typeof data.repo === 'string' && verifiedRepo(data.repo) && typeof data.branch === 'string' && Number.isInteger(data.page) &&
      data.page > 0 && typeof data.next === 'boolean' && Array.isArray(data.items) && data.items.length <= 12 &&
      data.items.every((row: RemoteCommit) => row && /^[a-f0-9]{40}$/i.test(row.sha) && typeof row.message === 'string' && typeof row.author === 'string' && typeof row.date === 'string')) return data
  } catch { /* Session data is optional. */ }
}

export function GitSource() {
  const [history, setHistory] = useState(restore)
  const [repo, setRepo] = useState(history?.repo ?? 'caovc/pro-aisdk')
  const [branch, setBranch] = useState(history?.branch ?? 'main')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | undefined>(undefined)
  const id = useId()
  useEffect(() => () => request.current?.abort(), [])
  async function load(name: string, ref: string, page: number) {
    if (!verifiedRepo(name)) { setNotice('Enter a public GitHub repository as owner/name.'); return }
    request.current?.abort()
    const ctrl = new AbortController(); request.current = ctrl
    setNotice('Loading commits from GitHub…'); setBusy(true)
    const timer = setTimeout(() => ctrl.abort(), 15000)
    try {
      const query = new URLSearchParams({ per_page: '12', page: String(page) })
      if (ref) query.set('sha', ref)
      const res = await fetch(`https://api.github.com/repos/${name}/commits?${query}`, { signal: ctrl.signal, credentials: 'omit', headers: { Accept: 'application/vnd.github+json' } })
      if (!res.ok) throw new Error(res.status === 403 || res.status === 429 ? 'GitHub rate limit reached. Try again later.' : 'Repository or branch unavailable.')
      const rows: unknown = await res.json()
      if (!Array.isArray(rows)) throw new Error('GitHub returned an unreadable history.')
      const items = rows.slice(0, 12).map(row => {
        if (!/^[a-f0-9]{40}$/i.test(row?.sha) || typeof row?.commit?.message !== 'string') throw new Error('GitHub returned an invalid commit.')
        return { sha: row.sha, message: row.commit.message.slice(0, 4000), author: String(row.commit.author?.name ?? 'Unknown'), date: String(row.commit.author?.date ?? '') }
      })
      const data = { repo: name, branch: ref, page, items, next: /rel="next"/.test(res.headers.get('Link') ?? '') }
      if (request.current !== ctrl) return
      setHistory(data); setNotice(items.length ? '' : 'No commits found.')
      try { sessionStorage.setItem(storage, JSON.stringify(data)) } catch { /* The fetched list is still usable. */ }
    } catch (error) {
      if (request.current === ctrl) setNotice(ctrl.signal.aborted ? 'GitHub history request timed out.' : error instanceof TypeError ? 'GitHub is unreachable.' : error instanceof Error ? error.message : 'Could not read commits.')
    } finally { clearTimeout(timer); if (request.current === ctrl) setBusy(false) }
  }

  return <details className="fwd-entity-index"><summary>Public Git history</summary>
    <form className="fwd-form" onSubmit={event => { event.preventDefault(); void load(repo.trim(), branch.trim(), 1) }}>
      <label htmlFor={id + '-repo'}>GitHub repository</label><Input id={id + '-repo'} value={repo} maxLength={150} required onChange={event => setRepo(event.currentTarget.value)} />
      <label htmlFor={id + '-branch'}>Branch or revision</label><Input id={id + '-branch'} value={branch} maxLength={200} onChange={event => setBranch(event.currentTarget.value)} />
      <Button size="sm" type="submit" disabled={busy}>Load commit history</Button>
    </form>
    {history && <><h4>{history.repo} · {history.branch || 'Default branch'}</h4>
      <ol className="fwd-commit-list" aria-label="GitHub commit timeline">{history.items.map(item => <li key={item.sha}><details>
        <summary><strong>{item.message.split('\n')[0]}</strong><code>{item.sha.slice(0, 8)}</code> <time dateTime={item.date}>{item.date.slice(0, 10)}</time></summary>
        <p>{item.author}</p>{item.message.includes('\n') && <p className="fwd-commit-message">{item.message.slice(item.message.indexOf('\n')).trim()}</p>}
        <a href={`https://github.com/${history.repo}/commit/${item.sha}`} target="_blank" rel="noreferrer">View commit on GitHub</a>
      </details></li>)}</ol>
      <div className="fwi-controls"><Button variant="outline" size="sm" disabled={busy || history.page === 1} onClick={() => load(history.repo, history.branch, history.page - 1)}>Previous commits</Button>
      <span>Page {history.page}</span><Button variant="outline" size="sm" disabled={busy || !history.next} onClick={() => load(history.repo, history.branch, history.page + 1)}>Next commits</Button></div>
    </>}
    <span role="status">{notice}</span>
  </details>
}
