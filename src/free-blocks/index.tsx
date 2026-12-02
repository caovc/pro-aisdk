/// <reference types="vite/client" />
import { Button } from '../ui/button'
import { lazy, Suspense, useState, type ComponentType } from 'react'
import type { DemoEntry } from '../catalog-types'
import items from './items.json'
import './host.css'

type Item = (typeof items)[number]
type BlockPreview = ComponentType<{slug: string}>

const families = {
  chat: ['chat-gpt', 'chat-claude', 'chat-grok', 'basics-generate-text', 'basics-stream-text'],
  structured: ['basics-stream-object', 'basics-generate-object-openai', 'basics-generate-object-claude',
    'basics-generate-object-google'],
  jev: ['jev-action-gate','jev-confidence-router','jev-search-filter'],
  images: ['basics-generate-image-openai', 'basics-generate-image-fal', 'basics-generate-image-grok', 'basics-generate-image-google'],
  audio: ['basics-generate-speech-openai', 'basics-transcribe-openai', 'basics-generate-speech-elevenlabs', 'basics-transcribe-elevenlabs'],
  web: ['basics-tool-search-exa', 'basics-tool-search-firecrawl', 'basics-tool-scrape-cheerio', 'basics-tool-scrape-jina', 'basics-tool-scrape-markdown-new'],
  workflows: ['wdk-workflows-evaluator-workflow', 'wdk-workflows-orchestrator-worfklow', 'wdk-workflows-parallel-worfklow',
    'wdk-workflows-routing-worfklow', 'wdk-workflows-sequential-worfklow'],
}

const modules: Record<keyof typeof families, BlockPreview> = {
  chat: lazy(() => import('./previews/chat')),
  structured: lazy(() => import('./previews/structured')),
  jev: lazy(() => import('./jev/JevPreview')),
  images: lazy(() => import('./previews/images')),
  audio: lazy(() => import('./previews/audio')),
  web: lazy(() => import('./previews/web')),
  workflows: lazy(() => import('./previews/workflows')),
}
const familyBySlug = new Map<string, keyof typeof families>()
for (const family of Object.keys(families) as (keyof typeof families)[]) {
  for (const slug of families[family]) familyBySlug.set(slug, family)
}

function FreeBlock({ item, View }: { item: Item; View: BlockPreview }) {
  const [copied, setCopied] = useState('')
  const download = new URL(import.meta.env.BASE_URL + 'free-blocks/' + item.slug + '.json', document.baseURI).href
  const command = 'npx shadcn@latest add ' + JSON.stringify(download) + ' --dry-run'
  return <section className="free-block-example">
    <div className="free-block-canvas"><Suspense fallback={<p className="free-block-loading">Loading preview…</p>}>
      <View slug={item.slug}/></Suspense></div>
    <div className="free-block-package">
      <div><strong>MIT registry package</strong><a href={download} download={item.slug + '.json'}>Download registry JSON</a></div>
      <details><summary>Installation and server requirements</summary>
        <p>{item.notes}</p><pre>{command}</pre>
        <Button variant="outline" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(command); setCopied('Copied') }
          catch { setCopied('Select the command above to copy it.') }
        }}>Copy dry run</Button> <small role="status">{copied}</small>
        <ul>{item.files.map(file => <li key={file}><code>{file}</code></li>)}</ul>
        <p>{item.environment.length ? 'Upstream configuration: ' + item.environment.join(', ') : 'No provider credential listed for this package.'}</p>
        <small>Registry source copyright © aisdkagents.com. <a href={import.meta.env.BASE_URL + 'free-blocks/LICENSE.txt'}>MIT license</a> · <a href={item.source}>Upstream source ↗</a></small>
      </details>
    </div>
  </section>
}

const descriptions: Record<string, string> = {
  jev: 'Evaluate a command, route a message or filter a catalog.',
  chat: 'Compose a message and explore the reply with a local transport.',
  structured: 'Edit the inputs and inspect the resulting fields and decisions.',
  images: 'Change the prompt and settings, render a local image and download the result.',
  audio: 'Try the audio workflow with local samples and inspect its result.',
  web: 'Query or extract content from the studio’s sample documents.',
  workflows: 'Run a local workflow and inspect how each stage handles its input.',
}
export const freeBlockEntries: DemoEntry[] = items.map(item => {
  const family = familyBySlug.get(item.slug)
  if (!family) throw new Error('Missing live preview for ' + item.slug)
  return {
    id: 'free-' + item.slug,
    title: item.title + ' · Free block',
    description: descriptions[family],
    Demo: () => <FreeBlock item={item} View={modules[family]}/>,
    usage: item.notes + '\n\nOpen Installation and server requirements in the preview for the registry command and the original server dependencies.',
  }
})
