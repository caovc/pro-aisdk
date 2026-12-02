import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
const slugs = ['evaluator-workflow', 'orchestrator-worfklow', 'parallel-worfklow', 'routing-worfklow', 'sequential-worfklow']
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  desktop.setDefaultTimeout(8000)
  const errors = []
  desktop.on('pageerror', error => errors.push(error.message))
  async function open(slug, page = desktop) {
    await page.goto(new URL('#free-wdk-workflows-' + slug, site).href)
    const panel = page.locator('.fwk-preview')
    await panel.getByRole('heading', { level: 3 }).waitFor()
    return panel
  }
  const actions = (panel, name) => panel.getByRole('button', { name, exact: true })
  const message = (panel, name) => panel.getByText(name, { exact: true })
  const result = panel => panel.getByRole('region', { name: 'Workflow output' })
  const stage = (panel, title) => panel.getByRole('button', { name: new RegExp('^' + title) })
  const run = panel => actions(panel, 'Run workflow').click()
  const rerun = panel => actions(panel, 'Run again').click()
  const complete = panel => panel.getByRole('status').getByText('Workflow complete', { exact: true }).waitFor()
  const trace = panel => panel.locator('.fwk-trace li').evaluateAll(rows => rows.map(row =>
    [row.querySelector('strong')?.textContent, row.querySelector('span')?.textContent].join(':'),
  ))

  let sample = await open('evaluator-workflow')
  await sample.getByLabel('Target language').selectOption('fr')
  await run(sample)
  await complete(sample)
  await result(sample).getByText('Posez les enveloppes étiquetées sur la table avant midi.', { exact: true }).waitFor()
  await stage(sample, 'Evaluate terms').focus()
  await desktop.keyboard.press('Enter')
  const evidence = sample.getByRole('region', { name: 'Step details' })
  await evidence.getByText('1 of 3 glossary terms present.', { exact: true }).waitFor()
  await evidence.getByText('3 of 3 glossary terms present after revision.', { exact: true }).waitFor()
  await sample.getByLabel('Source sentence').selectOption({ label: 'Seed packets' })
  await message(sample, 'Leave two seed packets beside the garden gate.').waitFor()
  await sample.getByLabel('Include all glossary terms in the first draft').check()
  await rerun(sample)
  await complete(sample)
  await result(sample).getByText('Laissez deux sachets de graines près du portail du jardin.', { exact: true }).waitFor()
  assert.equal(await stage(sample, 'Improve translation').getAttribute('data-state'), 'skipped')
  const passingTrace = await trace(sample)
  assert.equal(passingTrace.filter(row => row === 'Evaluate terms:Complete').length, 1)

  sample = await open('orchestrator-worfklow')
  await sample.getByLabel('Work request').fill('Create a sign-in card\nArchive the old briefing\nCheck with the team')
  await run(sample)
  await complete(sample)
  const coordinatorTrace = await trace(sample)
  assert.ok(coordinatorTrace.indexOf('Review retirement:Running') < coordinatorTrace.indexOf('Prepare new material:Complete'))
  assert.equal(await stage(sample, 'Plan modifications').getAttribute('data-state'), 'skipped')
  assert.match(await result(sample).innerText(), /Needs clarification: Check with the team/)
  await stage(sample, 'Prepare new material').click()
  await sample.getByRole('region', { name: 'Step details' }).getByText('Proposed: Create a sign-in card').waitFor()

  sample = await open('parallel-worfklow')
  await run(sample)
  await complete(sample)
  const reviewTrace = await trace(sample)
  assert.deepEqual(reviewTrace.slice(2, 5), ['Input boundaries:Running', 'Efficiency:Running', 'Maintainability:Running'])
  assert.ok(reviewTrace.indexOf('Combine findings:Running') > reviewTrace.indexOf('Maintainability:Complete'))
  assert.match(await result(sample).innerText(), /Avoid sorting the filtered values/)
  assert.match(await result(sample).innerText(), /Maintainability: Add a short note/)

  sample = await open('routing-worfklow')
  await run(sample)
  await complete(sample)
  assert.equal(await stage(sample, 'General questions').getAttribute('data-state'), 'skipped')
  assert.equal(await stage(sample, 'Returns').getAttribute('data-state'), 'done')
  assert.equal(await stage(sample, 'Technical support').getAttribute('data-state'), 'skipped')
  await sample.getByLabel('Visitor question').fill('An upload error started after I submitted a revised application on the weekend.')
  await rerun(sample)
  await complete(sample)
  assert.equal(await stage(sample, 'Technical support').getAttribute('data-state'), 'done')
  assert.match(await result(sample).innerText(), /Include when it happened and what you already tried/)

  sample = await open('sequential-worfklow')
  await run(sample)
  await sample.getByRole('status').getByText('Workflow running', { exact: true }).waitFor()
  await actions(sample, 'Stop workflow').click()
  await message(sample, 'Workflow stopped').waitFor()
  assert.equal(await stage(sample, 'Accept input').getAttribute('data-state'), 'stopped')
  assert.equal(await result(sample).count(), 0)
  await rerun(sample)
  await complete(sample)
  assert.equal(await stage(sample, 'Revise the notice').getAttribute('data-state'), 'done')
  assert.match(await result(sample).innerText(), /Register at the workshop desk/)
  await sample.getByLabel('Include a registration instruction in the first draft').check()
  await rerun(sample)
  await complete(sample)
  assert.equal(await stage(sample, 'Revise the notice').getAttribute('data-state'), 'skipped')

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  mobile.on('pageerror', error => errors.push(error.message))
  for (const slug of slugs) {
    await open(slug, mobile)
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), slug + ' fits on mobile')
  }
  assert.deepEqual(errors, [])
  console.log('Five local Workflow DevKit previews passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
