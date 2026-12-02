import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = resolve(import.meta.dirname, '..')
const manifest = resolve(root, 'docs/reui-composition.json')
const server = process.env.SMOKE_SITE_URL ? null : await preview({ base: process.env.SMOKE_BASE_PATH || '/', preview: { host: '127.0.0.1', port: 0 } })
const site = process.env.SMOKE_SITE_URL ?? server.resolvedUrls.local[0]
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function inspect(page, { id, title }) {
  await page.goto(new URL('#' + id, site).href)
  await page.getByRole('main').getByRole('heading', { level: 1, name: title, exact: true }).waitFor()
  const preview = page.locator('main.detail-main .preview')
  await preview.locator(':scope > :not([role="status"])').first().waitFor()
  const free = preview.locator('.free-block-canvas')
  const licensed = preview.locator('.registry-example')
  let demo = preview
  if (await free.count()) {
    demo = free
    await demo.locator(':scope > :not(.free-block-loading)').first().waitFor()
  } else if (await licensed.count()) {
    demo = licensed.locator('.registry-stage')
    await demo.waitFor()
  }
  const primitives = demo.locator('[data-reui][data-slot]')
  await primitives.first().waitFor({ state: 'attached' })
  const slots = await primitives.evaluateAll(nodes => [...new Set(nodes.map(node => node.getAttribute('data-slot')))].sort())
  const panelWidth = await preview.evaluate(node => node.getBoundingClientRect().width)
  assert.ok(panelWidth >= 260, id + ' preview was only ' + panelWidth + 'px wide')
  return slots
}

try {
  const desktop = await browser.newPage({ viewport: { width: 1360, height: 920 } })
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const errors = []
  for (const page of [desktop, mobile]) page.on('pageerror', error => errors.push(error.message))
  await desktop.goto(site)
  const cards = desktop.locator('main a[aria-label][href^="#"]')
  await cards.first().waitFor()
  const routes = await cards.evaluateAll(nodes => nodes.map(a => ({ id: a.hash.slice(1), title: a.getAttribute('aria-label') })))
  const entries = []
  for (const route of routes.sort((a, b) => a.id.localeCompare(b.id))) {
    const [slots, mobileSlots] = await Promise.all([inspect(desktop, route), inspect(mobile, route)])
    entries.push({ id: route.id, slots, mobileSlots })
  }
  assert.deepEqual(errors, [])
  if (process.env.UPDATE_COMPOSITION === '1') {
    await writeFile(manifest, JSON.stringify({ viewports: { desktop: [1360, 920], mobile: [390, 844] }, entries }, null, 2) + '\n')
  } else {
    const recorded = JSON.parse(await readFile(manifest, 'utf8')).entries
    assert.deepEqual(entries.map(x => x.id), recorded.map(x => x.id), 'Every old and new route must be in the ReUI ledger.')
    for (const [i, entry] of entries.entries()) {
      for (const key of ['slots', 'mobileSlots']) {
        const missing = recorded[i][key].filter(slot => !entry[key].includes(slot))
        assert.deepEqual(missing, [], entry.id + ' no longer renders recorded ReUI primitives on ' + key + ': ' + missing.join(', '))
      }
    }
  }
  console.log(entries.length + ' demo interiors rendered ReUI at 1360px and 390px.')
} finally {
  await browser.close()
  await server?.close()
}
