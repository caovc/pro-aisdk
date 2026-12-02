import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
const hashes = new Set()
const errors = []
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', error => errors.push(error.message))
  for (const slug of ['openai', 'fal', 'grok', 'google']) {
    await page.goto(new URL('#free-basics-generate-image-' + slug, site).href)
    const demo = page.locator('.fw-image-workbench')
    const prompt = demo.getByRole('textbox', { name: 'Image prompt' })
    const generate = demo.getByRole('button', { name: 'Generate image' })
    const framing = demo.getByRole('combobox', { name: 'Framing' })
    const image = demo.getByRole('img')
    await demo.waitFor()
    assert.equal(await prompt.evaluate(input => input.maxLength), 4000)
    await prompt.fill('   ')
    assert.ok(await generate.isDisabled())
    await prompt.fill('A teal ocean at dawn')
    await generate.click()
    await image.waitFor()
    const first = await image.getAttribute('src')
    const downloadEvent = page.waitForEvent('download')
    await demo.getByRole('link', { name: 'Download image' }).click()
    const download = await downloadEvent
    const bytes = await readFile(await download.path())
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG')
    assert.equal(bytes.readUInt32BE(16), 1024)
    assert.equal(bytes.readUInt32BE(20), 1024)
    assert.equal(first, `data:image/png;base64,${bytes.toString('base64')}`)
    hashes.add(createHash('sha256').update(bytes).digest('hex'))
    await generate.click()
    await demo.getByText('Image ready.', { exact: true }).waitFor()
    assert.equal(await image.getAttribute('src'), first)
    await prompt.fill('A moonlit forest')
    await generate.click()
    await demo.getByRole('img', { name: 'Procedural illustration for “A moonlit forest”' }).waitFor()
    assert.notEqual(await image.getAttribute('src'), first)
    await framing.selectOption('Landscape')
    await generate.click()
    await demo.getByText('1200 × 900 PNG', { exact: true }).waitFor()
    assert.deepEqual(await image.evaluate(async img => {
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    }), [1200, 900])
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert.equal(hashes.size, 4, 'Each studio produces a distinct image for the same prompt')
  assert.deepEqual(errors, [])
  console.log('Four integrated image demos passed prompt, PNG download, framing and mobile checks.')
} finally {
  await browser?.close()
  await server?.close()
}
