/// <reference types="vite/client" />
import { useState } from 'react'
import type { DemoEntry } from '../catalog-types'
import items from './items.json'

type Item = (typeof items)[number]

function bundleUrl(slug: string) {
  return new URL(import.meta.env.BASE_URL + 'free-blocks/' + slug + '.json', document.baseURI).href
}

function FreeBlock({ item }: { item: Item }) {
  const [copied, setCopied] = useState('')
  const download = bundleUrl(item.slug)
  const command = 'npx shadcn@latest add ' + JSON.stringify(download)
  return <section className="free-block-source">
    <h3>{item.kind}</h3><p>{item.notes}</p>
    <p><a href={download} download={item.slug + '.json'}>Download registry JSON</a> · <a href={item.source}>Upstream source ↗</a></p>
    <p>In a compatible project, review the installation plan before applying file changes.</p>
    <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{command} --dry-run</pre>
    <button type="button" onClick={async()=>{ try { await navigator.clipboard.writeText(command + ' --dry-run'); setCopied('Copied') } catch { setCopied('Select the command above to copy it.') } }}>Copy dry run</button>
    <small role="status"> {copied}</small>
    <details><summary>Files and server requirements</summary>
      <ul>{item.files.map(file=><li key={file}><code>{file}</code></li>)}</ul>
      <p>{item.environment.length ? 'Upstream configuration: ' + item.environment.join(', ') : 'No provider credential listed for this example.'}</p>
    </details>
    <p><small>Adapted from the upstream Free block, under the MIT License. Copyright (c) aisdkagents.com. <a href={import.meta.env.BASE_URL + 'free-blocks/LICENSE.txt'}>License</a> · <a href={item.page}>Pattern details ↗</a></small></p>
  </section>
}

export const freeBlockEntries: DemoEntry[] = items.map(item=>({
  id: 'free-' + item.slug,
  title: item.title + ' · source',
  description: item.kind + ' from the public MIT-licensed collection.',
  Demo: () => <FreeBlock item={item}/>,
  usage: item.notes + '\n\nInstall with the registry command in Preview. The bundle includes the upstream MIT notice in licenses/free-blocks/.',
}))
