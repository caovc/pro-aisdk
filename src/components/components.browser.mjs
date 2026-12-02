import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const external = process.env.SMOKE_SITE_URL || process.argv[2]
const server = external ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(external || server.resolvedUrls.local[0])
const inventory = JSON.parse(await readFile(new URL('../../docs/visual-review.json', import.meta.url), 'utf8'))
const routes = inventory.entries.filter(entry => entry.implementationDirectory === 'src/components')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  for (const width of [1360, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 920 } })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const panel = page.locator('main.detail-main .preview')
    const open = async id => {
      await page.goto(new URL('#' + id, site).href)
      await panel.locator(':scope > *').first().waitFor()
    }
    for (const { localId } of routes) {
      await open(localId)
      await panel.locator('[data-slot]').first().waitFor({ state: 'attached' })
      assert.equal(await panel.locator('button:not([data-slot]), textarea:not([data-slot]), select:not([data-slot])').count(), 0, localId + ' controls use shared ReUI components')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), localId + ' fits at ' + width)
    }
    await open('attachments-tray')
    const draft = panel.getByRole('tab', { name: 'Draft' })
    const sent = panel.getByRole('tab', { name: 'Sent preview' })
    await draft.focus()
    await page.keyboard.press('ArrowRight')
    await panel.getByRole('tabpanel', { name: 'Sent preview' }).waitFor()
    assert.equal(await sent.getAttribute('aria-selected'), 'true')
    await draft.click()
    await panel.getByRole('tabpanel', { name: 'Draft' }).waitFor()

    await open('chat-thread')
    const prompt = panel.getByRole('textbox', { name: 'Prompt' })
    await prompt.fill('Review staging')
    await prompt.press('Shift+Enter')
    await prompt.press('End')
    await prompt.press('x')
    assert.equal(await prompt.inputValue(), 'Review staging\nx')
    await prompt.press('Enter')
    await panel.getByRole('log').getByText('Review staging x', { exact: true }).waitFor()
    assert.equal(await prompt.inputValue(), '')

    await open('knowledge-sources')
    const file = panel.getByLabel('Import knowledge files')
    await file.setInputFiles([
      { name: 'handoff.md', mimeType: 'text/markdown', buffer: Buffer.from('The proof includes a copper lantern.\nSecond release sentence.') },
      { name: 'bad.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([255, 0, 1]) },
    ])
    await panel.getByRole('alert').filter({ hasText: 'Use a text, Markdown, CSV, JSON or PDF file.' }).waitFor()
    await panel.getByText('3 sources indexed on this device').waitFor()
    const search = panel.getByRole('searchbox', { name: 'Search knowledge sources' })
    await search.fill('copper lantern')
    await panel.locator('summary').filter({ hasText: 'handoff.md' }).click()
    assert.equal(await panel.locator('mark').innerText(), 'copper lantern')
    await page.reload()
    await panel.getByText('handoff.md', { exact: true }).click()
    await panel.getByRole('button', { name: 'Remove handoff.md' }).click()
    await panel.getByText('2 sources indexed on this device').waitFor()

    await open('slash-command-menu')
    await panel.getByRole('button', { name: /Checklist/ }).click()
    await page.reload()
    await panel.getByRole('region', { name: 'Recent', exact: true }).getByRole('button', { name: /Checklist/ }).waitFor()

    await open('context-picker')
    await panel.getByRole('button', { name: 'Next sources' }).click()
    await panel.getByRole('checkbox', { name: 'Shipping checklist' }).check()
    await panel.getByRole('button', { name: 'Previous sources' }).click()
    await panel.getByRole('button', { name: 'Remove Shipping checklist' }).waitFor()
    await panel.getByRole('searchbox').fill('Shipping')
    assert.ok(await panel.getByRole('checkbox', { name: 'Shipping checklist' }).isChecked())
    await panel.getByRole('button', { name: 'Remove Shipping checklist' }).click()
    assert.deepEqual(errors, [])
    console.log(routes.length + ' ReUI component routes, file indexing, command history, pagination, multiline input and keyboard tabs passed at ' + width + 'px.')
    await page.close()
  }
} finally {
  await browser.close()
  await server?.close()
}
