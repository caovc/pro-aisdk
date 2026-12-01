import { useState } from 'react'
import { Workbench, Field, Download } from './ui'

export function MarkdownBrief() {
  const [title,setTitle] = useState('Field notes')
  const [summary,setSummary] = useState('A small team is testing a quieter morning handoff.')
  const [actions,setActions] = useState('Collect three observations\nShare the first draft')
  const items = actions.split('\n').map(item => item.trim()).filter(Boolean)
  const markdown = '# ' + title + '\n\n' + summary + (items.length ? '\n\n## Next steps\n\n' + items.map(line => '- [ ] ' + line).join('\n') : '') + '\n'
  return <Workbench><label>Document title<input value={title} maxLength={160} onChange={e => setTitle(e.target.value)}/></label>
    <Field title="Summary" value={summary} onChange={setSummary} rows={2}/>
    <Field title="Next steps, one per line" value={actions} onChange={setActions} rows={2}/>
    <details><summary>Markdown source</summary><pre>{markdown}</pre></details>
    <Download label="Download Markdown" name="field-notes.md" text={markdown} mime="text/markdown"/>
  </Workbench>
}
