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
  entries = groups.flatMap(group => group.entries).filter(entry =>
    entry.directory !== 'live')
} finally {
  await vite.close()
}
if (requested.size) {
  entries = entries.filter(entry => requested.has(entry.id))
  if (entries.length !== requested.size) throw new Error('Unknown or source-only entry requested.')
}

async function setDemoState(id, view) {
  if (id === 'sdk-stream') {
    await view.getByRole('button', { name: 'How do I stop?' }).click()
    await view.getByRole('button', { name: 'Regenerate reply' }).waitFor()
  } else if (id === 'stream-chat') {
    await view.getByRole('textbox').fill('Plan a studio review')
    await view.getByRole('button', { name: 'Send message' }).click()
    await view.getByRole('button', { name: 'Retry response' }).waitFor()
  } else if (id === 'team-chat') {
    await view.getByRole('textbox', { name: 'Message' }).fill('Prepare the first proof')
    await view.getByRole('button', { name: 'Send message' }).click()
  } else if (id === 'prompt-input') {
    await view.getByRole('textbox').fill('Summarize the three changes in the handoff notes.')
  } else if (id === 'report-output') {
    await view.getByRole('button', { name: 'Report this response' }).click()
    await view.getByLabel('Reason').selectOption({ index: 1 })
  } else if (id === 'supply-shop') {
    await view.getByRole('button', { name: 'Add Pocket folio' }).click()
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
    await view.evaluate(async node => {
      // Keep all demo styling, constrain the surrounding documentation canvas.
      Object.assign(node.style, { width: '528px', maxWidth: 'none', padding: '0', margin: '0', minHeight: '0', border: '0', background: '#fff', display: 'block' })
      await document.fonts.ready
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
    const clip = await view.evaluate((node, heightLimit) => {
      const target = node.querySelector('.registry-stage, .free-block-canvas') ?? (node.children.length === 1 ? node.firstElementChild : node)
      const box = target.getBoundingClientRect()
      return {
        x: Math.max(0, Math.floor(box.left + scrollX)), y: Math.max(0, Math.floor(box.top + scrollY)),
        width: Math.min(528, Math.ceil(box.width)), height: Math.min(heightLimit, Math.ceil(box.height)), scale: 1.08,
      }
    }, 760)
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
