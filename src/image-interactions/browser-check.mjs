import assert from 'node:assert/strict'
import {verifyImageUploads} from './upload-check.mjs'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const desk = page.locator('.fwi-desk')
  const button = name => desk.getByRole('button', { name, exact: true })
  const names = ['edit-region', 'point-and-ask', 'region-overlay', 'before-after', 'image-results', 'openai-image-loader']
  async function open(id) {
    await page.goto(new URL('#' + id, site).href)
    await desk.waitFor()
  }
  async function checkDownload(name) {
    const transfer = page.waitForEvent('download')
    await button(name).click()
    const result = await transfer
    const bytes = await readFile(await result.path())
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG')
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1536, 1024])
  }

  await open('edit-region')
  const stage = desk.locator('.fwi-draw')
  const original = stage.getByRole('img')
  const first = await original.getAttribute('src')
  await original.evaluate(image => image.decode())
  const area = await stage.boundingBox()
  await page.mouse.move(area.x + area.width * .2, area.y + area.height * .2)
  await page.mouse.down()
  await page.mouse.move(area.x + area.width * .55, area.y + area.height * .6, { steps: 4 })
  await page.mouse.up()
  await desk.getByText('Region coordinates', { exact: true }).click()
  assert.ok(Math.abs(Number(await desk.getByLabel('Left (%)').inputValue()) - 20) < 1)
  assert.ok(Math.abs(Number(await desk.getByLabel('Width (%)').inputValue()) - 35) < 1)
  await desk.getByLabel('Edit instruction').fill('Turn the selection grayscale')
  await button('Apply local edit').click()
  await desk.getByText('Graphite applied inside the selected region.', { exact: true }).waitFor()
  const colors = await original.evaluate(async (after, imageUrl) => {
    const before = new Image(); before.src = imageUrl
    await Promise.all([before.decode(), after.decode()])
    const canvas = document.createElement('canvas')
    canvas.width = before.naturalWidth; canvas.height = before.naturalHeight
    const context = canvas.getContext('2d')
    const samples = []
    for (const image of [before, after]) {
      context.drawImage(image, 0, 0)
      samples.push([[10, 10], [560, 420]].map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]))
    }
    return samples
  }, first)
  assert.deepEqual(colors[0][0], colors[1][0], 'Pixels outside the selected region stay the same')
  assert.notDeepEqual(colors[0][1], colors[1][1], 'Pixels inside the selected region change')
  await checkDownload('Download edit')
  await button('Undo edit').click()
  assert.equal(await original.getAttribute('src'), first)
  await button('Undo selection').click()
  assert.equal(await desk.getByLabel('Left (%)').inputValue(), '72')
  await button('Clear selection').click()
  assert.ok(await button('Apply local edit').isDisabled())

  await open('point-and-ask')
  assert.ok(await button('Ask about marks').isDisabled())
  await desk.locator('[data-fact=pickup]').click()
  await desk.getByText('Mark a detail by name', { exact: true }).click()
  await button('Mark hold notice').press('Enter')
  await button('Ask about marks').click()
  const answer = desk.getByRole('region', { name: 'Local mark answer' })
  assert.match(await answer.innerText(), /08:30 and 09:00/)
  assert.match(await answer.innerText(), /reachable driver number/)
  await button('Remove mark 1').click()
  assert.equal(await desk.getByRole('list', { name: 'Selected marks' }).getByRole('listitem').count(), 1)
  await button('Clear marks').click()
  assert.ok(await button('Ask about marks').isDisabled())

  await open('region-overlay')
  const receipt = desk.getByRole('region', { name: 'Sample receipt' })
  await desk.getByRole('button', { name: /Receipt number.*PC-1048/ }).press('Enter')
  assert.equal(await receipt.locator('.fwi-receipt-active').textContent(), 'PC-1048')
  await button('Confirm receipt number').click()
  await desk.getByText('All fields checked.', { exact: true }).waitFor()
  await button('Read receipt').click()
  assert.equal(await receipt.locator('.fwi-receipt-active').count(), 0)

  await open('before-after')
  const slider = desk.getByRole('slider', { name: /Comparison split/ })
  await slider.press('ArrowRight')
  assert.equal(await slider.inputValue(), '51')
  await slider.press('Home')
  assert.equal(await slider.inputValue(), '0')
  await button('Glacier blue').click()
  assert.match(await slider.getAttribute('aria-valuetext'), /100% Glacier blue/)
  await checkDownload('Use this grade')

  await open('image-results')
  const gallery = desk.getByRole('group', { name: 'Image results' })
  assert.equal(await gallery.getByRole('button').count(), 4)
  assert.ok((await gallery.getByRole('button').first().boundingBox()).height>80, 'Full contact-sheet thumbnails are visible')
  const second = gallery.getByRole('button').nth(1)
  await second.press('Enter')
  assert.equal(await second.getAttribute('aria-pressed'), 'true')
  await desk.getByLabel('Describe a treatment').fill('Graphite landscape')
  await button('Regenerate set').click()
  await gallery.getByRole('button', { name: /Graphite/ }).waitFor()
  assert.equal(await gallery.getByRole('button').first().getAttribute('aria-pressed'), 'true')
  await checkDownload('Download selected')

  await open('openai-image-loader')
  const auto = desk.getByRole('region', { name: 'Automatic reveal' })
  await auto.getByRole('button', { name: 'Pause reveal' }).click()
  await auto.getByText('Reveal paused').waitFor()
  await auto.getByRole('button', { name: 'Resume reveal' }).click()
  await auto.getByText('Image ready').waitFor()
  const manual = desk.getByRole('region', { name: 'Manual reveal' })
  await manual.getByRole('button', { name: 'Reveal image' }).press('Enter')
  await manual.getByText('Image ready').waitFor()
  await manual.getByRole('button', { name: 'Reset reveal' }).click()
  await manual.getByText('Setting composition').waitFor()
  const simulation = desk.getByRole('region', { name: 'Render simulation' })
  await simulation.getByRole('button', { name: 'Start simulation' }).click()
  await simulation.getByRole('button', { name: 'Stop simulation' }).click()
  await simulation.getByText('Simulation stopped').waitFor()
  await simulation.getByRole('button', { name: 'Start simulation' }).click()
  await simulation.getByText('Image ready').waitFor()

  await verifyImageUploads(page,site)

  await page.setViewportSize({ width: 390, height: 844 })
  for (const name of names) {
    await open(name)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} fits mobile`)
  }
  assert.deepEqual(errors, [])
  console.log('Verified six integrated image interactions, pixel-preserving region edits, PNG downloads and mobile layouts.')
} finally {
  await browser?.close()
  await server?.close()
}
