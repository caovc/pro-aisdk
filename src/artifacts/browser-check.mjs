import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const checks = {
  'format-workbench': async ({ s, p, b }) => {
    await s.getByLabel('Source table').fill('"Paper, color";Sheets\nLinen;20')
    await s.getByText('Detected separator · semicolon').waitFor()
    await s.getByRole('group', { name: 'Write as' }).getByRole('button', { name: 'MD' }).click()
    const event = p.waitForEvent('download')
    await b('Download .md').click()
    assert.match(await readFile(await (await event).path(), 'utf8'), /\| Linen \| 20 \|/)
    await s.getByLabel('Source table').fill('A,B\n1')
    await s.getByRole('alert').waitFor()
    assert(await b('Download .md').isDisabled())
    await s.getByRole('group', { name: 'Source mode' }).getByRole('button', { name: 'JSON' }).click()
    await s.getByRole('cell', { name: 'River walk' }).waitFor()
  },
  'markdown-brief': async ({ s, p, b }) => {
    await b('Edit brief').click()
    await s.getByLabel('Document title').fill('North desk handoff')
    await b('Save revision').click()
    await s.getByRole('heading', { name: 'North desk handoff' }).waitFor()
    const event = p.waitForEvent('download')
    await b('Download Markdown').click()
    assert.match(await readFile(await (await event).path(), 'utf8'), /^# North desk handoff/)
    await b('Restore previous').click()
    await b('Close brief').click()
    await b('Open brief').click()
    await s.getByRole('heading', { name: 'Field brief: a quieter studio handoff' }).waitFor()
  },
  'data-bars': async ({ s, p, b }) => {
    await b('Bars').click()
    await s.getByRole('img', { name: /Bars chart/ }).waitFor()
    await s.getByText('Chart data · 6 months').click()
    await s.getByLabel('Income for row 1').fill('12')
    await b('Jan').click()
    await s.locator('.art-kpis').last().getByText(/^\$6(\.0)?k$/).waitFor()
    await b('Add row').click()
    await s.getByLabel('Label for row 7').fill('July')
    await s.getByLabel('Value for row 7').fill('11')
    const event = p.waitForEvent('download')
    await b('Export CSV').click()
    assert.match(await readFile(await (await event).path(), 'utf8'), /July,0,11/)
    await b('Close chart').click()
    await b('Open chart artifact').click()
    await b('July').waitFor()
  },
  'chunk-inspector': async ({ s, b }) => {
    await b('Water level').click()
    const pane = s.getByRole('region', { name: 'Paragraph breaks' })
    await pane.getByText('Matched water, level').waitFor()
    assert.equal(await pane.locator('li').count(), 1)
    await b('Show all chunks').click()
    assert.equal(await pane.locator('li').count(), 3)
    await s.getByText('Document and chunk settings').click()
    await s.getByLabel('Source text').fill('Yellow paper.\n\nIndigo proof.')
    await s.getByLabel('Search terms').fill('indigo')
    await b('Compare chunks').click()
    await pane.getByText('Matched indigo').waitFor()
  },
  'document-extract': async ({ s, p, b }) => {
    await s
      .locator('input[type=file]')
      .setInputFiles({
        name: 'schedule.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Arrive 10:45.\nReview at 10:45 or 12:00.'),
      })
    await b('Inspect 10:45').click()
    const reader = s.getByRole('region', { name: 'Matching source lines' })
    assert.equal(await reader.locator('mark').count(), 2)
    const event = p.waitForEvent('download')
    await b('Download matches').click()
    assert.equal(await readFile(await (await event).path(), 'utf8'), '10:45\n12:00')
  },
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
const base = process.argv[2] || 'http://localhost:4197/',
  out = process.env.SCREENSHOT_DIR
if (out) await mkdir(out, { recursive: true })
try {
  await Promise.all(
    Object.entries(checks).map(async ([id, run]) => {
      const p = await browser.newPage({ viewport: { width: 1150, height: 820 } })
      p.setDefaultTimeout(8000)
      try {
        await p.goto(base + '#' + id, { waitUntil: 'domcontentloaded' })
        const s = p.locator('.art-workbench')
        await s.waitFor()
        await p.addStyleTag({ content: '.mast{visibility:hidden}' })
        const b = (name) => s.getByRole('button', { name, exact: true })
        if (out) await s.screenshot({ path: out + '/' + id + '.png' })
        await p.setViewportSize({ width: 390, height: 844 })
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          id + ' initial overflow',
        )
        await run({ p, s, b })
        assert(await s.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), id + ' panel overflow')
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          id + ' after interaction overflow',
        )
        console.log('PASS', id)
      } finally {
        await p.close()
      }
    }),
  )
} finally {
  await browser.close()
}
