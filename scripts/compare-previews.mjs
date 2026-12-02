// Capture a local example and its inspected public catalog image side by side.
// node scripts/compare-previews.mjs <local-site-url> <local-id> [local-id ...]
import { execFile } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'

const [site, ...ids] = process.argv.slice(2)
if (!site || !ids.length) throw new Error('Pass the local site URL and at least one ID from docs/visual-review.json.')
const base = new URL(site)
const manifest = JSON.parse(await readFile(new URL('../docs/visual-review.json', import.meta.url), 'utf8'))
const requested = ids.map(id => {
  const row = manifest.entries.find(item => item.localId === id)
  if (!row) throw new Error('Unknown local ID: ' + id)
  return row
})
const directory = await mkdtemp(join(tmpdir(), 'fieldwork-compare-'))
const run = promisify(execFile)
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined})
try {
  const page = await browser.newPage({
    viewport: {width: 1360, height: 920}, colorScheme: 'light', reducedMotion: 'reduce',
  })
  const pair = await browser.newPage({viewport: {width: 1400, height: 780}, colorScheme: 'light'})
  for (const item of requested) {
    const local = new URL(base)
    local.hash = item.localId
    await page.goto(local.href)
    const panel = page.locator('.preview:visible')
    await panel.locator(':scope > *').first().waitFor()
    if (item.localSurface === 'interactive-licensed-component') await panel.locator('.registry-stage').waitFor()
    if (item.implementationDirectory === 'src/free-blocks') {
      await panel.locator('.free-block-canvas > :not(.free-block-loading)').first().waitFor()
      await panel.locator('[data-preview-loading]').waitFor({state:'hidden'})
    }
    await page.evaluate(() => document.fonts.ready)
    const screenshot = await panel.screenshot({path: join(directory, item.localId + '-local.png')})
    const reference = item.publicReferences.find(ref => ref.relation === 'primary' && ref.thumbnailCaptured)
    if (!reference) {
      console.log(item.localId, 'has a local screenshot and no direct public counterpart.')
      continue
    }

    // curl uses the machine's trusted CA store and HTTPS proxy. The image is rendered
    // at its natural aspect ratio by Chromium and only written under the temp directory.
    const {stdout} = await run('curl', ['--proto', '=https', '--proto-redir', '=https', '--fail',
      '--silent', '--show-error', '--location', '--max-time', '45', reference.publicThumbnail],
      {encoding: 'buffer', maxBuffer: 16 * 1024 * 1024})
    await pair.setContent(`<!doctype html><style>
      *{box-sizing:border-box}body{margin:0;padding:24px;background:#f5f5f5;font:16px system-ui}
      main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
      figure{margin:0;min-width:0}figcaption{margin-bottom:12px}img{width:100%;height:640px;object-fit:contain;background:white;border-radius:14px}
      </style><main><figure><figcaption>Public catalog</figcaption><img id="reference"></figure>
      <figure><figcaption>Fieldwork</figcaption><img id="local"></figure></main>`)
    await pair.evaluate(async ([left,right]) => {
      const images = [...document.images]
      images[0].src = left
      images[1].src = right
      await Promise.all(images.map(image => image.decode()))
    }, ['data:image/png;base64,' + stdout.toString('base64'), 'data:image/png;base64,' + screenshot.toString('base64')])
    await pair.screenshot({path: join(directory, item.localId + '-pair.jpg'), quality: 88})
    console.log(item.localId, reference.detail)
  }
} finally {
  await browser.close()
  console.log('Local review files:', directory)
}
