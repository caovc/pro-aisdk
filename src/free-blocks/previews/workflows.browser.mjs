import assert from 'node:assert/strict'
import { setTimeout } from 'node:timers/promises'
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

  async function checkCanvas(page, slug, mobile = false) {
    const panel = await open(slug, page)
    const canvas = panel.getByRole('region', { name: 'Workflow topology' })
    const controls = canvas.getByRole('group', { name: 'Canvas controls' })
    const action = name => controls.getByRole('button', { name, exact: true })
    const viewport = canvas.locator('.fwk-canvas-viewport')
    const diagram = canvas.locator('.fwk-diagram')
    const activate = name => mobile ? action(name).tap() : action(name).click()
    const width = () => diagram.evaluate(element => element.getBoundingClientRect().width)
    await canvas.getByText('100%', { exact: true }).waitFor()
    assert.ok(await diagram.locator('.fwk-node').evaluateAll(cards => cards.every(card =>
      card.scrollWidth <= card.clientWidth + 1 && [...card.children].every(child => {
        if (!child.getBoundingClientRect().width) return true
        const box = child.getBoundingClientRect(), bounds = card.getBoundingClientRect()
        return box.left >= bounds.left - 1 && box.right <= bounds.right + 1 && box.bottom <= bounds.bottom + 1
      })
    )), slug + ' keeps node labels inside their cards')
    const initialWidth = await width()
    await activate('Zoom in')
    await canvas.getByText('125%', { exact: true }).waitFor()
    assert.ok(await width() > initialWidth * 1.2, slug + ' zoom increases visible diagram size')
    assert.ok(await viewport.evaluate(element => element.scrollWidth > element.clientWidth))

    await viewport.scrollIntoViewIfNeeded()
    const box = await viewport.boundingBox()
    const x = box.x + 100
    const y = box.y + (mobile ? Math.min(box.height / 2, 100) : 5)
    if (mobile) {
      const session = await page.context().newCDPSession(page)
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        for (const delta of [15, 30, 55, 75]) {
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - delta, y }] })
          await setTimeout(35)
        }
        // Release a stationary finger after the drag so the next tap is a toolbar
        // action rather than a gesture that stops native momentum scrolling.
        await page.waitForFunction(() => document.querySelector('.fwk-canvas-viewport').scrollLeft > 20)
        await setTimeout(250)
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } finally {
        await session.detach()
      }
    } else {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x - 55, y, { steps: 4 })
      await page.mouse.up()
      assert.ok(await viewport.evaluate(element => element.scrollLeft > 30), slug + ' background drag pans')
      await viewport.focus()
      await page.keyboard.press('ArrowLeft')
      await page.waitForFunction(() => document.querySelector('.fwk-canvas-viewport').scrollLeft < 50)
    }

    await activate('Lock view')
    await controls.getByRole('button', { name: 'Lock view', pressed: true }).waitFor()
    for (const name of ['Zoom in', 'Zoom out', 'Fit view']) assert.ok(await action(name).isDisabled(), slug + ' locks ' + name)
    assert.ok(await viewport.evaluate(element => element.inert && getComputedStyle(element).overflow === 'hidden'))
    assert.ok(await viewport.locator('.fwk-node').first().evaluate(node => {
      node.focus()
      return document.activeElement !== node
    }), slug + ' lock keeps the diagram out of the focus order')
    assert.ok(await actions(panel, 'Run workflow').isEnabled())
    await activate('Lock view')
    await controls.getByRole('button', { name: 'Lock view', pressed: false }).waitFor()
    await activate('Zoom out')
    await canvas.getByText('100%', { exact: true }).waitFor()
    await activate('Zoom in')
    await canvas.getByText('125%', { exact: true }).waitFor()
    await activate('Fit view')
    await canvas.getByText('125%', { exact: true }).waitFor({ state: 'hidden' })
    const fitted = await viewport.evaluate(element => ({
      fits: element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1,
      x: element.scrollLeft, y: element.scrollTop,
    }))
    assert.deepEqual(fitted, { fits: true, x: 0, y: 0 }, slug + ' fits and resets the viewport')
    assert.ok(await width() <= initialWidth + 1)
    assert.ok(await canvas.getByRole('button', { name: /^Accept input/ }).isEnabled())
  }

  for (const slug of slugs) await checkCanvas(desktop, slug)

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
  await actions(sample, 'Lock view').click()
  await run(sample)
  await sample.getByRole('status').getByText('Workflow running', { exact: true }).waitFor()
  await actions(sample, 'Stop workflow').click()
  await message(sample, 'Workflow stopped').waitFor()
  await actions(sample, 'Lock view').click()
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
  mobile.setDefaultTimeout(8000)
  mobile.on('pageerror', error => errors.push(error.message))
  for (const slug of slugs) {
    await checkCanvas(mobile, slug, true)
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), slug + ' fits on mobile')
  }
  assert.deepEqual(errors, [])
  console.log('Five local Workflow DevKit previews passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
