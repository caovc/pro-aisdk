import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(7000)
  await page.clock.setFixedTime(new Date('2026-12-05T09:00:00Z'))
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const names = ['schedule-card', 'spend-breakdown', 'edit-before-run', 'decision-inbox', 'connector-sync']
  const open = id => page.goto(new URL('#' + id, site).href)
  const button = name => page.getByRole('button', { name, exact: true })
  const field = name => page.getByLabel(name, { exact: true })
  const text = value => page.getByText(value, { exact: true })

  await open('schedule-card')
  await text('Mon, Dec 7 · 09:00').waitFor()
  await field('Frequency').selectOption('daily')
  await field('Local time').fill('10:00')
  await text('Sat, Dec 5 · 10:00').waitFor()
  await field('Time zone').selectOption('Asia/Shanghai')
  await text('Sun, Dec 6 · 10:00').waitFor()
  await button('Run now').click()
  await text('Manual run').waitFor()
  await field('Enabled').uncheck()
  await text('Schedule paused.').waitFor()

  await open('spend-breakdown')
  const chart = page.getByRole('list', { name: 'Daily grouped charges' })
  await chart.waitFor()
  assert.equal(await chart.getByRole('listitem').count(), 10)
  await field('Period').selectOption('4')
  assert.equal(await chart.getByRole('listitem').count(), 4)
  const workloadSegments = await chart.locator('.aui-spend-column span').evaluateAll(elements => elements.map(el => el.style.height))
  await field('Group by').selectOption('Model')
  await chart.getByRole('img', { name: /Swift.*Focus/ }).first().waitFor()
  const modelSegments = await chart.locator('.aui-spend-column span').evaluateAll(elements => elements.map(el => el.style.height))
  assert.notDeepEqual(modelSegments, workloadSegments)
  const totals = page.getByRole('region', { name: 'Spend breakdown' }).getByRole('status')
  const all = await totals.textContent()
  await field('Model').selectOption('Swift')
  assert.notEqual(await totals.textContent(), all)

  await open('edit-before-run')
  await field('Feedback source').fill('')
  assert.ok(await button('Use these instructions').isDisabled())
  await field('Feedback source').fill('Support notes')
  await field('Report destination').selectOption('Review inbox')
  await field('Include anonymized quotes').check()
  await button('Use these instructions').click()
  await text('Run queued locally.').waitFor()
  await text('Support notes').waitFor()
  await text('Review inbox').waitFor()
  await text('Yes').waitFor()
  await button('Review another run').click()
  await button('Decline run').click()
  await text('Run declined.').waitFor()

  await open('decision-inbox')
  await text('medium impact').waitFor()
  await button('Next request').click()
  await text('Editorial archive').waitFor()
  await button('Decline archive draft').click()
  await text('Release channel').waitFor()
  await button('Decided (1)').click()
  await text('declined').waitFor()

  await open('connector-sync')
  const archive = page.getByRole('region', { name: 'Connector sync' }).filter({ hasText: 'Incident archive' })
  await archive.getByRole('button', { name: 'Retry sync' }).click()
  assert.equal(await archive.getByRole('status').textContent(), 'running')
  await archive.getByText('9 indexed documents').waitFor()
  await button('Sync all').click()
  await text('3 of 3 up to date').waitFor()
  await text('31 indexed · UTC').waitFor()

  for (const name of names) {
    await open(name)
    await page.locator('.preview > *').first().waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' fits mobile')
  }
  assert.deepEqual(errors, [])
  console.log('Verified five refined operations demos at mobile width.')
} finally {
  await browser?.close()
  await server?.close()
}
