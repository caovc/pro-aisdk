import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const errors = []
  desktop.on('pageerror', error => errors.push(error.message))
  desktop.setDefaultTimeout(7000)
  const open = (id, page = desktop) => page.goto(new URL('#' + id, site).href)

  await open('file-diff')
  const diff = desktop.getByRole('region', { name: 'File diff' })
  await diff.getByText('3 files in review').waitFor()
  const recipients = diff.getByRole('article', { name: 'src/recipients.ts' })
  const removed = recipients.locator('[data-change=removed]')
  const added = recipients.locator('[data-change=added]').first()
  assert.deepEqual(await removed.locator('.aui-diff-num').allTextContents(), ['8', ''])
  assert.deepEqual(await added.locator('.aui-diff-num').allTextContents(), ['', '8'])
  await diff.getByLabel('Changes only').check()
  assert.equal(await diff.locator('[data-change=same]').count(), 0)
  await recipients.getByRole('button', { name: 'Copy diff for src/recipients.ts' }).click()
  await recipients.getByText('Diff copied.').waitFor()
  assert.match(await desktop.evaluate(() => navigator.clipboard.readText()), /^--- a\/src\/recipients\.ts\n\+\+\+ b\/src\/recipients\.ts\n@@ -7,3 \+7,4 @@/)
  const docs = diff.getByRole('article', { name: 'docs/digest.md' })
  const toggle = docs.getByRole('button', { name: 'docs/digest.md', exact: true })
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  await toggle.click()
  await docs.getByText('The release team receives one brief each weekday.', { exact: true }).waitFor()

  const firstPatch = '--- a/brief.md\n+++ b/brief.md\n@@ -1 +1 @@\n-old\n+new\n@@ -5 +5 @@\n-context\n+expanded\n'
  const secondPatch = '--- /dev/null\n+++ b/other.md\n@@ -0,0 +1 @@\n+added\n'
  const input = desktop.getByLabel('Choose a unified patch')
  await input.setInputFiles({ name: 'working.patch', mimeType: 'text/plain', buffer: Buffer.from(firstPatch + secondPatch) })
  await diff.getByText('2 files in review').waitFor()
  const brief = diff.getByRole('article', { name: 'brief.md' })
  assert.equal(await brief.locator('.aui-diff-hunk').count(), 2)
  assert.deepEqual(await brief.locator('[data-change=added]').last().locator('.aui-diff-num').allTextContents(), ['', '5'])
  await brief.getByRole('button', { name: 'Accept brief.md' }).click()
  await desktop.reload()
  const accept = brief.getByRole('button', { name: 'Accept brief.md' })
  await accept.waitFor()
  assert.equal(await accept.getAttribute('aria-pressed'), 'true')
  const download = desktop.waitForEvent('download')
  await desktop.getByRole('button', { name: 'Download accepted patch' }).click()
  assert.equal(await readFile(await (await download).path(), 'utf8'), firstPatch)
  await input.setInputFiles({ name: 'bad.patch', mimeType: 'text/plain', buffer: Buffer.from('This is not a text patch.') })
  await desktop.getByText('Choose a unified text diff with file and hunk headers.').waitFor()
  await diff.getByText('2 files in review').waitFor()
  await desktop.getByRole('button', { name: 'Show sample files' }).click()
  await diff.getByText('3 files in review').waitFor()

  await open('test-run-result')
  const tests = desktop.getByRole('region', { name: 'Test results' })
  const output = tests.getByRole('article', { name: 'Digest output' })
  const schedule = tests.getByRole('article', { name: 'Schedule checks' })
  await tests.getByText('1 passed · 2 failed · 1 skipped', { exact: true }).waitFor()
  await output.getByText('["Release desk"]', { exact: true }).waitFor()
  await output.getByText('["Release desk","Release desk"]', { exact: true }).waitFor()
  await schedule.getByText('09:00', { exact: true }).waitFor()
  await schedule.getByText('10:00', { exact: true }).waitFor()
  await desktop.getByLabel('Normalize recipients').check()
  await output.getByRole('button', { name: 'Rerun Rejects duplicate recipients' }).click()
  await tests.getByText('2 passed · 1 failed · 1 skipped', { exact: true }).waitFor()
  await tests.getByLabel('Failures only').check()
  assert.equal(await output.count(), 0)
  await desktop.getByLabel('Use UTC for schedule').check()
  await tests.getByRole('button', { name: 'Rerun failed' }).click()
  await tests.getByText('3 passed · 0 failed · 1 skipped', { exact: true }).waitFor()
  await tests.getByText('No test results in this view.').waitFor()

  await open('agent-run-tree')
  const tree = desktop.getByRole('region', { name: 'Run tree' })
  await tree.getByText('0.8 s · 320 tokens', { exact: true }).waitFor()
  await tree.getByText('projectId', { exact: true }).waitFor()
  await tree.getByText('Fetch project updates', { exact: true }).click()
  await tree.getByText('Five active projects', { exact: true }).waitFor()
  await desktop.clock.install()
  await tree.getByRole('button', { name: 'Replay trace' }).click()
  await tree.getByText('Step 1 of 3: Fetch project updates', { exact: true }).waitFor()
  await desktop.clock.runFor(600)
  await tree.getByText('Step 2 of 3: Review flagged events', { exact: true }).waitFor()
  await tree.getByRole('button', { name: 'Stop replay' }).click()
  await desktop.clock.runFor(2000)
  assert.equal(await tree.getByText('Trace replay complete.').count(), 0)
  await tree.getByRole('button', { name: 'Replay trace' }).click()
  for (let step = 0; step < 3; step++) await desktop.clock.runFor(600)
  await tree.getByText('Trace replay complete.').waitFor()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
  mobile.on('pageerror', error => errors.push(error.message))
  for (const id of ['file-diff', 'test-run-result', 'agent-run-tree']) {
    await open(id, mobile)
    await mobile.locator('.aui-review').waitFor()
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), id + ' fits on mobile')
  }
  assert.deepEqual(errors, [])
  console.log('Workspace review visual workflows passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
