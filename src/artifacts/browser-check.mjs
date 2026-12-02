import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

async function readDownload(page, button) {
  const pending = page.waitForEvent('download')
  await button.click()
  return readFile(await (await pending).path(), 'utf8')
}
const upload = (name, content, mimeType = 'text/plain') => ({ name, mimeType, buffer: Buffer.from(content) })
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
    const records = Array.from({ length: 9 }, (_, i) => ({ id: i, details: { checked: i === 8, tags: [null, 'note'] } }))
    await s.getByLabel('Import a table').setInputFiles(upload('work.json', JSON.stringify(records), 'application/json'))
    await s.getByRole('group', { name: 'Write as' }).getByRole('button', { name: 'JSON' }).click()
    await b('Next rows').click()
    await s.getByRole('cell', { name: '8', exact: true }).waitFor()
    assert.deepEqual(JSON.parse(await readDownload(p, b('Download .json'))), records)
    await s.getByLabel('Import a table').setInputFiles(upload('cases.tsv', 'Case\tNotes\nB12\t"Line one\nLine two"'))
    await s.getByText('Detected separator · tab').waitFor()
    await s.getByLabel('JSON output').selectOption('records')
    assert.deepEqual(JSON.parse(await readDownload(p, b('Download .json'))), [{ Case: 'B12', Notes: 'Line one\nLine two' }])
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
    await s.getByText('Import and revision history').click()
    const md = '# Pulp log\n\n## Material\n\n- **Cotton** and linen\n\n| Lot | Count |\n| --- | --- |\n| A1 | 2 |\n'
    await s.getByLabel('Open Markdown file').setInputFiles(upload('pulp.md', md, 'text/markdown'))
    await s.getByLabel('Markdown document').waitFor()
    await b('Save revision').click()
    await p.reload()
    await s.getByRole('heading', { name: 'Pulp log' }).waitFor()
    await s.locator('strong').getByText('Cotton', { exact: true }).waitFor()
    await s.getByRole('cell', { name: 'A1' }).waitFor()
    assert.equal(await readDownload(p, b('Download Markdown')), md)
    await s.getByText('Import and revision history').click()
    await s.getByLabel('Saved revision').selectOption('1')
    await s.getByRole('heading', { name: 'North desk handoff' }).waitFor()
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
    await s.getByText('Chart data · 7 months').click()
    await s.getByLabel('Import statement CSV or TSV').setInputFiles(upload('charges.csv','Date,Amount\n2026-02-11,-250\n2026-01-01,2000\n2026-01-04,-725'))
    await s.getByText('Imported 2 periods from charges.csv.').waitFor()
    const csv = await readDownload(p, b('Export CSV'))
    assert.match(csv, /2026-01,2,0.725/)
    await s.getByRole('region', { name: 'Period breakdown' }).getByRole('cell', { name: '$725', exact: true }).waitFor()
    assert.match(csv, /2026-02,0,0.25/)
    await s.getByLabel('Import statement CSV or TSV').setInputFiles(upload('invalid.csv','Date,Amount\n2026-02-30,10'))
    await s.getByRole('alert').getByText(/valid YYYY-MM-DD/).waitFor()
    assert.equal(await readDownload(p, b('Export CSV')), csv)
    await p.reload()
    await b('2026-02').click()
    await s.getByRole('region', { name:'Period breakdown' }).getByRole('row', { name:/2026-02/ }).waitFor()
  },
  'chunk-inspector': async ({ s, p, b }) => {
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
    await s.getByLabel('Source text').fill('Walk down to the river.\n\nThe orchard has many trees.')
    await s.getByLabel('Import word vectors').setInputFiles(upload('local.vec', '3 2\norchard 1 0\ngrove .95 .05\nriver 0 1'))
    await s.getByText(/local.vec · 3 tokens/).waitFor()
    await s.getByLabel('Search terms').fill('grove')
    await b('Compare chunks').click()
    await pane.getByText('The orchard has many trees.', { exact: false }).first().waitFor()
    await s.getByText('Retrieval benchmark').click()
    await s.getByLabel('Labeled queries (JSON)').fill('[{"query":"grove","passage":"orchard"},{"query":"unknown","passage":"river"}]')
    await b('Score strategies').click()
    const scored = JSON.parse(await readDownload(p, b('Export benchmark JSON')))
    assert.equal(scored.method, 'vectors')
    assert.deepEqual(scored.results.find(x => x.strategy === 'Paragraph breaks').queries.map(q => q.rank), [1, null])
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
    const input = s.locator('input[type=file]')
    await input.setInputFiles(fileURLToPath(new URL('../display-patterns/field-station-brief.pdf', import.meta.url)))
    await s.getByText('field-station-brief.pdf', { exact: true }).waitFor()
    await b('Inspect 10:30').click()
    await s.getByRole('region', { name: 'Matching source lines' }).getByText(/Page 1 · Line/).waitFor()
    let evidence = JSON.parse(await readDownload(p, b('Export evidence JSON')))
    assert.equal(evidence.occurrences.find(m => m.value === '10:30').page, 1)
    await input.setInputFiles(fileURLToPath(new URL('../display-patterns/west-pier-scan.pdf', import.meta.url)))
    await s.getByText(/west-pier-scan.pdf · OCR on 1 page/).waitFor({ timeout: 75000 })
    assert.match(await s.getByLabel('Document', { exact: true }).inputValue(), /blue lantern/i)
    await s.getByLabel('Document', { exact: true }).fill('Paid £25.80 on 2026-02-28. Ignored 2026-02-30.')
    await s.getByLabel('Extract', { exact: true }).selectOption('dates')
    assert.equal((await readDownload(p, b('Download matches'))).trim(), '2026-02-28')
    await s.getByLabel('Extract', { exact: true }).selectOption('money')
    evidence = JSON.parse(await readDownload(p, b('Export evidence JSON')))
    assert.equal(evidence.occurrences[0].value, '£25.80')
    assert.equal(evidence.occurrences[0].page, null)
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
        if (out) await s.screenshot({ path: out + '/' + id + '-390.png' })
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
