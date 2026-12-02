import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] })
  page.setDefaultTimeout(8500)
  const ids = new Set()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  async function open(id, browserPage = page) {
    ids.add(id)
    await browserPage.goto(new URL('#' + id, site).href)
    const panel = browserPage.locator('.fwt-artifact')
    await panel.waitFor()
    return panel
  }
  const button = (panel, name) => panel.getByRole('button', { name, exact: true })
  const click = (panel, name) => button(panel, name).click()
  const text = (panel, name) => panel.getByText(name, { exact: true }).waitFor()
  async function download(panel, name, extension) {
    const pending = page.waitForEvent('download')
    await click(panel, name)
    const file = await pending
    assert.ok(file.suggestedFilename().endsWith(extension))
    return readFile(await file.path())
  }

  let p = await open('json-render-email')
  await p.getByRole('img', { name: /Paper envelopes and pencils/ }).waitFor()
  await p.getByText('Edit email JSON', { exact: true }).click()
  const email = p.getByLabel('Email JSON')
  const emailData = JSON.parse(await email.inputValue())
  await email.fill(JSON.stringify({ ...emailData, subject: 'A Saturday invitation' }))
  await click(p, 'Render email')
  await text(p, 'A Saturday invitation')
  await click(p, 'Text')
  assert.match((await download(p, 'Download text', '.txt')).toString(), /A Saturday invitation[\s\S]*The Seedworks workshop team/)

  p = await open('ai-artifact-table')
  await p.getByLabel('Source CSV').fill('Item,Count\nSeeds,3')
  await click(p, 'Load CSV')
  await p.getByLabel('Count row 1').fill('19')
  assert.match((await download(p, 'Download edited CSV', '.csv')).toString(), /Seeds,19/)

  p = await open('json-render-shadcn')
  await p.getByLabel('Name', { exact: true }).fill('Nora')
  await p.getByLabel('Email', { exact: true }).fill('nora@example.com')
  await click(p, 'Save response')
  assert.match((await download(p, 'Download response JSON', '.json')).toString(), /nora@example.com/)

  p = await open('json-render-threejs')
  await p.getByLabel('Scene JSON').fill('{"shape":"Cube","color":"#764f9a","angle":30}')
  await click(p, 'Render scene')
  await p.getByRole('img', { name: 'Cube rotated 30 degrees' }).waitFor()
  await p.getByLabel('Inspect angle').fill('90')
  await p.getByRole('img', { name: 'Cube rotated 90 degrees' }).waitFor()

  p = await open('json-render-table')
  await click(p, 'Volunteer rota')
  await p.getByRole('cell', { name: 'Saturday' }).waitFor()
  assert.match((await download(p, 'Export JSON', '.json')).toString(), /Nora/)

  p = await open('agent-sheet-artifact')
  await click(p, 'Add row')
  await p.getByLabel('Quantity row 4').fill('4')
  await text(p, 'Total quantity · 60')
  assert.equal((await download(p, 'Download XLSX', '.xlsx')).subarray(0, 2).toString(), 'PK')

  p = await open('agent-xlsx-artifact')
  await p.getByLabel('Workbook name').fill('Updated workbook')
  await click(p, 'Build workbook')
  await text(p, 'Updated workbook')
  assert.equal((await download(p, 'Download workbook', '.xlsx')).subarray(0, 2).toString(), 'PK')

  p = await open('agent-docx-artifact')
  await p.getByLabel('Document title').fill('Updated notice')
  await click(p, 'Build document')
  await text(p, 'Updated notice')
  assert.equal((await download(p, 'Download DOCX', '.docx')).subarray(0, 2).toString(), 'PK')

  p = await open('agent-pdf-artifact')
  await p.getByLabel('Document title').fill('New PDF title')
  await click(p, 'Build document')
  await text(p, 'New PDF title')
  const pdf = (await download(p, 'Download PDF', '.pdf')).toString()
  assert.ok(pdf.startsWith('%PDF-1.4') && pdf.includes('New PDF title'))

  p = await open('agent-slides-artifact')
  await click(p, 'Next slide')
  await p.getByLabel('Slide title').fill('A new slide title')
  await text(p, 'A new slide title')
  assert.match((await download(p, 'Download HTML deck', '.html')).toString(), /A new slide title/)

  p = await open('agent-document-editor')
  await p.getByLabel('Find text').fill('10 am')
  await p.getByLabel('Replace with').fill('11 am')
  await click(p, 'Replace in document')
  await click(p, 'Save revision')
  assert.match(await p.getByLabel('Document text').inputValue(), /11 am/)
  await text(p, 'History · 2 revisions')
  await p.getByText('History · 2 revisions', { exact: true }).click()
  await click(p, 'Restore revision 1')
  assert.match(await p.getByLabel('Document text').inputValue(), /10 am/)

  p = await open('agent-code-artifact')
  await p.getByRole('combobox', { name: /Language/ }).selectOption('Python')
  await click(p, 'Copy source')
  await text(p, 'Source copied.')
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /def total/)

  p = await open('agent-mermaid-artifact')
  await click(p, 'Source')
  await p.getByLabel('Mermaid source').fill('flowchart LR\nA[Seed] --> B[Grow]\nC[Water] --> B')
  await click(p, 'Diagram')
  await text(p, 'Grow')
  assert.equal(await p.locator('.fwt-diagram-map text').filter({ hasText: 'Grow' }).count(), 1)
  assert.equal(await p.locator('.fwt-diagram-edge[marker-end]').count(), 2)
  assert.match((await download(p, 'Download Mermaid source', '.mmd')).toString(), /A\[Seed\]/)

  p = await open('agent-map-artifact')
  await click(p, 'Tool station')
  await p.getByRole('status').getByText(/Shared gloves and trays/).waitFor()
  assert.match((await download(p, 'Export coordinates', '.json')).toString(), /Tool station/)

  p = await open('agent-canvas-draw-artifact')
  const canvas = p.locator('canvas')
  await canvas.scrollIntoViewIfNeeded()
  const bounds = await canvas.boundingBox()
  await page.mouse.move(bounds.x + 50, bounds.y + 50)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 105, bounds.y + 85)
  await page.mouse.up()
  await text(p, '1 stroke saved')
  assert.equal((await download(p, 'Download PNG', '.png')).subarray(1, 4).toString(), 'PNG')
  await click(p, 'Undo stroke')
  await text(p, '0 strokes saved')

  p = await open('json-render-generate')
  await click(p, 'Equipment request preset')
  await p.getByRole('textbox', { name: 'Item or tool', exact: true }).fill('Measuring tape')
  await click(p, 'Save response')
  assert.match((await download(p, 'Download response JSON', '.json')).toString(), /Measuring tape/)

  p = await open('json-render-pdf')
  await p.getByLabel('PDF JSON').fill('{"title":"Adjusted layout","sections":[{"heading":"Open","text":"Collect a spare key."}]}')
  await click(p, 'Render PDF layout')
  await text(p, 'Adjusted layout')
  assert.match((await download(p, 'Download PDF', '.pdf')).toString(), /Collect a spare key/)

  p = await open('json-render-image')
  await p.getByLabel('Card JSON').fill('{"title":"New title","caption":"Meet at noon","color":"#19431a"}')
  await click(p, 'Render card')
  await p.locator('canvas[aria-label="New title"]').waitFor()
  assert.equal((await download(p, 'Download PNG', '.png')).subarray(1, 4).toString(), 'PNG')

  p = await open('json-render-remotion')
  await p.getByLabel('Playback time').fill('1.5')
  assert.equal(await p.getByLabel('Playback time').inputValue(), '1.5')
  const video = await download(p, 'Export WebM', '.webm')
  assert.equal(video.subarray(0, 4).toString('hex'), '1a45dfa3')

  p = await open('jev-json-render')
  await p.getByRole('textbox', { name: 'Organizer', exact: true }).fill('Lee')
  await click(p, 'Continue setup')
  await p.getByRole('textbox', { name: 'Workspace name', exact: true }).fill('Seed exchange')
  await p.getByRole('checkbox', { name: 'Notify by email', exact: true }).check()
  await click(p, 'Save response')
  assert.equal(JSON.parse((await download(p, 'Download response JSON', '.json')).toString()).Organizer, 'Lee')

  p = await open('spreadsheet-agent')
  await p.getByLabel('Spreadsheet command').fill('filter Stationery')
  await click(p, 'Apply command')
  await text(p, 'Filtered by category containing “stationery”.')
  assert.equal(await p.locator('input[value="Plant trays"]').count(), 0)
  await p.getByLabel('Spreadsheet command').fill('sum quantity')
  await click(p, 'Apply command')
  await text(p, 'Visible quantity total: 48.')

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  mobile.on('pageerror', error => errors.push(error.message))
  for (const id of [...ids]) {
    await open(id, mobile)
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), id + ' fits on mobile')
  }
  assert.equal(ids.size, 21)
  assert.deepEqual(errors, [])
  console.log('21 artifact demos and their selected exports passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
