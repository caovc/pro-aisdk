import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const checks = {
  'supply-shop': async ({ p, s, b, label }) => {
    await label('Ask about supplies').fill('Drawing supplies under $12')
    await b('Ask assistant').click()
    assert.equal(await s.locator('.lab-product-grid article').count(), 1)
    await b('Details for Graphite pencil set').click()
    await s.getByText('Four grades · natural wood').waitFor()
    await b('Add Graphite pencil set').click()
    await b('Back to shelf').click()
    await label('Shopping for').selectOption('drawing')
    await b('Add Blank field atlas').click()
    await b('Prepare estimate').click()
    await s.getByText('Total $26').waitFor()
    const download = p.waitForEvent('download')
    await b('Download estimate').click()
    assert.match(await readFile(await (await download).path(), 'utf8'), /Total \$26/)
    await b('Remove one Graphite pencil set').click()
    assert(!(await b('Download estimate').count()))
    const uri = await s
      .locator('.lab-photo')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage.slice(5, -2))
    const response = await p.request.get(uri)
    assert.equal(response.status(), 200)
    assert((await response.body()).length > 10000)
  },
  'dispatch-room': async ({ p, s, b, label }) => {
    await label('Run a parallel source check').check()
    await label('Interrupt the first source check').check()
    await b('Run planner step').click()
    await b('Pause workflow').click()
    assert(await b('Run writer step').isDisabled())
    await b('Resume workflow').click()
    await b('Run source check').click()
    await b('Run writer step').click()
    assert(!(await label('Review decision').count()))
    await b('Retry source check').click()
    await label('Review decision').fill('Release the checked brief.')
    await b('Run reviewer step').click()
    const download = p.waitForEvent('download')
    await b('Export handoff').click()
    const text = await readFile(await (await download).path(), 'utf8')
    assert.match(text, /Studio register checked/)
    assert.match(text, /Release the checked brief/)
    await s.getByText('Source check completed after retry').waitFor()
  },
  'knowledge-workbench': async ({ s, b, label }) => {
    await label('Import text file').setInputFiles({
      name: 'workshop.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'The press is ready. Indigo linen is on the upper shelf. Wash the brushes after use.',
      ),
    })
    await b('Index document').click()
    await label('Question').fill('indigo')
    await b('Retrieve passages').click()
    await b('Inspect citation workshop.txt, passage 2').click()
    assert.equal(
      await s.locator('.lab-source-reader mark').innerText(),
      'Indigo linen is on the upper shelf.',
    )
    await s.getByText('Matched terms: indigo').waitFor()
  },
  'team-chat': async ({ p, s, b, label }) => {
    await label('Message').fill('Review the blue proof')
    await b('Send message').click()
    await label('Workspace').selectOption('Reading room')
    assert(!(await s.getByText('Review the blue proof', { exact: true }).count()))
    await label('Workspace').selectOption('Print studio')
    await b('Switch profile').click()
    await b('New profile').click()
    await label('Display name').fill('Map reader')
    await b('Enter workspace').click()
    assert.equal(await s.getByRole('log').innerText(), '')
    await label('Message').fill('Check the river sheet')
    await b('Send message').click()
    await p.reload()
    await s.getByRole('log').getByText('Check the river sheet', { exact: true }).waitFor()
    await b('Switch profile').click()
    await label('Profile').selectOption('guest')
    await b('Enter workspace').click()
    await s.getByRole('log').getByText('Review the blue proof', { exact: true }).waitFor()
    assert(!(await s.getByText('Check the river sheet', { exact: true }).count()))
  },
  'support-desk': async ({ s, b }) => {
    await b('Draft from handbook').click()
    await b('Record & resolve').click()
    await b('Reopen case').click()
    assert(await b('Record & resolve').isEnabled())
  },
  'research-notebook': async ({ s, b }) => {
    await b('Suggest finding').click()
    await b('Add to brief').click()
    await b('Download brief').waitFor()
    assert(await s.getByText('1 finding').isVisible())
  },
  'editorial-studio': async ({ p, b, label }) => {
    await label('Format').selectOption('Field report')
    await b('Build outline').click()
    await label('Section 1').fill('Studio visit')
    await b('Create manuscript').click()
    assert.match(await label('Manuscript').inputValue(), /## Studio visit/)
    const download = p.waitForEvent('download')
    await b('Download manuscript').click()
    assert.match(await readFile(await (await download).path(), 'utf8'), /## Studio visit/)
  },
}
const base = process.argv[2] || 'http://localhost:4197',
  out = process.env.TEMPLATE_SCREENSHOTS
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || process.env.CHROMIUM || chromium.executablePath(),
  args: ['--no-sandbox'],
})
const failures = []
try {
  await Promise.all(
    Object.entries(checks).map(async ([id, check]) => {
      const p = await browser.newPage({ viewport: { width: 1200, height: 860 } })
      p.setDefaultTimeout(9000)
      try {
        const errors = []
        p.on('pageerror', (e) => errors.push(e.message))
        await p.goto(new URL('#' + id, base.endsWith('/') ? base : base + '/').href, { waitUntil: 'domcontentloaded' })
        const s = p.locator('.lab-template')
        await s.waitFor()
        const b = (name) => s.getByRole('button', { name, exact: true }),
          label = (name) => s.getByLabel(name, { exact: true })
        if (out) await s.screenshot({ path: out + '/' + id + '.png' })
        await check({ p, s, b, label })
        if (out) await s.screenshot({ path: out + '/' + id + '-after.png' })
        await p.setViewportSize({ width: 390, height: 844 })
        await s.scrollIntoViewIfNeeded()
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        assert.deepEqual(errors, [])
        console.log('PASS', id)
      } catch (e) {
        failures.push(id)
        console.error('FAIL', id, e.message)
      } finally {
        await p.close()
      }
    }),
  )
} finally {
  await browser.close()
}
if (failures.length) process.exitCode = 1
