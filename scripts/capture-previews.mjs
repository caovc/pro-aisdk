// Run against a local copy of the library, from the repository root.
// node scripts/capture-previews.mjs http://127.0.0.1:5173/ [entry-id ...]
// Set CHROMIUM_PATH to select a Chromium executable.
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const url = new URL(process.argv[2] || 'http://127.0.0.1:5173/')
const requested = new Set(process.argv.slice(3))
const root = path.resolve(import.meta.dirname, '..')
const directory = path.join(root, 'public/previews')
const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
let entries
try {
  const { groups } = await vite.ssrLoadModule('/src/library.ts')
  entries = groups.flatMap(group => group.entries)
} finally {
  await vite.close()
}
if (requested.size) {
  entries = entries.filter(entry => requested.has(entry.id))
  if (entries.length !== requested.size) throw new Error('Unknown entry requested.')
}

async function setDemoState(id, view) {
  if (id === 'markdown-parser-export' || id === 'xlsx-csv-export') {
    await view.locator('.au-export-card').first().waitFor()
  } else if (id === 'openai-image-loader') {
    await view.getByRole('region', {name:'Automatic reveal'}).getByText('Image ready').waitFor()
  } else if (id === 'point-and-ask') {
    await view.locator('[data-fact=pickup]').click()
    const named = view.locator('summary').getByText('Mark a detail by name', {exact:true})
    await named.click()
    await view.getByRole('button', {name:'Box hold notice', exact:true}).click()
    await named.click()
  } else if (id === 'agent-mermaid-artifact') {
    await view.getByRole('img', { name: 'Mermaid flowchart' }).evaluate(image => image.decode())
  } else if (['free-basics-transcribe-openai', 'free-basics-transcribe-elevenlabs'].includes(id)) {
    await view.locator('.fwa-seek input:enabled').waitFor()
  } else if (['ai-agents-routing', 'ai-chat-agent-multi-step-tool-pattern', 'ai-chat-agent-evaluator-optimizer-pattern', 'sub-agent-orchestrator'].includes(id)) {
    await view.locator('.au-pattern-output').waitFor()
  } else if (id === 'stream-chat') {
    await view.getByRole('textbox').fill('Plan a studio review')
    await view.getByRole('button', { name: 'Send message' }).click()
    await view.getByRole('button', { name: 'Retry response' }).waitFor()
  } else if (id === 'team-chat') {
    await view.getByRole('button', { name: 'Switch profile', exact: true }).click()
    await view.getByRole('button', { name: 'New profile', exact: true }).click()
    await view.getByLabel('Display name').fill('Field editor')
    await view.getByRole('button', { name: 'Enter workspace', exact: true }).click()
    await view.getByRole('textbox', { name: 'Message' }).fill('Prepare the first proof')
    await view.getByRole('button', { name: 'Send message' }).click()
    await view.getByRole('log').getByText('Prepare the first proof', {exact: true}).waitFor()
    await view.getByRole('button', { name: 'Open artifact for reply 1', exact: true }).click()
    await view.getByRole('complementary', {name: 'Conversation artifact'}).getByRole('heading', {name: 'studio-checklist.md'}).waitFor()

  } else if (id === 'prompt-input') {
    await view.getByRole('textbox').fill('Summarize the three changes in the handoff notes.')
  } else if (id === 'selection-actions') {
    await view.getByRole('button', { name: 'Select opening sentence', exact: true }).click()
    await view.getByRole('button', { name: 'Explain', exact: true }).waitFor()
  } else if (id === 'inline-prompt') {
    const draft = view.getByLabel('Working draft', { exact: true })
    await draft.focus()
    await draft.press('Control+Home')
    await draft.press('Control+Shift+ArrowRight')
    await view.getByRole('button', { name: 'Friendlier', exact: true }).waitFor()
  } else if (id === 'message-queue') {
    await view.getByRole('button', { name: 'Run next prompt' }).click()
    await view.locator('.queue-answer').filter({hasText:'Use stop()'}).waitFor()
  } else if (id === 'context-window') {
    await view.getByRole('button', { name: 'Near capacity' }).click()
  } else if (id === 'report-output') {
    await view.getByRole('radio', { name: 'Incorrect information' }).check()
  } else if (id === 'supply-shop') {
    await view.getByLabel('Ask about supplies').fill('Writing supplies up to $16')
    await view.getByRole('button', { name: 'Ask assistant', exact: true }).click()
    await view.getByRole('button', { name: 'Details for Pocket folio', exact: true }).waitFor()
    await view.getByRole('button', { name: 'Add Pocket folio', exact: true }).click()
    await view.getByText('Total $12', {exact: true}).waitFor()
    await view.getByRole('button', { name: 'Remove one Pocket folio', exact: true }).waitFor()
    await view.locator('.lab-photo').first().evaluate(async element => {
      const source = getComputedStyle(element).backgroundImage.match(/^url\("(.*)"\)$/)?.[1]
      if (!source) throw new Error('Supply shelf artwork is missing.')
      const image = new Image()
      image.src = source
      await image.decode()
    })
  } else if (id === 'dispatch-room') {
    await view.getByLabel('Run a parallel source check').check()
    await view.getByLabel('Interrupt the first source check').check()
    await view.getByRole('button', { name: 'Run planner step' }).click()
    await view.getByRole('button', { name: 'Run writer step' }).click()
    await view.getByRole('button', { name: 'Run source check' }).click()
    await view.getByRole('button', { name: 'Retry source check' }).waitFor()
  } else if (id === 'knowledge-workbench') {
    await view.getByRole('button', { name: 'Retrieve passages' }).click()
    await view.getByRole('button', { name: 'Inspect citation Studio handbook, passage 1', exact: true }).click()
    await view.getByRole('region', {name: 'Source reader'}).locator('mark').waitFor()
  } else if (id === 'support-desk') {
    await view.getByText('Desk handbook', {exact: true}).click()
    await view.getByRole('button', { name: 'Draft from handbook' }).click()
  } else if (id === 'research-notebook') {
    await view.getByRole('button', { name: /Sign trial/ }).click()
    await view.getByRole('button', { name: 'Suggest finding' }).click()
    await view.getByRole('button', { name: 'Add to brief' }).click()
    await view.getByRole('button', { name: 'Download brief' }).waitFor()
  } else if (id === 'editorial-studio') {
    await view.getByRole('combobox', { name: 'Format' }).selectOption('Field report')
    await view.getByRole('button', {name: 'Build outline'}).click()
    await view.getByLabel('Section 1').fill('At the drawing table')
    await view.getByRole('button', {name: 'Create manuscript'}).click()
    await view.getByLabel('Manuscript').waitFor()
  } else if (id === 'attachments-tray') {
    await view.locator('input[type=file]').setInputFiles({
      name: 'field-notes.md', mimeType: 'text/markdown', buffer: Buffer.from('# Field notes\nIntake complete.'),
    })
  } else if (['thinking-state', 'agent-run-tree', 'knowledge-sources'].includes(id)) {
    await view.locator('summary').first().click()
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless: true,
})
const stage = await mkdtemp(path.join(tmpdir(), 'fieldwork-previews-'))
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 880 }, deviceScaleFactor: 1,
    reducedMotion: 'reduce', colorScheme: 'light', locale: 'en-US', timezoneId: 'UTC',
  })
  const cdp = await page.context().newCDPSession(page)
  page.setDefaultTimeout(12000)
  const firstRoute = new URL(url)
  firstRoute.hash = entries[0].id
  await page.goto(firstRoute.href, { waitUntil: 'domcontentloaded' })
  for (const entry of entries) {
    await page.evaluate(id => { location.hash = id }, entry.id)
    await page.waitForFunction(title => document.title.includes(title), entry.title)
    const view = page.locator('.preview:visible')
    await view.waitFor()
    if (entry.directory === 'free') await view.locator('.registry-stage').waitFor()
    if (entry.directory === 'free-blocks') {
      await view.locator('.free-block-canvas > :not(.free-block-loading)').first().waitFor()
      await view.locator('[data-preview-loading]').waitFor({state: 'hidden'})
    }
    await setDemoState(entry.id, view)
    const workflow = entry.id.startsWith('free-wdk-workflows-')
    const levee = ['levee-brand-strategy', 'levee-user-research'].includes(entry.id)
    const previewWidth = levee ? 920 : entry.directory === 'templates' || entry.id === 'agent-docx-artifact' || workflow ? 760 : 528
    await view.evaluate(async (node, width) => {
      // Keep template workspaces wide enough to show their neighboring panes.
      const mast = document.querySelector('.mast')
      if (mast) mast.style.visibility = width > 528 ? 'hidden' : ''
      Object.assign(node.style, { width: width + 'px', maxWidth: 'none', padding: '0', margin: '0', minHeight: '0', border: '0', background: '#fff', display: 'block' })
      await document.fonts.ready
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
    }, previewWidth)
    if (entry.id === 'pdf-viewer') {
      await view.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await view.locator('.fwd-pdf-sheet canvas[data-rendered="true"]').first().waitFor()
      await view.locator('.fwd-pdf-pages canvas[data-rendered="true"]').first().waitFor()
    }
    const clip = await view.evaluate((node, {width, workflow, levee}) => {
      const workspace = levee ? node.querySelector('.fwp-ra-levee') : workflow ? node.querySelector('.fwk-canvas') : null
      const target = workspace ?? node.querySelector('.registry-stage, .free-block-canvas') ?? (node.children.length === 1 ? node.firstElementChild : node)
      const box = target.getBoundingClientRect()
      return {
        x: Math.max(0, Math.floor(box.left + scrollX)), y: Math.max(0, Math.floor(box.top + scrollY)),
        width: Math.min(width, Math.ceil(box.width)), height: Math.min(760, Math.ceil(box.height)), scale: width > 528 ? 0.85 : 1.08,
      }
    }, {width:previewWidth, workflow, levee})
    if (clip.height < 35 || clip.width < 100) throw new Error('Unexpected preview dimensions for ' + entry.id)
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'webp', quality: 78, clip, fromSurface: true, captureBeyondViewport: true,
    })
    await writeFile(path.join(stage, entry.id + '.webp'), Buffer.from(data, 'base64'))
  }
  // Stage outside Vite's public directory so file updates cannot reload a capture.
  await mkdir(directory, { recursive: true })
  for (const file of await readdir(stage)) {
    await writeFile(path.join(directory, file), await readFile(path.join(stage, file)))
  }
  console.log('Captured ' + entries.length + ' local previews.')
} finally {
  await browser.close()
  await rm(stage, { recursive: true, force: true })
}
