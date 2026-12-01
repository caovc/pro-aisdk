// node src/tool-lifecycle/browser-check.mjs http://127.0.0.1:5173/
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = new URL(process.argv[2] || 'http://127.0.0.1:5173/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  const panel = page.locator('.agent-control')
  async function open(id) { const route=new URL(url);route.hash=id;await page.goto(route.href,{waitUntil:'domcontentloaded'}) }
  await open('tool-api-input-lifecycle-hooks')
  await panel.getByLabel('Label text').fill('Sheet A')
  await panel.getByLabel('Characters per delta').selectOption('4')
  await panel.getByText('SHEET A',{exact:true}).last().waitFor()
  assert.ok(await panel.getByText('onInputDelta',{exact:true}).count() > 1)

  await open('tool-api-preliminary-tool-results')
  await panel.getByLabel('Proof checks').selectOption('4')
  await panel.getByText('Final',{exact:true}).waitFor()
  assert.equal(await panel.getByText('Preliminary',{exact:true}).count(),4)
  await panel.getByRole('button',{name:'Replay run'}).click()
  await panel.getByText('Final',{exact:true}).waitFor()

  await open('tool-api-tool-call-repair')
  await panel.getByRole('button',{name:'Valid number'}).click()
  await panel.getByText('12 copies reserved').waitFor()
  await panel.getByRole('button',{name:'Numeric string'}).click()
  await panel.getByText('Repaired input',{exact:true}).waitFor()
  await panel.getByLabel('Repair numeric strings from 1 to 99').uncheck()
  await panel.getByText('Rejected before execution').waitFor()

  await open('tool-api-dynamic-tool')
  await panel.getByLabel('Registered tool').selectOption('wordCount')
  await panel.getByLabel('Source label').fill('blue workshop')
  await panel.getByText('2',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Passed four tool lifecycle interactions.')
} finally {await browser.close()}
