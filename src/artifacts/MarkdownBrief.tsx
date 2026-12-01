import { useState } from 'react'
import { Workbench, Field, Download } from './ui'

export function MarkdownBrief() {
  const [title, setTitle] = useState('Field notes')
  const [summary, setSummary] = useState('A small team is testing a quieter morning handoff.')
  const [actions, setActions] = useState('Collect three observations\nShare the first draft')
  const items = actions.split('\n').map((item) => item.trim()).filter(Boolean)
  const markdown = '# ' + title + '\n\n' + summary + (items.length ? '\n\n## Next steps\n\n' + items.map((line) => '- [ ] ' + line).join('\n') : '') + '\n'

  return <Workbench>
    <div className="art-compare">
      <section className="art-pane" aria-label="Brief editor">
        <h2>Edit brief</h2>
        <label>Document title<input value={title} maxLength={160} onChange={(event) => setTitle(event.currentTarget.value)} /></label>
        <Field title="Summary" value={summary} onChange={setSummary} rows={3} />
        <Field title="Next steps, one per line" value={actions} onChange={setActions} rows={3} />
      </section>
      <article className="art-pane art-document" aria-label="Document preview">
        <small>Document preview</small>
        <h2>{title || 'Untitled brief'}</h2>
        <p>{summary}</p>
        {items.length ? <><h3>Next steps</h3><ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul></> : null}
      </article>
    </div>
    <div className="art-actions">
      <Download label="Download Markdown" name="field-notes.md" text={markdown} mime="text/markdown" />
    </div>
    <details><summary>Markdown source</summary><pre>{markdown}</pre></details>
  </Workbench>
}
