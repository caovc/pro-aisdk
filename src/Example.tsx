import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { catalog, groups } from './library'
import references from 'virtual:gallery-references'
import publicPreviews from 'virtual:public-previews'

export default function Example({ id, repo }: { id: string; repo: string }) {
  const entry = catalog.find(item => item.id === id)!
  const [tab, setTab] = useState('Preview')
  const referencePages = references[entry.id] ?? []
  const source = repo + '/tree/main/src/' + entry.directory
  const group = groups.find(group => group.title === entry.group)!
  const next = group.entries[group.entries.findIndex(item => item.id === entry.id) + 1]
  return <main className="detail-main">
    <div className="crumb"><a href="#library">Library</a><span aria-hidden="true">/</span>{entry.group}</div>
    <h1>{entry.title}</h1>
    <p className="lede">{entry.description}</p>
    <Tabs value={tab} onValueChange={setTab} className="demo-frame">
      <div className="demo-toolbar">
        <TabsList className="view-switch" aria-label="Example views">{['Preview', 'Usage'].map(name =>
          <TabsTrigger key={name} value={name}>{name}</TabsTrigger>)}</TabsList>
        <div className="example-links">
          {referencePages.length > 0 && <details><summary>Compare</summary><div>
            {publicPreviews[entry.id] && <a href={publicPreviews[entry.id]} target="_blank" rel="noreferrer">Public catalog image ↗</a>}
            {referencePages.map(page => <a key={page.url} href={page.url} target="_blank" rel="noreferrer">{page.label} ↗</a>)}
          </div></details>}
          <a href={source}>Source ↗</a>
        </div>
      </div>
      <TabsContent value="Preview" forceMount hidden={tab !== 'Preview'} className="preview"><entry.Demo /></TabsContent>
      <TabsContent value="Usage" className="use"><h2>Usage</h2>
        <pre>{entry.usage || 'Open the source directory for the implementation.'}</pre>
        <a href={source}>Browse source <i className="external-icon" aria-hidden="true"/></a></TabsContent>
    </Tabs>
    <div className="detail-links"><a href="#project-notes">Coverage ledger</a>{next && <a href={'#' + next.id}>{next.title} →</a>}</div>
  </main>
}
