import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createWorkflowServer } from '../../../server/workflow-runs.mjs'

const dir = await mkdtemp(join(tmpdir(), 'fieldwork-wdk-ui-'))
const api = createWorkflowServer({ filename: join(dir, 'runs.sqlite'), interval: 170 })
api.listen(0, '127.0.0.1')
await once(api, 'listening')
let site, browser
try {
  site = await preview({
    base: process.env.SMOKE_BASE_PATH || '/pro-aisdk/', build: { outDir: process.env.WDK_BUILD || 'dist' },
    preview: { host: '127.0.0.1', port: 0, proxy: { '/api/workflow-runs': 'http://127.0.0.1:' + api.address().port } },
  })
  const base = site.resolvedUrls.local[0]
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const errors = []
  function watch(page) {
    page.on('pageerror', issue => errors.push(issue.message))
    page.setDefaultTimeout(12000)
    return page
  }
  const desktop = watch(await browser.newPage({ viewport: { width: 1360, height: 900 } }))
  const mobile = watch(await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }))
  async function open(page, slug) {
    await page.goto(base + '#free-wdk-workflows-' + slug)
    const worker = page.locator('.fwk-worker')
    if (!await worker.evaluate(el => el.open)) await worker.locator(':scope > summary').click()
    return worker
  }
  const button = (panel, name) => panel.getByRole('button', { name, exact: true })
  const start = panel => button(panel, 'Start worker run').click()
  async function verify(panel, expression) {
    await panel.getByText('Worker complete', { exact: true }).waitFor()
    assert.match(await panel.getByRole('region', { name: 'Worker handoff' }).innerText(), expression)
    const keys = await panel.locator('li[data-key]').evaluateAll(items => items.map(el => el.dataset.key))
    assert.equal(keys.length, new Set(keys).size)
    assert.ok(keys.includes('finish/1'))
    assert.ok(await panel.page().evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    return keys
  }

  // A lost submission response preserves its original ID and options for a retry.
  const initiator = watch(await browser.newPage())
  let worker = await open(initiator, 'evaluator-workflow')
  await initiator.getByLabel('Target language').selectOption('fr')
  let submitted
  await initiator.route('**/api/workflow-runs/wdk', async route => {
    submitted = route.request().postDataJSON()
    await route.fetch()
    await route.abort('failed')
  }, { times: 1 })
  await start(worker)
  // Reads may already have recovered the response from the stored id. If the
  // first poll gets there, the same id still reconnects from an unrelated tab.
  await worker.getByText('Worker running', { exact: true }).waitFor()
  const id = await worker.getByLabel('Worker run ID').innerText()
  assert.equal(id, submitted.id)
  await button(worker, 'Pause worker').click()
  await worker.getByText('Worker paused', { exact: true }).waitFor()
  const share = await worker.getByRole('link', { name: 'Open this run in another browser' }).getAttribute('href')
  await initiator.close()
  await mobile.goto(share)
  worker = mobile.locator('.fwk-worker')
  await worker.getByText('Worker paused', { exact: true }).waitFor()
  await worker.getByText('Submitted input', { exact: true }).click()
  await worker.getByText('French · Partial glossary').waitFor()
  await button(worker, 'Resume worker').click()
  assert.ok((await verify(worker, /étiquetées.*midi/)).includes('evaluate/2'))

  worker = await open(desktop, 'orchestrator-worfklow')
  await desktop.getByLabel('Work request').fill('Create a shift guide\nArchive the old note\nCheck with Lee')
  await start(worker)
  await verify(worker, /Needs clarification: Check with Lee/)
  assert.equal(await worker.locator('[data-key="update/1"]').getAttribute('data-state'), 'skipped')

  worker = await open(mobile, 'parallel-worfklow')
  await start(worker)
  const parallelKeys = await verify(worker, /Maintainability:/)
  assert.ok(parallelKeys.length >= 6)
  await button(worker, 'Start new worker run').click()
  const cancelId = await worker.getByLabel('Worker run ID').innerText()
  const reconnect = await open(desktop, 'parallel-worfklow')
  await reconnect.getByLabel('Restore a run by ID').fill(cancelId)
  await button(reconnect, 'Restore run').click()
  await button(reconnect, 'Cancel worker').click()
  await reconnect.getByText('Worker cancelled', { exact: true }).waitFor()
  await mobile.reload()
  worker = await open(mobile, 'parallel-worfklow')
  await worker.getByText('Worker cancelled', { exact: true }).waitFor()
  assert.equal(await worker.getByRole('region', { name: 'Worker handoff' }).count(), 0)

  worker = await open(desktop, 'routing-worfklow')
  await desktop.getByLabel('Visitor question').fill('An upload error happened after editing the application on mobile at the weekend.')
  await start(worker)
  await verify(worker, /Include when it happened and what you already tried/)
  assert.equal(await worker.locator('[data-key="technical/1"]').getAttribute('data-state'), 'done')
  assert.equal(await worker.locator('[data-key="refund/1"]').getAttribute('data-state'), 'skipped')

  worker = await open(mobile, 'sequential-worfklow')
  await mobile.getByLabel('Event brief').fill('The morning fieldwork seminar')
  await start(worker)
  const sequential = await verify(worker, /morning fieldwork seminar.*Register at the workshop desk/)
  assert.ok(sequential.includes('rewrite/1') && sequential.includes('gate/2'))
  assert.deepEqual(errors, [])
  console.log('Five SQLite-backed WDK workflows passed desktop and mobile Chromium, including lost receipt recovery, detached resume and cancellation.')
} finally {
  await browser?.close()
  await site?.close()
  await new Promise(resolve => api.close(resolve))
  await rm(dir, { recursive: true })
}
