import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const base = new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://127.0.0.1:5173/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (process.env.SCREENSHOT_DIR) await mkdir(process.env.SCREENSHOT_DIR, { recursive: true })
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const id of ['workflow-step', 'workflow-canvas']) {
      base.hash = id
      await page.goto(base.href)
      const demo = page.locator('.aw-workflow')
      const button = (name) => demo.getByRole('button', { name, exact: true })
      const snap = async (suffix) => {
        if (process.env.SCREENSHOT_DIR)
          await demo.screenshot({
            path: process.env.SCREENSHOT_DIR + '/' + id + '-' + width + '-' + suffix + '.png',
          })
      }
      await button('Reset workflow').click()
      await snap('initial')
      await button('Escalated').click()
      await demo.getByRole('button', { name: /Hand off to editor/ }).click()
      await demo.getByText('Path: Escalated', { exact: true }).waitFor()
      await button('Approved').click()
      await demo.getByText('Edit workflow', { exact: true }).click()
      await demo.getByLabel('Requested sheets').fill('18')
      await demo.getByLabel('Available sheets').fill('52')
      await button('Run example').click()
      await demo.getByText('Trace available', { exact: true }).waitFor()
      await demo
        .getByRole('list', { name: 'Execution events' })
        .getByText('Reserved 18 sheets. Remaining stock: 34.')
        .waitFor()
      await demo.getByLabel('Require signed proof').check()
      await demo.getByLabel('Proof signed').uncheck()
      await demo.getByLabel('Review action').selectOption('hold')
      await demo.getByRole('button', { name: /Hold the order/ }).waitFor()
      if (id === 'workflow-canvas') {
        await button('Add step').click()
        const node = demo.locator('[data-node="decision"]')
        const initial = await node.boundingBox()
        await node.focus()
        await node.press('Shift+ArrowRight')
        const nudged = await node.boundingBox()
        assert.ok(nudged.x - initial.x >= 15)
        await node.scrollIntoViewIfNeeded()
        const box = await node.boundingBox()
        const before = await demo.locator('.aw-graph-wires path').first().getAttribute('d')
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 13, { steps: 4 })
        await page.mouse.up()
        assert.notEqual(await demo.locator('.aw-graph-wires path').first().getAttribute('d'), before)
      }
      await button('Zoom in').click()
      await button('Zoom in').click()
      const viewport = demo.locator('.aw-graph-viewport')
      assert.ok(await viewport.evaluate((el) => el.scrollWidth > el.clientWidth))
      await viewport.focus()
      await viewport.press('End')
      assert.ok(await viewport.evaluate((el) => el.scrollLeft > 0))
      await button('Fit').click()
      assert.equal(await viewport.evaluate((el) => el.scrollLeft), 0)
      await button('Run example').click()
      await demo.getByText('Trace available', { exact: true }).waitFor()
      await demo
        .getByRole('list', { name: 'Execution events' })
        .getByText(/Order placed on hold.*52/)
        .waitFor()
      if (id === 'workflow-canvas') await demo.getByText('Step 4 of 4', { exact: true }).waitFor()
      await snap('trace')
      await page.reload()
      await demo.getByText('Last completed run', { exact: true }).click()
      await demo.getByText(/Order placed on hold.*52/).waitFor()
      await demo.getByText('Edit workflow', { exact: true }).click()
      assert.equal(await demo.getByLabel('Requested sheets').inputValue(), '18')
      assert.equal(await demo.getByLabel('Review action').inputValue(), 'hold')
      await demo.getByLabel('Requested sheets').fill('')
      await button('Run example').click()
      await demo
        .getByRole('list', { name: 'Execution events' })
        .getByText(/Validation error/)
        .waitFor()
      await demo.getByText('Trace available', { exact: true }).waitFor()
      await button('Reset workflow').click()
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      console.log(
        id +
          ' ' +
          width +
          'px · edited conditional routing, execution journal, zoom and restoration verified',
      )
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
