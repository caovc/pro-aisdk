import { GitSource } from './GitSource'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import { Choice, Controls, Display, Status, copyText } from './common'

const commands = [
  { command: 'npm run check', duration: '1.2 s', code: 0, output: 'Checking fieldwork forms…\nAll schema types are valid.\n0 type errors.' },
  { command: 'npm test', duration: '2.1 s', code: 0, output: 'Running equipment tests…\n✓ validates arrival time\n✓ rounds subtotal\n✓ retains the original source\n3 checks passed.' },
  { command: 'npm run build', duration: '1.8 s', code: 1, output: 'Build failed.\nsrc/equipment.ts:4\nType error: the route value must include a zone.' },
]

function TerminalRow({ run, initiallyOpen }: { run: typeof commands[number]; initiallyOpen: boolean }) {
  const [waiting, setWaiting] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => { setWaiting(false); setNotice(`Fixture finished with exit ${run.code}.`) }, 670)
    return () => clearTimeout(timer)
  }, [waiting, run.code])
  return <article className="fwd-card fwd-terminal-row">
    <details open={initiallyOpen}><summary><code>{run.command}</code> <span data-failed={run.code > 0}>{waiting ? 'Waiting' : `Exit ${run.code} · ${run.duration}`}</span></summary>
      <pre className="fwd-code">{waiting ? 'Replaying local command output…' : run.output}</pre></details>
    <Controls label={`${run.command} actions`}><Button variant="outline" size="sm" type="button" disabled={waiting} onClick={async () => setNotice(await copyText(run.output))}>Copy output</Button>
      <Button variant="outline" size="sm" type="button" disabled={waiting} onClick={() => { setWaiting(true); setNotice('') }}>Replay command</Button></Controls>
    <Status>{notice}</Status>
  </article>
}

export function TerminalResult() {
  return <Display title="Build command results" className="fwd-terminal">
    {commands.map((run, index) => <TerminalRow key={run.command} run={run} initiallyOpen={index !== 1} />)}
    <p className="fwd-small">Replays show the recorded output for this fixture.</p>
  </Display>
}

const commits = [
  { id: 'a42b911', branch: 'main', label: 'Review trailer equipment types', file: 'equipment.ts', time: '4 min ago', category: 'Fix', note: 'Validate radios and chargers before saving the equipment list.' },
  { id: 'bef2314', branch: 'main', label: 'Merge route planner', file: 'route-planner', time: '26 min ago', category: 'Merge', note: 'Merged the route-planner branch after field checks.' },
  { id: '44c80da', branch: 'route-planner', label: 'Add boathouse handoff stop', file: 'routes.ts', time: '31 min ago', category: 'Feature', note: 'Include a type-safe handoff item at the boathouse.' },
  { id: '6e34ce2', branch: 'route-planner', label: 'Update range for route zoom', file: 'map.tsx', time: '48 min ago', category: 'Fix', note: 'Clamp sample map zoom to supported scales.' },
  { id: '64cbd84', branch: 'main', label: 'Draft volunteer check-in forms', file: 'check-in.ts', time: '1 hr ago', category: 'Feature', note: 'Add a short checklist for local check-ins.' },
]

export function CommitHistory() {
  const [branch, setBranch] = useState('main')
  const [items, setItems] = useState(commits)
  const [showMerged, setShowMerged] = useState(true)
  const [notice, setNotice] = useState('')
  const visible = items.filter(commit => commit.branch === branch || (branch === 'main' && showMerged))
  return <Display title="Inspect commit history" className="fwd-commits">
    <Controls label="Commit history options"><Choice label="Branch" value={branch} options={['main', 'route-planner']} onChange={setBranch} />
      {branch === 'main' && <Button variant="outline" size="sm" type="button" aria-pressed={showMerged} onClick={() => setShowMerged(!showMerged)}>Include merged branch</Button>}
      <span className="fwd-small">{visible.length} commits</span></Controls>
    <ol className="fwd-commit-list" aria-label="Commit timeline">{visible.map(commit => <li key={commit.id} data-branch={commit.branch}>
      <details><summary><strong>{commit.label}</strong><code>{commit.file}</code><small>{commit.category} · {commit.time}</small></summary>
        <p>{commit.note}</p><code>{commit.id} · {commit.branch}</code></details></li>)}</ol>
    <Controls label="Simulate commits"><Button variant="outline" size="sm" type="button" onClick={() => {
      const id = (0xd000000 + items.length).toString(16)
      setItems(current => [{ id, branch, label: 'Add local snapshot ' + id.slice(-2), file: 'crew-note.md', time: 'Just now', category: 'Update', note: 'A new sample commit was added to the selected branch.' }, ...current])
      setNotice(`Added sample commit to ${branch}.`)
    }}>Simulate commit</Button></Controls><GitSource /><Status>{notice}</Status>
  </Display>
}
