// node src/agent-controls/browser-check.mjs http://127.0.0.1:5173/
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = new URL(process.argv[2] || 'http://127.0.0.1:5173/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  const page = await browser.newPage({ viewport: {width: 980, height: 800} })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const panel = page.locator('.agent-control')
  async function open(id) {
    const route = new URL(url)
    route.hash = id
    await page.goto(route.href, {waitUntil:'domcontentloaded'})
    await panel.waitFor()
  }
  await open('agent-api-loop-control-stop-when')
  await panel.getByText('3 executed steps').waitFor()
  await panel.getByLabel('Stop when a card is marked').uncheck()
  await panel.getByText('4 executed steps').waitFor()
  await panel.getByLabel('Stop on the ink swatch result').check()
  await panel.getByText('2 executed steps').waitFor()
  await open('agent-api-prepare-step-trim-messages')
  await panel.getByLabel('Keep recent turns').selectOption('1')
  await panel.getByText('3 messages received by the model').waitFor()
  await panel.getByLabel('Inspect call').selectOption('0')
  await panel.getByText('1 message received by the model').waitFor()
  await open('agent-api-call-options-customer-context')
  await panel.getByLabel('Customer').selectOption('archive')
  await panel.getByText(/North Archive · Preservation desk/).waitFor()
  await panel.getByLabel('Priority').selectOption('urgent')
  await panel.getByText(/page the duty coordinator/).waitFor()
  await open('agent-api-structured-agent-output-choice')
  await panel.getByRole('button',{name:'Bind the proof'}).click()
  await panel.locator('.agent-result strong').filter({hasText:'Production'}).waitFor()
  await panel.getByLabel('Test an invalid model response').check()
  await panel.getByRole('alert').waitFor()
  await open('agent-api-structured-agent-output-array')
  await panel.getByRole('button',{name:'Binding run'}).click()
  await panel.getByText('2 validated items').waitFor()
  await panel.getByLabel('Test an invalid model response').check()
  await panel.getByRole('alert').waitFor()
  await open('tool-api-context')
  await panel.getByLabel('Tool execution context').selectOption('bindery')
  await panel.getByText('B4 · 11:30').waitFor()
  assert.deepEqual(errors, [])
  console.log('Passed six agent control interactions.')
} finally {
  await browser.close()
}
