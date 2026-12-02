import { useState } from 'react'
import { downloadText } from './common'

export type ChatArtifact = { kind: 'brief' | 'json'; filename: string; body: string }
export function createChatArtifact(question: string, team: string): ChatArtifact {
  const steps =
    team === 'Print studio'
      ? ['Confirm press time', 'Prepare test paper', 'Record the first proof']
      : ['Reserve a reading table', 'Gather reference titles', 'Update the reading list']
  if (/\b(json|schema|code)\b/i.test(question))
    return {
      kind: 'json',
      filename: 'studio-task.json',
      body: JSON.stringify({ workspace: team, request: question, steps, approved: false }, null, 2),
    }
  return {
    kind: 'brief',
    filename: 'studio-checklist.md',
    body: '# ' + question + '\n\nWorkspace: ' + team + '\n\n' + steps.map((s) => '- [ ] ' + s).join('\n'),
  }
}
export function ConversationArtifact({
  artifact,
  onChange,
  close,
}: {
  artifact: ChatArtifact
  onChange: (body: string) => void
  close: () => void
}) {
  const [editing, setEditing] = useState(false),
    [notice, setNotice] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(artifact.body)
      setNotice('Artifact copied.')
    } catch {
      setEditing(true)
      setNotice('Select the artifact text to copy it.')
    }
  }
  return (
    <aside className="lab-chat-artifact" aria-label="Conversation artifact">
      <header>
        <div>
          <small>Conversation artifact</small>
          <h4>{artifact.filename}</h4>
        </div>
        <button aria-label="Close artifact" onClick={close}>
          ×
        </button>
      </header>
      <div className="lab-view-toggle" aria-label="Artifact view">
        <button aria-pressed={!editing} onClick={() => setEditing(false)}>
          Preview
        </button>
        <button aria-pressed={editing} onClick={() => setEditing(true)}>
          Edit artifact
        </button>
      </div>
      {editing ? (
        <label>
          Artifact content
          <textarea
            aria-label="Artifact content"
            spellCheck={false}
            value={artifact.body}
            onChange={(e) => {
              onChange(e.target.value)
              setNotice('')
            }}
          />
        </label>
      ) : artifact.kind === 'json' ? (
        <pre aria-label="JSON artifact">{artifact.body}</pre>
      ) : (
        <article aria-label="Rendered artifact">
          {artifact.body.split('\n').map((line, i) =>
            line.startsWith('# ') ? (
              <h3 key={i}>{line.slice(2)}</h3>
            ) : line.startsWith('- [ ] ') ? (
              <p className="lab-check-line" key={i}>
                □ {line.slice(6)}
              </p>
            ) : line.trim() ? (
              <p key={i}>{line}</p>
            ) : null,
          )}
        </article>
      )}
      <div className="lab-actions">
        <button disabled={!artifact.body} onClick={() => void copy()}>
          Copy artifact
        </button>
        <button
          disabled={!artifact.body}
          onClick={() =>
            downloadText(
              artifact.filename,
              artifact.body,
              artifact.kind === 'json' ? 'application/json' : 'text/markdown',
            )
          }
        >
          Download artifact
        </button>
      </div>
      <small role="status">{notice}</small>
    </aside>
  )
}
