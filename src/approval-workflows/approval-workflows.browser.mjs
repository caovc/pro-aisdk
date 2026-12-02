import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
const ids = ['ai-workflow-basic', 'agent-agent-workflow', 'eve-approval-operations-agent', 'ai-human-in-the-loop-agentic-context-builder']
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const open = async (id, browserPage = page) => {
    await browserPage.goto(new URL('#' + id, site).href)
    const panel = browserPage.locator('.fwa-panel')
    await panel.waitFor()
    return panel
  }
  const button = (panel, name) => panel.getByRole('button', { name, exact: true })
  const shown = (panel, text) => panel.getByText(text, { exact: true }).waitFor()

  let panel = await open(ids[0])
  await panel.getByLabel('Website URL').fill('https://unknown.example')
  await button(panel, 'Start analysis').click()
  await panel.getByRole('alert').waitFor()
  await button(panel, 'Trailnotes volunteer desk').click()
  await button(panel, 'Start analysis').click()
  await button(panel, 'Pause').click()
  await shown(panel, 'Analysis paused')
  const doneBefore = await panel.locator('li[data-status=Complete]').count()
  await page.waitForTimeout(540)
  assert.equal(await panel.locator('li[data-status=Complete]').count(), doneBefore)
  await button(panel, 'Resume').click()
  await shown(panel, 'Analysis complete')
  await panel.getByRole('region', { name: 'Website analysis result' }).getByText(/Read the orientation notes/).waitFor()

  panel = await open(ids[1])
  await panel.getByText('Research settings', { exact: true }).click()
  await panel.getByLabel('Maximum sources').selectOption('1')
  await button(panel, 'Equipment readiness').click()
  await button(panel, 'Start research').click()
  await shown(panel, 'Research complete')
  await panel.locator('li').filter({ hasText: 'Collect references' }).getByText('Stage output', { exact: true }).click()
  await shown(panel, '1 matching notebook entry for “Equipment readiness”.')
  await panel.getByRole('region', { name: 'Research result' }).getByText(/checked hand tools/).waitFor()

  panel = await open(ids[2])
  await shown(panel, 'Waiting for approval')
  await page.reload()
  await shown(panel, 'Waiting for approval')
  await shown(panel.getByRole('region', { name: 'Pending operation' }), '$250.00')
  await button(panel, 'Decline operation').click()
  await shown(panel, 'Declined and recorded')
  await panel.getByLabel('Target workspace').selectOption('Garden')
  await button(panel, 'Submit operation').click()
  await panel.getByRole('alert').getByText(/belongs to the Library workspace/).waitFor()
  await panel.getByLabel('Target workspace').selectOption('Library')
  await panel.getByLabel('Deposit amount').fill('60')
  await panel.getByLabel('Request note').fill('Release the smaller room deposit.')
  await button(panel, 'Submit operation').click()
  await panel.getByRole('status').getByText('Recorded under policy', { exact: true }).waitFor()
  await panel.getByRole('combobox', { name: /^Operation/ }).selectOption('organizer')
  await panel.getByLabel('Request note').fill('Name the backup coordinator.')
  await button(panel, 'Submit operation').click()
  await shown(panel, 'Waiting for approval')
  await button(panel, 'Approve operation').click()
  await shown(panel, 'Approved and recorded')
  await panel.getByLabel('Request note').fill('Update the coordinator spelling.')
  await button(panel, 'Submit operation').click()
  await panel.getByRole('status').getByText('Recorded under policy', { exact: true }).waitFor()

  panel = await open(ids[3])
  await button(panel, 'Start context draft').click()
  await shown(panel, 'Sample website reviewed')
  assert.equal(await panel.getByLabel('Organization').inputValue(), 'Seedworks library workshops')
  await panel.getByLabel('Target audience').fill('Weekend volunteers')
  await button(panel, 'Pause questions').click()
  await shown(panel, 'Questions paused')
  await button(panel, 'Resume questions').click()
  assert.equal(await panel.getByLabel('Target audience').inputValue(), 'Weekend volunteers')
  await button(panel, 'Continue with this context').click()
  await shown(panel.getByRole('region', { name: 'Outreach profile result' }), 'Weekend volunteers')
  await button(panel, 'Revise the context').click()
  await panel.getByLabel('Primary action').fill('   ')
  await button(panel, 'Continue with this context').click()
  await panel.getByRole('alert').waitFor()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  mobile.on('pageerror', error => errors.push(error.message))
  for (const id of ids) {
    await open(id, mobile)
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), id + ' fits on mobile')
  }
  assert.deepEqual(errors, [])
  console.log('Four workflow and approval blocks passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
