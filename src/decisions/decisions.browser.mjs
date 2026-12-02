import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const origin = process.env.SMOKE_SITE_URL ?? process.env.DEMO_URL ?? process.argv[2] ?? 'http://127.0.0.1:4173/'
const captureDir = process.env.DECISIONS_SCREENSHOTS
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', args: ['--no-sandbox'] })
const ids = ['confidence-router', 'composite-scorecard', 'best-of-n-judge', 'output-verifier', 'loop-breaker', 'email-tags', 'entity-resolution', 'table-query']
const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } })
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const preview = page.locator('.decision-sheet')

const open = async (id, capture) => {
  await page.goto(origin + '#' + id)
  await preview.waitFor()
  if (captureDir && capture) {
    await page.evaluate(() => document.fonts.ready)
    await preview.screenshot({ path: `${captureDir}/${id}-${capture}.png` })
  }
}
const button = (name) => preview.getByRole('button', { name, exact: true })
const text = (pattern) => preview.getByText(pattern).first().waitFor()
const panel = (title) => preview.getByRole('region', { name: title, exact: true })

try {
  if (captureDir) await mkdir(captureDir, { recursive: true })
  await open('confidence-router', 'desktop')
  await button('Route request').click()
  await panel('Logistics inbox').getByText(/check the parcel/).waitFor()
  await button('Ambiguous').click()
  await button('Route request').click()
  await panel('Manual review inbox').getByText(/parcel payment/).waitFor()
  await button('Billing question').click()
  await preview.getByRole('slider', { name: 'Minimum routing score' }).press('End')
  assert.match(await panel('Routing decision').locator('output').innerText(), /Manual review/)
  await preview.getByLabel('Incoming request').fill('  ')
  assert.equal(await button('Route request').isEnabled(), false)

  await open('composite-scorecard', 'desktop')
  assert.match(await preview.locator('output').innerText(), /Pass · 100/)
  await button('One line').click()
  await button('Assess note').click()
  assert.match(await preview.locator('output').innerText(), /Needs review/)
  await preview.getByText('Adjust criteria', { exact: true }).click()
  for (const name of ['Grounding', 'Clarity', 'Coverage']) await preview.getByRole('slider', { name: name + ' weight' }).press('Home')
  await text('Choose at least one positive weight.')

  await open('best-of-n-judge', 'desktop')
  await button('Tie').click()
  const ranking = preview.getByRole('list', { name: 'Candidate rankings' }).getByRole('listitem')
  assert.match(await ranking.first().innerText(), /Winner.*\nPaper and pencil\./)
  assert.match(await ranking.nth(1).innerText(), /Pencil and paper\./)
  await preview.getByText('Edit rubric and candidate responses').click()
  await preview.getByLabel('Candidate responses', { exact: false }).fill('')
  await text('Add a candidate response to evaluate it.')

  await open('output-verifier', 'desktop')
  await text('Unknown source: R3')
  await button('Try source-backed draft').click()
  await text('Ready to show · revised draft')
  assert.equal(await button('Try source-backed draft').count(), 0)
  await button('Low confidence').click()
  await text('Response withheld')
  assert.equal(await panel('Verification').getByText(/The studio opens at noon/).count(), 0)
  await preview.getByText('Edit response JSON and source IDs').click()
  await preview.getByLabel('Assistant response JSON').fill('{')
  await text('Invalid JSON syntax')
  await button('Booking cutoff').click()
  await text(/Reservations close at 4:30 PM/)

  await open('loop-breaker', 'desktop')
  await button('Run example trace').click()
  await text('Stopped · task complete')
  await button('Repeating lookup').click()
  await button('Run example trace').click()
  await text(/Repeated sequence/)
  assert.equal(await preview.getByRole('list', { name: 'Executed calls' }).getByRole('listitem').count(), 4)
  await preview.getByText('Edit or append tool calls').click()
  assert.equal(await button('Append call').isEnabled(), false)
  await button('Exhausted budget').click()
  await preview.getByRole('slider', { name: 'Step budget' }).press('Home')
  await button('Run example trace').click()
  await text(/Step budget reached/)
  assert.equal(await preview.getByRole('list', { name: 'Executed calls' }).getByRole('listitem').count(), 1)

  await open('email-tags', 'desktop')
  await button('Tag inbox').click()
  await button('Billing').click()
  await text('2 of 5 messages')
  assert.equal(await panel('Sample inbox').locator('.decision-mail').count(), 2)
  await button('Unclassified').click()
  await text('Fall reading list')
  await preview.getByRole('button', { name: /Fall reading list/ }).click()
  await preview.getByLabel('Subject').fill('Urgent meeting')
  await text('No messages carry this tag.')
  await button('Scheduling').click()
  await text('2 of 5 messages')

  await open('entity-resolution', 'desktop')
  await button('Find matches').click()
  await text(/4 candidate pairs/)
  const matchingRow = panel('Matching candidates').getByRole('listitem').filter({ hasText: 'East Café ↔ East Cafe' })
  await matchingRow.getByRole('button', { name: 'Link' }).click()
  await text(/1 linked/)
  await matchingRow.getByRole('button', { name: 'Undo' }).click()
  await matchingRow.getByRole('button', { name: 'Skip' }).click()
  await matchingRow.getByText(/Skipped/).waitFor()
  await preview.getByRole('slider', { name: 'Minimum similarity' }).press('End')
  await button('Find matches').click()
  await text(/3 candidate pairs/)
  await button('Compare source duplicates').click()
  await button('Find matches').click()
  await text(/1 candidate pair · 0 linked/)

  await open('table-query', 'desktop')
  await button('West notebook').click()
  await text(/1 row · total stock value \$84/)
  assert.equal(await preview.locator('tbody tr').count(), 1)
  await button('Show nonmatches').click()
  assert.equal(await preview.locator('tbody tr[data-matches="false"]').count(), 5)
  await preview.getByLabel('Site', { exact: true }).selectOption('North')
  await text('No stock matches these filters.')
  await button('Reset query').click()
  await preview.getByLabel('Sort by').selectOption('quantity')
  assert.match(await preview.locator('tbody tr').first().innerText(), /Pencil/)

  await page.setViewportSize({ width: 390, height: 844 })
  for (const id of ids) {
    await open(id, 'mobile')
    const widths = await page.evaluate(() => {
      const root = document.documentElement
      return { viewport: root.clientWidth, scroll: root.scrollWidth }
    })
    assert.equal(widths.scroll, widths.viewport, id + ' overflows at 390px')
  }
  assert.deepEqual(errors, [])
  console.log('All 8 decision routes passed desktop interaction and mobile viewport tests.')
} finally {
  await browser.close()
}
