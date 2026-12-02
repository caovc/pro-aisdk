import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
const lake = fileURLToPath(new URL('../image-interactions/lake.webp', import.meta.url))
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const desk = page.locator('.fwm-media')
  const button = name => desk.getByRole('button', { name, exact: true })
  async function open(path) {
    await page.goto(new URL('#' + path, site).href)
    await desk.waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} fits mobile`)
  }
  async function download(name, size) {
    const pending = page.waitForEvent('download')
    await button(name).click()
    const file = await pending
    const bytes = await readFile(await file.path())
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG')
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], size)
  }

  for (const route of ['ai-elements-image', 'ai-sdk-gemini-flash-image']) {
    await open(route)
    const prompt = desk.getByLabel('Image prompt', { exact: true })
    await prompt.fill(' ')
    assert.ok(await button('Create illustration').isDisabled())
    await button('A moonlit pine forest').click()
    assert.equal(await prompt.inputValue(), 'A moonlit pine forest')
    await button('Create illustration').click()
    const image = desk.getByRole('img', { name: /moonlit pine forest/ })
    await image.waitFor()
    const first = await image.getAttribute('src')
    await prompt.fill('A teal beach at dawn')
    await button('Create illustration').click()
    assert.notEqual(await desk.getByRole('img', { name: /teal beach at dawn/ }).getAttribute('src'), first)
    await download('Download illustration', [1024, 1024])
  }
  await open('ai-sdk-gemini-flash-image-edit')
  const original = desk.getByRole('img', { name: 'Original photo' })
  const current = desk.getByRole('img', { name: 'Current photo' })
  await desk.locator('input[type=file]').setInputFiles(lake)
  await desk.getByText('Local original loaded.').waitFor()
  assert.match(await original.getAttribute('src'), /^data:image\/webp/)
  await button('Grayscale').click()
  await button('Apply treatment').click()
  await desk.getByText('Graphite applied to the current image.').waitFor()
  assert.notEqual(await current.getAttribute('src'), await original.getAttribute('src'))
  await download('Download current', [1536, 1024])
  await button('Revert').click()
  assert.equal(await current.getAttribute('src'), await original.getAttribute('src'))

  await open('gemini-flash-image-merge')
  await desk.getByRole('region', { name: 'Image 1' }).locator('input').setInputFiles(lake)
  await desk.getByText('Image 1 loaded.').waitFor()
  await button('Generate image 2').click()
  await button('Merge images').click()
  const split = await desk.getByRole('img', { name: 'Side by side composition of the two sources' }).getAttribute('src')
  await button('Blend').click()
  await button('Merge images').click()
  assert.notEqual(await desk.getByRole('img', { name: 'Blend composition of the two sources' }).getAttribute('src'), split)
  await download('Download merge', [1200, 800])
  await button('Swap images').click()
  assert.equal(await desk.getByRole('img', { name: 'Blend composition of the two sources' }).count(), 0)
  await button('Clear image 2').click()
  assert.equal(await button('Merge images').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Four Media block workflows verified with generated and uploaded local images and PNG exports.')
} finally {
  await browser?.close()
  await server?.close()
}
