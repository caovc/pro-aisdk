import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = resolve(import.meta.dirname, '..')
const manifest = resolve(root, 'docs/reui-composition.json')
const server = process.env.SMOKE_SITE_URL ? null : await preview({base:process.env.SMOKE_BASE_PATH || '/',preview:{host:'127.0.0.1',port:0}})
const url = process.env.SMOKE_SITE_URL ?? server.resolvedUrls.local[0]
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url)
  const cards = page.locator('main a[aria-label][href^="#"]')
  await cards.first().waitFor()
  const routes = await cards.evaluateAll(nodes=>nodes.map(a=>a.hash.slice(1)))
  const inventory = []
  for (const id of routes.sort()) {
    await page.goto(new URL('#'+id,url).href)
    const surface = page.locator('main.detail-main .preview')
    await surface.locator(':scope > :not([role="status"])').first().waitFor()
    const freeCanvas = surface.locator('.free-block-canvas')
    if (await freeCanvas.count()) await freeCanvas.locator(':scope > :not(.free-block-loading)').first().waitFor()
    const content = await freeCanvas.count() ? freeCanvas : surface
    const slots = await content.locator('[data-reui][data-slot]').evaluateAll(nodes=>
      [...new Set(nodes.map(node=>node.getAttribute('data-slot')))].sort())
    inventory.push({id, slots})
  }
  assert.deepEqual(errors, [])
  if (process.env.UPDATE_COMPOSITION === '1') {
    await writeFile(manifest, JSON.stringify({ entries:inventory }, null, 2)+'\n')
  } else {
    const recorded = JSON.parse(await readFile(manifest, 'utf8')).entries
    assert.deepEqual(inventory.map(x=>x.id),recorded.map(x=>x.id),'Run the browser composition check when changing the catalog.')
    for (const [i, entry] of inventory.entries()) {
      for (const slot of recorded[i].slots) assert.ok(entry.slots.includes(slot), entry.id+' lost its documented '+slot)
    }
  }
  console.log(inventory.filter(entry=>entry.slots.length).length+'/'+inventory.length+' demos contain ReUI components inside their own preview.')
  console.log('No detected primitive:',inventory.filter(entry=>!entry.slots.length).map(entry=>entry.id).join(', ') || 'none')
} finally {
  await browser.close()
  await server?.close()
}
